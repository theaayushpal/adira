import mongoose from 'mongoose';
import { MOODS, LIMITS, TIME_OF_DAY } from '../config/constants.js';

/**
 * SymptomLog Model
 * One document per entry; a user can add several a day.
 * Intentionally separate from CycleLog — symptoms are logged
 * regardless of whether a period is active.
 *
 * Key design decisions (from DATABASE.md):
 *  - cycleLogId is nullable — symptoms exist outside period days too
 *  - All sub-fields are optional — partial logs are valid
 *  - date is the user's calendar day at midnight UTC; time is their "HH:MM"
 */

// ── Physical symptoms sub-schema ──────────────────────────────────
const physicalSchema = new mongoose.Schema(
  {
    cramps: {
      type: Number,
      min:  [0, 'Cramps severity must be between 0 and 5'],
      max:  [5, 'Cramps severity must be between 0 and 5'],
      default: null,
    },
    bloating:          { type: Boolean, default: null },
    headache:          { type: Boolean, default: null },
    backPain:          { type: Boolean, default: null },
    breastTenderness:  { type: Boolean, default: null },
    nausea:            { type: Boolean, default: null },
    fatigue: {
      type: Number,
      min:  [0, 'Fatigue severity must be between 0 and 5'],
      max:  [5, 'Fatigue severity must be between 0 and 5'],
      default: null,
    },
    acne: { type: Boolean, default: null },
    customSymptoms: {
      type:    [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= LIMITS.CUSTOM_SYMPTOMS_MAX,
        message:   `Cannot have more than ${LIMITS.CUSTOM_SYMPTOMS_MAX} custom symptoms`,
      },
    },
  },
  { _id: false }
);

// ── Emotional tracking sub-schema ─────────────────────────────────
const emotionalSchema = new mongoose.Schema(
  {
    mood: {
      type:    String,
      enum:    [...Object.values(MOODS), null],
      default: null,
    },
    energyLevel: {
      type: Number,
      min:  [0, 'Energy level must be between 0 and 5'],
      max:  [5, 'Energy level must be between 0 and 5'],
      default: null,
    },
    libido: {
      type: Number,
      min:  [0, 'Libido must be between 0 and 5'],
      max:  [5, 'Libido must be between 0 and 5'],
      default: null,
    },
    notes: {
      type:      String,
      maxlength: [LIMITS.NOTES_MAX, `Notes cannot exceed ${LIMITS.NOTES_MAX} characters`],
      trim:      true,
      default:   null,
    },
  },
  { _id: false }
);

// ── Lifestyle tracking sub-schema ─────────────────────────────────
const lifestyleSchema = new mongoose.Schema(
  {
    sleep: {
      type: Number,
      min:  [0, 'Sleep must be between 0 and 24'],
      max:  [24, 'Sleep must be between 0 and 24'],
      default: null,
    },
    exercise:     { type: Boolean, default: null },
    exerciseType: {
      type:    String,
      trim:    true,
      default: null,
    },
    waterIntake: {
      type: Number,
      min:  [0, 'Water intake must be between 0 and 30'],
      max:  [30, 'Water intake must be between 0 and 30'],
      default: null,
    },
    diet: {
      type:      String,
      maxlength: [LIMITS.DIET_MAX, `Diet cannot exceed ${LIMITS.DIET_MAX} characters`],
      trim:      true,
      default:   null,
    },
  },
  { _id: false }
);

// ── Main SymptomLog Schema ────────────────────────────────────────
const symptomLogSchema = new mongoose.Schema(
  {
    userId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    // Nullable — symptoms logged outside period days too
    cycleLogId: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'CycleLog',
      default: null,
    },

    // The user's calendar date, stored at midnight UTC. A day can have several logs.
    date: {
      type:     Date,
      required: true,
    },

    // The user's own time of day, "HH:MM". Logs from before times existed have none.
    time: {
      type:    String,
      match:   [TIME_OF_DAY, 'Time must be HH:MM'],
      default: null,
    },

    physical:  { type: physicalSchema,  default: () => ({}) },
    emotional: { type: emotionalSchema, default: () => ({}) },
    lifestyle: { type: lifestyleSchema, default: () => ({}) },
  },
  {
    timestamps: true,
  }
);

// ── Indexes (from DATABASE.md index strategy) ─────────────────────
// A user's logs, newest first
symptomLogSchema.index({ userId: 1, date: -1, time: -1 });

// For filtering by cycle
symptomLogSchema.index({ cycleLogId: 1 });

const SymptomLog = mongoose.model('SymptomLog', symptomLogSchema);

export default SymptomLog;
