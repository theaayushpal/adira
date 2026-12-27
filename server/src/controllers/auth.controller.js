import passport from 'passport';
import crypto from 'node:crypto';
import {
  registerUser,
  loginUser,
  findOrCreateGoogleUser,
  endSessions,
} from '../services/auth.service.js';
import { startDemo } from '../services/demo.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isGoogleOAuthConfigured } from '../config/passport.js';
import {
  AUTH_COOKIE_NAME, OAUTH_STATE_COOKIE_NAME, cookieOptions, parseCookie,
  setAuthCookie, clearAuthCookie, createCsrfToken, CSRF_COOKIE_NAME, matchesOAuthState,
} from '../utils/authCookie.js';

/**
 * auth.controller.js
 * Handles all authentication HTTP concerns.
 * No business logic here — delegates everything to auth.service.js.
 *
 * Controllers:
 *  - register         → POST /api/v1/auth/register
 *  - login            → POST /api/v1/auth/login
 *  - demo             → POST /api/v1/auth/demo
 *  - googleAuth       → GET  /api/v1/auth/google  (redirect only)
 *  - googleCallback   → GET  /api/v1/auth/google/callback
 *  - logout           → POST /api/v1/auth/logout
 *  - getMe            → GET  /api/v1/auth/me
 */

// ── Email / Password ──────────────────────────────────────────────

/**
 * register
 * POST /api/v1/auth/register
 * Creates a new local user account and returns a JWT.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const { user, token } = await registerUser({ name, email, password });
  setAuthCookie(res, token);

  return ApiResponse.send(res, 201, 'Account created successfully', { user });
});

/**
 * login
 * POST /api/v1/auth/login
 * Verifies email + password and returns a JWT.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const { user, token } = await loginUser({ email, password });
  setAuthCookie(res, token);

  return ApiResponse.send(res, 200, 'Login successful', { user });
});

/**
 * demo
 * POST /api/v1/auth/demo
 * Signs the visitor in to a new temporary account with made-up data.
 */
export const demo = asyncHandler(async (req, res) => {
  const { user, token } = await startDemo({ today: req.today, time: req.time });
  setAuthCookie(res, token);

  return ApiResponse.send(res, 201, 'Demo started', { user });
});

const frontendRedirect = (path, errorCode) => {
  const target = new URL(path, process.env.CLIENT_ORIGIN);
  if (errorCode) target.searchParams.set('error', errorCode);
  return target.toString();
};

/**
 * getProviders
 * GET /api/v1/auth/providers
 * Lets the frontend hide sign-in methods this server cannot use.
 */
export const getProviders = (req, res) =>
  ApiResponse.send(res, 200, 'Sign-in methods retrieved', { google: isGoogleOAuthConfigured() });

// ── Google OAuth ──────────────────────────────────────────────────

/**
 * googleAuth
 * GET /api/v1/auth/google
 * Initiates the Google OAuth flow.
 * Passport redirects the user to Google's consent screen.
 * This controller itself never runs — Passport intercepts first.
 */
const requireGoogleOAuth = (req, res, next) => {
  if (!isGoogleOAuthConfigured()) {
    return next(new ApiError(503, 'Google sign-in is not configured'));
  }

  return next();
};

export const googleAuth = [
  requireGoogleOAuth,
  (req, res, next) => {
    const state = crypto.randomBytes(32).toString('base64url');
    res.cookie(OAUTH_STATE_COOKIE_NAME, state, cookieOptions({
      path: '/api/v1/auth/google',
      maxAge: 10 * 60 * 1000,
    }));
    return passport.authenticate('google', {
      scope: ['profile', 'email'],
      session: false,
      state,
    })(req, res, next);
  },
];

/**
 * googleCallback
 * GET /api/v1/auth/google/callback
 * Handles Google's redirect after user approves OAuth.
 *
 * Two-step middleware:
 *  Step 1 — passportCallback: runs Passport authentication,
 *            populates req.user with { user, token } from auth.service
 *  Step 2 — handleCallback: sends the JSON response
 *
 * We use a custom callback instead of passport.authenticate() directly
 * so we can control the error response format (standard ApiError shape).
 */
export const googleCallback = [
  requireGoogleOAuth,

  // Validate the one-time state stored in a short-lived, HttpOnly cookie.
  (req, res, next) => {
    const expected = parseCookie(req, OAUTH_STATE_COOKIE_NAME);
    const provided = typeof req.query.state === 'string' ? req.query.state : '';
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, cookieOptions({ path: '/api/v1/auth/google' }));
    if (!matchesOAuthState(expected, provided)) {
      return res.redirect(frontendRedirect('/login', 'google_auth_failed'));
    }
    return next();
  },

  (req, res, next) => {
    passport.authenticate('google', { session: false }, (err, result) => {
      if (err || !result) {
        return res.redirect(frontendRedirect('/login', 'google_auth_failed'));
      }
      req.authResult = result;
      return next();
    })(req, res, next);
  },

  asyncHandler(async (req, res) => {
    const { user, token } = req.authResult;
    setAuthCookie(res, token);
    return res.redirect(frontendRedirect('/auth/callback'));
  }),
];

// ── Session ───────────────────────────────────────────────────────

/**
 * logout
 * POST /api/v1/auth/logout
 * Clears the cookies and ends every session of this account, so a copied
 * session cookie stops working too. Other devices have to sign in again.
 */
export const logout = asyncHandler(async (req, res) => {
  await endSessions(req.user._id);
  clearAuthCookie(res);
  res.clearCookie(CSRF_COOKIE_NAME, cookieOptions({ httpOnly: false }));
  return ApiResponse.send(res, 200, 'Logged out successfully', {});
});

/**
 * getMe
 * GET /api/v1/auth/me
 * Returns the currently authenticated user's profile.
 * req.user is populated by the authenticate middleware.
 * Used by the frontend on app load to restore session state.
 */
export const getCsrfToken = asyncHandler(async (req, res) => {
  const sessionToken = parseCookie(req, AUTH_COOKIE_NAME);
  const csrfToken = createCsrfToken(Date.now(), sessionToken);
  res.cookie(CSRF_COOKIE_NAME, csrfToken, cookieOptions({
    httpOnly: false,
    maxAge: 2 * 60 * 60 * 1000,
  }));
  return ApiResponse.send(res, 200, 'CSRF token issued', { csrfToken });
});

export const getMe = asyncHandler(async (req, res) => {
  // req.user is already set by authenticate middleware
  // toSafeObject() strips password, googleId, __v
  return ApiResponse.send(res, 200, 'User retrieved', {
    user: req.user.toSafeObject(),
  });
});
