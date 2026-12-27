import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

let app;
let models;
before(async () => {
  app = await startTestApp();
  const load = async (name) => (await import(`../../src/models/${name}.js`)).default;
  models = { User: await load('User'), CycleLog: await load('CycleLog'), SymptomLog: await load('SymptomLog') };
});
after(() => app?.stop());

const openDemo = async () => {
  const client = new TestClient(app.baseUrl, { timeZone: 'Asia/Kolkata' });
  const { status, body } = await client.post('/auth/demo');
  return { client, status, user: body.data?.user };
};

test('a demo opens ready to use, with believable data', async () => {
  const { client, status, user } = await openDemo();
  assert.equal(status, 201);
  assert.deepEqual([user.isDemo, user.profile.onboardingDone, 'password' in user], [true, true, false]);

  const cycles = (await client.get('/cycles')).body.data.items;
  assert.deepEqual(cycles.map(({ cycleLength }) => cycleLength), [29, 27, 30, 28, null]);
  assert.ok(cycles.every(({ periodLength }) => periodLength === 5));
  const { predictions } = (await client.get('/cycles/predictions')).body.data;
  assert.deepEqual([predictions.currentCycleDay, predictions.isRegular, predictions.isLate], [12, true, false]);
  assert.equal(await models.SymptomLog.countDocuments({ userId: user._id }), 60);
});

test('visitors get separate accounts and cannot reach each other', async () => {
  const [one, two] = [await openDemo(), await openDemo()];
  assert.notEqual(one.user._id, two.user._id);
  const cycle = (await one.client.get('/cycles')).body.data.items[0];
  assert.equal((await two.client.delete(`/cycles/${cycle._id}`)).status, 403);
});

test('a demo account has no password to sign in with, and nobody can turn a real account into one', async () => {
  const { user } = await openDemo();
  assert.notEqual((await new TestClient(app.baseUrl).post('/auth/login', { email: user.email, password: 'Password1' })).status, 200);
  const real = new TestClient(app.baseUrl);
  await real.post('/auth/register', { name: 'Real Person', email: 'real@example.com', password: 'Password1', isDemo: true });
  await real.patch('/users/me', { name: 'Real Person', isDemo: true });
  assert.equal((await real.get('/auth/me')).body.data.user.isDemo, false);
});

test('only demo accounts older than a day are deleted', async () => {
  const { User, CycleLog, SymptomLog } = models;
  const real = new TestClient(app.baseUrl);
  const { user: person } = (await real.register('longtime@example.com')).body.data;
  await real.post('/cycles', {});
  await real.post('/symptoms', { physical: { cramps: 1 } });
  const [old, recent] = [await openDemo(), await openDemo()];
  const longAgo = new Date(Date.now() - 25 * 3_600_000);
  await User.collection.updateMany(
    { email: { $in: [person.email, old.user.email] } }, { $set: { createdAt: longAgo } });

  assert.equal((await openDemo()).status, 201);
  const left = (userId) => Promise.all([
    User.countDocuments({ _id: userId }), CycleLog.countDocuments({ userId }), SymptomLog.countDocuments({ userId })]);
  assert.deepEqual(await left(old.user._id), [0, 0, 0]);
  assert.deepEqual(await left(recent.user._id), [1, 5, 60]);
  assert.deepEqual(await left(person._id), [1, 1, 1]);
  assert.equal((await old.client.get('/auth/me')).status, 401);
});

test('the number of demo accounts is limited', async () => {
  const { LIMITS } = await import('../../src/config/constants.js');
  await models.User.insertMany(Array.from({ length: LIMITS.DEMO_ACCOUNTS_MAX }, (_, i) => ({ name: 'Demo', email: `demo-${i}@example.invalid`, isDemo: true })));
  assert.equal((await openDemo()).status, 503);
});

test('one visitor can open only a few demos a day', async () => {
  const { LIMITS } = await import('../../src/config/constants.js');
  await models.User.deleteMany({ isDemo: true });
  const ip = '10.8.0.1';
  const open = async () => {
    const client = new TestClient(app.baseUrl);
    const { body } = await client.get('/auth/csrf-token'); // from another address, to stay under the general limit
    client.ip = ip;
    return client.raw('POST', '/auth/demo', { headers: { 'X-CSRF-Token': body.data.csrfToken } });
  };
  for (let i = 0; i < LIMITS.DEMOS_PER_DAY; i += 1) assert.equal((await open()).status, 201);
  assert.equal((await open()).status, 429);
  assert.equal((await openDemo()).status, 201);
});
