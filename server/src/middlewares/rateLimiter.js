import rateLimit from 'express-rate-limit';

/**
 * rateLimiter.js
 * Two rate limiters as defined in API.md Global Rules:
 *
 *  - authLimiter : 10 requests/min per IP  → applied to POST /auth/*
 *  - apiLimiter  : 100 requests/min per IP → applied to all other routes
 *
 * Both return the standard { success, message, errors } shape on 429
 * so the frontend gets a consistent error format.
 */

// ── Shared handler for 429 responses ─────────────────────────────
const tooManyRequestsHandler = (req, res) => {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please slow down and try again later.',
    errors: [],
  });
};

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
