import assert from 'node:assert/strict';
import test from 'node:test';
import { cyclePattern, cycleTimeline, dateRangeError } from '../src/lib/cycle.js';
import { describeLog, readSymptoms, wellbeing } from '../src/lib/symptoms.js';

const form = (values) => new Map(Object.entries(values));

test('the timeline places each part of a 28-day cycle', () => {
  const timeline = cycleTimeline({
    nextPeriodDate: '2027-01-22T00:00:00.000Z', averageCycleLength: 28, currentCycleDay: 3,
    ovulationDate: '2027-01-08T00:00:00.000Z', fertileWindowStart: '2027-01-03T00:00:00.000Z', fertileWindowEnd: '2027-01-09T00:00:00.000Z',
  }, 5, 'en-US');
  assert.equal(timeline.range, 'Dec 25 – Jan 21');
  assert.deepEqual(timeline.period, { from: 0, to: 5 / 28 });
  assert.equal(timeline.fertile.from, 9 / 28);
  assert.equal(timeline.ovulation.from, 14 / 28);
  assert.equal(timeline.today, 2.5 / 28);
  assert.equal(cycleTimeline({ nextPeriodDate: null }, 5), null);
});

test('the cycle pattern waits for the server to judge it', () => {
  assert.equal(cyclePattern([{ isRegular: null }]), 'Not enough data yet');
  assert.equal(cyclePattern([{ isRegular: null }, { isRegular: true }]), 'Regular');
  assert.equal(cyclePattern([{ isRegular: false }, { isRegular: true }]), 'Varies');
});

test('dates outside the allowed range are explained', () => {
  assert.equal(dateRangeError('2026-12-20', '2026-12-20', '2026-12-27'), null);
  assert.match(dateRangeError('2026-12-19', '2026-12-20', '2026-12-27'), /Choose a date from/);
  assert.equal(dateRangeError('', '2026-12-20', '2026-12-27'), 'Choose a date.');
});

test('symptom answers keep zero, clear blanks and reject wrong numbers', () => {
  const { data, errors } = readSymptoms(form({ 'physical.cramps': '0', 'emotional.mood': '', 'physical.headache': 'yes', 'lifestyle.sleep': '7.5' }), true);
  assert.deepEqual(errors, {});
  assert.equal(data.physical.cramps, 0);
  assert.equal(data.physical.headache, true);
  assert.equal(data.physical.nausea, null);
  assert.equal(data.emotional.mood, null);
  assert.equal(data.lifestyle.sleep, 7.5);
  assert.deepEqual(Object.keys(readSymptoms(form({ 'lifestyle.sleep': '25', 'lifestyle.waterIntake': '1.5' }), true).errors), ['lifestyle.sleep', 'lifestyle.waterIntake']);
  assert.ok(readSymptoms(form({}), true).errors['emotional.mood']);
  assert.deepEqual(readSymptoms(form({}), false).errors, {});
});

test('dashboard tiles and history describe a saved log', () => {
  const log = { physical: { cramps: 0, headache: true, nausea: false }, emotional: { mood: 'calm', energyLevel: 3 }, lifestyle: { sleep: 7 } };
  assert.deepEqual(wellbeing(log).map(({ value }) => value), ['7 h', '3 of 5', 'Calm', 'None']);
  assert.deepEqual(wellbeing(null).map(({ value }) => value), Array(4).fill('Not logged'));
  assert.equal(describeLog(log), 'Calm · No cramps · Energy 3 of 5 · Headache · Sleep 7 h');
});
