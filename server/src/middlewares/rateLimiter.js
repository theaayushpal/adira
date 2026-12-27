import rateLimit from 'express-rate-limit';
import { LIMITS } from '../config/constants.js';
import { needsSupport } from '../services/ask.service.js';
import { emailLookupForms } from '../utils/email.js';

/**
 * rateLimiter.js
 * The rate limiters listed in API.md Global Rules. Counts are kept in memory,
 * so they start again whenever the server restarts.
 *
 * All return the standard { success, message, errors } shape on 429
 * so the frontend gets a consistent error format.
 */

// ── Shared handler for 429 responses ─────────────────────────────
const refuse = (message) => (req, res) => res.status(429).json({ success: false, message, errors: [] });
const tooManyRequestsHandler = refuse('Too many requests. Please slow down and try again later.');

const DAY = 24 * 60 * 60 * 1000;

// ── Auth limiter ──────────────────────────────────────────────────
// Applied to: POST /api/v1/auth/*
// Stricter — prevents brute-force on the login endpoint
export const authLimiter = rateLimit({
  windowMs:         60 * 1000, // 1 minute window
  max:              10,         // 10 requests per window per IP
  standardHeaders:  true,       // Return rate limit info in RateLimit-* headers
  legacyHeaders:    false,      // Disable X-RateLimit-* legacy headers
  handler:          tooManyRequestsHandler,
  skipSuccessfulRequests: false,
});

// ── Wrong password limiter ────────────────────────────────────────
// Applied to: POST /auth/login and POST /users/me/delete, after validate
// Counts failed tries per account, wherever they come from. It works the same for
// emails with no account, so it does not reveal who has one.
export const passwordLimiter = rateLimit({
  windowMs:               LIMITS.WRONG_PASSWORD_MINUTES * 60 * 1000,
  max:                    LIMITS.WRONG_PASSWORDS_MAX,
  standardHeaders:        true,
  legacyHeaders:          false,
  keyGenerator:           (req) => emailLookupForms(req.user?.email ?? req.body.email).at(-1),
  skipSuccessfulRequests: true,
  handler: refuse(`Too many wrong tries for this account. Please wait ${LIMITS.WRONG_PASSWORD_MINUTES} minutes and try again.`),
});

// ── Demo limiter ──────────────────────────────────────────────────
// Applied to: POST /auth/demo. One visitor cannot use up all the demo accounts.
export const demoLimiter = rateLimit({
  windowMs:           DAY,
  max:                LIMITS.DEMOS_PER_DAY,
  standardHeaders:    true,
  legacyHeaders:      false,
  skipFailedRequests: true,
  handler: refuse('You’ve opened the demo many times today. Please come back tomorrow or sign up for free.'),
});

// ── Ask ADIRA limiters ───────────────────────────────────────────
// Applied to: POST /api/v1/ask, after authenticate
// No one can use up the AI's free daily allowance. Failed answers are not counted,
// and a message that needs urgent support is always answered (it never reaches the AI).
const askOptions = {
  windowMs:           DAY,
  standardHeaders:    true,
  legacyHeaders:      false,
  skipFailedRequests: true,
  skip:               (req) => needsSupport(req.body.question),
};

export const askLimiter = rateLimit({
  ...askOptions,
  max:          (req) => (req.user.isDemo ? LIMITS.DEMO_QUESTIONS_PER_DAY : LIMITS.QUESTIONS_PER_DAY),
  keyGenerator: (req) => req.user._id.toString(),
  handler: (req, res) => refuse(req.user.isDemo
    ? `The demo includes ${LIMITS.DEMO_QUESTIONS_PER_DAY} questions. Sign up for free to ask more.`
    : `You’ve asked ${LIMITS.QUESTIONS_PER_DAY} questions, which is the limit for one day. Please come back tomorrow.`)(req, res),
});

// Stops one person from asking through many accounts
export const askAddressLimiter = rateLimit({
  ...askOptions,
  max:     LIMITS.ADDRESS_QUESTIONS_PER_DAY,
  handler: refuse('Many questions have come from your network today. Please come back tomorrow.'),
});

// ── API limiter ───────────────────────────────────────────────────
// Applied to: all routes via app.js
// General protection against abuse
export const apiLimiter = rateLimit({
  windowMs:         60 * 1000, // 1 minute window
  max:              100,        // 100 requests per window per IP
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          tooManyRequestsHandler,
  skipSuccessfulRequests: false,
});
