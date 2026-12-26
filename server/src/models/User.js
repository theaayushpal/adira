import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { USER_ROLES, THEMES, REMINDER_DAYS_OPTIONS } from '../config/constants.js';

/**
 * User Model
 * Central identity record — every other collection references this.
 *
 * Supports dual authentication:
 *  - authProvider: "local"  → email + bcrypt-hashed password
 *  - authProvider: "google" → googleId, no password field
 *
 * Key design decisions (from DATABASE.md):
 *  - googleId is sparse + unique → allows null for local users without index conflict
 *  - password is select: false → never returned in any query unless explicitly asked
 *  - username is sparse + unique → null until user sets it in onboarding/profile
 *  - All nested objects (profile, preferences, privacy) have sensible defaults
 */

// ── Sub-schemas ───────────────────────────────────────────────────

const profileSchema = new mongoose.Schema(
  {
    dateOfBirth:    { type: Date,    default: null },
    cycleLength:    { type: Number,  default: 28, min: 20, max: 45 },
    periodLength:   { type: Number,  default: 5,  min: 2,  max: 10 },
    lastPeriodDate: { type: Date,    default: null },
    onboardingDone: { type: Boolean, default: false },
  },
  { _id: false } // no separate _id for sub-documents
);

const preferencesSchema = new mongoose.Schema(
  {
    notifications: { type: Boolean, default: true },
    reminderDays:  { type: Number,  default: 3, enum: REMINDER_DAYS_OPTIONS },
    language:      { type: String,  default: 'en', trim: true },
    theme:         { type: String,  default: THEMES.LIGHT, enum: Object.values(THEMES) },
  },
  { _id: false }
);

const privacySchema = new mongoose.Schema(
  {
    showInCommunity:  { type: Boolean, default: true },
    anonymousPosting: { type: Boolean, default: false },
  },
  { _id: false }
);

// ── Main User Schema ──────────────────────────────────────────────

const userSchema = new mongoose.Schema(
  {
    // ── Auth provider ─────────────────────────────────────────────
    authProvider: {
      type:     String,
      required: true,
      enum:     ['local', 'google'],
      default:  'local',
    },

    // ── Google OAuth fields ───────────────────────────────────────
    googleId: {
      type:   String,
      sparse: true,  // allows multiple null values — only enforces uniqueness on non-null
      unique: true,
      default: null,
    },

    // ── Core identity ─────────────────────────────────────────────
    name: {
      type:     String,
      required: [true, 'Name is required'],
      trim:     true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },

    email: {
      type:     String,
      required: [true, 'Email is required'],
      unique:   true,
      trim:     true,
      lowercase: true,
      match: [
        /^\S+@\S+\.\S+$/,
        'Please provide a valid email address',
      ],
    },

    // ── Password (local auth only) ────────────────────────────────
    // select: false → never returned in queries unless .select('+password') is used
    // Not required at schema level — Google users have no password
    password: {
      type:     String,
      select:   false,
      minlength: [8, 'Password must be at least 8 characters'],
      default:  null,
    },

    // ── Profile details ───────────────────────────────────────────
    avatar: {
      type:    String,
      default: null,
    },

    username: {
      type:    String,
      sparse:  true,   // allows multiple null values
      unique:  true,
      trim:    true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [20, 'Username cannot exceed 20 characters'],
      match: [
        /^[a-zA-Z0-9_]+$/,
        'Username can only contain letters, numbers, and underscores',
      ],
      default: null,
    },

    // ── Role and status ───────────────────────────────────────────
    role: {
      type:    String,
      enum:    Object.values(USER_ROLES),
      default: USER_ROLES.USER,
    },

    isBanned: {
      type:    Boolean,
      default: false,
    },

    lastActiveAt: {
      type:    Date,
      default: Date.now,
    },

    // ── Nested preference objects ─────────────────────────────────
    profile:     { type: profileSchema,     default: () => ({}) },
    preferences: { type: preferencesSchema, default: () => ({}) },
    privacy:     { type: privacySchema,     default: () => ({}) },
  },
  {
    timestamps: true, // auto-manages createdAt and updatedAt
  }
);

// ── Indexes (from DATABASE.md index strategy) ─────────────────────
// Note: email and username unique indexes are declared inline above.
// googleId sparse unique is declared inline above.
// Additional query-pattern indexes:
userSchema.index({ lastActiveAt: -1 });

// ── Pre-save hook — hash password ─────────────────────────────────
// Runs only when the password field is new or modified.
// Skips Google OAuth users who have no password.
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    return;
  } catch (err) {
    throw err;
  }
});

// ── Instance method — compare password ────────────────────────────
// Used in auth.service.js during login.
// Defined as instance method so it stays close to the model.
userSchema.methods.comparePassword = async function (candidatePassword) {
  // This should never be called on a Google user, but guard anyway
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// ── Instance method — safe user object ────────────────────────────
// Returns a plain object with sensitive fields stripped.
// Called before sending user data in any API response.
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.googleId;
  delete obj.__v;
  return obj;
};

const User = mongoose.model('User', userSchema);

export default User;