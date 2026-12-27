import {
  startCycle,
  updateCycleDates,
  updateCycleNotes,
  deleteCycle,
  logFlow,
  getCycles,
  getActiveCycle,
  getCycleById,
  getPredictions,
} from '../services/period.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * period.controller.js
 * Handles all Period Tracker HTTP concerns.
 * No business logic here — delegates everything to period.service.js.
 *
 * Controllers:
 *  - getAllCycles      → GET   /api/v1/cycles
 *  - createCycle      → POST  /api/v1/cycles
 *  - getActive        → GET   /api/v1/cycles/active
 *  - getPredictions   → GET   /api/v1/cycles/predictions
 *  - getCycle         → GET   /api/v1/cycles/:cycleId
 *  - patchCycle       → PATCH /api/v1/cycles/:cycleId
 *  - removeCycle      → DELETE /api/v1/cycles/:cycleId
 *  - addFlow          → POST  /api/v1/cycles/:cycleId/flow
 *
 * req.user is always populated by authenticate middleware.
 * Never trust req.body or req.params for userId — always use req.user._id.
 */

// ── GET /api/v1/cycles ────────────────────────────────────────────

/**
 * getAllCycles
 * Returns paginated cycle history for the current user, newest first.
 */
export const getAllCycles = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;

  const result = await getCycles(
    req.user._id.toString(),
    page,
    limit
  );

  return ApiResponse.send(res, 200, 'Cycles retrieved', result);
});

// ── POST /api/v1/cycles ───────────────────────────────────────────

/**
 * createCycle
 * Logs a period. startDate defaults to today; with endDate it is saved as finished.
 */
export const createCycle = asyncHandler(async (req, res) => {
  const { startDate, endDate, time } = req.body ?? {};

  const cycle = await startCycle(
    req.user._id.toString(),
    { startDate, endDate, time },
    { today: req.today, time: req.time }
  );

  return ApiResponse.send(res, 201, 'Cycle started', { cycle });
});

// ── GET /api/v1/cycles/active ─────────────────────────────────────

/**
 * getActive
 * Returns the currently active cycle (endDate: null).
 * Returns cycle: null if no active cycle — not an error.
 */
export const getActive = asyncHandler(async (req, res) => {
  const cycle = await getActiveCycle(req.user._id.toString());

  const message = cycle ? 'Active cycle retrieved' : 'No active cycle';

  return ApiResponse.send(res, 200, message, { cycle });
});

// ── GET /api/v1/cycles/predictions ───────────────────────────────

/**
 * getCyclePredictions
 * Calculates and returns next period, ovulation, fertile window,
 * current phase, and confidence level.
 * Falls back to user profile cycle/period length for new users.
 */
export const getCyclePredictions = asyncHandler(async (req, res) => {
  const { cycleLength, periodLength, lastPeriodDate, useOwnLengths } = req.user.profile;

  const predictions = await getPredictions(req.user._id.toString(), {
    cycleLength,
    periodLength,
    lastPeriodDate,
    useOwnLengths,
    today: req.today,
  });

  return ApiResponse.send(res, 200, 'Predictions calculated', { predictions });
});

// ── GET /api/v1/cycles/:cycleId ───────────────────────────────────

/**
 * getCycle
 * Returns a single cycle by ID with ownership check.
 */
export const getCycle = asyncHandler(async (req, res) => {
  const cycle = await getCycleById(
    req.user._id.toString(),
    req.params.cycleId
  );

  return ApiResponse.send(res, 200, 'Cycle retrieved', { cycle });
});

// ── PATCH /api/v1/cycles/:cycleId ────────────────────────────────

/**
 * patchCycle
 * Ends an active cycle, or corrects a logged one, when startDate or endDate is provided.
 * Updates notes when only notes is provided.
 */
export const patchCycle = asyncHandler(async (req, res) => {
  const userId  = req.user._id.toString();
  const { cycleId } = req.params;
  const { startDate, endDate, time, notes } = req.body;

  let cycle;

  if (startDate || endDate || time) {
    // Recalculates phases, lengths and isRegular
    cycle = await updateCycleDates(userId, cycleId, { startDate, endDate, time, notes },
      { today: req.today, time: req.time });
  } else {
    // Notes-only update
    cycle = await updateCycleNotes(userId, cycleId, notes);
  }

  return ApiResponse.send(res, 200, 'Cycle updated', { cycle });
});

// ── DELETE /api/v1/cycles/:cycleId ───────────────────────────────

/**
 * removeCycle
 * Permanently deletes a logged cycle.
 */
export const removeCycle = asyncHandler(async (req, res) => {
  await deleteCycle(req.user._id.toString(), req.params.cycleId);

  return ApiResponse.send(res, 200, 'Cycle deleted', {});
});

// ── POST /api/v1/cycles/:cycleId/flow ────────────────────────────

/**
 * addFlow
 * Upserts a flow intensity entry for a specific day.
 * Replaces existing entry for the same date — no 409.
 */
export const addFlow = asyncHandler(async (req, res) => {
  const { cycleId }           = req.params;
  const { date, intensity }   = req.body;

  const flow = await logFlow(
    req.user._id.toString(),
    cycleId,
    date,
    intensity,
    req.today
  );

  return ApiResponse.send(res, 200, 'Flow logged', { flow });
});