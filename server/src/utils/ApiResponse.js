/**
 * ApiResponse
 * Standardised success response sender.
 * Enforces the { success, message, data } shape across all endpoints.
 *
 * Usage (in a controller):
 *   return ApiResponse.send(res, 200, 'User retrieved', { user });
 *   return ApiResponse.send(res, 201, 'Post created', { post });
 */
class ApiResponse {
  /**
   * @param {import('express').Response} res
   * @param {number} statusCode - HTTP status code
   * @param {string} message    - Human-readable description
   * @param {object} data       - Payload (defaults to empty object)
   */
  static send(res, statusCode, message, data = {}) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
    });
  }
}

export default ApiResponse;
