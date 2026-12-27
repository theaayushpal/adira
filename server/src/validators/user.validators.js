import { body } from 'express-validator';
import { LIMITS, AVATAR_IDS, REMINDER_DAYS_OPTIONS, THEMES } from '../config/constants.js';
import { addDays, toMidnightUTC } from '../utils/dateHelpers.js';

/**
 * user.validators.js
 * express-validator rule chains for the User Profile module.
 *
 * Exported rule sets:
 *  - updateProfileRules      → PATCH /api/v1/users/me
 *  - updatePreferencesRules  → PATCH /api/v1/users/me/preferences
 *  - updatePrivacyRules      → PATCH /api/v1/users/me/privacy
 *  - onboardingRules         → POST  /api/v1/users/me/onboarding
 *
 * All fields are optional (PATCH semantics) — rules only fire when
 * the field is present in the request body.
 * Cross-field validation (periodLength < cycleLength) is handled
 * in user.service.js where DB values can be read for context.
 */

// Shared by onboarding and profile updates
const lastPeriodDateRule = () =>
  body('lastPeriodDate')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Last period date must be a valid ISO 8601 date')
    .toDate()
    .custom((value, { req }) => {
      // Must not be in the future (in the user's own time zone)
      const date = toMidnightUTC(value);
      if (date > req.today) {
        throw new Error('Last period date cannot be in the future');
      }
      // Must not be more than 6 months in the past (API.md rule)
      if (date < addDays(req.today, -LIMITS.BACKDATE_DAYS_MAX)) {
        throw new Error('Last period date cannot be more than 6 months in the past');
      }
      return true;
    });

// ── PATCH /users/me ───────────────────────────────────────────────
export const updateProfileRules = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name cannot be blank')
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),

  body('username')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Username cannot be blank')
    .isLength({ min: LIMITS.USERNAME_MIN, max: LIMITS.USERNAME_MAX })
    .withMessage(
      `Username must be between ${LIMITS.USERNAME_MIN} and ${LIMITS.USERNAME_MAX} characters`
    )
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),

  body('dateOfBirth')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Date of birth must be a valid ISO 8601 date')
    .toDate()
    .custom((value) => {
      if (value >= new Date()) {
        throw new Error('Date of birth cannot be in the future');
      }
      return true;
    }),

  body('cycleLength')
    .optional()
    .isInt({ min: LIMITS.CYCLE_LENGTH_MIN, max: LIMITS.CYCLE_LENGTH_MAX })
    .withMessage(
      `Cycle length must be between ${LIMITS.CYCLE_LENGTH_MIN} and ${LIMITS.CYCLE_LENGTH_MAX} days`
    )
    .toInt(),

  body('periodLength')
    .optional()
    .isInt({ min: LIMITS.PERIOD_LENGTH_MIN, max: LIMITS.PERIOD_LENGTH_MAX })
    .withMessage(
      `Period length must be between ${LIMITS.PERIOD_LENGTH_MIN} and ${LIMITS.PERIOD_LENGTH_MAX} days`
    )
    .toInt(),

  body('avatarId')
    .optional()
    .isString().bail().isIn(AVATAR_IDS)
    .withMessage('Choose one of the avatars'),

  body('useOwnLengths')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('useOwnLengths must be true or false'),

  lastPeriodDateRule(),
];

// ── PATCH /users/me/preferences ───────────────────────────────────
export const updatePreferencesRules = [
  body('notifications')
    .optional()
    .isBoolean()
    .withMessage('Notifications must be a boolean'),

  body('reminderDays')
    .optional()
    .isInt()
    .withMessage('Reminder days must be an integer')
    .toInt()
    .custom((value) => {
      if (!REMINDER_DAYS_OPTIONS.includes(value)) {
        throw new Error(
          `Reminder days must be one of: ${REMINDER_DAYS_OPTIONS.join(', ')}`
        );
      }
      return true;
    }),

  body('language')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Language cannot be blank')
    .isLength({ min: 2, max: 10 })
    .withMessage('Language must be a valid language code'),

  body('theme')
    .optional()
    .isIn(Object.values(THEMES))
    .withMessage(`Theme must be one of: ${Object.values(THEMES).join(', ')}`),
];

// ── PATCH /users/me/privacy ───────────────────────────────────────
export const updatePrivacyRules = [
  body('showInCommunity')
    .optional()
    .isBoolean()
    .withMessage('showInCommunity must be a boolean'),

  body('anonymousPosting')
    .optional()
    .isBoolean()
    .withMessage('anonymousPosting must be a boolean'),
];

// ── POST /users/me/onboarding ─────────────────────────────────────
export const onboardingRules = [
  body('cycleLength')
    .optional()
    .isInt({ min: LIMITS.CYCLE_LENGTH_MIN, max: LIMITS.CYCLE_LENGTH_MAX })
    .withMessage(
      `Cycle length must be between ${LIMITS.CYCLE_LENGTH_MIN} and ${LIMITS.CYCLE_LENGTH_MAX} days`
    )
    .toInt(),

  body('periodLength')
    .optional()
    .isInt({ min: LIMITS.PERIOD_LENGTH_MIN, max: LIMITS.PERIOD_LENGTH_MAX })
    .withMessage(
      `Period length must be between ${LIMITS.PERIOD_LENGTH_MIN} and ${LIMITS.PERIOD_LENGTH_MAX} days`
    )
    .toInt(),

  lastPeriodDateRule(),

  body('ageConfirmed')
    .custom((value) => value === true)
    .withMessage(`Please confirm you are ${LIMITS.MIN_AGE_YEARS} or older`),

  body('dateOfBirth')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Date of birth must be a valid ISO 8601 date')
    .toDate()
    .custom((value) => {
      if (value >= new Date()) {
        throw new Error('Date of birth cannot be in the future');
      }
      return true;
    }),
];

// ── POST /users/me/delete ─────────────────────────────────────────
// Which one is needed depends on the account, so the service checks that
export const deleteAccountRules = [
  body('password').optional().isString().withMessage('Enter your password.'),
  body('confirm').optional().isString().withMessage('Type DELETE to confirm.'),
];
