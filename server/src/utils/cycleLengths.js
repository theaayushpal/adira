/**
 * Decides which gaps between periods are real cycles, and what they say about the next one.
 * Every function takes the newest gaps in days, oldest first.
 */

const USUAL = { min: 20, max: 45 };
const POSSIBLE = { min: 15, max: 90 };
const SPREAD_MAX = 7; // days between the longest and shortest cycle that still counts as regular
const DOUBLE_TOLERANCE = 3;

const inside = ({ min, max }, length) => length >= min && length <= max;
const spread = (lengths) => Math.max(...lengths) - Math.min(...lengths);
const mean = (lengths) => lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
const median = (lengths) => {
  const sorted = [...lengths].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** The place of a single gap about twice as long as the others: most likely one period was not logged. */
const forgottenIndex = (lengths) => {
  if (lengths.length < 3) return -1;
  const doubles = lengths.map((length, index) => {
    const others = lengths.filter((_, other) => other !== index);
    return Math.abs(length - 2 * median(others)) <= DOUBLE_TOLERANCE ? index : -1;
  }).filter((index) => index >= 0);
  return doubles.length === 1 ? doubles[0] : -1;
};

/**
 * For each gap, whether it counts as one cycle. Gaps of 20 to 45 days do. When the last 2 or 3 gaps
 * are close to each other, or the last 3 are all longer (or all shorter), that is the person's own
 * rhythm, so it counts even outside that range.
 * @param {(number|null)[]} lengths
 * @returns {boolean[]}
 */
export const countedLengths = (lengths) => {
  const known = lengths.filter((length) => length != null);
  const forgotten = forgottenIndex(known);
  const kept = known.filter((length, index) => index !== forgotten && inside(POSSIBLE, length));
  const latest = kept.slice(-3);
  const isSteady = latest.length >= 2 && spread(latest) <= SPREAD_MAX;
  const isAlways = latest.length === 3
    && (latest.every((length) => length > USUAL.max) || latest.every((length) => length < USUAL.min));
  const rhythm = isSteady || isAlways ? mean(latest) : null;
  const isNear = (length) => rhythm !== null && Math.abs(length - rhythm) <= SPREAD_MAX;
  const isOwnRange = rhythm !== null && !inside(USUAL, rhythm);

  let position = -1;
  return lengths.map((length) => {
    if (length == null) return false;
    position += 1;
    if (position === forgotten || !inside(POSSIBLE, length)) return false;
    return isNear(length) || (!isOwnRange && inside(USUAL, length));
  });
};

/**
 * @param {(number|null)[]} lengths
 * @returns {{ average: number|null, shortest: number|null, longest: number|null, isRegular: boolean|null }}
 *   `average` gives newer cycles more weight. `isRegular` is null until there are 2 cycles to compare.
 */
export const summariseLengths = (lengths) => {
  const isCounted = countedLengths(lengths);
  const counted = lengths.filter((_, index) => isCounted[index]);
  if (counted.length === 0) return { average: null, shortest: null, longest: null, isRegular: null };
  const weights = counted.map((_, index) => index + 1);
  const total = counted.reduce((sum, length, index) => sum + length * weights[index], 0);
  return {
    average:   Math.round(total / weights.reduce((sum, weight) => sum + weight, 0)),
    shortest:  Math.min(...counted),
    longest:   Math.max(...counted),
    isRegular: counted.length < 2 ? null : spread(counted) <= SPREAD_MAX,
  };
};
