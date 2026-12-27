import 'dotenv/config';
import './src/config/hosting.js';
import app from './src/app.js';
import connectDB, { closeDB } from './src/config/db.js';
import logger from './src/utils/logger.js';
import shutdownServer from './src/utils/shutdownServer.js';

/**
 * server.js
 * Application entry point — the only file Node.js runs directly.
 *
 * Responsibilities (in order):
 *  1. Load environment variables via dotenv
 *  2. Validate required env vars are present
 *  3. Connect to MongoDB Atlas
 *  4. Start Express server and begin listening
 *  5. Handle uncaught exceptions and unhandled rejections
 *
 * Everything else lives in src/ — this file stays thin.
 */

// ── 1. Validate required environment variables ────────────────────
// Fail immediately with a clear message if critical vars are missing.
// Much better than a cryptic error 10 minutes into runtime.
const REQUIRED_ENV_VARS = [
  'MONGO_URI',
  'JWT_SECRET',
  'JWT_EXPIRY',
  'CLIENT_ORIGIN',
];

const missingVars = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

if (missingVars.length > 0) {
  console.error(
    `[startup] Missing required environment variables:\n  ${missingVars.join('\n  ')}\n` +
    `Copy .env.example to .env and fill in all values.`
  );
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

// ── 2. Boot sequence ──────────────────────────────────────────────
const startServer = async () => {
  // Connect to MongoDB first — app is useless without the DB
  await connectDB();

  // Start listening only after DB is confirmed connected
  // Express 5 also calls this callback when listening fails, passing the error
  const server = app.listen(PORT, async (error) => {
    if (error) {
      logger.error(error.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. Stop the other server, or set a different PORT, then try again.`
        : `Could not start the server: ${error.message}`);
      process.exitCode = 1;
      await closeDB(); // nothing left to run, so the process ends here
      return;
    }

    logger.info(`Adira API running in ${process.env.NODE_ENV} mode on port ${PORT}`);
    logger.info(`Health check → http://localhost:${PORT}/api/v1/health`);
  });

  // ── 3. Graceful shutdown ────────────────────────────────────────
  // Stop accepting HTTP requests before closing the database connection.
  let shutdownPromise;
  const handleShutdown = (signal) => {
    if (shutdownPromise) return;

    shutdownPromise = shutdownServer({
      server,
      closeDatabase: closeDB,
      logger,
      signal,
    }).catch((error) => {
      logger.error('Graceful shutdown failed', { message: error.message });
      process.exitCode = 1;
    });
  };

  process.once('SIGINT', () => handleShutdown('SIGINT'));
  process.once('SIGTERM', () => handleShutdown('SIGTERM'));
};

// ── 4. Safety nets ────────────────────────────────────────────────
// These should never fire in a well-written app —
// but if they do, log clearly and exit rather than running in a broken state.

// Synchronous errors that weren't caught anywhere
process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.message}`, { stack: err.stack });
  process.exit(1);
});

// Async promise rejections that weren't caught (e.g. missing .catch())
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Rejection: ${reason}`);
  process.exit(1);
});

// ── Start ─────────────────────────────────────────────────────────
startServer();
