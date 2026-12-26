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
 * Returns the current calendar date in an IANA time zone (e.g. "Asia/Kolkata"),
 * represented as midnight UTC like every other stored date.
 * Falls back to the UTC date when the zone is missing or unknown.
 * @param {string} [timeZone]
 */
export const todayIn = (timeZone) => {
  if (!timeZone) return todayUTC();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, calendar: 'gregory', numberingSystem: 'latn',
      year: 'numeric', month: 'numeric', day: 'numeric',
    }).formatToParts(new Date());
    const get = (type) => Number(parts.find((part) => part.type === type).value);
    return new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
  } catch {
    return todayUTC();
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
