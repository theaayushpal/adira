import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

let app;
before(async () => { app = await startTestApp({ COMMUNITY_ENABLED: 'true' }); });
after(() => app?.stop());

test('COMMUNITY_ENABLED=true brings the preserved Community routes back', async () => {
  const client = new TestClient(app.baseUrl);
  await client.register('member@example.com');
  assert.equal((await client.get('/posts')).status, 200);
});
