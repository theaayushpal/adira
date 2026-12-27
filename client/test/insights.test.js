import assert from 'node:assert/strict';
import test from 'node:test';
import { cycleInsights, logDays, logsInRange, symptomBars, wellbeingFacts } from '../src/lib/insights.js';

const cycle = (startDate, cycleLength, periodLength = 5) => ({
  _id: startDate, startDate: `${startDate}T00:00:00.000Z`, endDate: '2026-12-31T00:00:00.000Z', cycleLength, periodLength,
});
const log = (date, physical = {}, emotional = {}, lifestyle = {}) => ({ date: `${date}T00:00:00.000Z`, physical, emotional, lifestyle });

test('cycle lengths are oldest first, and a skipped month is shown but not averaged', () => {
  const { missing, cycles, periods } = cycleInsights([
    { ...cycle('2026-07-01', 30), endDate: null }, // still going
    cycle('2026-06-01', 60, 4), cycle('2026-04-02', 30, 6), cycle('2026-03-03', 28), cycle('2026-02-03', null),
  ], { loggedCycleLength: 29, uncountedCycles: ['2026-06-01'] }, 'en-GB');
  assert.equal(missing, 0);
  assert.equal(cycles.average, 29); // the server's, so it matches the dashboard
  assert.deepEqual(cycles.bars.map(({ label, value, note }) => [label, value, note]),
    [['From 3 Feb', 28, null], ['From 3 Mar', 30, null], ['From 2 Apr', 60, 'not counted'], ['From 1 Jun', 30, null]]);
  assert.equal(periods.average, 5);
  assert.deepEqual(periods.bars.map(({ value }) => value), [5, 5, 6, 4]);
});

test('too few periods says how many are missing', () => {
  assert.equal(cycleInsights([]).missing, 3);
  assert.equal(cycleInsights([cycle('2026-02-03', null)]).missing, 2);
  assert.equal(cycleInsights([cycle('2026-06-01', 60), cycle('2026-04-02', null)]).cycles.average, null);
});

test('only answered days inside the range count, today included', () => {
  const now = new Date(2026, 5, 30, 12);
  const logs = [log('2026-06-30', { cramps: 0 }), log('2026-06-15'), log('2026-06-01', { headache: true }), log('2026-05-31', { headache: true })];
  assert.deepEqual(logsInRange(logs, 30, now).map(({ date }) => date.slice(0, 10)), ['2026-06-30', '2026-06-01']);
});

test('symptoms are counted per logged day, most common first', () => {
  const logs = [log('a', { cramps: 0, headache: true }), log('b', { cramps: 3, headache: true }), log('c', { fatigue: null })];
  assert.deepEqual(symptomBars(logDays(logs)).map(({ label, text }) => [label, text]), [['Headache', '2 of 3 days'], ['Cramps', '1 of 3 days']]);
  assert.deepEqual(symptomBars([[log('a')]]), []);
});

test('mood, energy and sleep use only the days they were answered', () => {
  const values = (logs) => wellbeingFacts(logDays(logs)).map(({ value, note }) => [value, note]);
  assert.deepEqual(values([
    log('a', {}, { mood: 'calm', energyLevel: 3 }, { sleep: 7 }), log('b', {}, { mood: 'calm', energyLevel: 4 }, { sleep: 7.5 }), log('c', {}, { mood: 'low' }),
  ]), [['Calm', 'from 3 days'], ['3.5 of 5', 'from 2 days'], ['7.3 hours', 'from 2 days']]);
  assert.equal(values(['calm', 'low'].map((mood, day) => log(`${day}`, {}, { mood })))[0][0], 'Calm and Low');
  assert.equal(values(['calm', 'low', 'sad'].map((mood, day) => log(`${day}`, {}, { mood })))[0][0], 'Varies');
  assert.deepEqual(values([log('a')])[2], ['Not logged', null]);
});

test('several logs on one day count as one day', () => {
  const logged = logDays([
    log('a', { headache: true }, { mood: 'calm', energyLevel: 1 }, { sleep: 8 }), log('a', { headache: true }, { mood: 'calm', energyLevel: 5 }),
    log('b', {}, { mood: 'low', energyLevel: 4 }, { sleep: 6 }),
  ]);
  assert.equal(logged.length, 2);
  assert.equal(symptomBars(logged)[0].text, '1 of 2 days');
  assert.deepEqual(wellbeingFacts(logged).map(({ value, note }) => [value, note]),
    [['Calm and Low', 'from 2 days'], ['3.5 of 5', 'from 2 days'], ['7 hours', 'from 2 days']]);
});
