import mongoose from 'mongoose';
import CycleLog from '../models/CycleLog.js';
import SymptomLog from '../models/SymptomLog.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { assertNotLater } from './symptom.service.js';
import { countedLengths, summariseLengths } from '../utils/cycleLengths.js';
import {
  todayUTC,
  toMidnightUTC,
  addDays,
  daysBetween,
} from '../utils/dateHelpers.js';
import {
  FLOW_INTENSITY,
  PAGINATION,
  LIMITS,
} from '../config/constants.js';

/**
 * period.service.js
 * All business logic for the Period Tracker module.
 * No req/res — pure data in, data out.
 *
 * Functions:
 *  - startCycle           → log an active or finished period
 *  - updateCycleDates     → end a cycle or correct its dates
 *  - deleteCycle          → delete a logged cycle
 *  - updateCycleNotes     → update free-text notes on a cycle
 *  - logFlow              → upsert a flow intensity entry for a day
 *  - getCycles            → paginated cycle history
 *  - getActiveCycle       → the cycle with no endDate
 *  - getCycleById         → single cycle with ownership check
 *  - getPredictions       → next period, ovulation, fertile window, phase
 *
 * Prediction logic (standard medical algorithm):
 *  - Average cycle length from last N completed cycles
 *  - Ovulation = startDate + (cycleLength - 14) days
 *  - Fertile window = ovulation - 5 days to ovulation + 1 day
 *  - Luteal phase is always ~14 days (relatively fixed)
 */

// ─────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────

/**
 * calculatePhases
 * Computes all four cycle phases given a start date and cycle length.
 * Called when a cycle ends or for prediction purposes.
 *
 * The single source for phases: completed cycles and "current phase" both use it.
 * The fertile window is a separate, wider range reported by getPredictions.
 *
 * Phase boundaries (standard algorithm):
 *  Menstrual  : startDate → startDate + periodLength
 *  Follicular : end of menstrual → day before ovulation
 *  Ovulation  : startDate + (cycleLength - 14), and the day after
 *  Luteal     : post-ovulation → next expected period
 *
 * Phases never overlap. In very short cycles a phase with no days left is
 * returned as { start: null, end: null }.
 *
 * @param {Date}   startDate
 * @param {number} cycleLength   - total cycle length in days
 * @param {number} periodLength  - period duration in days
 * @returns {object} phases object matching CycleLog schema
 */
export const calculatePhases = (startDate, cycleLength, periodLength) => {
  const start        = toMidnightUTC(startDate);
  const ovulationDay = cycleLength - 14; // offset in days from startDate

  // Last day of each phase, as an offset from startDate
  const lastDays = {
    menstrual:  periodLength - 1,
    follicular: ovulationDay - 1,
    ovulation:  ovulationDay + 1,
    luteal:     cycleLength - 1,
  };

  const phases = {};
  let next = 0;
  for (const [name, last] of Object.entries(lastDays)) {
    if (last < next) {
      phases[name] = { start: null, end: null };
    } else {
      phases[name] = { start: addDays(start, next), end: addDays(start, last) };
      next = last + 1;
    }
  }
  return phases;
};

/**
 * getAverages
 * Averages the user's last 6 cycles. A cycle's length is known once the next period
 * starts, so a period that is still going counts for that, but not for the period length.
 * A first cycle has no length yet. See cycleLengths.js for which gaps count, and how.
 * `uncounted` has the ids of the periods whose gap was left out; `count` is the finished periods.
 *
 * @param {string} userId
 * @returns {{ cycles: object, uncounted: object[], periodLength: number|null, count: number }}
 */
const getAverages = async (userId) => {
  const recent = await CycleLog.find({ userId })
    .sort({ startDate: -1 })
    .limit(7) // 6 finished periods and one that is still going
    .select('endDate cycleLength periodLength');
  const measured = recent.slice(0, 6).reverse(); // oldest first
  const lengths  = measured.map((c) => c.cycleLength);
  const isCounted = countedLengths(lengths);
  const ended = recent.filter((c) => c.endDate).slice(0, 6);

  const periodLengths = ended.map((c) => c.periodLength).filter((length) => length != null);

  return {
    cycles:       summariseLengths(lengths),
    uncounted:    measured.filter((c, index) => c.cycleLength != null && !isCounted[index]).map((c) => c._id),
    periodLength: periodLengths.length > 0
      ? Math.round(periodLengths.reduce((sum, length) => sum + length, 0) / periodLengths.length)
      : null,
    count:        ended.length,
  };
};

/**
 * determineConfidence
 * Maps the number of completed cycles to a confidence level string.
 * Matches the spec in API.md exactly.
 *
 * @param {number} cycleCount
 * @returns {string} 'none' | 'low' | 'medium' | 'high'
 */
const determineConfidence = (cycleCount) => {
  if (cycleCount === 0) return 'none';
  if (cycleCount === 1) return 'low';
  if (cycleCount === 2) return 'medium';
  return 'high';
};

/**
 * determineCurrentPhase
 * Determines which phase of the cycle today falls into.
 * Returns null once the period is late: the phase is no longer known.
 *
 * @param {Date}   today
 * @param {Date}   lastStartDate
 * @param {number} cycleLength
 * @param {number} periodLength
 * @returns {string|null} phase name
 */
const determineCurrentPhase = (today, lastStartDate, cycleLength, periodLength) => {
  if (today > addDays(lastStartDate, cycleLength)) return null;

  const phases = calculatePhases(lastStartDate, cycleLength, periodLength);
  const match  = Object.entries(phases).find(
    ([, { start, end }]) => start && today >= start && today <= end
  );
  // On the day the next period is due, the luteal phase is just finishing
  return match ? match[0] : 'luteal';
};

/**
 * validateObjectId
 * Throws a 400 if the given string is not a valid MongoDB ObjectId.
 * @param {string} id
 * @param {string} label - for the error message
 */
const validateObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

/** The longest period that can be logged, counted from its first day. */
const MAX_DAYS_AFTER_START = 10;

const assertPeriodDates = (start, end, today) => {
  if (start > today) throw new ApiError(400, 'Start date cannot be in the future');
  if (!end) return;
  if (end < start) throw new ApiError(400, 'End date cannot be before start date');
  if (end > today) throw new ApiError(400, 'End date cannot be in the future');
  if (end > addDays(start, MAX_DAYS_AFTER_START)) {
    throw new ApiError(400, `End date cannot be more than ${MAX_DAYS_AFTER_START} days after start date`);
  }
};

/** Without an end date the period is still going, so it overlaps every later one. */
const assertNoOverlap = async (userId, start, end, ignoredId = null) => {
  const overlapping = await CycleLog.exists({
    userId,
    _id: { $ne: ignoredId },
    ...(end && { startDate: { $lte: end } }),
    $or: [{ endDate: null }, { endDate: { $gte: start } }],
  });
  if (overlapping) throw new ApiError(409, 'These dates overlap a period you have already logged');
};

/**
 * Runs one user's period changes one after another, so two saves at the same moment
 * can't both pass the overlap check. This holds for one running server.
 */
const queues = new Map();
const inTurn = (change) => (userId, ...args) => {
  const result = (queues.get(userId) ?? Promise.resolve()).then(() => change(userId, ...args));
  const settled = result.catch(() => {}).then(() => {
    if (queues.get(userId) === settled) queues.delete(userId);
  });
  queues.set(userId, settled);
  return result;
};

/** Points the symptom logs inside a cycle's dates, and no others, at that cycle. */
const linkSymptomLogs = async (userId, { _id, startDate, endDate }) => {
  await SymptomLog.updateMany({ userId, cycleLogId: _id }, { $set: { cycleLogId: null } });
  await SymptomLog.updateMany(
    { userId, date: { $gte: startDate, ...(endDate && { $lte: endDate }) } },
    { $set: { cycleLogId: _id } }
  );
};

// ─────────────────────────────────────────────────────────────────
// Service functions
// ─────────────────────────────────────────────────────────────────

/**
 * startCycle
 * Logs a period: an active one, or a finished one when endDate is given.
 * A finished period can also fill a gap before periods that are already logged.
 *
 * @param {string} userId
 * @param {object} dates - { startDate, endDate }; startDate defaults to today
 * @param {Date} today - the user's local date
 * @returns {object} the created cycle document
 */
export const startCycle = inTurn(async (userId, { startDate, endDate, time } = {}, now) => {
  const { today } = now;
  const start = toMidnightUTC(startDate || today);
  const end   = endDate ? toMidnightUTC(endDate) : null;

  assertPeriodDates(start, end, today);
  if (start < addDays(today, -LIMITS.BACKDATE_DAYS_MAX)) {
    throw new ApiError(400, 'Start date cannot be more than 6 months in the past');
  }

  if (!end) {
    if (addDays(start, MAX_DAYS_AFTER_START) < today) {
      throw new ApiError(400, `Add the last day too, because this period started more than ${MAX_DAYS_AFTER_START} days ago`);
    }
    if (await CycleLog.exists({ userId, endDate: null })) {
      throw new ApiError(409, 'A cycle is already active. End the current cycle before starting a new one.');
    }
  }
  if (time) assertNotLater(start, time, now);
  await assertNoOverlap(userId, start, end);

  // Until the first period is logged, lastPeriodDate is the date the user typed in
  if (!await CycleLog.exists({ userId })) {
    const user = await User.findById(userId).select('profile.lastPeriodDate');
    await User.updateOne({ _id: userId }, { $set: { 'profile.statedPeriodDate': user.profile.lastPeriodDate } });
  }

  // A period started today without a time starts now. For an older one the time isn't known.
  const startTime = time ?? (+start === +today ? now.time : null);
  const cycle = await CycleLog.create({ userId, startDate: start, time: startTime, endDate: end });
  await linkSymptomLogs(userId, cycle);
  await recalculateHistory(userId);

  return CycleLog.findById(cycle._id).lean();
});

/**
 * findOwnCycle
 * Loads a cycle and checks that it belongs to the user.
 */
const findOwnCycle = async (userId, cycleId, action) => {
  validateObjectId(cycleId, 'cycle ID');
  const cycle = await CycleLog.findById(cycleId);
  if (!cycle) throw new ApiError(404, 'Cycle not found');
  if (cycle.userId.toString() !== userId) {
    throw new ApiError(403, `You do not have permission to ${action} this cycle`);
  }
  return cycle;
};

/**
 * latestPeriodStart
 * The last period start to count from. The date the user typed in still counts when it is
 * clearly a later period than the newest logged one. A few days apart means the same period,
 * and then the logged date is the better one.
 */
export const latestPeriodStart = (logged, stated) => {
  if (!logged || !stated) return logged ?? stated ?? null;
  return stated > addDays(logged, MAX_DAYS_AFTER_START) ? stated : logged;
};

/**
 * recalculateHistory
 * Rebuilds everything derived from the logged dates: each cycle's lengths,
 * phases and regularity, and the profile's last period date. One corrected or
 * deleted period can change the cycles after it, so all of them are checked.
 */
const recalculateHistory = async (userId) => {
  const cycles = await CycleLog.find({ userId }).sort({ startDate: 1 }).select('startDate endDate').lean();
  const starts  = cycles.map(({ startDate }) => toMidnightUTC(startDate));
  const lengths = starts.map((start, index) => (index > 0 ? daysBetween(starts[index - 1], start) : null));
  const newestUpTo = (index) => lengths.slice(Math.max(0, index - 5), index + 1); // the 6 newest at that time

  const updates = cycles.map(({ _id, endDate }, index) => {
    const { average, isRegular } = summariseLengths(newestUpTo(index));
    const derived = { cycleLength: lengths[index], isRegular };
    if (endDate) {
      derived.periodLength = daysBetween(starts[index], toMidnightUTC(endDate)) + 1; // inclusive
      // The cycle that began with this period ends at the next one. Until then, or after a gap, use the average.
      const hasNext = index + 1 < cycles.length && countedLengths(newestUpTo(index + 1)).at(-1);
      derived.phases = calculatePhases(starts[index], hasNext ? lengths[index + 1] : average ?? 28, derived.periodLength);
    }
    return { updateOne: { filter: { _id }, update: { $set: derived } } };
  });

  if (updates.length > 0) await CycleLog.bulkWrite(updates);
  const user = await User.findById(userId).select('profile.statedPeriodDate');
  await User.updateOne({ _id: userId }, {
    $set: { 'profile.lastPeriodDate': latestPeriodStart(cycles.at(-1)?.startDate, user?.profile.statedPeriodDate) },
  });
};

/**
 * updateCycleDates
 * Ends an active cycle, or corrects the dates of any logged cycle.
 * Flow entries outside the new dates are removed, symptom logs are linked to
 * the cycle they now fall in, and derived values are recalculated.
 *
 * @param {string} userId
 * @param {string} cycleId
 * @param {object} changes - { startDate, endDate, time, notes }, each optional
 * @param {{ today: Date, time: string }} now - the user's local date and time
 * @returns {object} updated cycle document
 */
export const updateCycleDates = inTurn(async (userId, cycleId, { startDate, endDate, time, notes }, now) => {
  const { today } = now;
  const cycle    = await findOwnCycle(userId, cycleId, 'update');
  const oldStart = toMidnightUTC(cycle.startDate);
  const start    = startDate ? toMidnightUTC(startDate) : oldStart;
  const end      = endDate ? toMidnightUTC(endDate) : cycle.endDate && toMidnightUTC(cycle.endDate);

  assertPeriodDates(start, end, today);
  if (Math.abs(start - oldStart) > addDays(oldStart, LIMITS.START_CORRECTION_DAYS_MAX) - oldStart) {
    throw new ApiError(400, `Start date can be moved by up to ${LIMITS.START_CORRECTION_DAYS_MAX} days`);
  }
  const newTime = time ?? cycle.time;
  if (newTime && (time || startDate)) assertNotLater(start, newTime, now);
  await assertNoOverlap(userId, start, end, cycle._id);

  cycle.startDate = start;
  cycle.time      = newTime ?? null;
  cycle.endDate   = end;
  cycle.flow      = cycle.flow.filter(({ date }) => date >= start && (!end || date <= end));
  if (notes !== undefined) cycle.notes = notes.trim() || null;
  await cycle.save();

  await linkSymptomLogs(userId, cycle);
  await recalculateHistory(userId);

  return CycleLog.findById(cycle._id).lean();
});

/**
 * deleteCycle
 * Permanently deletes a logged cycle. Symptom logs are kept, but unlinked.
 */
export const deleteCycle = inTurn(async (userId, cycleId) => {
  const cycle = await findOwnCycle(userId, cycleId, 'delete');
  await cycle.deleteOne();
  await SymptomLog.updateMany({ userId, cycleLogId: cycle._id }, { $set: { cycleLogId: null } });
  await recalculateHistory(userId);
});

/**
 * updateCycleNotes
 * Updates only the notes field on any cycle (active or completed).
 *
 * @param {string} userId
 * @param {string} cycleId
 * @param {string} notes
 * @returns {object} updated cycle document
 */
export const updateCycleNotes = async (userId, cycleId, notes) => {
  validateObjectId(cycleId, 'cycle ID');

  const cycle = await CycleLog.findById(cycleId);

  if (!cycle) throw new ApiError(404, 'Cycle not found');
  if (cycle.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to update this cycle');
  }

  cycle.notes = notes ? notes.trim() : null;
  await cycle.save();

  return cycle.toObject();
};

/**
 * logFlow
 * Upserts a flow intensity entry for a specific day within a cycle.
 * If an entry already exists for that date — it is replaced (no 409).
 *
 * @param {string} userId
 * @param {string} cycleId
 * @param {string|Date} date
 * @param {string} intensity - one of FLOW_INTENSITY values
 * @param {Date} today - the user's local date
 * @returns {object} { date, intensity }
 */
export const logFlow = inTurn(async (userId, cycleId, date, intensity, today = todayUTC()) => {
  validateObjectId(cycleId, 'cycle ID');

  const cycle = await CycleLog.findById(cycleId);

  if (!cycle) throw new ApiError(404, 'Cycle not found');
  if (cycle.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to update this cycle');
  }

  const logDate    = toMidnightUTC(date);
  const cycleStart = toMidnightUTC(cycle.startDate);

  // Date must be on or after cycle start
  if (logDate < cycleStart) {
    throw new ApiError(400, 'Flow date cannot be before the cycle start date');
  }

  // Date must not be in the future
  if (logDate > today) {
    throw new ApiError(400, 'Flow date cannot be in the future');
  }

  if (cycle.endDate && logDate > cycle.endDate) {
    throw new ApiError(400, 'Flow date cannot be after the period ended');
  }

  // Validate intensity enum
  if (!Object.values(FLOW_INTENSITY).includes(intensity)) {
    throw new ApiError(
      400,
      `Intensity must be one of: ${Object.values(FLOW_INTENSITY).join(', ')}`
    );
  }

  // Upsert: remove existing entry for this date, then push new one
  await CycleLog.findByIdAndUpdate(cycleId, {
    $pull: { flow: { date: logDate } },
  });

  await CycleLog.findByIdAndUpdate(cycleId, {
    $push: { flow: { date: logDate, intensity } },
  });

  return { date: logDate, intensity };
});

/**
 * getCycles
 * Returns paginated cycle history for a user, newest first.
 *
 * @param {string} userId
 * @param {number} page
 * @param {number} limit
 * @returns {object} { items, pagination }
 */
export const getCycles = async (userId, page = 1, limit = PAGINATION.CYCLES_DEFAULT_LIMIT) => {
  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(parseInt(limit) || PAGINATION.CYCLES_DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const skip      = (safePage - 1) * safeLimit;

  const [items, totalItems] = await Promise.all([
    CycleLog.find({ userId })
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    CycleLog.countDocuments({ userId }),
  ]);

  const totalPages = Math.ceil(totalItems / safeLimit);

  return {
    items,
    pagination: {
      page:        safePage,
      limit:       safeLimit,
      totalItems,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  };
};

/**
 * getActiveCycle
 * Returns the cycle with no endDate (currently active).
 * Returns null if no active cycle exists — not an error.
 *
 * @param {string} userId
 * @returns {object|null}
 */
export const getActiveCycle = async (userId) => {
  const cycle = await CycleLog.findOne({ userId, endDate: null }).lean();
  return cycle || null;
};

/**
 * getCycleById
 * Fetches a single cycle by ID with ownership verification.
 *
 * @param {string} userId
 * @param {string} cycleId
 * @returns {object} cycle document
 */
export const getCycleById = async (userId, cycleId) => {
  validateObjectId(cycleId, 'cycle ID');

  const cycle = await CycleLog.findById(cycleId).lean();

  if (!cycle) throw new ApiError(404, 'Cycle not found');
  if (cycle.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to view this cycle');
  }

  return cycle;
};

/**
 * getPredictions
 * Calculates next period date, ovulation, fertile window, and current phase.
 * Counts from the latest logged period, or from the date given in onboarding.
 * Returns the date fields as null if neither exists.
 *
 * Confidence levels (from API.md):
 *  none   → 0 completed cycles
 *  low    → 1 completed cycle
 *  medium → 2 completed cycles
 *  high   → 3+ completed cycles
 *
 * @param {string} userId
 * @param {object} [options]
 * @param {number} [options.cycleLength]     - from user profile (fallback)
 * @param {number} [options.periodLength]    - from user profile
 * @param {Date}   [options.lastPeriodDate]  - from user profile (onboarding)
 * @param {boolean} [options.useOwnLengths]  - use the profile lengths, not the logged averages
 * @param {Date}   [options.today]           - the user's local date
 * @returns {object} predictions object
 */
export const getPredictions = async (userId, {
  cycleLength = 28,
  periodLength = 5,
  lastPeriodDate = null,
  useOwnLengths = false,
  today = todayUTC(),
} = {}) => {
  // Get average from actual logged cycles (most accurate)
  const averages = await getAverages(userId);

  // Use logged averages if available, unless the user prefers their own numbers
  const avgCycleLength  = (!useOwnLengths && averages.cycles.average) || cycleLength;
  const avgPeriodLength = (!useOwnLengths && averages.periodLength) || periodLength;
  const { count } = averages;
  const { isRegular, shortest, longest } = averages.cycles;
  const logged = {
    loggedCycleLength:  averages.cycles.average,
    loggedPeriodLength: averages.periodLength,
    isRegular,
    uncountedCycles:    averages.uncounted,
    useOwnLengths,
  };

  // Get the most recent cycle to find the last period start date
  const lastCycle = await CycleLog.findOne({ userId })
    .sort({ startDate: -1 })
    .lean();

  // Latest known period start, whichever source it came from
  const knownStarts = [lastCycle?.startDate, lastPeriodDate].filter(Boolean).map(toMidnightUTC);

  // No cycle data at all — return all nulls
  if (knownStarts.length === 0) {
    return {
      nextPeriodDate:      null,
      nextPeriodEarliest:  null,
      nextPeriodLatest:    null,
      daysUntilNextPeriod: null,
      ovulationDate:       null,
      fertileWindowStart:  null,
      fertileWindowEnd:    null,
      currentPhase:        null,
      currentCycleDay:     null,
      currentPeriodLength: null,
      needsEndDate:        false,
      isLate:              false,
      daysLate:            0,
      averageCycleLength:  null,
      averagePeriodLength: avgPeriodLength,
      basedOnCycles:       0,
      confidence:          'none',
      ...logged,
    };
  }

  const lastStart = new Date(Math.max(...knownStarts));
  // After flying west the calendar can be a day behind the logged start: that is still day 1
  if (today < lastStart) today = lastStart;

  // Current cycle day (1-indexed)
  const currentCycleDay = daysBetween(lastStart, today) + 1;

  // Next period = last start + average cycle length
  const nextPeriodDate      = addDays(lastStart, avgCycleLength);
  // Cycles that vary give a range instead of one exact day
  const hasRange            = isRegular === false && !useOwnLengths;
  const nextPeriodEarliest  = hasRange ? addDays(lastStart, shortest) : null;
  const nextPeriodLatest    = hasRange ? addDays(lastStart, longest) : null;
  const isLate              = today > nextPeriodDate;
  const daysFromDue         = daysBetween(today, nextPeriodDate);

  // Ovulation = cycleLength - 14 days from last start
  // (luteal phase is fixed at ~14 days)
  const ovulationDate    = addDays(lastStart, avgCycleLength - 14);

  // Fertile window: 5 days before ovulation to 1 day after, inside this cycle.
  // In short cycles it can overlap the period, which is real, so those days are kept.
  const fertileWindowStart = addDays(lastStart, Math.max(0, avgCycleLength - 14 - 5));
  const fertileWindowEnd   = addDays(ovulationDate, 1);

  // Current phase. What was logged for this period comes before the usual length.
  const isLogged     = lastCycle && +toMidnightUTC(lastCycle.startDate) === +lastStart;
  const isOpen       = Boolean(isLogged && !lastCycle.endDate);
  const isActive     = isOpen && currentCycleDay <= MAX_DAYS_AFTER_START + 1;
  const thisPeriod   = isLogged && lastCycle.endDate ? daysBetween(lastStart, lastCycle.endDate) + 1 : avgPeriodLength;
  const currentPhase = isActive ? 'menstrual' : determineCurrentPhase(today, lastStart, avgCycleLength, thisPeriod);

  return {
    nextPeriodDate,
    nextPeriodEarliest,
    nextPeriodLatest,
    daysUntilNextPeriod: isLate ? 0 : daysFromDue,
    isLate,
    daysLate:            isLate ? daysFromDue : 0,
    ovulationDate,
    fertileWindowStart,
    fertileWindowEnd,
    currentPhase,
    currentCycleDay,
    currentPeriodLength: thisPeriod,
    needsEndDate:        isOpen && !isActive, // longer than a period can be, so its last day was not logged
    averageCycleLength:  avgCycleLength,
    averagePeriodLength: avgPeriodLength,
    basedOnCycles:       count,
    confidence:          determineConfidence(count),
    ...logged,
  };
};