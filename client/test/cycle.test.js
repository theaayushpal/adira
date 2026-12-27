import assert from 'node:assert/strict';
import test from 'node:test';
import { changedCycleDetails, cycleDetailErrors, describeCycle, reminderText, usedLengths } from '../src/lib/cycle.js';

const predictions = {
  nextPeriodDate: '2026-03-20T00:00:00.000Z', daysUntilNextPeriod: 3, isLate: false, daysLate: 0,
  fertileWindowStart: '2026-03-01T00:00:00.000Z', fertileWindowEnd: '2026-03-07T00:00:00.000Z',
  currentPhase: 'luteal', currentCycleDay: 26, averageCycleLength: 28, basedOnCycles: 0,
};

test('no date to count from gives no cycle', () => {
  assert.equal(describeCycle({ nextPeriodDate: null }), null);
  assert.equal(describeCycle(undefined), null);
});

test('a normal cycle shows the phase, next period and where the estimate comes from', () => {
  const cycle = describeCycle(predictions, 'en-GB');
  assert.equal(cycle.title, 'Luteal phase');
  assert.deepEqual(cycle.facts[0], { icon: 'calendar', label: 'Next expected period', value: '20 Mar 2026', note: 'in 3 days' });
  assert.match(cycle.source, /details you entered/);
  assert.match(describeCycle({ ...predictions, basedOnCycles: 2 }).source, /logged/);
});

test('the day a period is due is not counted past the cycle length', () => {
  const bleeding = { ...predictions, currentPhase: 'menstrual', currentCycleDay: 4, daysUntilNextPeriod: 25 };
  assert.equal(describeCycle(bleeding).text, 'You’re on day 4 of your period. Take rest if you feel tired.');
  const cycle = describeCycle({ ...predictions, daysUntilNextPeriod: 0, currentCycleDay: 29 }, 'en-GB');
  assert.deepEqual([cycle.title, cycle.due, cycle.facts.length], ['Period due today', true, 2]);
  assert.equal(describeCycle(predictions).due, false);
});

test('the circle shows the period day, or the days left until the next one', () => {
  const words = (changes) => {
    const { before, value, after } = describeCycle({ ...predictions, ...changes }).ring;
    return [before, value, after].filter(Boolean).join(' ');
  };
  assert.equal(words({ currentPhase: 'menstrual', currentCycleDay: 4, daysUntilNextPeriod: 25 }), 'Day 4 of period');
  assert.equal(words({ daysUntilNextPeriod: 20 }), '20 days to go');
  assert.equal(words({ daysUntilNextPeriod: 1 }), '1 day to go');
  assert.equal(words({ daysUntilNextPeriod: 0 }), 'Due today');
  assert.equal(words({ isLate: true, daysLate: 1, currentPhase: null }), '1 day late');
  assert.equal(words({ isLate: true, daysLate: 3, currentPhase: null }), '3 days late');
});

test('a late period is worded gently and shows no outdated dates', () => {
  const cycle = describeCycle({ ...predictions, isLate: true, daysLate: 1, currentPhase: null, currentCycleDay: 30 }, 'en-GB');
  assert.equal(cycle.late, true);
  assert.match(cycle.text, /20 March 2026, 1 day ago/);
  assert.deepEqual(cycle.facts, []);
});

test('reminders respect the on/off choice and the number of days', () => {
  const on = { notifications: true, reminderDays: 3 };
  assert.equal(reminderText(predictions, on), 'Reminder: your next period may start in 3 days.');
  assert.match(reminderText({ ...predictions, daysUntilNextPeriod: 1 }, on), /tomorrow/);
  assert.match(reminderText({ ...predictions, daysUntilNextPeriod: 0 }, on), /today/);
  assert.equal(reminderText({ ...predictions, daysUntilNextPeriod: 4 }, on), null);
  assert.equal(reminderText(predictions, { ...on, notifications: false }), null);
  assert.equal(reminderText({ ...predictions, isLate: true }, on), null);
});

test('only changed cycle details are checked and sent', () => {
  const now = new Date(2026, 2, 10);
  const profile = { lastPeriodDate: '2025-06-01T00:00:00.000Z', cycleLength: 28, periodLength: 5 };
  const same = { lastPeriodDate: '2025-06-01', cycleLength: '28', periodLength: '5' };
  assert.deepEqual(changedCycleDetails(same, profile), {});

  const longer = changedCycleDetails({ ...same, cycleLength: '30' }, profile);
  assert.deepEqual(longer, { cycleLength: '30' });
  assert.deepEqual(cycleDetailErrors(longer, now), {});

  const wrong = { lastPeriodDate: '2026-03-11', cycleLength: '60', periodLength: '' };
  assert.deepEqual(Object.keys(cycleDetailErrors(changedCycleDetails(wrong, profile), now)), Object.keys(wrong));
  assert.deepEqual(changedCycleDetails({ ...same, lastPeriodDate: '' }, { ...profile, lastPeriodDate: null }), {});
});

test('the lengths in use are the logged average, unless the user chose their own', () => {
  const profile = { cycleLength: 35, periodLength: 8 };
  const logged = { loggedCycleLength: 29, loggedPeriodLength: 11 };
  assert.deepEqual(usedLengths(profile, { loggedCycleLength: null, loggedPeriodLength: null }), { hasAverage: false, logged: profile, used: profile });
  assert.deepEqual(usedLengths(profile, logged).used, { cycleLength: 29, periodLength: 10 }); // 10 is the most the form accepts
  assert.deepEqual(usedLengths({ ...profile, useOwnLengths: true }, logged).used, profile);
});
