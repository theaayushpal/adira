import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { emailLookupForms, normaliseEmail } from '../utils/email.js';

/**
 * auth.service.js
 * Pure business logic for authentication.
 * No req/res here — only data in, data out.
 *
 * Functions:
 *  - generateToken        → signs and returns a JWT
 *  - verifyToken          → verifies a JWT and returns its payload
 *  - registerUser         → creates a new local (email/password) user
 *  - loginUser            → verifies credentials, returns user + token
 *  - findOrCreateGoogleUser → handles Google OAuth callback logic
 */

/**
 * findUserByEmail
 * Prefers an exact match, then falls back to the legacy stored form.
 */
const findUserByEmail = async (email, projection) => {
  for (const form of emailLookupForms(email)) {
    const user = await User.findOne({ email: form }).select(projection);
    if (user) return user;
  }
  return null;
};

// ── Token helpers ─────────────────────────────────────────────────

/**
 * generateToken
 * Signs a JWT with the user's id, email, and role.
 * Expiry is read from JWT_EXPIRY env var (e.g. "7d").
 *
 * @param {object} user - Mongoose user document
 * @returns {string} signed JWT
 */
export const generateToken = (user) => {
  const payload = {
    userId: user._id.toString(),
    email:  user.email,
    role:   user.role,
    tokenVersion: user.tokenVersion ?? 0,
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRY || '7d',
  });
};

/**
 * verifyToken
 * Verifies a JWT string and returns its decoded payload.
 * Throws ApiError on invalid or expired token.
 *
 * @param {string} token
 * @returns {object} decoded payload { userId, email, role, iat, exp }
 */
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Token expired — please sign in again');
    }
    throw new ApiError(401, 'Invalid token');
  }
};

// ── Email / Password auth ─────────────────────────────────────────

/**
 * registerUser
 * Creates a new local user account.
 * Password hashing is handled by the User model pre-save hook.
 *
 * @param {object} param0 - { name, email, password }
 * @returns {object} { user, token }
 */
export const registerUser = async ({ name, email, password }) => {
  // Check if email is already registered (any auth provider)
  const existing = await findUserByEmail(email);

  if (existing) {
    if (existing.authProvider === 'google') {
      throw new ApiError(
        409,
        'This email is already registered via Google Sign-In. Please login with Google.'
      );
    }
    throw new ApiError(409, 'Email already registered');
  }

  // Password hashing is handled by the User model pre-save hook.
  const user = await User.create({
    name: name.trim(),
    email: normaliseEmail(email),
    password,
    authProvider: 'local',
  });

  const token = generateToken(user);
  return { user: user.toSafeObject(), token };
};

/**
 * loginUser
 * Verifies email + password credentials.
 * Returns user and token on success.
 *
 * Security note: "Invalid email or password" is intentionally generic —
 * never reveal whether the email exists in the DB.
 *
 * @param {object} param0 - { email, password }
 * @returns {object} { user, token }
 */
export const loginUser = async ({ email, password }) => {
  // Must use .select('+password') — password is select: false on the model
  const user = await findUserByEmail(email, '+password');

  // User not found → generic error (don't reveal whether email exists)
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Google-only user trying to use password login
  if (user.authProvider === 'google' && !user.password) {
    throw new ApiError(
      401,
      'This account uses Google Sign-In. Please login with Google.'
    );
  }

  // Verify password using instance method from User model
  const isMatch = await user.comparePassword(password);

  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Update last active timestamp
  user.lastActiveAt = new Date();
  await user.save();

  const token = generateToken(user);

  return { user: user.toSafeObject(), token };
};

// ── Google OAuth auth ─────────────────────────────────────────────

/**
 * findOrCreateGoogleUser
 * Handles the Google OAuth callback.
 *
 * Logic (from ARCHITECTURE.md Flow B):
 *  1. Look up user by googleId → return if found
 *  2. Look up user by email → link googleId, drop the unverified password
 *  3. Neither found → create new user with authProvider: "google"
 *
 * @param {object} profile - Google profile from Passport.js
 * @param {string} profile.googleId
 * @param {string} profile.email
 * @param {string} profile.name
 * @param {string} profile.avatar
 * @returns {object} { user, token }
 */
export const findOrCreateGoogleUser = async ({ googleId, email, name, avatar, verifiedEmail }) => {
  if (verifiedEmail !== true) {
    throw new ApiError(403, 'A verified Google email is required');
  }
  // ── Step 1: existing Google user ─────────────────────────────────
  let user = await User.findOne({ googleId });

  if (user) {
    user.lastActiveAt = new Date();
    await user.save();
    const token = generateToken(user);
    return { user: user.toSafeObject(), token };
  }

  // ── Step 2: email match — account merge ──────────────────────────
  user = await findUserByEmail(email);

  if (user) {
    // Google has proved who owns this address; the password sign-up never did.
    // Someone else may have registered it first, so drop the old password and
    // sign out every session created with it. The owner continues with Google.
    user.googleId     = googleId;
    user.authProvider = 'google';
    user.password     = null;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    user.avatar       = user.avatar || avatar; // keep existing avatar if set
    user.lastActiveAt = new Date();

    await user.save();

    const token = generateToken(user);
    return { user: user.toSafeObject(), token };
  }

  // ── Step 3: new Google user ───────────────────────────────────────
  user = await User.create({
    googleId,
    name:         name.trim(),
    email:        normaliseEmail(email),
    avatar,
    authProvider: 'google',
  });

  const token = generateToken(user);
  return { user: user.toSafeObject(), token };
};

/** Ends every session of a user: tokens signed with the old version are refused. */
export const endSessions = (userId) => User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
