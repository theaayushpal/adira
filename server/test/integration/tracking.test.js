import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, TestClient, isoDay } from '../../test-support/testApp.js';

let app;
let CycleLog;
let count = 0;
before(async () => {
  app = await startTestApp();
  ({ default: CycleLog } = await import('../../src/models/CycleLog.js'));
});
after(() => app?.stop());

const newUser = async (options) => {
  const client = new TestClient(app.baseUrl, options);
  const { body } = await client.register(`user${count += 1}@example.com`);
  client.userId = body.data.user._id;
  return client;
};
const predictions = async (client) => (await client.get('/cycles/predictions')).body.data.predictions;
const day = (value) => value?.slice(0, 10);
const addCycle = (client, start, end, cycleLength = null) => CycleLog.create({
  userId: client.userId, startDate: isoDay(start), endDate: end === null ? null : isoDay(end), cycleLength,
});

// ── Onboarding and profile ───────────────────────────────────────

test('onboarding dates produce a first prediction', async () => {
  const client = await newUser();
  assert.equal((await predictions(client)).nextPeriodDate, null);
  const saved = await client.post('/users/me/onboarding', {
    lastPeriodDate: isoDay(-10), cycleLength: 30, periodLength: 4, dateOfBirth: '2000-05-12', ageConfirmed: true,
  });
  assert.equal(saved.status, 200);
  const p = await predictions(client);
  assert.equal(day(p.nextPeriodDate), isoDay(20));
  assert.equal(p.daysUntilNextPeriod, 20);
  assert.equal(p.currentCycleDay, 11);
  assert.equal(p.basedOnCycles, 0);
  assert.equal(p.confidence, 'none');
});

test('cycle questions can be skipped, but the age confirmation cannot', async () => {
  const client = await newUser();
  for (const body of [undefined, { ageConfirmed: false }, { ageConfirmed: 'true' }]) {
    const refused = await client.post('/users/me/onboarding', body);
    assert.equal(refused.status, 400);
    assert.equal(refused.body.errors[0].field, 'ageConfirmed');
  }
  assert.equal((await client.get('/users/me')).body.data.user.profile.onboardingDone, false);

  assert.equal((await client.post('/users/me/onboarding', { ageConfirmed: true })).status, 200);
  const { profile } = (await client.get('/users/me')).body.data.user;
  assert.equal(profile.onboardingDone, true);
  assert.ok(profile.ageConfirmedAt);
  assert.equal(profile.lastPeriodDate, null);
});

test('the last period date can be added later, until periods are logged', async () => {
  const client = await newUser();
  const updated = await client.patch('/users/me', { lastPeriodDate: isoDay(-20) });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal((await predictions(client)).currentCycleDay, 21);

  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(2) })).status, 400);
  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(-91) })).status, 400);

  await addCycle(client, -5, null);
  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(-3) })).status, 409);
  assert.equal((await client.patch('/users/me', { cycleLength: 30 })).status, 200);
});

test('onboarding enforces the minimum age', async () => {
  const client = await newUser();
  const result = await client.post('/users/me/onboarding', { dateOfBirth: isoDay(-365 * 5), ageConfirmed: true });
  assert.equal(result.status, 400);
  assert.equal((await client.get('/users/me')).body.data.user.profile.onboardingDone, false);
});

test('profile and preferences accept form-style strings', async () => {
  const client = await newUser();
  const profile = await client.patch('/users/me', { cycleLength: '28', periodLength: '5' });
  assert.equal(profile.status, 200, JSON.stringify(profile.body));
  assert.equal(profile.body.data.user.profile.periodLength, 5);
  assert.equal((await client.patch('/users/me/preferences', { reminderDays: '3' })).status, 200);
});

// ── Cycles ───────────────────────────────────────────────────────

test('a cycle can be started, logged and ended', async () => {
  const client = await newUser();
  const started = await client.post('/cycles', { startDate: isoDay(-4) });
  assert.equal(started.status, 201);
  const id = started.body.data.cycle._id;
  assert.equal((await client.post('/cycles')).status, 409);
  assert.equal((await client.post(`/cycles/${id}/flow`, { date: isoDay(-4), intensity: 'heavy' })).status, 200);
  assert.equal((await client.post(`/cycles/${id}/flow`, { date: isoDay(-4), intensity: 'light' })).status, 200);
  const ended = await client.patch(`/cycles/${id}`, { endDate: `${isoDay(-1)}T15:30:00.000Z`, notes: 'fine' });
  assert.equal(ended.status, 200);
  assert.equal(ended.body.data.cycle.endDate, `${isoDay(-1)}T00:00:00.000Z`);
  assert.equal(ended.body.data.cycle.periodLength, 4);
  assert.deepEqual(ended.body.data.cycle.flow.map((f) => f.intensity), ['light']);
  assert.equal((await client.post(`/cycles/${id}/flow`, { date: isoDay(0), intensity: 'light' })).status, 400);
  const { profile } = (await client.get('/users/me')).body.data.user;
  assert.equal(day(profile.lastPeriodDate), isoDay(-4));
});

test('starting a cycle with no body uses today', async () => {
  const client = await newUser();
  const result = await client.post('/cycles');
  assert.equal(result.status, 201);
  assert.equal(day(result.body.data.cycle.startDate), isoDay(0));
});

test('a new cycle cannot overlap a logged period', async () => {
  const client = await newUser();
  await addCycle(client, -6, -2);
  assert.equal((await client.post('/cycles', { startDate: isoDay(-3) })).status, 409);
  assert.equal((await client.post('/cycles', { startDate: isoDay(-1) })).status, 201);
});

test('an empty cycle update is rejected and keeps the notes', async () => {
  const client = await newUser();
  const { _id } = (await client.post('/cycles')).body.data.cycle;
  await client.patch(`/cycles/${_id}`, { notes: 'keep me' });
  assert.equal((await client.patch(`/cycles/${_id}`, {})).status, 400);
  assert.equal((await client.get(`/cycles/${_id}`)).body.data.cycle.notes, 'keep me');
  assert.equal((await client.patch(`/cycles/${_id}`, { notes: '' })).body.data.cycle.notes, null);
});

test('confidence follows the number of completed cycles', async () => {
  const client = await newUser();
  await addCycle(client, -66, -62);
  let p = await predictions(client);
  assert.deepEqual([p.confidence, p.basedOnCycles], ['low', 1]);
  await addCycle(client, -36, -32, 30);
  p = await predictions(client);
  assert.deepEqual([p.confidence, p.averageCycleLength], ['medium', 30]);
  await addCycle(client, -6, -2, 30);
  p = await predictions(client);
  assert.deepEqual([p.confidence, p.basedOnCycles, day(p.nextPeriodDate)], ['high', 3, isoDay(24)]);
});

test('a late period is reported as late', async () => {
  const client = await newUser();
  await addCycle(client, -40, -36);
  const p = await predictions(client);
  assert.equal(p.isLate, true);
  assert.equal(p.daysLate, 12);
  assert.equal(p.daysUntilNextPeriod, 0);
  assert.equal(p.currentPhase, null);
});

test('the period due day itself is not late', async () => {
  const client = await newUser();
  await addCycle(client, -28, -24);
  const p = await predictions(client);
  assert.deepEqual([p.isLate, p.daysLate, p.daysUntilNextPeriod], [false, 0, 0]);
});

test('phase matches the ovulation dates for every day of a cycle', async () => {
  const expected = (offset) => {
    if (offset < 5) return 'menstrual';
    if (offset < 14) return 'follicular';
    if (offset <= 15) return 'ovulation';
    return 'luteal';
  };
  const { getPredictions } = await import('../../src/services/period.service.js');
  const client = await newUser();
  await addCycle(client, 0, null);
  for (let offset = 0; offset < 28; offset += 1) {
    const p = await getPredictions(client.userId, { today: new Date(isoDay(offset)) });
    assert.equal(p.currentPhase, expected(offset), `day offset ${offset}`);
  }
});

test('short cycles with long periods never produce backwards phases', async () => {
  const { calculatePhases } = await import('../../src/services/period.service.js');
  for (let cycle = 5; cycle <= 45; cycle += 1) {
    for (let period = 1; period <= 11; period += 1) {
      const phases = calculatePhases(new Date('2026-01-01'), cycle, period);
      let previousEnd = -Infinity;
      for (const { start, end } of Object.values(phases)) {
        assert.equal(start === null, end === null);
        if (!start) continue;
        assert.ok(start <= end && start > previousEnd, `cycle ${cycle}, period ${period}`);
        previousEnd = +end;
      }
    }
  }
});

test("users cannot see or change each other's cycles", async () => {
  const owner = await newUser();
  const other = await newUser();
  const { _id } = (await owner.post('/cycles')).body.data.cycle;
  assert.equal((await other.get(`/cycles/${_id}`)).status, 403);
  assert.equal((await other.patch(`/cycles/${_id}`, { notes: 'x' })).status, 403);
  assert.equal((await other.get('/cycles')).body.data.items.length, 0);
});

// ── Symptoms ─────────────────────────────────────────────────────

test('symptom values can be saved, changed and cleared', async () => {
  const client = await newUser();
  const created = await client.post('/symptoms', {
    physical: { cramps: 3, headache: true, customSymptoms: ['dizzy'] },
    emotional: { mood: 'calm', notes: 'ok' },
    lifestyle: { sleep: 7.5 },
  });
  assert.equal(created.status, 201);
  const id = created.body.data.log._id;
  assert.equal((await client.post('/symptoms', {})).status, 409);
  const cleared = await client.patch(`/symptoms/${id}`, {
    physical: { cramps: null, headache: null, customSymptoms: null }, emotional: { mood: null }, lifestyle: { sleep: null },
  });
  assert.equal(cleared.status, 200, JSON.stringify(cleared.body));
  const { log } = cleared.body.data;
  assert.deepEqual(
    [log.physical.cramps, log.physical.headache, log.physical.customSymptoms, log.emotional.mood, log.emotional.notes, log.lifestyle.sleep],
    [null, null, [], null, 'ok', null],
  );
  assert.equal((await client.patch(`/symptoms/${id}`, { physical: { cramps: 9 } })).status, 400);
  assert.equal((await client.delete(`/symptoms/${id}`)).status, 200);
});

test('a symptom log can be created with no body', async () => {
  const client = await newUser();
  assert.equal((await client.post('/symptoms')).status, 201);
});

// ── Local dates ──────────────────────────────────────────────────

test("'today' follows the user's time zone", async () => {
  // UTC+14 and UTC-11 are always on different calendar dates.
  const localDay = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
  for (const timeZone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    const client = await newUser({ timeZone });
    const today = localDay(timeZone);
    const onboarded = await client.post('/users/me/onboarding', { lastPeriodDate: today, ageConfirmed: true });
    assert.equal(onboarded.status, 200, JSON.stringify(onboarded.body));
    const cycle = await client.post('/cycles', { startDate: today });
    assert.equal(cycle.status, 201, JSON.stringify(cycle.body));
    assert.equal((await predictions(client)).currentCycleDay, 1);
    assert.equal(day((await client.post('/symptoms', {})).body.data.log.date), today);
    assert.equal(day((await client.get('/symptoms/today')).body.data.log.date), today);
  }
});

test('future dates and unknown time zones are handled', async () => {
  const client = await newUser({ timeZone: 'Not/AZone' });
  assert.equal((await client.post('/cycles', { startDate: isoDay(2) })).status, 400);
  assert.equal((await client.post('/cycles', { startDate: isoDay(-9) })).status, 400);
  assert.equal((await client.post('/cycles', { startDate: isoDay(0) })).status, 201);
});
