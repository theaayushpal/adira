import mongoose from 'mongoose';
import CycleLog from '../models/CycleLog.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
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
 *  - startCycle           → create a new cycle log
 *  - endCycle             → close cycle, calculate phases + lengths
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
 * getAverageCycleLength
 * Averages the user's last 6 completed cycles.
 * A first cycle has no length yet (nothing to measure from), so it counts
 * towards `count` but not towards the average.
 *
 * @param {string} userId
 * @returns {{ average: number|null, count: number }}
 */
const getAverageCycleLength = async (userId) => {
  const completedCycles = await CycleLog.find({
    userId,
    endDate: { $ne: null },
  })
    .sort({ startDate: -1 })
    .limit(6)
    .select('cycleLength');

  const lengths = completedCycles.map((c) => c.cycleLength).filter((length) => length != null);
  const average = lengths.length > 0
    ? Math.round(lengths.reduce((sum, length) => sum + length, 0) / lengths.length)
    : null;

  return { average, count: completedCycles.length };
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

// ─────────────────────────────────────────────────────────────────
// Service functions
// ─────────────────────────────────────────────────────────────────

/**
 * startCycle
 * Creates a new cycle log for the user.
 * Validates:
 *  - startDate not in the future
 *  - startDate not more than 7 days in the past
 *  - no currently active cycle exists (endDate: null)
 *
 * @param {string} userId
 * @param {string|Date} startDate - ISO date string or Date object
 * @param {Date} today - the user's local date
 * @returns {object} the created cycle document
 */
export const startCycle = async (userId, startDate, today = todayUTC()) => {
  const start = toMidnightUTC(startDate || today);

  // Must not be in the future
  if (start > today) {
    throw new ApiError(400, 'Start date cannot be in the future');
  }

  // Backdating limit: max 7 days in the past
  const sevenDaysAgo = addDays(today, -LIMITS.BACKDATE_DAYS_MAX);
  if (start < sevenDaysAgo) {
    throw new ApiError(
      400,
      `Start date cannot be more than ${LIMITS.BACKDATE_DAYS_MAX} days in the past`
    );
  }

  // Check for an existing active cycle
  const activeCycle = await CycleLog.findOne({ userId, endDate: null });
  if (activeCycle) {
    throw new ApiError(409, 'A cycle is already active. End the current cycle before starting a new one.');
  }

  // Must come after every period already logged
  const overlapping = await CycleLog.exists({
    userId,
    $or: [{ startDate: { $gte: start } }, { endDate: { $gte: start } }],
  });
  if (overlapping) {
    throw new ApiError(409, 'Start date overlaps a period you have already logged');
  }

  const cycle = await CycleLog.create({
    userId,
    startDate: start,
  });

  await User.updateOne({ _id: userId }, { $set: { 'profile.lastPeriodDate': start } });

  return cycle.toObject();
};

/**
 * endCycle
 * Closes the cycle by setting endDate.
 * Automatically calculates:
 *  - periodLength (endDate - startDate)
 *  - cycleLength  (startDate of this cycle - startDate of previous cycle)
 *  - all four phases
 *  - isRegular (deviation from average < 7 days)
 *
 * @param {string} userId
 * @param {string} cycleId
 * @param {string|Date} endDate
 * @param {string} notes  - optional
 * @param {Date} today - the user's local date
 * @returns {object} updated cycle document
 */
export const endCycle = async (userId, cycleId, endDate, notes, today = todayUTC()) => {
  validateObjectId(cycleId, 'cycle ID');

  const cycle = await CycleLog.findById(cycleId);

  if (!cycle) {
    throw new ApiError(404, 'Cycle not found');
  }

  if (cycle.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to update this cycle');
  }

  if (cycle.endDate) {
    throw new ApiError(400, 'This cycle has already been ended');
  }

  const start = toMidnightUTC(cycle.startDate);
  const end   = toMidnightUTC(endDate);

  // endDate must be on or after startDate
  if (end < start) {
    throw new ApiError(400, 'End date cannot be before start date');
  }

  // endDate must not be in the future
  if (end > today) {
    throw new ApiError(400, 'End date cannot be in the future');
  }

  // endDate must not be more than 10 days after startDate (API.md rule)
  const maxEnd = addDays(start, 10);
  if (end > maxEnd) {
    throw new ApiError(400, 'End date cannot be more than 10 days after start date');
  }

  // Calculate periodLength
  const periodLength = daysBetween(start, end) + 1; // inclusive

  // Calculate cycleLength from the previous cycle's startDate
  const previousCycle = await CycleLog.findOne({
    userId,
    startDate: { $lt: cycle.startDate },
    endDate:   { $ne: null },
  }).sort({ startDate: -1 });

  let cycleLength = null;

  if (previousCycle) {
    cycleLength = daysBetween(
      toMidnightUTC(previousCycle.startDate),
      start
    );
  }

  // Calculate phases
  const avgCycleLength = cycleLength || 28; // fallback to 28 if first cycle
  const phases         = calculatePhases(start, avgCycleLength, periodLength);

  // Determine if this cycle is regular (deviation < 7 days from average)
  const { average: historicalAvg } = await getAverageCycleLength(userId);
  const isRegular = cycleLength !== null && historicalAvg !== null
    ? Math.abs(cycleLength - historicalAvg) < 7
    : null;

  // Build update payload
  const updatePayload = {
    endDate: end,
    periodLength,
    cycleLength,
    phases,
    isRegular,
  };

  if (notes !== undefined) {
    updatePayload.notes = notes.trim() || null;
  }

  const updated = await CycleLog.findByIdAndUpdate(
    cycleId,
    { $set: updatePayload },
    { new: true, runValidators: true }
  );

  return updated.toObject();
};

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
export const logFlow = async (userId, cycleId, date, intensity, today = todayUTC()) => {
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
};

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
 * @param {Date}   [options.today]           - the user's local date
 * @returns {object} predictions object
 */
export const getPredictions = async (userId, {
  cycleLength = 28,
  periodLength = 5,
  lastPeriodDate = null,
  today = todayUTC(),
} = {}) => {
  // Get average from actual logged cycles (most accurate)
  const { average: avgFromLogs, count } = await getAverageCycleLength(userId);

  // Use logged average if available, otherwise fall back to user profile setting
  const avgCycleLength = avgFromLogs || cycleLength;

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
      daysUntilNextPeriod: null,
      ovulationDate:       null,
      fertileWindowStart:  null,
      fertileWindowEnd:    null,
      currentPhase:        null,
      currentCycleDay:     null,
      isLate:              false,
      daysLate:            0,
      averageCycleLength:  null,
      basedOnCycles:       0,
      confidence:          'none',
    };
  }

  const lastStart = new Date(Math.max(...knownStarts));

  // Current cycle day (1-indexed)
  const currentCycleDay = daysBetween(lastStart, today) + 1;

  // Next period = last start + average cycle length
  const nextPeriodDate      = addDays(lastStart, avgCycleLength);
  const isLate              = today > nextPeriodDate;
  const daysFromDue         = daysBetween(today, nextPeriodDate);

  // Ovulation = cycleLength - 14 days from last start
  // (luteal phase is fixed at ~14 days)
  const ovulationDate    = addDays(lastStart, avgCycleLength - 14);

  // Fertile window: 5 days before ovulation to 1 day after
  const fertileWindowStart = addDays(ovulationDate, -5);
  const fertileWindowEnd   = addDays(ovulationDate, 1);

  // Current phase
  const currentPhase = determineCurrentPhase(today, lastStart, avgCycleLength, periodLength);

  return {
    nextPeriodDate,
    daysUntilNextPeriod: isLate ? 0 : daysFromDue,
    isLate,
    daysLate:            isLate ? daysFromDue : 0,
    ovulationDate,
    fertileWindowStart,
    fertileWindowEnd,
    currentPhase,
    currentCycleDay,
    averageCycleLength:  avgCycleLength,
    basedOnCycles:       count,
    confidence:          determineConfidence(count),
  };
};