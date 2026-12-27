import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { USER_ROLES, THEMES, REMINDER_DAYS_OPTIONS, AVATAR_IDS, LIMITS } from '../config/constants.js';

/**
 * User Model
 * Central identity record — every other collection references this.
 *
 * Supports dual authentication:
 *  - authProvider: "local"  → email + bcrypt-hashed password
 *  - authProvider: "google" → googleId, no password field
 *
 * Key design decisions (from DATABASE.md):
 *  - googleId and username are sparse + unique and have NO default: sparse
 *    indexes skip missing fields but still index null, so a stored null would
 *    let only one user exist without the field
 *  - password is select: false → never returned in any query unless explicitly asked
 *  - All nested objects (profile, preferences, privacy) have sensible defaults
 */

// ── Sub-schemas ───────────────────────────────────────────────────

const profileSchema = new mongoose.Schema(
  {
    dateOfBirth:    { type: Date,    default: null },
    cycleLength:    { type: Number,  default: 28, min: LIMITS.CYCLE_LENGTH_MIN, max: LIMITS.CYCLE_LENGTH_MAX },
    periodLength:   { type: Number,  default: 5,  min: LIMITS.PERIOD_LENGTH_MIN, max: LIMITS.PERIOD_LENGTH_MAX },
    lastPeriodDate: { type: Date,    default: null },
    // The last period date the user typed in, kept because logged periods replace lastPeriodDate
    statedPeriodDate: { type: Date,  default: null },
    // Estimates use cycleLength and periodLength even when logged periods have an average
    useOwnLengths:  { type: Boolean, default: false },
    onboardingDone: { type: Boolean, default: false },
    // When the user confirmed they meet the minimum age; null for older accounts
    ageConfirmedAt: { type: Date,    default: null },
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
      sparse: true,  // skips users without the field; never default this to null
      unique: true,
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

    // The chosen illustrated picture. Accounts from before it existed get the default.
    avatarId: { type: String, enum: AVATAR_IDS, default: AVATAR_IDS[0] },

    username: {
      type:    String,
      sparse:  true,   // skips users without the field; never default this to null
      unique:  true,
      trim:    true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [20, 'Username cannot exceed 20 characters'],
      match: [
        /^[a-zA-Z0-9_]+$/,
        'Username can only contain letters, numbers, and underscores',
      ],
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

    // A "Try demo" account with made-up data; deleted after LIMITS.DEMO_HOURS
    isDemo: {
      type:    Boolean,
      default: false,
    },

    // Stored in each JWT; raising it signs out every existing session.
    tokenVersion: {
      type:    Number,
      default: 0,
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
  delete obj.tokenVersion;
  delete obj.__v;
  delete obj.mascot; // left in accounts that used the picture setting before avatarId
  obj.username ??= null;
  return obj;
};

const User = mongoose.model('User', userSchema);

export default User;