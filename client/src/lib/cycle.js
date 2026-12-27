import { CYCLE_LENGTH, PERIOD_LENGTH, formatDate, lastPeriodError, wholeNumberError } from './onboarding.js';

const PHASES = {
  menstrual: { name: 'Period', icon: 'drop', text: 'These are the days you usually bleed. Rest when you need to.' },
  follicular: { name: 'Follicular phase', icon: 'sprout', text: 'Your body is getting ready to release an egg.' },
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

/** Turns the API's predictions into dashboard text, or null when there is no date to count from. */
export function describeCycle(predictions, locale) {
  if (!predictions?.nextPeriodDate) return null;
  const {
    currentCycleDay, averageCycleLength, isLate, daysLate, daysUntilNextPeriod, nextPeriodDate,
    fertileWindowStart, fertileWindowEnd, currentPhase, basedOnCycles,
  } = predictions;
  const source = basedOnCycles > 0
    ? 'Estimated from the periods you have logged.'
    : `Estimated from the details you entered and a ${averageCycleLength}-day cycle.`;

  if (isLate) {
    return {
      day: currentCycleDay,
      progress: 1,
      icon: 'calendar',
      title: 'Later than estimated',
      text: `We estimated your period for ${formatDate(dateOnly(nextPeriodDate), locale)}, ${days(daysLate)} ago. Estimates can be wrong, and cycles naturally vary.`,
      late: true,
      facts: [],
      source,
    };
  }
  const phase = PHASES[currentPhase];
  return {
    day: currentCycleDay,
    progress: Math.min(1, currentCycleDay / averageCycleLength),
    icon: phase?.icon ?? 'calendar',
    title: phase?.name ?? 'Your cycle',
    text: phase?.text ?? '',
    late: false,
    facts: [
      { icon: 'calendar', label: 'Next period', value: shortDates(locale).format(new Date(nextPeriodDate)), note: inDays(daysUntilNextPeriod) },
      {
        icon: 'sprout',
        label: 'Fertile window',
        value: shortDates(locale).formatRange(new Date(fertileWindowStart), new Date(fertileWindowEnd)),
        note: 'this cycle',
      },
    ],
    source,
  };
}

/** The on-screen reminder, shown only inside the number of days the user chose. */
export function reminderText(predictions, preferences) {
  if (!preferences?.notifications || !predictions?.nextPeriodDate || predictions.isLate) return null;
  if (predictions.daysUntilNextPeriod > preferences.reminderDays) return null;
  return `Reminder: your next period may start ${inDays(predictions.daysUntilNextPeriod)}.`;
}

/** Only the cycle details that differ from the saved profile, ready to send. */
export function changedCycleDetails({ lastPeriodDate, cycleLength, periodLength }, profile) {
  const changes = {};
  if (lastPeriodDate !== dateOnly(profile.lastPeriodDate)) changes.lastPeriodDate = lastPeriodDate;
  if (cycleLength !== String(profile.cycleLength)) changes.cycleLength = cycleLength;
  if (periodLength !== String(profile.periodLength)) changes.periodLength = periodLength;
  return changes;
}

/** Checks only what changed, so a saved date that is now over 90 days old does not block other edits. */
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
