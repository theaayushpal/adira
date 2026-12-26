import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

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
  const existing = await User.findOne({ email: email.toLowerCase().trim() });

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
    email: email.toLowerCase().trim(),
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
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
    '+password'
  );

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
 *  2. Look up user by email → link googleId if found (account merge)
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
  user = await User.findOne({ email: email.toLowerCase().trim() });

  if (user) {
    // Link Google identity to existing local account
    user.googleId     = googleId;
    user.avatar       = user.avatar || avatar; // keep existing avatar if set
    user.lastActiveAt = new Date();

    // Preserve authProvider as 'local' if they originally registered that way
    // but add google as a linked method — in V1 we just update the googleId
    await user.save();

    const token = generateToken(user);
    return { user: user.toSafeObject(), token };
  }

  // ── Step 3: new Google user ───────────────────────────────────────
  user = await User.create({
    googleId,
    name:         name.trim(),
    email:        email.toLowerCase().trim(),
    avatar,
    authProvider: 'google',
  });

  const token = generateToken(user);
  return { user: user.toSafeObject(), token };
};