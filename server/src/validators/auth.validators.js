import { body } from 'express-validator';
import { LIMITS } from '../config/constants.js';

/**
 * auth.validators.js
 * express-validator rule chains for authentication routes.
 * These arrays are passed as middleware before the validate middleware
 * and before the controller in each route.
 *
 * Usage in auth.routes.js:
 *   import { registerRules, loginRules } from '../validators/auth.validators.js';
 *   router.post('/register', registerRules, validate, register);
 *   router.post('/login',    loginRules,    validate, login);
 *
 * Rules match exactly what is specified in API.md validation section.
 */

// ── Register rules ────────────────────────────────────────────────
export const registerRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address'),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number')
    .custom((value) => Buffer.byteLength(String(value)) <= LIMITS.PASSWORD_BYTES_MAX)
    .withMessage(`Password must be ${LIMITS.PASSWORD_BYTES_MAX} characters or fewer`),
];

// ── Login rules ───────────────────────────────────────────────────
export const loginRules = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address'),

  body('password')
    .notEmpty()
    .withMessage('Password is required'),

  // Note: password strength is NOT re-validated on login —
  // only checked during registration. A user who registered before
  // the strength rules were added must still be able to log in.
];