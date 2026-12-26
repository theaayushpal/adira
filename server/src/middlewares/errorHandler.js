import mongoose from 'mongoose';
import logger from '../utils/logger.js';

/**
 * errorHandler
 * Global error handling middleware — must be the LAST middleware registered in app.js.
 * Catches everything forwarded via next(err) from controllers and asyncHandler.
 *
 * Handles three categories:
 *  1. ApiError        — known operational errors thrown intentionally from services
 *  2. Mongoose errors — validation, cast (bad ObjectId), duplicate key
 *  3. Unknown errors  — unexpected crashes, always 500 in production
 */
const errorHandler = (err, req, res, next) => {
  // ── Default error shape ──────────────────────────────────────────
  let statusCode = err.statusCode || 500;
  let message    = err.message    || 'Internal server error';
  let errors     = err.errors     || [];

  // ── Mongoose: CastError (invalid ObjectId format) ────────────────
  // e.g. GET /cycles/not-a-valid-id
  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message    = `Invalid ${err.path}: ${err.value}`;
    errors     = [];
  }

  // ── Mongoose: ValidationError (schema-level validation failed) ───
  // e.g. required field missing on model.save()
  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message    = 'Validation failed';
    errors     = Object.values(err.errors).map((e) => ({
      field:   e.path,
      message: e.message,
    }));
  }

  // ── MongoDB: Duplicate key error (unique index violated) ─────────
  // e.g. duplicate username or googleId

  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue)[0];
    message    = `${field} already exists`;
    errors     = [{ field, message: `${field} already exists` }];
  }

  // ── JWT errors ───────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message    = 'Invalid token';
    errors     = [];
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message    = 'Token expired — please sign in again';
    errors     = [];
  }

  // ── Logging ──────────────────────────────────────────────────────
  // Log 5xx errors as errors, 4xx as warnings
  if (statusCode >= 500) {
    logger.error(`${statusCode} ${req.method} ${req.originalUrl} — ${message}`, {
      stack: err.stack,
    });
  } else {
    logger.warn(`${statusCode} ${req.method} ${req.originalUrl} — ${message}`);
  }

  // ── Response ─────────────────────────────────────────────────────
  // Never leak stack traces or internal error details to the client in production
  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500 && process.env.NODE_ENV === 'production'
        ? 'Something went wrong. Please try again later.'
        : message,
    errors,
  });
};

export default errorHandler;
