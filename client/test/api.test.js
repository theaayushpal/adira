import test from 'node:test';
import assert from 'node:assert/strict';
import { api, ApiError, clearCsrfToken } from '../src/lib/api.js';

const jsonResponse = (status, payload) => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

function withFetch(mock, run) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  clearCsrfToken();
  return Promise.resolve().then(run).finally(() => {
    globalThis.fetch = original;
    clearCsrfToken();
  });
}

test('write requests bootstrap CSRF and send cookie credentials plus the CSRF header', () => withFetch(async (url, options) => {
  if (String(url).endsWith('/auth/csrf-token')) {
    return jsonResponse(200, { success: true, data: { csrfToken: 'test-csrf-token' } });
  }
  assert.equal(String(url).endsWith('/auth/login'), true);
  assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'include');
  assert.equal(options.headers['X-CSRF-Token'], 'test-csrf-token');
  assert.equal(options.headers.Authorization, undefined);
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(options.body), { email: 'person@example.invalid', password: 'sample' });
  return jsonResponse(200, { success: true, data: { user: { name: 'Person' } } });
}, async () => {
  const result = await api.post('/auth/login', { email: 'person@example.invalid', password: 'sample' });
  assert.equal(result.data.user.name, 'Person');
}));

test('API errors preserve status and backend message', () => withFetch(async () =>
  jsonResponse(401, { success: false, message: 'Invalid email or password', errors: [] }), async () => {
    await assert.rejects(api.get('/auth/me'), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 401);
      assert.equal(error.message, 'Invalid email or password');
      return true;
    });
  }));

test('a CSRF bootstrap failure prevents the state-changing request', () => withFetch(async () =>
  jsonResponse(403, { success: false, message: 'CSRF validation failed' }), async () => {
    let writeSent = false;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      if (options.method === 'POST') writeSent = true;
      return originalFetch(url, options);
    };
    await assert.rejects(api.post('/auth/logout'), (error) => error.status === 403);
    assert.equal(writeSent, false);
  }));

test('network failures return a safe connection message', () => withFetch(async () => {
  throw new TypeError('fetch failed');
}, async () => {
  await assert.rejects(api.get('/auth/me'), /Could not reach the ADIRA server/);
}));

test('session reads send browser credentials without a bearer header', () => withFetch(async (url, options) => {
  assert.equal(String(url).endsWith('/auth/me'), true);
  assert.equal(options.method, 'GET');
  assert.equal(options.credentials, 'include');
  assert.equal(options.headers.Authorization, undefined);
  return jsonResponse(200, { success: true, data: { user: { name: 'Person' } } });
}, async () => {
  const result = await api.get('/auth/me');
  assert.equal(result.data.user.name, 'Person');
}));

test('requests send the browser time zone, and PATCH and DELETE use CSRF', () => withFetch(async (url, options) => {
  if (String(url).endsWith('/auth/csrf-token')) {
    return jsonResponse(200, { success: true, data: { csrfToken: 'test-csrf-token' } });
  }
  assert.equal(options.headers['X-Timezone'], Intl.DateTimeFormat().resolvedOptions().timeZone);
  assert.equal(options.headers['X-CSRF-Token'], 'test-csrf-token');
  return jsonResponse(200, { success: true, data: { method: options.method } });
}, async () => {
  assert.equal((await api.patch('/users/me', { name: 'Person' })).data.method, 'PATCH');
  assert.equal((await api.delete('/symptoms/1')).data.method, 'DELETE');
}));

test('a save that meets another tab is tried once more, and only once', async () => {
  const run = async (failures) => {
    let writes = 0;
    await withFetch(async (url) => {
      if (String(url).endsWith('/auth/csrf-token')) return jsonResponse(200, { success: true, data: { csrfToken: 'token' } });
      writes += 1;
      return writes <= failures ? jsonResponse(403, { success: false, message: 'CSRF validation failed' }) : jsonResponse(201, { success: true });
    }, () => api.post('/symptoms', {}).catch(() => {}));
    return writes;
  };
  assert.deepEqual([await run(0), await run(1), await run(5)], [1, 2, 2]);
});
