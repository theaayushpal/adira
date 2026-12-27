import { body, param, query } from 'express-validator';
import { MOODS, LIMITS, PAGINATION, TIME_OF_DAY } from '../config/constants.js';
import { addDays, toMidnightUTC } from '../utils/dateHelpers.js';

/**
 * symptom.validators.js
 * express-validator rule chains for the Symptom Tracker module.
 *
 * Exported rule sets:
 *  - createLogRules    → POST  /api/v1/symptoms
 *  - updateLogRules    → PATCH /api/v1/symptoms/:logId
 *  - logIdRules        → any route with :logId param
 *  - historyRules      → GET   /api/v1/symptoms
 *
 * All symptom fields are optional — partial logs are always valid.
 * Rules only fire when the field is present and not null; null clears a value.
 * Cross-field validation (startDate before endDate) is handled
 * in symptom.service.js where context is available.
 */

// ── Reusable: severity scale 0–5 ─────────────────────────────────
const severityField = (fieldPath, label) =>
  body(fieldPath)
    .optional({ values: 'null' })
    .isInt({ min: 0, max: 5 })
    .withMessage(`${label} must be an integer between 0 and 5`)
    .toInt();

// ── Reusable: boolean symptom field ──────────────────────────────
const booleanField = (fieldPath, label) =>
  body(fieldPath)
    .optional({ values: 'null' })
    .isBoolean()
    .withMessage(`${label} must be a boolean`)
    .toBoolean();

// ── The user's own calendar date: today or up to 6 months back ───
const dateRule = body('date')
  .optional()
  .isISO8601({ strict: true })
  .withMessage('Choose a date')
  .bail()
  .toDate()
  .custom((value, { req }) => {
    const date = toMidnightUTC(value);
    if (date > req.today) throw new Error('This date can’t be in the future');
    if (date < addDays(req.today, -LIMITS.BACKDATE_DAYS_MAX)) throw new Error('Choose a date in the last 6 months');
    return true;
  });

// ── The user's own time of day ───────────────────────────────────
export const timeRule = body('time')
  .optional()
  .isString()
  .matches(TIME_OF_DAY)
  .withMessage('Choose a time');

// ── Reusable: :logId param ────────────────────────────────────────
export const logIdRules = [
  param('logId')
    .notEmpty()
    .withMessage('Log ID is required')
    .isMongoId()
    .withMessage('Invalid log ID'),
];

// ── Shared body rules (used by both POST and PATCH) ───────────────
const symptomBodyRules = [
  // ── Physical ───────────────────────────────────────────────────
  severityField('physical.cramps',  'Cramps severity'),
  severityField('physical.fatigue', 'Fatigue severity'),

  booleanField('physical.bloating',         'Bloating'),
  booleanField('physical.headache',         'Headache'),
  booleanField('physical.backPain',         'Back pain'),
  booleanField('physical.breastTenderness', 'Breast tenderness'),
  booleanField('physical.nausea',           'Nausea'),
  booleanField('physical.acne',             'Acne'),

  body('physical.customSymptoms')
    .optional({ values: 'null' })
    .isArray({ max: LIMITS.CUSTOM_SYMPTOMS_MAX })
    .withMessage(`Cannot have more than ${LIMITS.CUSTOM_SYMPTOMS_MAX} custom symptoms`)
    .custom((arr) => {
      if (!Array.isArray(arr)) return true;
      const allValid = arr.every(
        (s) => typeof s === 'string' && s.trim().length <= LIMITS.CUSTOM_SYMPTOM_MAX
      );
      if (!allValid) {
        throw new Error(
          `Each custom symptom must be a string of max ${LIMITS.CUSTOM_SYMPTOM_MAX} characters`
        );
      }
      return true;
    }),

  // ── Emotional ──────────────────────────────────────────────────
  body('emotional.mood')
    .optional({ values: 'null' })
    .isIn(Object.values(MOODS))
    .withMessage(`Mood must be one of: ${Object.values(MOODS).join(', ')}`),

  severityField('emotional.energyLevel', 'Energy level'),
  severityField('emotional.libido',      'Libido'),

  body('emotional.notes')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Notes must be a string')
    .isLength({ max: LIMITS.NOTES_MAX })
    .withMessage(`Notes cannot exceed ${LIMITS.NOTES_MAX} characters`)
    .trim(),

  // ── Lifestyle ──────────────────────────────────────────────────
  body('lifestyle.sleep')
    .optional({ values: 'null' })
    .isFloat({ min: 0, max: 24 })
    .withMessage('Sleep must be a number between 0 and 24')
    .toFloat(),

  booleanField('lifestyle.exercise', 'Exercise'),

  body('lifestyle.exerciseType')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Exercise type must be a string')
    .isLength({ max: 100 })
    .withMessage('Exercise type cannot exceed 100 characters')
    .trim(),

  body('lifestyle.waterIntake')
    .optional({ values: 'null' })
    .isInt({ min: 0, max: 30 })
    .withMessage('Water intake must be an integer between 0 and 30')
    .toInt(),

  body('lifestyle.diet')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Diet must be a string')
    .isLength({ max: LIMITS.DIET_MAX })
    .withMessage(`Diet cannot exceed ${LIMITS.DIET_MAX} characters`)
    .trim(),
];

// ── POST /symptoms ────────────────────────────────────────────────
export const createLogRules = [dateRule, timeRule, ...symptomBodyRules];

// ── PATCH /symptoms/:logId ────────────────────────────────────────
export const updateLogRules = [
  ...logIdRules,
  dateRule, timeRule,
  ...symptomBodyRules,
];

// ── GET /symptoms (history with filters) ─────────────────────────
export const historyRules = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),

  query('limit')
    .optional()
    .isInt({ min: 1, max: PAGINATION.MAX_LIMIT })
    .withMessage(`Limit must be between 1 and ${PAGINATION.MAX_LIMIT}`)
    .toInt(),

  query('startDate')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('startDate must be a valid ISO 8601 date')
    .toDate(),

  query('endDate')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('endDate must be a valid ISO 8601 date')
    .toDate(),

  query('cycleLogId')
    .optional()
    .isMongoId()
    .withMessage('cycleLogId must be a valid ID'),
];