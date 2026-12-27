import mongoose from 'mongoose';
import SymptomLog from '../models/SymptomLog.js';
import CycleLog from '../models/CycleLog.js';
import ApiError from '../utils/ApiError.js';
import { toMidnightUTC } from '../utils/dateHelpers.js';
import { PAGINATION } from '../config/constants.js';

/**
 * symptom.service.js
 * All business logic for the Symptom Tracker module.
 * No req/res — pure data in, data out.
 *
 * Functions:
 *  - createLog         → add a symptom log for today or a past day
 *  - updateLog         → partial update an existing log (PATCH semantics)
 *  - deleteLog         → hard delete a log with ownership check
 *  - getHistory        → paginated history with date + cycle filters
 *
 * Design decisions:
 *  - cycleLogId is auto-linked if an active cycle exists on log date
 *  - All fields are optional — partial saves always valid
 *  - Updates use $set with dot notation — never overwrites unrelated fields
 */

// ─────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────

/**
 * validateObjectId
 * Throws 400 if the given string is not a valid MongoDB ObjectId.
 * @param {string} id
 * @param {string} label
 */
const validateObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

/**
 * findActiveCycleId
 * Finds the active cycle log for a user on a given date.
 * Returns the cycleLogId to auto-link, or null if none.
 *
 * A cycle is considered active for a date if:
 *  - startDate <= date AND endDate is null OR endDate >= date
 *
 * @param {string} userId
 * @param {Date}   date - midnight UTC
 * @returns {mongoose.Types.ObjectId|null}
 */
const findActiveCycleId = async (userId, date) => {
  const cycle = await CycleLog.findOne({
    userId,
    startDate: { $lte: date },
    $or: [
      { endDate: null },
      { endDate: { $gte: date } },
    ],
  }).select('_id');

  return cycle ? cycle._id : null;
};

/** An answer counts even when it is 0 or false; only nothing, or an empty list, does not. */
const assertNotEmpty = ({ physical, emotional, lifestyle }) => {
  const answers = [physical, emotional, lifestyle].flatMap((group) => Object.values(group ?? {})).flat();
  if (answers.every((answer) => answer == null || String(answer).trim() === '')) {
    throw new ApiError(400, 'Choose at least one thing to save');
  }
};

/** A log can't be for a time that hasn't happened yet. */
export const assertNotLater = (date, time, now) => {
  if (+date === +now.today && time > now.time) throw new ApiError(400, 'This time hasn’t happened yet today');
};

/**
 * buildUpdatePayload
 * Converts a flat request body into dot-notation $set fields.
 * Only includes fields that were explicitly provided (not undefined).
 * This ensures PATCH semantics — unset fields are preserved in DB.
 *
 * @param {object} body - { physical, emotional, lifestyle }
 * @returns {object} dot-notation update object
 */
const buildUpdatePayload = (body) => {
  const set = {};
  const { date, time, physical, emotional, lifestyle } = body;

  if (date !== undefined) set.date = toMidnightUTC(date);
  if (time !== undefined) set.time = time;

  if (physical) {
    const p = physical;
    if (p.cramps           !== undefined) set['physical.cramps']           = p.cramps;
    if (p.bloating         !== undefined) set['physical.bloating']         = p.bloating;
    if (p.headache         !== undefined) set['physical.headache']         = p.headache;
    if (p.backPain         !== undefined) set['physical.backPain']         = p.backPain;
    if (p.breastTenderness !== undefined) set['physical.breastTenderness'] = p.breastTenderness;
    if (p.nausea           !== undefined) set['physical.nausea']           = p.nausea;
    if (p.fatigue          !== undefined) set['physical.fatigue']          = p.fatigue;
    if (p.acne             !== undefined) set['physical.acne']             = p.acne;
    if (p.customSymptoms   !== undefined) set['physical.customSymptoms']   = p.customSymptoms ?? [];
  }

  if (emotional) {
    const e = emotional;
    if (e.mood        !== undefined) set['emotional.mood']        = e.mood;
    if (e.energyLevel !== undefined) set['emotional.energyLevel'] = e.energyLevel;
    if (e.libido      !== undefined) set['emotional.libido']      = e.libido;
    if (e.notes       !== undefined) set['emotional.notes']       = e.notes?.trim() || null;
  }

  if (lifestyle) {
    const l = lifestyle;
    if (l.sleep        !== undefined) set['lifestyle.sleep']        = l.sleep;
    if (l.exercise     !== undefined) set['lifestyle.exercise']     = l.exercise;
    if (l.exerciseType !== undefined) set['lifestyle.exerciseType'] = l.exerciseType?.trim() || null;
    if (l.waterIntake  !== undefined) set['lifestyle.waterIntake']  = l.waterIntake;
    if (l.diet         !== undefined) set['lifestyle.diet']         = l.diet?.trim() || null;
  }

  return set;
};

// ─────────────────────────────────────────────────────────────────
// Service functions
// ─────────────────────────────────────────────────────────────────

/**
 * createLog
 * Creates a symptom log. A day can have several logs.
 * Auto-links to the period on that day, if there is one.
 *
 * @param {string} userId
 * @param {object} body - { date, time, physical, emotional, lifestyle }; date defaults to today and time to now
 * @param {{ today: Date, time: string }} now - the user's local date and time
 * @returns {object} created log document
 */
export const createLog = async (userId, body, now) => {
  const { time = now.time, physical, emotional, lifestyle } = body;
  const date = body.date ? toMidnightUTC(body.date) : now.today;
  assertNotLater(date, time, now);

  const log = new SymptomLog({
    userId,
    date,
    time,
    physical:  { ...physical, customSymptoms: physical?.customSymptoms ?? [] },
    emotional: emotional || {},
    lifestyle: lifestyle || {},
  });
  assertNotEmpty(log.toObject());
  log.cycleLogId = await findActiveCycleId(userId, date);
  await log.save();

  return log.toObject();
};

/**
 * updateLog
 * Partially updates an existing symptom log.
 * Uses dot-notation $set — only provided fields are overwritten.
 * Ownership is verified before update.
 *
 * @param {string} userId
 * @param {string} logId
 * @param {object} body - { date, time, physical, emotional, lifestyle }
 * @param {{ today: Date, time: string }} now - the user's local date and time
 * @returns {object} updated log document
 */
export const updateLog = async (userId, logId, body, now) => {
  validateObjectId(logId, 'log ID');

  const log = await SymptomLog.findById(logId);

  if (!log) {
    throw new ApiError(404, 'Symptom log not found');
  }

  if (log.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to update this log');
  }

  const setPayload = buildUpdatePayload(body);
  if (setPayload.time || setPayload.date) assertNotLater(setPayload.date ?? log.date, setPayload.time ?? log.time, now);
  if (setPayload.date) setPayload.cycleLogId = await findActiveCycleId(userId, setPayload.date);

  // Nothing provided — return log unchanged
  if (Object.keys(setPayload).length === 0) {
    return log.toObject();
  }

  if (body.physical || body.emotional || body.lifestyle) assertNotEmpty(log.set(setPayload).toObject());

  const updated = await SymptomLog.findByIdAndUpdate(
    logId,
    { $set: setPayload },
    { new: true, runValidators: true }
  );

  return updated.toObject();
};

/**
 * deleteLog
 * Hard deletes a symptom log (V1 — no soft delete).
 * Verifies ownership before deletion.
 *
 * @param {string} userId
 * @param {string} logId
 * @returns {void}
 */
export const deleteLog = async (userId, logId) => {
  validateObjectId(logId, 'log ID');

  const log = await SymptomLog.findById(logId);

  if (!log) {
    throw new ApiError(404, 'Symptom log not found');
  }

  if (log.userId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this log');
  }

  await SymptomLog.findByIdAndDelete(logId);
};

/**
 * getHistory
 * Returns paginated symptom log history for the user.
 * Supports filtering by startDate, endDate, and cycleLogId.
 *
 * @param {string} userId
 * @param {object} filters - { page, limit, startDate, endDate, cycleLogId }
 * @returns {object} { items, pagination }
 */
export const getHistory = async (userId, filters = {}) => {
  const {
    page       = PAGINATION.DEFAULT_PAGE,
    limit      = PAGINATION.SYMPTOMS_DEFAULT_LIMIT,
    startDate,
    endDate,
    cycleLogId,
  } = filters;

  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(
    parseInt(limit) || PAGINATION.SYMPTOMS_DEFAULT_LIMIT,
    PAGINATION.MAX_LIMIT
  );
  const skip = (safePage - 1) * safeLimit;

  // ── Build query ──────────────────────────────────────────────────
  const query = { userId };

  // Date range filter
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = toMidnightUTC(startDate);
    if (endDate)   query.date.$lte = toMidnightUTC(endDate);

    // Validate range order
    if (startDate && endDate && query.date.$gte > query.date.$lte) {
      throw new ApiError(400, 'startDate cannot be after endDate');
    }
  }

  // Cycle filter
  if (cycleLogId) {
    validateObjectId(cycleLogId, 'cycleLogId');
    query.cycleLogId = new mongoose.Types.ObjectId(cycleLogId);
  }

  // ── Execute query + count in parallel ───────────────────────────
  const [items, totalItems] = await Promise.all([
    SymptomLog.find(query)
      .sort({ date: -1, time: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    SymptomLog.countDocuments(query),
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