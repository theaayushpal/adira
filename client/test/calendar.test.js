import assert from 'node:assert/strict';
import test from 'node:test';
import { closePeriodQuestion, markDays, monthDays, moveMonth, periodStatus, pickDay } from '../src/lib/calendar.js';

const midnight = (date) => `${date}T00:00:00.000Z`;
const cycle = (start, end, flow = []) => ({
  startDate: midnight(start), endDate: end && midnight(end), flow: flow.map(([date, intensity]) => ({ date: midnight(date), intensity })),
});
const predictions = {
  nextPeriodDate: midnight('2026-12-31'), averagePeriodLength: 3, daysUntilNextPeriod: 4, currentCycleDay: 25, isLate: false, daysLate: 0,
  fertileWindowStart: midnight('2026-12-12'), fertileWindowEnd: midnight('2026-12-18'), ovulationDate: midnight('2026-12-17'),
};
const kinds = (marks) => Object.fromEntries(Object.entries(marks).map(([date, { kind }]) => [date, kind]));

test('a month starts on the right weekday, also across a year', () => {
  const sunday = monthDays('2026-12', 0); // 1 December 2026 is a Tuesday
  assert.deepEqual([sunday[1], sunday[2], sunday.length], [null, '2026-12-01', 33]);
  assert.equal(monthDays('2026-12', 1)[1], '2026-12-01');
  assert.equal(monthDays('2028-02', 0).at(-1), '2028-02-29');
  assert.deepEqual([moveMonth('2026-12', 1), moveMonth('2027-01', -1)], ['2027-01', '2026-12']);
});

test('logged days, estimates and flow are marked', () => {
  const marks = markDays([cycle('2026-12-03', '2026-12-05', [['2026-12-04', 'heavy']])], predictions, '2026-12-27');
  const shown = kinds(marks);
  assert.deepEqual([shown['2026-12-02'], shown['2026-12-03'], shown['2026-12-05'], shown['2026-12-06']], [undefined, 'period', 'period', undefined]);
  assert.deepEqual([shown['2026-12-12'], shown['2026-12-17'], shown['2026-12-18']], ['fertile', 'ovulation', 'fertile']);
  assert.deepEqual([shown['2026-12-31'], shown['2027-01-02'], shown['2027-01-03']], ['expected', 'expected', undefined]);
  assert.equal(marks['2026-12-04'].flow, 'heavy');
});

test('an active period is filled up to today, and the rest is estimated', () => {
  const shown = kinds(markDays([cycle('2026-12-26', null)], predictions, '2026-12-27'));
  assert.deepEqual([shown['2026-12-27'], shown['2026-12-28'], shown['2026-12-29']], ['period', 'expected', undefined]);
  const forgotten = kinds(markDays([cycle('2026-12-01', null)], null, '2026-12-27'));
  assert.deepEqual([forgotten['2026-12-11'], forgotten['2026-12-12']], ['period', undefined]);
});

test('past estimates of a late period are not shown', () => {
  const late = { ...predictions, nextPeriodDate: midnight('2026-12-20') };
  assert.equal(Object.values(kinds(markDays([], late, '2026-12-27'))).includes('expected'), false);
});

test('two taps make a period, and an impossible second tap starts again', () => {
  const marks = markDays([cycle('2026-12-10', '2026-12-12')], null, '2026-12-27');
  const first = pickDay(null, '2026-12-07', marks);
  assert.deepEqual(first, { start: '2026-12-07', end: null });
  assert.deepEqual(pickDay(first, '2026-12-09', marks), { start: '2026-12-07', end: '2026-12-09' });
  assert.deepEqual(pickDay(first, '2026-12-07', marks), { start: '2026-12-07', end: '2026-12-07' });
  for (const other of ['2026-12-05', '2026-12-14', '2026-12-20']) assert.deepEqual(pickDay(first, other, marks), { start: other, end: null });
});

test('the headline follows the period and the estimate', () => {
  const title = (estimate, active) => periodStatus(estimate, active, '2026-12-27', 'en-GB').title;
  assert.equal(title(predictions, cycle('2026-12-25', null)), 'Day 3 of your period');
  assert.equal(title(predictions, cycle('2026-12-10', null)), 'Has your period ended?');
  assert.equal(title(predictions, cycle('2026-12-28', null)), 'Day 1 of your period'); // the calendar went back a day
  assert.equal(title(null), 'Log your first period');
  assert.equal(title(predictions), 'Next period in 4 days');
  assert.equal(title({ ...predictions, daysUntilNextPeriod: 0 }), 'Period due today');
  assert.equal(title({ ...predictions, isLate: true, daysLate: 1 }), '1 day later than estimated');
});

test('the start time is shown when it is known', () => {
  const text = (time) => periodStatus(predictions, { ...cycle('2026-12-25', null), time }, '2026-12-27', 'en-GB').text;
  assert.equal(text('18:40'), 'Started on 25 Dec at 18:40.');
  assert.equal(text(undefined), 'Started on 25 Dec.');
});

test('a period very close to another one is questioned', () => {
  const logged = [{ ...cycle('2026-12-03', '2026-12-05'), _id: 'a' }, { ...cycle('2026-11-01', '2026-11-05'), _id: 'b' }];
  assert.match(closePeriodQuestion('2026-12-15', logged, undefined, 'en-GB'), /12 days after your period of 3 Dec/);
  assert.match(closePeriodQuestion('2026-10-25', logged, undefined, 'en-GB'), /7 days before your period of 1 Nov/);
  assert.equal(closePeriodQuestion('2026-12-23', logged), null);
  assert.equal(closePeriodQuestion('2026-12-06', logged, 'a'), null); // moving the same period
  assert.equal(closePeriodQuestion('2026-12-06', []), null);
});
