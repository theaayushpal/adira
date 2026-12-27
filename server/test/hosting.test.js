import test from 'node:test';
import assert from 'node:assert/strict';

const names = ['SERVE_CLIENT', 'RENDER_EXTERNAL_URL', 'CLIENT_ORIGIN', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL'];
let run = 0;
const settings = async (env) => {
  for (const name of names) delete process.env[name];
  Object.assign(process.env, env);
  await import(`../src/config/hosting.js?run=${run += 1}`);
  return [process.env.CLIENT_ORIGIN, process.env.GOOGLE_CALLBACK_URL];
};
const render = { SERVE_CLIENT: 'true', RENDER_EXTERNAL_URL: 'https://site.example' };
const google = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };

test('on Render the site address is filled in, and hand-typed values win', async () => {
  assert.deepEqual(await settings({ ...render, ...google }), ['https://site.example', 'https://site.example/api/v1/auth/google/callback']);
  assert.deepEqual(await settings(render), ['https://site.example', undefined]);
  assert.deepEqual(await settings({ ...render, ...google, CLIENT_ORIGIN: 'https://a.example', GOOGLE_CALLBACK_URL: 'https://a.example/cb' }), ['https://a.example', 'https://a.example/cb']);
  assert.deepEqual(await settings({ ...google, RENDER_EXTERNAL_URL: 'https://site.example' }), [undefined, undefined]);
});
