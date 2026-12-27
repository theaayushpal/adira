import assert from 'node:assert/strict';
import test from 'node:test';
import { cyclePattern, cycleTimeline, dateRangeError } from '../src/lib/cycle.js';
import { entryDate, formatTime, fromTwelveHour, logTags, logTime, longDate, readSymptoms, timeError, toTwelveHour } from '../src/lib/symptoms.js';

const form = (values) => new Map(Object.entries(values));

test('the timeline places each part of a 28-day cycle', () => {
  const predictions = {
    nextPeriodDate: '2027-01-22T00:00:00.000Z', averageCycleLength: 28, averagePeriodLength: 5, currentCycleDay: 3,
    ovulationDate: '2027-01-08T00:00:00.000Z', fertileWindowStart: '2027-01-03T00:00:00.000Z', fertileWindowEnd: '2027-01-09T00:00:00.000Z',
  };
  const timeline = cycleTimeline(predictions, 'en-US');
  assert.equal(timeline.range, 'Dec 25 – Jan 21');
  assert.deepEqual(timeline.period, { from: 0, to: 5 / 28 });
  assert.equal(timeline.fertile.from, 9 / 28);
  assert.equal(timeline.ovulation.from, 14 / 28);
  assert.equal(timeline.today, 2.5 / 28);
  assert.equal(cycleTimeline({ nextPeriodDate: null }), null);
  assert.equal(cycleTimeline({ ...predictions, currentPhase: 'menstrual', currentCycleDay: 8 }).period.to, 8 / 28); // longer than usual
  assert.equal(cycleTimeline({ ...predictions, currentCycleDay: 29 }).today, 1); // due today
  const late = cycleTimeline({ ...predictions, currentCycleDay: 56, isLate: true }, 'en-US'); // the bar reaches today
  assert.deepEqual([late.range, late.today, late.period.to], ['Dec 25 – Feb 18', 55.5 / 56, 5 / 56]);
});

test('the cycle pattern waits for the server to judge it', () => {
  assert.equal(cyclePattern(null), 'Not enough data yet');
  assert.equal(cyclePattern({ isRegular: null }), 'Not enough data yet');
  assert.equal(cyclePattern({ isRegular: true }), 'Regular');
  assert.equal(cyclePattern({ isRegular: false }), 'Varies');
});

test('dates outside the allowed range are explained', () => {
  assert.equal(dateRangeError('2026-12-20', '2026-12-20', '2026-12-27'), null);
  assert.match(dateRangeError('2026-12-19', '2026-12-20', '2026-12-27'), /Choose a date from/);
  assert.equal(dateRangeError('', '2026-12-20', '2026-12-27'), 'Choose a date.');
});

test('symptom answers keep zero, clear blanks and reject wrong numbers', () => {
  const { data, errors } = readSymptoms(form({ 'physical.cramps': '0', 'emotional.mood': '', 'physical.headache': 'yes', 'lifestyle.sleep': '7.5' }));
  assert.deepEqual(errors, {});
  assert.equal(data.physical.cramps, 0);
  assert.equal(data.physical.headache, true);
  assert.equal(data.physical.nausea, null);
  assert.equal(data.emotional.mood, null);
  assert.equal(data.lifestyle.sleep, 7.5);
  assert.deepEqual(Object.keys(readSymptoms(form({ 'lifestyle.sleep': '25', 'lifestyle.waterIntake': '1.5' })).errors), ['lifestyle.sleep', 'lifestyle.waterIntake']);
  assert.ok(readSymptoms(form({})).errors.symptoms);
});

test('the history describes a saved log', () => {
  const log = { physical: { cramps: 0, headache: true, nausea: false }, emotional: { mood: 'calm', energyLevel: 3 }, lifestyle: { sleep: 7 } };
  assert.deepEqual(logTags(log), ['Calm', 'No cramps', 'Energy 3/5', 'Headache', 'Sleep 7 h']);
  assert.deepEqual(logTags({}), []);
  assert.equal(entryDate('2026-12-27', '2026-12-27', 'en-US'), 'Today, Dec 27, 2026');
  assert.equal(entryDate('2026-12-26', '2026-12-27', 'en-US'), 'Sat, Dec 26, 2026');
});

test('times are shown, and cannot be later than now on the same day', () => {
  const now = new Date(2026, 11, 27, 9, 5);
  assert.equal(formatTime('18:40', 'en-GB'), '18:40');
  assert.match(formatTime('18:40', 'en-US'), /^6:40.PM$/);
  assert.match(longDate('2026-12-27', 'en-GB'), /^Sunday,? 27 December 2026$/);
  assert.equal(logTime({ time: '07:30', createdAt: now.toISOString() }), '07:30');
  assert.equal(logTime({ createdAt: now.toISOString() }), '09:05'); // saved before times could be chosen
  assert.equal(timeError('09:05', true, now), null);
  assert.match(timeError('09:06', true, now), /hasn’t happened/);
  assert.equal(timeError('23:00', false, now), null);
  assert.equal(timeError('', false, now), 'Choose a time.');
});

test('times change between the 12-hour and 24-hour clock', () => {
  for (const [time, hour, half] of [['00:05', 12, 'AM'], ['06:40', 6, 'AM'], ['12:00', 12, 'PM'], ['23:59', 11, 'PM']]) {
    const parts = toTwelveHour(time);
    assert.deepEqual([parts.hour, parts.half], [hour, half]);
    assert.equal(fromTwelveHour(parts), time);
  }
});
