import User from '../models/User.js';
import { verifyToken } from '../services/auth.service.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { AUTH_COOKIE_NAME, parseCookie } from '../utils/authCookie.js';

/**
 * authenticate.js
 * JWT verification middleware — applied to every protected route.
 *
 * Flow:
 *  1. Read the JWT from the HttpOnly session cookie
 *  2. Verify JWT signature and expiry via auth.service
 *  3. Look up user in DB to confirm they still exist and are not banned
 *  4. Attach user document to req.user
 *  5. Call next() — request proceeds to controller
 *
 * On any failure → throws ApiError(401) which errorHandler catches.
 *
 * Usage in a route file:
 *   import authenticate from '../middleware/authenticate.js';
 *   router.get('/me', authenticate, getMe);
 */
const authenticate = asyncHandler(async (req, res, next) => {
  // ── 1. Extract token ───────────────────────────────────────────
  const token = parseCookie(req, AUTH_COOKIE_NAME);
  if (!token) throw new ApiError(401, 'Access denied. No valid session cookie provided.');

  // ── 2. Verify token ────────────────────────────────────────────
  // verifyToken throws ApiError(401) on invalid or expired token
  const decoded = verifyToken(token);

  // ── 3. Confirm user still exists and is active ─────────────────
  // This check prevents deleted or banned users from using old tokens.
  const user = await User.findById(decoded.userId).select('-password -googleId -__v');

  if (!user) {
    throw new ApiError(401, 'User no longer exists. Please sign in again.');
  }

  if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, 'Your session has ended. Please sign in again.');
  }

  if (user.isBanned) {
    throw new ApiError(403, 'Your account has been suspended. Please contact support.');
  }

  // ── 4. Attach user to request ──────────────────────────────────
  // Controllers access the current user via req.user
  // Never trust req.body for userId — always use req.user.id
  req.user = user;

  // ── 5. Update last active timestamp ───────────────────────────
  // Fire and forget — do not await, keeps request fast
  User.findByIdAndUpdate(decoded.userId, {
  lastActiveAt: new Date(),
}).catch(() => {});

  next();
});

export default authenticate;