import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

/**
 * Runs the real Express app against a throwaway local MongoDB.
 * Never reads server/.env, so tests cannot reach the Atlas database.
 */
export const startTestApp = async (env = {}) => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_SECRET: 'integration-test-secret-only',
    JWT_EXPIRY: '7d',
    CLIENT_ORIGIN: 'http://localhost:5173',
    TRUST_PROXY: '1',
    ...env,
  });
  for (const name of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL']) {
    delete process.env[name];
  }

  const { default: logger } = await import('../src/utils/logger.js');
  logger.silent = true;

  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { dbName: 'adira_test' });

  const { default: app } = await import('../src/app.js');
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  return {
    baseUrl,
    stop: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
};

let nextIp = 1;

/** Minimal browser stand-in: keeps cookies and fetches a CSRF token for writes. */
export class TestClient {
  constructor(baseUrl, { timeZone } = {}) {
    this.baseUrl = baseUrl;
    this.timeZone = timeZone;
    this.cookies = new Map();
    this.ip = `10.0.0.${nextIp++}`; // separate rate-limit bucket per client
  }

  async raw(method, path, { body, headers = {} } = {}) {
    const response = await fetch(this.baseUrl + path, {
      method,
      headers: {
        'X-Forwarded-For': this.ip,
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        ...(this.timeZone ? { 'X-Timezone': this.timeZone } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      const value = pair.slice(at + 1);
      if (value) this.cookies.set(pair.slice(0, at), value);
      else this.cookies.delete(pair.slice(0, at));
    }
    return { status: response.status, body: await response.json(), headers: response.headers };
  }

  get(path, options) { return this.raw('GET', path, options); }

  async write(method, path, body) {
    const { body: csrf } = await this.raw('GET', '/auth/csrf-token');
    return this.raw(method, path, { body, headers: { 'X-CSRF-Token': csrf.data.csrfToken } });
  }

  post(path, body) { return this.write('POST', path, body); }
  patch(path, body) { return this.write('PATCH', path, body); }
  delete(path) { return this.write('DELETE', path); }

  register(email, password = 'Password1') {
    return this.post('/auth/register', { name: 'Test Person', email, password });
  }
}

/** Calendar date `days` from the current UTC date, as YYYY-MM-DD. */
export const isoDay = (days = 0) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
