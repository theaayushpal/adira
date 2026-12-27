import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import passport from 'passport';

import { apiLimiter } from './middlewares/rateLimiter.js';
import errorHandler from './middlewares/errorHandler.js';
import router from './routes/index.js';
import logger from './utils/logger.js';
import configurePassport from './config/passport.js';
import requireCsrf from './middlewares/requireCsrf.js';
import serveWebsite from './middlewares/website.js';
import requestContext from './middlewares/requestContext.js';
import ApiError from './utils/ApiError.js';

/**
 * app.js
 * Express application setup.
 * Middleware is registered in this exact order — order matters in Express:
 *
 *  1. Helmet        — security headers first, before anything is sent
 *  2. CORS          — allow/block origins before request is processed
 *  3. Body parsers  — parse req.body before routes need it
 *  4. Morgan        — log requests after parsing, before routing
 *  5. Passport      — initialise OAuth strategy (no sessions)
 *  6. Rate limiter  — applied globally before hitting any route
 *  7. Routes        — actual API logic
 *  8. 404 handler   — catches any route not matched above
 *  9. Error handler — must be last, catches all next(err) calls
 */

const app = express();

// Number of hosting proxies in front of the app (Render: 1). Without it, every
// visitor shares one rate limit. Leave unset locally so the header is ignored.
const proxyHops = Number.parseInt(process.env.TRUST_PROXY ?? '', 10);
if (proxyHops > 0) app.set('trust proxy', proxyHops);

// Initialise Passport Google OAuth strategy
configurePassport();

// ── 1. Helmet ─────────────────────────────────────────────────────
// Sets secure HTTP response headers.
// Protects against XSS, clickjacking, MIME sniffing, and more.
app.use(helmet());

// The built website, when it shares this address. Its files do not use up the API's rate limit.
if (process.env.SERVE_CLIENT === 'true') app.use(serveWebsite());

// ── 2. CORS ───────────────────────────────────────────────────────
// Only allow requests from the React client origin defined in .env.
// Credentials: true allows the browser to send the HttpOnly auth cookie.
const corsOptions = {
  origin: (origin, callback) => {
    const allowed = process.env.CLIENT_ORIGIN;

    // Allow requests with no origin (e.g. Postman, curl, server-to-server)
    if (!origin || origin === allowed) {
      return callback(null, true);
    }

    logger.warn(`CORS blocked request from origin: ${origin}`);
    return callback(new ApiError(403, 'This origin is not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Timezone'],
  maxAge: 600, // cache preflight results for 10 minutes
};

app.use(cors(corsOptions));


// Handle preflight OPTIONS requests for all routes
// ── 3. Body parsers ───────────────────────────────────────────────
// Parse incoming JSON bodies — req.body available in all route handlers.
// Limit set to 10kb to prevent large payload abuse.
app.use(express.json({ limit: '10kb' }));

// Parse URL-encoded bodies (standard HTML form submissions).
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

app.use(requestContext);

// ── 4. Morgan request logger ──────────────────────────────────────
// Log HTTP requests in development.
// In production, structured logging is handled by Winston in errorHandler.
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  // Minimal production request log — method, url, status, response time
  app.use(
    morgan('combined', {
      stream: {
        write: (message) => logger.info(message.trim()),
      },
    })
  );
}

// ── 5. Passport ───────────────────────────────────────────────────
// Initialise Passport middleware — required for OAuth strategy to work.
// session: false because we use JWT, not server-side sessions.
app.use(passport.initialize());

// ── 6. Global rate limiter ────────────────────────────────────────
// 100 requests per minute per IP across all routes.
// The stricter authLimiter (10/min) is applied directly in auth.routes.js.
app.use(apiLimiter);

// All state-changing API requests require a valid signed CSRF token.
app.use('/api/v1', requireCsrf);

// ── 7. API routes ─────────────────────────────────────────────────
// All routes live under /api/v1
app.use('/api/v1', router);

// ── 8. 404 handler ────────────────────────────────────────────────
// Catches any request that didn't match a registered route.
// Must come after all route registrations.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    errors: [],
  });
});

// ── 9. Global error handler ───────────────────────────────────────
// Must be last — Express identifies error middleware by its 4 arguments.
// Catches all errors forwarded via next(err) from anywhere in the app.
app.use(errorHandler);

export default app;