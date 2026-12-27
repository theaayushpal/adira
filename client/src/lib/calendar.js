import { addDays, dateOnly, days, possibleDates, shortDate } from './cycle.js';
import { formatTime } from './symptoms.js';

export const PERIOD_DAYS_AFTER_START = 10; // the longest period the server accepts

const CLOSE_DAYS = 20; // periods nearer than this are unusual enough to ask about

export const monthOf = (isoDate) => isoDate.slice(0, 7);

/** Moves a YYYY-MM month by a number of months. */
export function moveMonth(month, count) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}

/** The first weekday where the user lives: 0 is Sunday. Browsers that can't say get Sunday. */
export function weekStart(locale) {
  const info = new Intl.Locale(locale);
  return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 7) % 7;
}

/** The dates of a month in order, after a null for each empty box before the 1st. */
export function monthDays(month, firstWeekday) {
  const first = `${month}-01`;
  const blanks = (new Date(first).getUTCDay() - firstWeekday + 7) % 7;
  const length = (Date.parse(`${moveMonth(month, 1)}-01`) - Date.parse(first)) / 86_400_000;
  return [...Array(blanks).fill(null), ...Array.from({ length }, (_, index) => addDays(first, index))];
}

/** The last day an active period can reach: today, or the longest period the server accepts. */
export const lastPeriodDay = (cycle, today) => {
  if (cycle.endDate) return dateOnly(cycle.endDate);
  const longest = addDays(dateOnly(cycle.startDate), PERIOD_DAYS_AFTER_START);
  return longest < today ? longest : today;
};

/** What to show on each date: { kind: 'period' | 'expected' | 'fertile' | 'ovulation', cycle, flow }. */
export function markDays(cycles, predictions, today) {
  const marks = {};
  const fill = (first, last, mark) => {
    for (let date = first; date <= last; date = addDays(date, 1)) marks[date] = mark;
  };
  const expect = (first, length) => fill(first > today ? first : today, addDays(first, length - 1), { kind: 'expected' });

  if (predictions?.nextPeriodDate) {
    const { fertileWindowStart, fertileWindowEnd, ovulationDate, nextPeriodDate, averagePeriodLength } = predictions;
    fill(dateOnly(fertileWindowStart), dateOnly(fertileWindowEnd), { kind: 'fertile' });
    marks[dateOnly(ovulationDate)] = { kind: 'ovulation' };
    expect(dateOnly(nextPeriodDate), averagePeriodLength);
    const active = cycles.find(({ endDate }) => !endDate);
    if (active) expect(dateOnly(active.startDate), averagePeriodLength);
  }
  for (const cycle of cycles) {
    fill(dateOnly(cycle.startDate), lastPeriodDay(cycle, today), { kind: 'period', cycle });
    for (const { date, intensity } of cycle.flow ?? []) marks[dateOnly(date)] = { kind: 'period', cycle, flow: intensity };
  }
  return marks;
}

/** The next { start, end } after tapping a free day: the first tap starts a period, the second ends it. */
export function pickDay(range, date, marks) {
  const canEnd = range && !range.end && date >= range.start && date <= addDays(range.start, PERIOD_DAYS_AFTER_START)
    && !Object.entries(marks).some(([day, { kind }]) => kind === 'period' && day > range.start && day < date);
  return canEnd ? { start: range.start, end: date } : { start: date, end: null };
}

/** A question to ask when a period starts very close to another one, or null. `ownId` is the period being edited. */
export function closePeriodQuestion(start, cycles, ownId, locale) {
  const gaps = cycles.filter(({ _id }) => _id !== ownId)
    .map(({ startDate }) => ({ startDate, gap: (Date.parse(start) - Date.parse(dateOnly(startDate))) / 86_400_000 }))
    .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
  const [nearest] = gaps;
  if (!nearest || nearest.gap === 0 || Math.abs(nearest.gap) >= CLOSE_DAYS) return null;
  return `This starts only ${days(Math.abs(nearest.gap))} ${nearest.gap > 0 ? 'after' : 'before'} your period of ${shortDate(nearest.startDate, locale)}. Save it as a separate period?`;
}

/** The headline of the Cycle Tracker. */
export function periodStatus(predictions, active, today, locale) {
  if (active) {
    const start = dateOnly(active.startDate);
    const day = Math.max(1, (Date.parse(today) - Date.parse(start)) / 86_400_000 + 1); // a day behind after flying west
    return day > PERIOD_DAYS_AFTER_START + 1
      ? { title: 'Has your period ended?', text: `It started on ${shortDate(start, locale)}. Tap its last day on the calendar.` }
      : { title: `Day ${day} of your period`, text: `Started on ${shortDate(start, locale)}${active.time ? ` at ${formatTime(active.time, locale)}` : ''}.` };
  }
  if (!predictions?.nextPeriodDate) {
    return { title: 'Log your first period', text: 'Use the button on the day it starts, or add a past one on the calendar.' };
  }
  const { nextPeriodDate, isLate, daysLate, daysUntilNextPeriod, currentCycleDay } = predictions;
  const due = shortDate(nextPeriodDate, locale);
  const range = possibleDates(predictions, locale);
  if (isLate) return { title: `${days(daysLate)} later than estimated`, text: `We estimated ${due}. ${range ? `Your cycles vary, so any day from ${range} would fit.` : 'Estimates can be wrong, and cycles naturally vary.'}` };
  if (daysUntilNextPeriod === 0) return { title: 'Period due today', text: 'This is an estimate. It can come earlier or later.' };
  return { title: `Next period in ${days(daysUntilNextPeriod)}`, text: `Estimated for ${due}.${range ? ` Your cycles vary, so it could be any day from ${range}.` : ''} You’re on cycle day ${currentCycleDay}.` };
}
