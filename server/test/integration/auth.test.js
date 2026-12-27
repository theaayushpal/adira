import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

let app;
let User;
let findOrCreateGoogleUser;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import('../../src/models/User.js'));
  ({ findOrCreateGoogleUser } = await import('../../src/services/auth.service.js'));
});
after(() => app?.stop());

const google = (email, googleId) =>
  findOrCreateGoogleUser({ googleId, email, name: 'Google Person', avatar: null, verifiedEmail: true });

test('several email users can register', async () => {
  for (const email of ['one@example.com', 'two@example.com', 'three@example.com']) {
    const result = await new TestClient(app.baseUrl).register(email);
    assert.equal(result.status, 201, JSON.stringify(result.body));
    assert.equal(result.body.data.user.username, null);
    assert.equal(result.body.data.user.password, undefined);
  }
});

test('an existing record with stored nulls does not block signups', async () => {
  await User.collection.insertOne({
    name: 'Old User', email: 'old@example.com', authProvider: 'local', googleId: null, username: null,
  });
  assert.equal((await new TestClient(app.baseUrl).register('newer@example.com')).status, 201);
});

test('duplicate emails and usernames are still rejected', async () => {
  assert.equal((await new TestClient(app.baseUrl).register('one@example.com')).status, 409);
  const a = new TestClient(app.baseUrl);
  const b = new TestClient(app.baseUrl);
  await a.register('name-a@example.com');
  await b.register('name-b@example.com');
  assert.equal((await a.patch('/users/me', { username: 'Moon' })).status, 200);
  assert.equal((await b.patch('/users/me', { username: 'moon' })).status, 409);
});

test('sign in, session and sign out work end to end', async () => {
  const client = new TestClient(app.baseUrl);
  await client.register('flow@example.com');
  const copied = new Map(client.cookies);
  assert.equal((await client.post('/auth/logout')).status, 200);
  assert.equal((await client.get('/auth/me')).status, 401);
  client.cookies = copied; // a session cookie copied before signing out
  assert.equal((await client.get('/auth/me')).status, 401);
  assert.equal((await client.post('/auth/login', { email: 'flow@example.com', password: 'Wrong1234' })).status, 401);
  assert.equal((await client.post('/auth/login', { email: 'FLOW@example.com', password: 'Password1' })).status, 200);
  const me = await client.get('/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.tokenVersion, undefined);
});

test('Gmail addresses are kept as typed and match the same Google account', async () => {
  const client = new TestClient(app.baseUrl);
  const created = await client.register('Jane.Doe+x@gmail.com');
  assert.equal(created.body.data.user.email, 'jane.doe+x@gmail.com');
  const linked = await google('jane.doe+x@gmail.com', 'g-jane');
  assert.equal(String(linked.user._id), created.body.data.user._id);
});

test('accounts stored in the old shortened Gmail form still work', async () => {
  await User.create({ name: 'Legacy', email: 'oldstyle@gmail.com', password: 'Password1' });
  const client = new TestClient(app.baseUrl);
  assert.equal((await client.post('/auth/login', { email: 'old.style@gmail.com', password: 'Password1' })).status, 200);
  assert.equal((await new TestClient(app.baseUrl).register('old.style@gmail.com')).status, 409);
});

test('Google sign-in removes access from whoever pre-registered the email', async () => {
  const attacker = new TestClient(app.baseUrl);
  await attacker.register('victim@example.com');
  assert.equal((await attacker.get('/auth/me')).status, 200);

  await google('victim@example.com', 'g-victim');

  assert.equal((await attacker.get('/auth/me')).status, 401);
  const retry = await new TestClient(app.baseUrl).post('/auth/login', { email: 'victim@example.com', password: 'Password1' });
  assert.equal(retry.status, 401);

  // The real owner's later Google sign-ins must not sign out their own sessions.
  const first = await google('victim@example.com', 'g-victim');
  await google('victim@example.com', 'g-victim');
  const owner = new TestClient(app.baseUrl);
  owner.cookies.set('adira_session', first.token);
  assert.equal((await owner.get('/auth/me')).status, 200);
});

test('new Google users can be created repeatedly', async () => {
  await google('g1@example.com', 'g-1');
  await google('g2@example.com', 'g-2');
  assert.equal(await User.countDocuments({ email: /^g[12]@example\.com$/ }), 2);
});

test('blocked origins get 403, the client origin may send the headers it needs', async () => {
  const client = new TestClient(app.baseUrl);
  assert.equal((await client.get('/health', { headers: { Origin: 'http://evil.test' } })).status, 403);
  const preflight = await fetch(`${app.baseUrl}/users/me`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'PATCH' },
  });
  assert.match(preflight.headers.get('access-control-allow-headers'), /X-Timezone/i);
});

test('rate limiting counts each visitor separately behind the hosting proxy', async () => {
  const noisy = new TestClient(app.baseUrl);
  let last;
  for (let i = 0; i < 11; i += 1) last = await noisy.post('/auth/login', { email: 'x@example.com', password: 'nope' });
  assert.equal(last.status, 429);
  const other = await new TestClient(app.baseUrl).post('/auth/login', { email: 'x@example.com', password: 'nope' });
  assert.equal(other.status, 401);
});

test('Community endpoints are switched off by default', async () => {
  const client = new TestClient(app.baseUrl);
  await client.register('community@example.com');
  for (const path of ['/posts', '/reactions?targetId=64b000000000000000000001&targetType=post']) {
    assert.equal((await client.get(path)).status, 404);
  }
});

test('a password longer than the part that is checked is refused', async () => {
  const register = (password) => new TestClient(app.baseUrl).register(`long${password.length}@example.com`, password);
  assert.equal((await register(`Aa1${'x'.repeat(69)}`)).status, 201);
  assert.equal((await register(`Aa1${'x'.repeat(70)}`)).status, 400);
});
