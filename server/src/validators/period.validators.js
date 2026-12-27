import { body, param, query } from 'express-validator';
import { FLOW_INTENSITY, LIMITS } from '../config/constants.js';
import { addDays, toMidnightUTC } from '../utils/dateHelpers.js';
import { timeRule } from './symptom.validators.js';

/**
 * period.validators.js
 * express-validator rule chains for the Period Tracker module.
 *
 * Exported rule sets:
 *  - startCycleRules   → POST  /api/v1/cycles
 *  - updateCycleRules  → PATCH /api/v1/cycles/:cycleId
 *  - logFlowRules      → POST  /api/v1/cycles/:cycleId/flow
 *  - cycleIdRules      → any route with :cycleId param
 *  - paginationRules   → GET   /api/v1/cycles
 *
 * Cross-field validation (endDate vs startDate comparison against DB values)
 * is handled in period.service.js where DB reads are available.
 */

// ── Reusable: validate :cycleId param ─────────────────────────────
export const cycleIdRules = [
  param('cycleId')
    .notEmpty()
    .withMessage('Cycle ID is required')
    .isMongoId()
    .withMessage('Invalid cycle ID'),
];

// ── Reusable: validate :date param ────────────────────────────────
export const dateparamRules = [
  param('date')
    .notEmpty()
    .withMessage('Date parameter is required')
    .isISO8601({ strict: true })
    .withMessage('Date must be a valid ISO 8601 date'),
];

// ── Reusable: optional endDate ────────────────────────────────────
const endDateRule = body('endDate')
  .optional()
  .isISO8601({ strict: true })
  .withMessage('End date must be a valid ISO 8601 date (e.g. 2026-07-09)')
  .toDate()
  .custom((value, { req }) => {
    if (toMidnightUTC(value) > req.today) {
      throw new Error('End date cannot be in the future');
    }

    return true;
  });

// ── POST /cycles ──────────────────────────────────────────────────
export const startCycleRules = [
  body('startDate')
    .optional() // defaults to today in service if not provided
    .isISO8601({ strict: true })
    .withMessage('Start date must be a valid ISO 8601 date (e.g. 2026-07-04)')
    .toDate()
    .custom((value, { req }) => {
      const date = toMidnightUTC(value);

      // Must not be in the future
      if (date > req.today) {
        throw new Error('Start date cannot be in the future');
      }

      // Backdating limit from constants
      if (date < addDays(req.today, -LIMITS.BACKDATE_DAYS_MAX)) {
        throw new Error('Start date cannot be more than 6 months in the past');
      }

      return true;
    }),

  endDateRule,
  timeRule,
];

// ── PATCH /cycles/:cycleId ────────────────────────────────────────
export const updateCycleRules = [
  ...cycleIdRules,

  body('startDate')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Start date must be a valid ISO 8601 date (e.g. 2026-07-04)')
    .toDate()
    .custom((value, { req }) => {
      if (toMidnightUTC(value) > req.today) {
        throw new Error('Start date cannot be in the future');
      }

      return true;
    }),

  endDateRule,
  timeRule,

  body('notes')
    .optional()
    .isString()
    .withMessage('Notes must be a string')
    .isLength({ max: LIMITS.NOTES_MAX })
    .withMessage(`Notes cannot exceed ${LIMITS.NOTES_MAX} characters`)
    .trim(),

  // Without this, an empty update would erase the saved notes
  body().custom((value) => {
    if ([value?.startDate, value?.endDate, value?.time, value?.notes].every((field) => field === undefined)) {
      throw new Error('Provide a start date, end date, time or notes to update');
    }
    return true;
  }),
];

// ── POST /cycles/:cycleId/flow ────────────────────────────────────
export const logFlowRules = [
  ...cycleIdRules,

  body('date')
    .notEmpty()
    .withMessage('Date is required')
    .isISO8601({ strict: true })
    .withMessage('Date must be a valid ISO 8601 date')
    .toDate()
    .custom((value, { req }) => {
      if (toMidnightUTC(value) > req.today) {
        throw new Error('Flow date cannot be in the future');
      }

      return true;
    }),

  body('intensity')
    .notEmpty()
    .withMessage('Intensity is required')
    .isIn(Object.values(FLOW_INTENSITY))
    .withMessage(
      `Intensity must be one of: ${Object.values(FLOW_INTENSITY).join(', ')}`
    ),
];

// ── GET /cycles (pagination) ──────────────────────────────────────
export const paginationRules = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
    .toInt(),
];