/**
 * ApiError
 * Custom error class thrown from services and controllers.
 * Caught by the global errorHandler middleware and mapped to JSON responses.
 *
 * Usage:
 *   throw new ApiError(404, 'User not found');
 *   throw new ApiError(400, 'Validation failed', [{ field: 'email', message: 'Required' }]);
 */
class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.message = message;
    this.errors = errors;
    this.isOperational = true; // distinguishes known errors from unexpected ones

    // Capture stack trace, excluding constructor call from it
    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
