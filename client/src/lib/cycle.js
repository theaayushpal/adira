import { CYCLE_LENGTH, PERIOD_LENGTH, formatDate, lastPeriodError, wholeNumberError } from './onboarding.js';

const DAY = 86_400_000;

const PHASES = {
  menstrual: { name: 'Period', icon: 'drop' },
  follicular: { name: 'Follicular phase', icon: 'repeat', text: 'Your body is getting ready to release an egg.' },
  ovulation: { name: 'Ovulation', icon: 'sun', text: 'An egg is likely to be released around now.' },
  luteal: { name: 'Luteal phase', icon: 'moon', text: 'The days before your next period. Some people notice changes in mood or energy.' },
};

/** The calendar date in an API timestamp, which is always midnight UTC. */
export const dateOnly = (value) => (value ? String(value).slice(0, 10) : '');

const shortDates = (locale) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

export const days = (count) => `${count} ${count === 1 ? 'day' : 'days'}`;

const inDays = (count) => {
  if (count === 0) return 'today';
  return count === 1 ? 'tomorrow' : `in ${days(count)}`;
};

/** Says honestly where the estimate comes from. One logged period gives a start, but no cycle length yet. */
function estimateSource({ basedOnCycles, loggedCycleLength, useOwnLengths, averageCycleLength }) {
  if (basedOnCycles === 0) return `Estimated from the details you entered and a ${averageCycleLength}-day cycle.`;
  if (useOwnLengths) return 'Estimated from the periods you have logged and the lengths you set in Settings.';
  if (!loggedCycleLength) return `Estimated from your last period and a ${averageCycleLength}-day cycle, until you have logged enough periods for your own average.`;
  return 'Estimated from the periods you have logged. Newer cycles count more.';
}

/** The days the next period can start on, for cycles that vary. Null for regular ones, or once those days are over. */
export function possibleDates({ nextPeriodDate, nextPeriodEarliest, nextPeriodLatest, daysLate }, locale) {
  if (!nextPeriodEarliest || daysLate * DAY > new Date(nextPeriodLatest) - new Date(nextPeriodDate)) return null;
  return shortDates(locale).formatRange(new Date(nextPeriodEarliest), new Date(nextPeriodLatest));
}

const unended = {
  icon: 'calendar',
  title: 'Has your period ended?',
  text: 'It started more than 11 days ago and has no last day.',
  needsEndDate: true,
};

/** Turns the API's predictions into dashboard text, or null when there is no date to count from. */
export function describeCycle(predictions, locale) {
  if (!predictions?.nextPeriodDate) return null;
  const {
    currentCycleDay, averageCycleLength, isLate, daysLate, daysUntilNextPeriod, nextPeriodDate,
    fertileWindowStart, fertileWindowEnd, currentPhase, needsEndDate = false,
  } = predictions;
  const source = estimateSource(predictions);
  const range = possibleDates(predictions, locale);

  if (isLate) {
    return {
      day: currentCycleDay,
      length: averageCycleLength,
      ring: { value: daysLate, after: `${daysLate === 1 ? 'day' : 'days'} late` },
      progress: 1,
      icon: 'calendar',
      title: 'Later than estimated',
      text: `We estimated your period for ${formatDate(dateOnly(nextPeriodDate), locale)}, ${days(daysLate)} ago. `
        + (range ? `Your cycles vary, so any day from ${range} would fit.` : 'Estimates can be wrong, and cycles naturally vary.'),
      late: true,
      ...(needsEndDate && unended),
      facts: [],
      source,
    };
  }
  // On the due day the cycle has reached its full length, so "day 29 of 28" would make no sense
  const due = daysUntilNextPeriod === 0;
  const phase = due
    ? { name: 'Period due today', icon: 'calendar', text: 'This is an estimate. Your period can come earlier or later.' }
    : PHASES[currentPhase];
  // Real in short cycles: the fertile days can begin before the period is over
  const overlapsPeriod = dateOnly(fertileWindowStart)
    < addDays(dateOnly(nextPeriodDate), (predictions.currentPeriodLength ?? 0) - averageCycleLength);
  const bleeding = !due && currentPhase === 'menstrual';
  // The words in the dashboard circle
  let ring = { value: daysUntilNextPeriod, after: `${daysUntilNextPeriod === 1 ? 'day' : 'days'} to go` };
  if (due) ring = { value: 'Due', after: 'today' };
  if (bleeding) ring = { before: 'Day', value: currentCycleDay, after: 'of period' };
  return {
    day: currentCycleDay,
    length: averageCycleLength,
    ring,
    progress: Math.min(1, currentCycleDay / averageCycleLength),
    icon: phase?.icon ?? 'calendar',
    title: phase?.name ?? 'Your cycle',
    text: bleeding
      ? `You’re on day ${currentCycleDay} of your period. Take rest if you feel tired.`
      : phase?.text ?? '',
    late: false,
    due,
    ...(needsEndDate && unended),
    facts: [
      {
        icon: 'calendar',
        label: 'Next expected period',
        value: range ?? shortDates(locale).format(new Date(nextPeriodDate)),
        note: range ? `most likely ${shortDate(nextPeriodDate, locale)}` : inDays(daysUntilNextPeriod),
      },
      {
        icon: 'target',
        label: 'Fertile window',
        value: shortDates(locale).formatRange(new Date(fertileWindowStart), new Date(fertileWindowEnd)),
        note: overlapsPeriod ? 'can overlap your period' : 'this cycle',
      },
    ],
    source,
  };
}

/** Moves a YYYY-MM-DD date by a number of days. */
export const addDays = (isoDate, count) => new Date(Date.parse(isoDate) + count * DAY).toISOString().slice(0, 10);

export const shortDate = (value, locale) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dateOnly(value)));

export const dateRangeError = (date, min, max) => {
  if (!date) return 'Choose a date.';
  if (date >= min && date <= max) return null;
  return min === max ? `The date must be ${shortDate(min)}.` : `Choose a date from ${shortDate(min)} to ${shortDate(max)}.`;
};

/** Where each part of the current cycle sits on a bar from 0 to 1, or null without a date to count from.
 * A late cycle is still going, so its bar reaches today. */
export function cycleTimeline(predictions, locale) {
  if (!predictions?.nextPeriodDate) return null;
  const { nextPeriodDate, averageCycleLength, isLate, currentCycleDay, ovulationDate, fertileWindowStart, fertileWindowEnd } = predictions;
  const length = isLate ? currentCycleDay : averageCycleLength;
  // A period that is still going can already be longer than usual
  const periodLength = Math.max(predictions.currentPeriodLength ?? predictions.averagePeriodLength, predictions.currentPhase === 'menstrual' ? currentCycleDay : 0);
  const start = addDays(dateOnly(nextPeriodDate), -averageCycleLength);
  const end = addDays(start, length - 1);
  const offset = (value) => (Date.parse(dateOnly(value)) - Date.parse(start)) / DAY;
  const part = (first, last) => ({ from: Math.max(0, offset(first) / length), to: Math.min(1, (offset(last) + 1) / length) });
  const text = (from, to) => `${shortDate(from, locale)} to ${shortDate(to, locale)}`;
  return {
    range: `${shortDate(start, locale)} – ${shortDate(end, locale)}`,
    period: part(start, addDays(start, periodLength - 1)),
    fertile: part(fertileWindowStart, fertileWindowEnd),
    ovulation: part(ovulationDate, ovulationDate),
    today: Math.min(1, (currentCycleDay - 0.5) / length), // the due day sits at the very end
    description: `Cycle from ${text(start, end)}. Period ${text(start, addDays(start, periodLength - 1))}. `
      + `Fertile window ${text(fertileWindowStart, fertileWindowEnd)}. Ovulation around ${shortDate(ovulationDate, locale)}.`,
  };
}

/** The server compares the longest and shortest recent cycles once there are 2. */
export function cyclePattern(predictions) {
  if (typeof predictions?.isRegular !== 'boolean') return 'Not enough data yet';
  return predictions.isRegular ? 'Regular' : 'Varies';
}

/** The on-screen reminder, shown only inside the number of days the user chose. */
export function reminderText(predictions, preferences) {
  if (!preferences?.notifications || !predictions?.nextPeriodDate || predictions.isLate) return null;
  if (predictions.daysUntilNextPeriod > preferences.reminderDays) return null;
  return `Reminder: your next period may start ${inDays(predictions.daysUntilNextPeriod)}.`;
}

/** The lengths behind the estimate: the average of the logged periods, or the user's own numbers. */
export function usedLengths(profile, predictions) {
  const { loggedCycleLength, loggedPeriodLength } = predictions ?? {};
  const hasAverage = Boolean(loggedCycleLength || loggedPeriodLength);
  const own = { cycleLength: profile.cycleLength, periodLength: profile.periodLength };
  const logged = {
    cycleLength: loggedCycleLength ?? own.cycleLength,
    periodLength: loggedPeriodLength ?? own.periodLength,
  };
  return { hasAverage, logged, used: hasAverage && !profile.useOwnLengths ? logged : own };
}

/** Only the cycle details that differ from the saved profile, ready to send. */
export function changedCycleDetails({ lastPeriodDate, cycleLength, periodLength }, profile) {
  const changes = {};
  if (lastPeriodDate !== dateOnly(profile.lastPeriodDate)) changes.lastPeriodDate = lastPeriodDate;
  if (cycleLength !== String(profile.cycleLength)) changes.cycleLength = cycleLength;
  if (periodLength !== String(profile.periodLength)) changes.periodLength = periodLength;
  return changes;
}

/** Checks only what changed, so a saved date that is now over 6 months old does not block other edits. */
export function cycleDetailErrors(changes, now = new Date()) {
  const checks = {
    lastPeriodDate: (value) => lastPeriodError(value, now),
    cycleLength: (value) => wholeNumberError(value, CYCLE_LENGTH, 'Cycle length'),
    periodLength: (value) => wholeNumberError(value, PERIOD_LENGTH, 'Period length'),
  };
  return Object.fromEntries(Object.entries(changes)
    .map(([name, value]) => [name, checks[name](value)])
    .filter(([, message]) => message));
}
