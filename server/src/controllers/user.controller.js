import {
  getUserById,
  updateProfile,
  updatePreferences,
  updatePrivacy,
  completeOnboarding,
} from '../services/user.service.js';
import { deleteOwnAccount } from '../services/account.service.js';
import { clearSessionCookies } from '../utils/authCookie.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * user.controller.js
 * Handles all User Profile HTTP concerns.
 * No business logic here — delegates everything to user.service.js.
 *
 * Controllers:
 *  - getMe               → GET   /api/v1/users/me
 *  - updateMe            → PATCH /api/v1/users/me
 *  - updatePreferences   → PATCH /api/v1/users/me/preferences
 *  - updatePrivacy       → PATCH /api/v1/users/me/privacy
 *  - completeOnboarding  → POST  /api/v1/users/me/onboarding
 *  - deleteMe            → POST  /api/v1/users/me/delete
 *
 * req.user is always populated by authenticate middleware before
 * any of these controllers are reached — no need to re-verify identity.
 */

// ── GET /api/v1/users/me ──────────────────────────────────────────

/**
 * getMe
 * Returns the full profile of the currently authenticated user.
 * Re-fetches from DB via service to ensure data is always fresh
 * (avoids returning stale req.user if profile was updated elsewhere).
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await getUserById(req.user._id.toString());

  return ApiResponse.send(res, 200, 'User profile retrieved', { user });
});

// ── PATCH /api/v1/users/me ────────────────────────────────────────

/**
 * updateMe
 * Updates editable top-level and profile fields.
 * Only fields present in req.body are updated — PATCH semantics.
 */
export const updateMe = asyncHandler(async (req, res) => {
  const { name, username, dateOfBirth, cycleLength, periodLength, lastPeriodDate, useOwnLengths, avatarId } = req.body;

  const user = await updateProfile(req.user._id.toString(), {
    name,
    username,
    dateOfBirth,
    cycleLength,
    periodLength,
    lastPeriodDate,
    useOwnLengths,
    avatarId,
  });

  return ApiResponse.send(res, 200, 'Profile updated', { user });
});

// ── PATCH /api/v1/users/me/preferences ───────────────────────────

/**
 * updateMyPreferences
 * Updates notification preferences.
 * Returns only the preferences object (not the full user).
 */
export const updateMyPreferences = asyncHandler(async (req, res) => {
  const { notifications, reminderDays, language, theme } = req.body;

  const preferences = await updatePreferences(req.user._id.toString(), {
    notifications,
    reminderDays,
    language,
    theme,
  });

  return ApiResponse.send(res, 200, 'Preferences updated', { preferences });
});

// ── PATCH /api/v1/users/me/privacy ───────────────────────────────

/**
 * updateMyPrivacy
 * Updates privacy settings.
 * Returns only the privacy object (not the full user).
 */
export const updateMyPrivacy = asyncHandler(async (req, res) => {
  const { showInCommunity, anonymousPosting } = req.body;

  const privacy = await updatePrivacy(req.user._id.toString(), {
    showInCommunity,
    anonymousPosting,
  });

  return ApiResponse.send(res, 200, 'Privacy settings updated', { privacy });
});

// ── POST /api/v1/users/me/onboarding ─────────────────────────────

/**
 * onboarding
 * Saves initial cycle data and marks onboarding as complete.
 * Cycle fields are optional (skip path); the validator requires ageConfirmed.
 * Always returns { onboardingDone: true } on success.
 */
export const onboarding = asyncHandler(async (req, res) => {
  const { cycleLength, periodLength, lastPeriodDate, dateOfBirth } = req.body;

  const result = await completeOnboarding(req.user._id.toString(), {
    cycleLength,
    periodLength,
    lastPeriodDate,
    dateOfBirth,
  });

  return ApiResponse.send(res, 200, 'Onboarding complete', result);
});

// ── POST /api/v1/users/me/delete ─────────────────────────────────

/** Permanently deletes the account and all its data, then signs the browser out. */
export const deleteMe = asyncHandler(async (req, res) => {
  const { password, confirm } = req.body;
  await deleteOwnAccount(req.user._id, { password, confirm });
  clearSessionCookies(res);
  return ApiResponse.send(res, 200, 'Account deleted', {});
});
