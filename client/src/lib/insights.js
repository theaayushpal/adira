import { addDays, dateOnly, days, shortDate } from './cycle.js';
import { localDate } from './onboarding.js';
import { SYMPTOMS, logTags, logValue } from './symptoms.js';

export const PERIODS_NEEDED = 3;
export const LOGS_NEEDED = 5;
export const RANGES = [30, 90];
const RECENT = 6; // the server also averages the last 6

const average = (numbers) => (numbers.length ? numbers.reduce((sum, number) => sum + number, 0) / numbers.length : null);
const oneDecimal = (number) => String(Math.round(number * 10) / 10);

/** Cycle and period lengths from the newest cycles, oldest first. A period that is still going
 * already ends the cycle before it, so only its own length has to wait. The average and which gaps
 * count come from the server's estimate, so this page always agrees with the dashboard. */
export function cycleInsights(cycles, predictions, locale) {
  const uncounted = predictions?.uncountedCycles ?? [];
  const ended = cycles.filter(({ endDate }) => endDate).slice(0, RECENT).reverse();
  const recent = cycles.slice(0, RECENT).reverse();
  const measured = recent.filter(({ cycleLength }) => cycleLength != null);
  const mean = (numbers) => (numbers.length ? Math.round(average(numbers)) : null);
  return {
    missing: Math.max(0, PERIODS_NEEDED - recent.length),
    cycles: {
      average: predictions?.loggedCycleLength ?? null,
      // A length is counted up to the next period, so its cycle began that many days earlier
      bars: measured.map(({ _id, startDate, cycleLength }) => ({
        key: _id,
        label: `From ${shortDate(addDays(dateOnly(startDate), -cycleLength), locale)}`,
        value: cycleLength,
        text: days(cycleLength),
        note: uncounted.includes(_id) ? 'not counted' : null,
      })),
    },
    periods: {
      average: mean(ended.map(({ periodLength }) => periodLength)),
      bars: ended.map(({ _id, startDate, periodLength }) => ({
        key: _id, label: shortDate(startDate, locale), value: periodLength, text: days(periodLength),
      })),
    },
  };
}

/** Logs with at least one answer from the last `range` days, today included. */
export const logsInRange = (logs, range, now = new Date()) => {
  const first = localDate(1 - range, now);
  return logs.filter((log) => dateOnly(log.date) >= first && logTags(log).length > 0);
};

/** Groups logs by day, so several logs on one day still count as one day. */
export const logDays = (logs) => {
  const groups = {};
  for (const log of logs) (groups[dateOnly(log.date)] ??= []).push(log);
  return Object.values(groups);
};

const TRACKED = [
  { value: 'physical.cramps', label: 'Cramps' },
  { value: 'physical.fatigue', label: 'Tiredness' },
  ...SYMPTOMS,
];

/** How many of the logged days had each symptom, most common first. */
export const symptomBars = (loggedDays) => TRACKED
  .map(({ value, label }) => ({ key: value, label, value: loggedDays.filter((logs) => logs.some((log) => logValue(log, value))).length }))
  .filter(({ value }) => value > 0)
  .sort((a, b) => b.value - a.value)
  .map((bar) => ({ ...bar, text: `${bar.value} of ${loggedDays.length} days` }));

/** Mood, energy and sleep. Each uses only the days it was answered. */
export function wellbeingFacts(loggedDays) {
  // One list of answers for each day that has any
  const answers = (path) => loggedDays
    .map((logs) => logs.map((log) => logValue(log, path)).filter((value) => value !== null))
    .filter((values) => values.length > 0);
  const dailyAverage = (values) => oneDecimal(average(values.map(average)));
  const fact = (icon, label, values, describe) => ({
    icon, label, value: values.length ? describe(values) : 'Not logged', note: values.length ? `from ${days(values.length)}` : null,
  });
  return [
    fact('smile', 'Most common mood', answers('emotional.mood'), (moods) => {
      const counts = {};
      for (const mood of moods.flatMap((values) => [...new Set(values)])) counts[mood] = (counts[mood] ?? 0) + 1;
      const most = Math.max(...Object.values(counts));
      const top = Object.keys(counts).filter((mood) => counts[mood] === most);
      if (top.length > 2) return 'Varies';
      return top.map((mood) => mood[0].toUpperCase() + mood.slice(1)).join(' and ');
    }),
    fact('bolt', 'Average energy', answers('emotional.energyLevel'), (levels) => `${dailyAverage(levels)} of 5`),
    fact('moon', 'Average sleep', answers('lifestyle.sleep'), (hours) => `${dailyAverage(hours)} hours`),
  ];
}
