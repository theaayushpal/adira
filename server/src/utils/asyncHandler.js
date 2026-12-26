/**
 * asyncHandler
 * Wraps async route handlers to automatically catch thrown errors
 * and forward them to Express's global error handler via next(err).
 *
 * Without this, an unhandled promise rejection in a controller
 * would hang the request instead of returning an error response.
 *
 * Usage (in a controller):
 *   export const getUser = asyncHandler(async (req, res) => {
 *     const user = await UserService.findById(req.user.userId);
 *     return ApiResponse.send(res, 200, 'User retrieved', { user });
 *   });
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
