import CycleLog from '../models/CycleLog.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { LIMITS } from '../config/constants.js';
import { toMidnightUTC } from '../utils/dateHelpers.js';
import { latestPeriodStart } from './period.service.js';

/**
 * user.service.js
 * Business logic for the User Profile module.
 * No req/res here — only data in, data out.
 *
 * Functions:
 *  - getUserById          → fetch a single user safely
 *  - updateProfile        → update name, username, dateOfBirth and cycle details
 *  - updatePreferences    → update notification preferences
 *  - updatePrivacy        → update privacy settings
 *  - completeOnboarding   → save initial cycle data and mark onboarding done
 */

// ── Helpers ───────────────────────────────────────────────────────

/**
 * Calculates the user's age in years from a date of birth.
 * Used to enforce the minimum age rule from API.md.
 * @param {Date} dateOfBirth
 * @returns {number} age in whole years
 */
const calculateAge = (dateOfBirth) => {
  const today = new Date();
  const dob   = new Date(dateOfBirth);
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
};

/**
 * Throws unless the date of birth is in the past and meets the minimum age.
 * @param {Date} dob
 */
const assertValidDateOfBirth = (dob) => {
  if (dob >= new Date()) {
    throw new ApiError(400, 'Date of birth cannot be in the future');
  }
  if (calculateAge(dob) < LIMITS.MIN_AGE_YEARS) {
    throw new ApiError(400, `You must be at least ${LIMITS.MIN_AGE_YEARS} years old`);
  }
};

// ── Service functions ─────────────────────────────────────────────

/**
 * getUserById
 * Fetches a user by ID and returns a safe object.
 * Used wherever a fresh DB read is needed (e.g. after an update).
 *
 * @param {string} userId
 * @returns {object} plain user object (password + googleId stripped)
 */
export const getUserById = async (userId) => {
  const user = await User.findById(userId).select('-password -googleId -__v');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return user.toSafeObject();
};

/**
 * updateProfile
 * Updates editable profile fields on the user document.
 * Handles username uniqueness check and age validation.
 *
 * Editable fields (from API.md PATCH /users/me):
 *  - name, username, dateOfBirth, cycleLength, periodLength, lastPeriodDate, useOwnLengths, mascot
 *
 * @param {string} userId
 * @param {object} updates - { name, username, dateOfBirth, cycleLength, periodLength, lastPeriodDate, useOwnLengths, mascot }
 * @returns {object} updated safe user object
 */
export const updateProfile = async (userId, updates) => {
  const { name, username, dateOfBirth, cycleLength, periodLength, lastPeriodDate, useOwnLengths, mascot } = updates;

  // Build the update payload — only include provided fields
  const profileUpdates  = {};
  const topLevelUpdates = {};

  // ── name ─────────────────────────────────────────────────────────
  if (name !== undefined) {
    topLevelUpdates.name = name.trim();
  }

  // ── mascot ────────────────────────────────────────────────────────
  if (mascot !== undefined) {
    topLevelUpdates.mascot = { name: mascot.name, background: mascot.background };
  }

  // ── username ──────────────────────────────────────────────────────
  if (username !== undefined) {
    const normalised = username.toLowerCase().trim();

    // Check uniqueness — exclude current user from the check
    const existing = await User.findOne({
      username:  normalised,
      _id:       { $ne: userId },
    });

    if (existing) {
      throw new ApiError(409, 'Username already taken');
    }

    topLevelUpdates.username = normalised;
  }

  // ── dateOfBirth ───────────────────────────────────────────────────
  if (dateOfBirth !== undefined) {
    const dob = new Date(dateOfBirth);
    assertValidDateOfBirth(dob);
    profileUpdates['profile.dateOfBirth'] = dob;
  }

  // ── lastPeriodDate ────────────────────────────────────────────────
  // Once the newest period is a logged one, the log is the source for this date
  if (lastPeriodDate !== undefined) {
    const stated = toMidnightUTC(lastPeriodDate);
    const newest = await CycleLog.findOne({ userId }).sort({ startDate: -1 }).select('startDate').lean();
    const { profile } = await User.findById(userId).select('profile.lastPeriodDate');
    if (newest && newest.startDate >= profile.lastPeriodDate) {
      throw new ApiError(409, 'Your last period date now comes from the periods you have logged');
    }
    profileUpdates['profile.statedPeriodDate'] = stated;
    profileUpdates['profile.lastPeriodDate'] = latestPeriodStart(newest?.startDate, stated);
  }

  // ── cycleLength and periodLength ──────────────────────────────────
  if (cycleLength !== undefined) {
    profileUpdates['profile.cycleLength'] = cycleLength;
  }

  if (periodLength !== undefined) {
    profileUpdates['profile.periodLength'] = periodLength;
  }

  if (useOwnLengths !== undefined) {
    profileUpdates['profile.useOwnLengths'] = useOwnLengths;
  }

  // Cross-field validation — periodLength must be less than cycleLength
  // Read current values from DB if only one of the pair is being updated
  if (cycleLength !== undefined || periodLength !== undefined) {
    const current = await User.findById(userId).select('profile.cycleLength profile.periodLength');

    const finalCycleLength  = cycleLength  ?? current.profile.cycleLength;
    const finalPeriodLength = periodLength ?? current.profile.periodLength;

    if (finalPeriodLength >= finalCycleLength) {
      throw new ApiError(
        400,
        'Period length must be less than cycle length'
      );
    }
  }

  // Nothing to update
  if (
    Object.keys(topLevelUpdates).length === 0 &&
    Object.keys(profileUpdates).length === 0
  ) {
    // Return current user unchanged
    return getUserById(userId);
  }

  // Merge all updates into a single DB call
  const merged = { ...topLevelUpdates, ...profileUpdates };

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: merged },
    { new: true, runValidators: true }
  ).select('-password -googleId -__v');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return user.toSafeObject();
};

/**
 * updatePreferences
 * Updates notification preference fields.
 * Uses dot notation so only provided sub-fields are overwritten.
 *
 * @param {string} userId
 * @param {object} updates - { notifications, reminderDays, language, theme }
 * @returns {object} updated preferences object
 */
export const updatePreferences = async (userId, updates) => {
  const { notifications, reminderDays, language, theme } = updates;

  // Build dot-notation update — only include provided fields
  const prefUpdates = {};

  if (notifications !== undefined) prefUpdates['preferences.notifications'] = notifications;
  if (reminderDays  !== undefined) prefUpdates['preferences.reminderDays']  = reminderDays;
  if (language      !== undefined) prefUpdates['preferences.language']      = language.trim();
  if (theme         !== undefined) prefUpdates['preferences.theme']         = theme;

  if (Object.keys(prefUpdates).length === 0) {
    const user = await User.findById(userId).select('preferences');
    return user.preferences;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: prefUpdates },
    { new: true, runValidators: true }
  ).select('preferences');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return user.preferences;
};

/**
 * updatePrivacy
 * Updates privacy settings.
 * Uses dot notation to avoid overwriting unrelated preference fields.
 *
 * @param {string} userId
 * @param {object} updates - { showInCommunity, anonymousPosting }
 * @returns {object} updated privacy object
 */
export const updatePrivacy = async (userId, updates) => {
  const { showInCommunity, anonymousPosting } = updates;

  const privacyUpdates = {};

  if (showInCommunity  !== undefined) privacyUpdates['privacy.showInCommunity']  = showInCommunity;
  if (anonymousPosting !== undefined) privacyUpdates['privacy.anonymousPosting'] = anonymousPosting;

  if (Object.keys(privacyUpdates).length === 0) {
    const user = await User.findById(userId).select('privacy');
    return user.privacy;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: privacyUpdates },
    { new: true, runValidators: true }
  ).select('privacy');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return user.privacy;
};

/**
 * completeOnboarding
 * Saves initial cycle data and marks onboarding as done.
 * All cycle fields are optional (skip path). The validator has already required
 * the age confirmation, so the time of it is recorded here.
 *
 * @param {string} userId
 * @param {object} data - { cycleLength, periodLength, lastPeriodDate, dateOfBirth }
 * @returns {object} { onboardingDone: true }
 */
export const completeOnboarding = async (userId, data) => {
  const { cycleLength, periodLength, lastPeriodDate, dateOfBirth } = data;

  if (dateOfBirth !== undefined) assertValidDateOfBirth(new Date(dateOfBirth));

  const updates = {
    'profile.onboardingDone': true,
    'profile.ageConfirmedAt': new Date(),
  };

  if (cycleLength    !== undefined) updates['profile.cycleLength']    = cycleLength;
  if (periodLength   !== undefined) updates['profile.periodLength']   = periodLength;
  if (lastPeriodDate !== undefined) updates['profile.lastPeriodDate'] = new Date(lastPeriodDate);
  if (dateOfBirth    !== undefined) updates['profile.dateOfBirth']    = new Date(dateOfBirth);

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return { onboardingDone: true };
};