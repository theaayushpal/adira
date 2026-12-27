/**
 * dateHelpers
 * Pure date utility functions used across cycle and symptom services.
 * No side effects. No imports from the app — safe to use anywhere.
 */

/**
 * Returns today's date at midnight UTC (time stripped).
 * Used to normalise dates before DB comparisons.
 */
export const todayUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

/**
 * Returns the current date and time in an IANA time zone (e.g. "Asia/Kolkata").
 * `today` is midnight UTC like every other stored date, and `time` is "HH:MM".
 * Falls back to UTC when the zone is missing or unknown.
 * @param {string} [timeZone]
 * @returns {{ today: Date, time: string }}
 */
export const nowIn = (timeZone) => {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'UTC', calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
    }).formatToParts(now);
    const get = (type) => parts.find((part) => part.type === type).value;
    return {
      today: new Date(Date.UTC(Number(get('year')), Number(get('month')) - 1, Number(get('day')))),
      time: `${get('hour')}:${get('minute')}`,
    };
  } catch {
    return { today: todayUTC(), time: now.toISOString().slice(11, 16) };
  }
};

/**
 * Strips time from any Date object, returning midnight UTC.
 * @param {Date|string} date
 */
export const toMidnightUTC = (date) => {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/**
 * Returns the number of whole days between two dates.
 * Always returns a positive integer.
 * @param {Date} dateA
 * @param {Date} dateB
 */
export const daysBetween = (dateA, dateB) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round(Math.abs(dateA - dateB) / msPerDay);
};

/**
 * Adds N days to a date and returns a new Date (does not mutate).
 * @param {Date} date
 * @param {number} days
 */
export const addDays = (date, days) => {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

/**
 * Returns true if a date is in the past (before today at midnight UTC).
 * @param {Date|string} date
 */
export const isPast = (date) => toMidnightUTC(date) < todayUTC();

/**
 * Returns true if a date is in the future (after today at midnight UTC).
 * @param {Date|string} date
 */
export const isFuture = (date) => toMidnightUTC(date) > todayUTC();

/**
 * Returns true if a date is today.
 * @param {Date|string} date
 */
export const isToday = (date) => toMidnightUTC(date).getTime() === todayUTC().getTime();
