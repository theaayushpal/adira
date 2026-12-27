import { Router } from 'express';
import {
  register,
  login,
  demo,
  googleAuth,
  googleCallback,
  logout,
  getMe,
  getCsrfToken,
  getProviders,
} from '../controllers/auth.controller.js';
import { registerRules, loginRules } from '../validators/auth.validators.js';
import validate from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';
import { authLimiter, demoLimiter, passwordLimiter } from '../middlewares/rateLimiter.js';

/**
 * auth.routes.js
 * All routes mounted at /api/v1/auth
 *
 * Route map:
 *  POST /api/v1/auth/register            → register (public)
 *  POST /api/v1/auth/login               → login    (public)
 *  POST /api/v1/auth/demo                → demo     (public)
 *  GET  /api/v1/auth/providers           → getProviders (public)
 *  GET  /api/v1/auth/google              → googleAuth (public, Passport redirect)
 *  GET  /api/v1/auth/google/callback     → googleCallback (public, Passport callback)
 *  POST /api/v1/auth/logout              → logout   (protected)
 *  GET  /api/v1/auth/me                  → getMe    (protected)
 *
 * Middleware order per route:
 *  Public write routes  → authLimiter → validators → validate → controller
 *  Protected routes     → authenticate → controller
 *  Google routes        → authLimiter → Passport handles internally
 */

const router = Router();

// GET /api/v1/auth/csrf-token — browser obtains a signed token before writes.
router.get('/csrf-token', getCsrfToken);

// GET /api/v1/auth/providers — which optional sign-in methods are set up.
router.get('/providers', getProviders);

// ── Email / Password ──────────────────────────────────────────────

// POST /api/v1/auth/register
// Rate limited — prevents bulk account creation
router.post('/register', authLimiter, registerRules, validate, register);

// POST /api/v1/auth/login
// Rate limited — prevents brute force
router.post('/login', authLimiter, loginRules, validate, passwordLimiter, login);

// POST /api/v1/auth/demo
// Rate limited — each one creates a temporary account
router.post('/demo', authLimiter, demoLimiter, demo);

// ── Google OAuth ──────────────────────────────────────────────────

// GET /api/v1/auth/google
// Redirects browser to Google consent screen
router.get('/google', authLimiter, googleAuth);

// GET /api/v1/auth/google/callback
// Google redirects here after user approves
// No authLimiter here — Google controls the redirect, not the user directly
router.get('/google/callback', googleCallback);

// ── Protected ─────────────────────────────────────────────────────

// POST /api/v1/auth/logout
router.post('/logout', authenticate, logout);

// GET /api/v1/auth/me
// Called by frontend on app load to restore auth state
router.get('/me', authenticate, getMe);

export default router;