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

const logPeriod = async (client, start, end) =>
  (await client.post('/cycles', { startDate: isoDay(start), endDate: isoDay(end) })).body.data.cycle;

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
  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(-184) })).status, 400);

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

test('each user has their own avatar, and it is still there after signing in again', async () => {
  const client = await newUser();
  const other = await newUser();
  const read = async (someone) => (await someone.get('/users/me')).body.data.user;
  const avatarId = async (someone) => (await read(someone)).avatarId;
  const { default: User } = await import('../../src/models/User.js');
  // An account from before these avatars, with the picture setting they replaced
  await User.collection.updateOne({ _id: new User.base.Types.ObjectId(client.userId) },
    { $unset: { avatarId: 1 }, $set: { mascot: { name: 'cat-reader', background: 'sky' } } });
  assert.equal(await avatarId(client), 'high-bun');
  assert.equal('mascot' in await read(client), false);

  const saved = await client.patch('/users/me', { avatarId: 'silver-bob' });
  assert.deepEqual([saved.status, saved.body.data.user.avatarId], [200, 'silver-bob'], JSON.stringify(saved.body));
  assert.deepEqual([await avatarId(client), await avatarId(other)], ['silver-bob', 'high-bun']);
  for (const wrong of ['nobody', '', null, ['reader'], { id: 'reader' }, '../reader']) {
    assert.equal((await client.patch('/users/me', { avatarId: wrong })).status, 400, JSON.stringify(wrong));
  }
  assert.equal(await avatarId(client), 'silver-bob');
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

test('an older period needs its last day, and can fill a gap', async () => {
  const client = await newUser();
  const log = (start, end) => client.post('/cycles', { startDate: isoDay(start), ...(end !== undefined && { endDate: isoDay(end) }) });
  assert.equal((await log(-184, -180)).status, 400);
  assert.equal((await log(-11)).status, 400);
  assert.equal((await log(-183, -179)).status, 201); // 6 months
  assert.equal((await log(-90, -86)).status, 201);
  assert.equal((await log(-34, -30)).status, 201);
  assert.equal((await log(-2)).status, 201); // still going

  // The gaps of 93 and 56 days are not averaged, so only the 32 days before the active one are
  assert.equal((await predictions(client)).averageCycleLength, 32);
  const filled = await log(-62, -58);
  assert.equal(filled.status, 201);
  assert.equal(filled.body.data.cycle.periodLength, 5);
  assert.deepEqual((await client.get('/cycles')).body.data.items.map((item) => item.cycleLength), [32, 28, 28, 93, null]);

  assert.equal((await log(-60, -56)).status, 409);
  assert.equal((await log(-4, -1)).status, 409); // overlaps the active one
  assert.equal((await log(-50)).status, 400);
  assert.equal((await client.get('/cycles/active')).body.data.cycle.startDate.slice(0, 10), isoDay(-2));
  assert.equal(day((await client.get('/users/me')).body.data.user.profile.lastPeriodDate), isoDay(-2));
});

test('a skipped month does not change the average or the pattern', async () => {
  const client = await newUser();
  await client.patch('/users/me', { cycleLength: 26 });
  for (const start of [-88, -28]) {
    await client.post('/cycles', { startDate: isoDay(start), endDate: isoDay(start + 4) });
  }
  const [latest] = (await client.get('/cycles')).body.data.items;
  assert.deepEqual([latest.cycleLength, latest.isRegular], [60, null]);
  assert.equal((await predictions(client)).averageCycleLength, 26); // falls back to the profile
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
  await addCycle(client, 0, 4);
  for (let offset = 0; offset < 28; offset += 1) {
    const p = await getPredictions(client.userId, { today: new Date(isoDay(offset)) });
    assert.equal(p.currentPhase, expected(offset), `day offset ${offset}`);
  }
});

test('a period that is still going, or ended early, decides the phase', async () => {
  const { getPredictions } = await import('../../src/services/period.service.js');
  const phase = async (client, offset) => (await getPredictions(client.userId, { today: new Date(isoDay(offset)) })).currentPhase;
  const long = await newUser();
  await addCycle(long, 0, null);
  assert.deepEqual([await phase(long, 7), await phase(long, 10), await phase(long, 11)], ['menstrual', 'menstrual', 'follicular']);
  const short = await newUser();
  await addCycle(short, 0, 2);
  assert.deepEqual([await phase(short, 2), await phase(short, 3)], ['menstrual', 'follicular']);
});

test('the period length is averaged from logged periods, like the cycle length', async () => {
  const client = await newUser();
  assert.equal((await predictions(client)).averagePeriodLength, 5);
  for (const [start, end] of [[-60, -53], [-30, -23]]) await client.post('/cycles', { startDate: isoDay(start), endDate: isoDay(end) });
  assert.equal((await predictions(client)).averagePeriodLength, 8);
});

test('the same period saved several times at once is stored once', async () => {
  const client = await newUser();
  const save = () => client.post('/cycles', { startDate: isoDay(-20), endDate: isoDay(-16) });
  const statuses = (await Promise.all([save(), save(), save(), save()])).map(({ status }) => status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409]);
  assert.equal((await client.get('/cycles')).body.data.items.length, 1);
  assert.equal((await client.post('/cycles')).status, 201); // a refused save doesn't block later ones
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

test('a logged period can be corrected, and everything that depends on it follows', async () => {
  const client = await newUser();
  await addCycle(client, -65, -61);
  await addCycle(client, -37, -33);
  const last = await addCycle(client, -6, -2);
  await client.post(`/cycles/${last._id}/flow`, { date: isoDay(-6), intensity: 'heavy' });
  await client.post(`/cycles/${last._id}/flow`, { date: isoDay(-4), intensity: 'light' });

  const fixed = await client.patch(`/cycles/${last._id}`, { startDate: isoDay(-5), endDate: isoDay(-1) });
  assert.equal(fixed.status, 200);
  const { cycle } = fixed.body.data;
  assert.deepEqual([day(cycle.startDate), day(cycle.endDate), cycle.periodLength, cycle.cycleLength, cycle.isRegular],
    [isoDay(-5), isoDay(-1), 5, 32, true]);
  assert.deepEqual(cycle.flow.map((entry) => entry.intensity), ['light']); // day -6 is outside the new dates
  assert.equal(day((await client.get('/users/me')).body.data.user.profile.lastPeriodDate), isoDay(-5));

  // Moving the middle period changes the length of the one after it
  const middle = (await client.get('/cycles')).body.data.items[1];
  await client.patch(`/cycles/${middle._id}`, { startDate: isoDay(-35) });
  assert.deepEqual((await client.get('/cycles')).body.data.items.map((item) => item.cycleLength), [30, 30, null]);
  assert.equal((await predictions(client)).averageCycleLength, 30);
});

test('a period keeps the time it started, and older ones without a time still work', async () => {
  const client = await newUser();
  const saved = async (id) => (await client.get(`/cycles/${id}`)).body.data.cycle;
  const past = (await client.post('/cycles', { startDate: isoDay(-40), endDate: isoDay(-36), time: '21:05' })).body.data.cycle;
  assert.deepEqual([past.time, past.startDate.slice(0, 10)], ['21:05', isoDay(-40)]);

  // Changing something else keeps the time, and the time can be changed alone
  await client.patch(`/cycles/${past._id}`, { startDate: isoDay(-41), endDate: isoDay(-37) });
  await client.patch(`/cycles/${past._id}`, { notes: 'Fine' });
  assert.equal((await saved(past._id)).time, '21:05');
  assert.equal((await client.patch(`/cycles/${past._id}`, { time: '06:30' })).status, 200);
  const changed = await saved(past._id);
  assert.deepEqual([changed.time, changed.startDate.slice(0, 10), changed.notes], ['06:30', isoDay(-41), 'Fine']);

  // Saved before times existed
  const old = await addCycle(client, -80, -76);
  await CycleLog.collection.updateOne({ _id: old._id }, { $unset: { time: 1 } });
  assert.equal((await client.patch(`/cycles/${old._id}`, { endDate: isoDay(-75) })).status, 200);
  assert.equal((await saved(old._id)).time ?? null, null);

  const unknown = await client.post('/cycles', { startDate: isoDay(-20), endDate: isoDay(-17) });
  assert.equal(unknown.body.data.cycle.time, null);
  const now = await client.post('/cycles', {});
  assert.match(now.body.data.cycle.time, /^\d\d:\d\d$/);
  for (const time of ['9:00', '25:00', '', null, 900, ['09:00']]) {
    assert.equal((await client.patch(`/cycles/${past._id}`, { time })).status, 400, JSON.stringify(time));
  }
});

test('a period cannot start at a time that has not happened yet', async () => {
  const client = await newUser();
  const { nowIn } = await import('../../src/utils/dateHelpers.js');
  // A zone where it is not the last minute of the day, so that a later time exists
  client.timeZone = ['UTC', 'Asia/Kolkata'].find((zone) => nowIn(zone).time < '23:50');
  const today = nowIn(client.timeZone).today.toISOString().slice(0, 10);
  assert.equal((await client.post('/cycles', { startDate: today, time: '23:59' })).status, 400);
  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  const { cycle } = (await client.post('/cycles', { startDate: yesterday, time: '23:59' })).body.data;
  assert.equal(cycle.time, '23:59');
  assert.equal((await client.patch(`/cycles/${cycle._id}`, { startDate: today })).status, 400); // the same time today is later than now
});

test('a correction cannot be in the future, too long, too far or overlapping', async () => {
  const client = await newUser();
  await addCycle(client, -34, -30);
  const { _id } = await addCycle(client, -6, -2);
  const change = async (body) => (await client.patch(`/cycles/${_id}`, body)).status;
  assert.equal(await change({ endDate: isoDay(2) }), 400);
  assert.equal(await change({ startDate: isoDay(2) }), 400);
  assert.equal(await change({ startDate: isoDay(-1) }), 400); // after the end date
  assert.equal(await change({ startDate: isoDay(-20) }), 400); // longer than a period
  assert.equal(await change({ startDate: isoDay(-40), endDate: isoDay(-36) }), 400);
  assert.equal(await change({ startDate: isoDay(-31), endDate: isoDay(-28) }), 409);
  const { cycle } = (await client.get(`/cycles/${_id}`)).body.data;
  assert.deepEqual([day(cycle.startDate), day(cycle.endDate)], [isoDay(-6), isoDay(-2)]);
});

test('an active period can be moved, and stays active', async () => {
  const client = await newUser();
  const { _id } = (await client.post('/cycles')).body.data.cycle;
  const moved = (await client.patch(`/cycles/${_id}`, { startDate: isoDay(-2) })).body.data.cycle;
  assert.deepEqual([day(moved.startDate), moved.endDate], [isoDay(-2), null]);
  assert.equal((await client.get('/cycles/active')).body.data.cycle._id, _id);
});

test('deleting a period updates the estimate and keeps the symptom log', async () => {
  const client = await newUser();
  await addCycle(client, -30, -26);
  const wrong = (await client.post('/cycles')).body.data.cycle;
  assert.equal((await client.post('/symptoms', { emotional: { mood: 'calm' } })).body.data.log.cycleLogId, wrong._id);

  assert.equal((await client.delete(`/cycles/${wrong._id}`)).status, 200);
  assert.equal((await client.get(`/cycles/${wrong._id}`)).status, 404);
  assert.equal((await predictions(client)).currentCycleDay, 31);
  const [log] = (await client.get('/symptoms')).body.data.items;
  assert.deepEqual([log.emotional.mood, log.cycleLogId], ['calm', null]);

  const [first] = (await client.get('/cycles')).body.data.items;
  await client.delete(`/cycles/${first._id}`);
  assert.equal((await predictions(client)).nextPeriodDate, null);
});

test('a newer last period date from sign-up is kept when older periods are added or deleted', async () => {
  const client = await newUser();
  await client.post('/users/me/onboarding', { lastPeriodDate: isoDay(-5), ageConfirmed: true });
  const estimate = async () => { const p = await predictions(client); return [p.currentCycleDay, day(p.nextPeriodDate ?? '')]; };
  const signUp = await estimate();
  assert.deepEqual(signUp, [6, isoDay(23)]);

  const older = await logPeriod(client, -38, -34);
  assert.deepEqual(await estimate(), signUp);
  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(-6) })).status, 200); // still the user's own date
  assert.deepEqual(await estimate(), [7, isoDay(22)]);

  const same = await logPeriod(client, -8, -4); // the same period with better dates
  assert.deepEqual(await estimate(), [9, isoDay(22)]); // 30 days between the two logged periods
  assert.equal((await client.patch('/users/me', { lastPeriodDate: isoDay(-5) })).status, 409);

  await client.delete(`/cycles/${same._id}`);
  await client.delete(`/cycles/${older._id}`);
  assert.deepEqual(await estimate(), [7, isoDay(22)]);
});

test('your own lengths replace the logged average only when you choose them', async () => {
  const client = await newUser();
  for (const start of [-63, -34, -5]) await logPeriod(client, start, start + 3);
  const lengths = async () => { const p = await predictions(client); return [p.averageCycleLength, p.averagePeriodLength]; };
  assert.deepEqual(await lengths(), [29, 4]);
  await client.patch('/users/me', { cycleLength: 35, periodLength: 8, useOwnLengths: true });
  assert.deepEqual(await lengths(), [35, 8]);
  const p = await predictions(client);
  assert.deepEqual([p.loggedCycleLength, p.loggedPeriodLength, day(p.nextPeriodDate)], [29, 4, isoDay(30)]);
  await client.patch('/users/me', { useOwnLengths: false });
  assert.deepEqual(await lengths(), [29, 4]);
  assert.equal((await client.patch('/users/me', { useOwnLengths: 'maybe' })).status, 400);
});

test("users cannot see or change each other's cycles", async () => {
  const owner = await newUser();
  const other = await newUser();
  const { _id } = (await owner.post('/cycles')).body.data.cycle;
  assert.equal((await other.get(`/cycles/${_id}`)).status, 403);
  assert.equal((await other.patch(`/cycles/${_id}`, { notes: 'x' })).status, 403);
  assert.equal((await other.patch(`/cycles/${_id}`, { startDate: isoDay(-1) })).status, 403);
  assert.equal((await other.delete(`/cycles/${_id}`)).status, 403);
  assert.equal((await owner.get(`/cycles/${_id}`)).status, 200);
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

test('a day can hold several logs, newest first, each with its time', async () => {
  const client = await newUser({ timeZone: 'Pacific/Kiritimati' });
  const clock = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Pacific/Kiritimati', hour: '2-digit', minute: '2-digit' }).format(new Date());
  const before = clock();
  const now = (await client.post('/symptoms', { physical: { headache: true } })).body.data.log;
  assert.ok([before, clock()].includes(now.time), now.time);
  const early = (await client.post('/symptoms', { time: '00:00', physical: { cramps: 2 } })).body.data.log;
  assert.equal(early.date, now.date);
  const { items, pagination } = (await client.get('/symptoms')).body.data;
  assert.equal(pagination.totalItems, 2);
  if (now.time !== '00:00') assert.deepEqual(items.map(({ time }) => time), [now.time, '00:00']);

  for (const time of ['24:00', '9:00', '', null, 900]) {
    assert.equal((await client.post('/symptoms', { time })).status, 400, `time ${time}`);
  }
  if (now.time < '23:55') {
    assert.equal((await client.post('/symptoms', { time: '23:59' })).status, 400);
    assert.equal((await client.patch(`/symptoms/${early._id}`, { time: '23:59' })).status, 400);
  }
  const { default: SymptomLog } = await import('../../src/models/SymptomLog.js');
  const old = await SymptomLog.create({ userId: client.userId, date: isoDay(-3), physical: { nausea: true } });
  const changed = await client.patch(`/symptoms/${old._id}`, { time: '23:59' }); // any time is fine on a past day
  assert.deepEqual([changed.status, changed.body.data.log.time, changed.body.data.log.physical.nausea], [200, '23:59', true]);
});

test('past symptoms can be logged up to 6 months back, and belong to that day', async () => {
  const client = await newUser();
  const period = await logPeriod(client, -40, -36);
  const add = (body) => client.post('/symptoms', { physical: { cramps: 3 }, ...body });
  const past = await add({ date: isoDay(-38), time: '23:59' });
  assert.equal(past.status, 201, JSON.stringify(past.body));
  const { log } = past.body.data;
  assert.deepEqual([day(log.date), log.time, log.cycleLogId], [isoDay(-38), '23:59', period._id]);
  assert.equal((await add({ date: isoDay(-183) })).status, 201);
  for (const date of [isoDay(-184), isoDay(2), 'yesterday', '', null]) assert.equal((await add({ date })).status, 400, `date ${date}`);

  const moved = await client.patch(`/symptoms/${log._id}`, { date: isoDay(-30) });
  assert.deepEqual([moved.status, day(moved.body.data.log.date), moved.body.data.log.cycleLogId], [200, isoDay(-30), null]);
  assert.equal((await client.get('/symptoms')).body.data.items.length, 2);
});

test('the old one-log-per-day rule can be removed without losing logs', async () => {
  const { default: SymptomLog } = await import('../../src/models/SymptomLog.js');
  const { removeOneLogPerDayRule } = await import('../../scripts/allow-several-logs.js');
  await SymptomLog.collection.deleteMany({}); // other tests added several logs a day
  await SymptomLog.collection.createIndex({ userId: 1, date: 1 }, { unique: true });
  const client = await newUser();
  assert.equal((await client.post('/symptoms', { physical: { cramps: 1 } })).status, 201);
  assert.equal((await client.post('/symptoms', { physical: { cramps: 1 } })).status, 409);
  assert.match(await removeOneLogPerDayRule(false), /still there/);
  assert.match(await removeOneLogPerDayRule(true), /1 before, 1 after/);
  assert.equal((await client.post('/symptoms', { physical: { cramps: 1 } })).status, 201);
  assert.match(await removeOneLogPerDayRule(true), /Nothing to do/);
});

test('an entry needs at least one answer, also after an edit', async () => {
  const client = await newUser();
  for (const body of [undefined, { date: isoDay() }, { physical: { cramps: null, customSymptoms: ['', ' '] }, emotional: { notes: ' ' } }]) {
    assert.equal((await client.post('/symptoms', body)).status, 400);
  }
  const { _id } = (await client.post('/symptoms', { physical: { cramps: 0 } })).body.data.log;
  assert.equal((await client.patch(`/symptoms/${_id}`, { physical: { cramps: null } })).status, 400);
  assert.equal((await client.patch(`/symptoms/${_id}`, { physical: { cramps: null }, lifestyle: { sleep: 7 } })).status, 200);
  assert.equal((await client.patch(`/symptoms/${_id}`, { time: '00:00' })).status, 200);
});

// ── Unusual cycles ───────────────────────────────────────────────

const withPeriods = async (starts, length = 5) => {
  const client = await newUser();
  for (const start of starts) assert.equal((await logPeriod(client, start, start + length - 1)).periodLength, length);
  return client;
};

test('cycles far outside the usual range are used when they are steady', async () => {
  const long = await predictions(await withPeriods([-110, -60, -10]));
  assert.deepEqual([long.averageCycleLength, day(long.nextPeriodDate), long.isLate, long.uncountedCycles], [50, isoDay(40), false, []]);
  const short = await predictions(await withPeriods([-58, -40, -22, -4]));
  assert.deepEqual([short.averageCycleLength, day(short.nextPeriodDate), day(short.fertileWindowStart)], [18, isoDay(14), isoDay(-4)]);
});

test('one forgotten period is left out of the average', async () => {
  const client = await withPeriods([-90, -69, -48, -6]);
  const p = await predictions(client);
  assert.deepEqual([p.averageCycleLength, day(p.nextPeriodDate), p.isRegular], [21, isoDay(15), true]);
  assert.deepEqual(p.uncountedCycles, [(await client.get('/cycles')).body.data.items[0]._id]);
});

test('cycles that vary get a range, unless the user chose their own length', async () => {
  const client = await withPeriods([-150, -127, -91, -64, -40, -9]); // 23, 36, 27, 24, 31
  const p = await predictions(client);
  assert.deepEqual([p.isRegular, day(p.nextPeriodEarliest), day(p.nextPeriodLatest)], [false, isoDay(14), isoDay(27)]);
  await client.patch('/users/me', { cycleLength: 28, periodLength: 5, useOwnLengths: true });
  assert.equal((await predictions(client)).nextPeriodEarliest, null);
});

test('stored phases belong to the cycle that starts with that period', async () => {
  const client = await withPeriods([-75, -47, -12]); // 28, then 35
  const middle = (await client.get('/cycles')).body.data.items[1];
  assert.equal(day(middle.phases.ovulation.start), isoDay(-26)); // 14 days before the next period
});

test('this period keeps its own length, and an unfinished one asks for its end', async () => {
  const early = await withPeriods([-64, -36], 7);
  await logPeriod(early, -8, -6);
  const p = await predictions(early);
  assert.deepEqual([p.averagePeriodLength, p.currentPeriodLength, p.needsEndDate], [6, 3, false]);
  const open = await newUser();
  const cycle = await addCycle(open, -10, null);
  assert.equal((await predictions(open)).needsEndDate, false);
  await CycleLog.updateOne({ _id: cycle._id }, { startDate: isoDay(-11) });
  assert.equal((await predictions(open)).needsEndDate, true);
});

test('Settings accepts every length that can be logged', async () => {
  const client = await newUser();
  for (const [cycleLength, periodLength, status] of [[15, 1, 200], [90, 11, 200], [14, 5, 400], [91, 5, 400], [28, 12, 400], [28, 0, 400]]) {
    assert.equal((await client.patch('/users/me', { cycleLength, periodLength })).status, status, `${cycleLength}/${periodLength}`);
  }
});

test('a day that is not on the calendar is refused', async () => {
  const client = await newUser();
  const year = new Date().getUTCFullYear();
  for (const startDate of [`${year}-02-30`, `${year}-11-31`, `${year - 1}-11-31`]) {
    const { status, body } = await client.post('/cycles', { startDate });
    assert.equal(status, 400);
    assert.match(body.errors[0].message, /valid ISO 8601/);
  }
});

test('a period logged east of the date line is on day 1 when viewed west of it', async () => {
  const { getPredictions } = await import('../../src/services/period.service.js');
  const client = await newUser();
  await addCycle(client, 0, null);
  const p = await getPredictions(client.userId, { today: new Date(isoDay(-1)) });
  assert.deepEqual([p.currentCycleDay, p.daysUntilNextPeriod, p.currentPhase], [1, 28, 'menstrual']);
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
    assert.equal(day((await client.post('/symptoms', { physical: { cramps: 1 } })).body.data.log.date), today);
  }
});

test('future dates and unknown time zones are handled', async () => {
  const client = await newUser({ timeZone: 'Not/AZone' });
  assert.equal((await client.post('/cycles', { startDate: isoDay(2) })).status, 400);
  assert.equal((await client.post('/cycles', { startDate: isoDay(-184) })).status, 400);
  assert.equal((await client.post('/cycles', { startDate: isoDay(0) })).status, 201);
});
