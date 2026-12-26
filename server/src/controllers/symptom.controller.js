import {
  getTodayLog,
  createLog,
  updateLog,
  deleteLog,
  getHistory,
} from '../services/symptom.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * symptom.controller.js
 * Handles all Symptom Tracker HTTP concerns.
 * No business logic here — delegates everything to symptom.service.js.
 *
 * Controllers:
 *  - getToday       → GET    /api/v1/symptoms/today
 *  - create         → POST   /api/v1/symptoms
 *  - update         → PATCH  /api/v1/symptoms/:logId
 *  - remove         → DELETE /api/v1/symptoms/:logId
 *  - history        → GET    /api/v1/symptoms
 *
 * req.user is always populated by authenticate middleware.
 * Never trust req.body or req.params for userId — always use req.user._id.
 *
 * Route ordering note (enforced in symptom.routes.js):
 *  GET /symptoms/today must be registered BEFORE GET /symptoms/:logId
 *  to prevent Express matching "today" as a logId param.
 */

// ── GET /api/v1/symptoms/today ────────────────────────────────────

/**
 * getToday
 * Returns today's symptom log.
 * Returns log: null if none exists yet — not an error.
 * Used by frontend to pre-fill the log form.
 */
export const getToday = asyncHandler(async (req, res) => {
  const log = await getTodayLog(req.user._id.toString(), req.today);

  const message = log ? "Today's log retrieved" : 'No log for today yet';

  return ApiResponse.send(res, 200, message, { log });
});

// ── POST /api/v1/symptoms ─────────────────────────────────────────

/**
 * create
 * Creates today's symptom log.
 * Partial body accepted — no field is required.
 * Returns 409 if a log already exists for today.
 */
export const create = asyncHandler(async (req, res) => {
  const { physical, emotional, lifestyle } = req.body;

  const log = await createLog(
    req.user._id.toString(),
    { physical, emotional, lifestyle },
    req.today
  );

  return ApiResponse.send(res, 201, 'Symptom log created', { log });
});

// ── PATCH /api/v1/symptoms/:logId ─────────────────────────────────

/**
 * update
 * Partially updates an existing symptom log.
 * Only fields present in the body are updated — PATCH semantics.
 */
export const update = asyncHandler(async (req, res) => {
  const { physical, emotional, lifestyle } = req.body;

  const log = await updateLog(
    req.user._id.toString(),
    req.params.logId,
    { physical, emotional, lifestyle }
  );

  return ApiResponse.send(res, 200, 'Symptom log updated', { log });
});

// ── DELETE /api/v1/symptoms/:logId ────────────────────────────────

/**
 * remove
 * Hard deletes a symptom log with ownership check.
 * Returns empty data object on success — nothing to return.
 */
export const remove = asyncHandler(async (req, res) => {
  await deleteLog(
    req.user._id.toString(),
    req.params.logId
  );

  return ApiResponse.send(res, 200, 'Symptom log deleted', {});
});

// ── GET /api/v1/symptoms ──────────────────────────────────────────

/**
 * history
 * Returns paginated symptom log history.
 * Supports date range and cycle filters via query params.
 */
export const history = asyncHandler(async (req, res) => {
  const { page, limit, startDate, endDate, cycleLogId } = req.query;

  const result = await getHistory(req.user._id.toString(), {
    page,
    limit,
    startDate,
    endDate,
    cycleLogId,
  });

  return ApiResponse.send(res, 200, 'Symptom history retrieved', result);
});