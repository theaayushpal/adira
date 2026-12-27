import { Router } from 'express';
import {
  getMe,
  updateMe,
  updateMyPreferences,
  updateMyPrivacy,
  onboarding,
  deleteMe,
} from '../controllers/user.controller.js';
import {
  updateProfileRules,
  updatePreferencesRules,
  updatePrivacyRules,
  onboardingRules,
  deleteAccountRules,
} from '../validators/user.validators.js';
import validate from '../middlewares/validate.js';
import { passwordLimiter } from '../middlewares/rateLimiter.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * user.routes.js
 * All routes mounted at /api/v1/users
 *
 * Route map:
 *  GET   /api/v1/users/me                 → getMe
 *  PATCH /api/v1/users/me                 → updateMe
 *  PATCH /api/v1/users/me/preferences     → updateMyPreferences
 *  PATCH /api/v1/users/me/privacy         → updateMyPrivacy
 *  POST  /api/v1/users/me/onboarding      → onboarding
 *  POST  /api/v1/users/me/delete          → deleteMe
 *
 * All routes are protected — authenticate runs first on every route.
 * Middleware order per route:
 *  authenticate → [validators → validate] → controller
 *
 * Note: /me routes are ordered with specific paths (/me/preferences,
 * /me/privacy, /me/onboarding) before the generic /me PATCH to prevent
 * Express from matching the wrong handler.
 */

const router = Router();

// Apply authenticate to ALL routes in this router
// No public routes exist in the user module
router.use(authenticate);

// ── GET /api/v1/users/me ──────────────────────────────────────────
router.get('/me', getMe);

// ── PATCH /api/v1/users/me ────────────────────────────────────────
router.patch('/me', updateProfileRules, validate, updateMe);

// ── PATCH /api/v1/users/me/preferences ───────────────────────────
router.patch('/me/preferences', updatePreferencesRules, validate, updateMyPreferences);

// ── PATCH /api/v1/users/me/privacy ───────────────────────────────
router.patch('/me/privacy', updatePrivacyRules, validate, updateMyPrivacy);

// ── POST /api/v1/users/me/onboarding ─────────────────────────────
router.post('/me/onboarding', onboardingRules, validate, onboarding);

// ── POST /api/v1/users/me/delete ─────────────────────────────────
// POST rather than DELETE, because some proxies drop the body of a DELETE request
router.post('/me/delete', deleteAccountRules, validate, passwordLimiter, deleteMe);

export default router;