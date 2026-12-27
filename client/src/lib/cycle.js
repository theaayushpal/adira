import { formatDate } from './onboarding.js';

const PHASES = {
  menstrual: { name: 'Period', text: 'These are the days you usually bleed. Rest when you need to.' },
  follicular: { name: 'Follicular phase', text: 'Your body is getting ready to release an egg.' },
  ovulation: { name: 'Ovulation', text: 'An egg is likely to be released around now.' },
  luteal: { name: 'Luteal phase', text: 'The days before your next period. Some people notice changes in mood or energy.' },
};

/** The calendar date in an API timestamp, which is always midnight UTC. */
export const dateOnly = (value) => (value ? String(value).slice(0, 10) : '');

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
  const date = (value) => formatDate(dateOnly(value), locale);
  const source = basedOnCycles > 0
    ? 'Estimated from the periods you have logged.'
    : `Estimated from your setup details and a ${averageCycleLength}-day cycle.`;

  if (isLate) {
    return {
      day: currentCycleDay,
      progress: 1,
      title: 'Later than estimated',
      text: `We estimated your period for ${date(nextPeriodDate)}, ${days(daysLate)} ago. Estimates can be wrong, and cycles naturally vary.`,
      late: true,
      facts: [],
      source,
    };
  }
  const phase = PHASES[currentPhase];
  return {
    day: currentCycleDay,
    progress: Math.min(1, currentCycleDay / averageCycleLength),
    title: phase?.name ?? 'Your cycle',
    text: phase?.text ?? '',
    late: false,
    facts: [
      { label: 'Next period', value: date(nextPeriodDate), note: inDays(daysUntilNextPeriod) },
      { label: 'Fertile window', value: `${date(fertileWindowStart)} to ${date(fertileWindowEnd)}` },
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
