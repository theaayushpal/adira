import mongoose from 'mongoose';
import { FLOW_INTENSITY, CYCLE_PHASES, TIME_OF_DAY } from '../config/constants.js';

/**
 * CycleLog Model
 * One document = one full cycle instance.
 * NOT one document per day — this keeps prediction queries trivial.
 *
 * Key design decisions (from DATABASE.md):
 *  - flow[] is an array of { date, intensity } — one entry per day logged
 *  - phases are calculated server-side when endDate is set
 *  - cycleLength is calculated from the PREVIOUS cycle's startDate
 *  - periodLength is calculated from endDate - startDate
 *  - isRegular says whether the last 6 cycles up to this one were close in length
 */

// ── Flow sub-schema ───────────────────────────────────────────────
const flowEntrySchema = new mongoose.Schema(
  {
    date: {
      type:     Date,
      required: true,
    },
    intensity: {
      type:     String,
      required: true,
      enum:     Object.values(FLOW_INTENSITY),
    },
  },
  { _id: false }
);

// ── Phase date range sub-schema ───────────────────────────────────
const phaseDateSchema = new mongoose.Schema(
  {
    start: { type: Date, default: null },
    end:   { type: Date, default: null },
  },
  { _id: false }
);

// ── Main CycleLog Schema ──────────────────────────────────────────
const cycleLogSchema = new mongoose.Schema(
  {
    userId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
      index:    true,
    },

    // ── Period dates ───────────────────────────────────────────────
    startDate: {
      type:     Date,
      required: [true, 'Start date is required'],
    },

    // When it started on startDate, in the user's own time, "HH:MM". Null when it isn't known.
    time: {
      type:    String,
      match:   [TIME_OF_DAY, 'Time must be HH:MM'],
      default: null,
    },

    endDate: {
      type:    Date,
      default: null, // null = cycle is still active
    },

    // ── Calculated fields (set by service, not client) ─────────────
    cycleLength: {
      type:    Number,
      default: null, // calculated from previous cycle's startDate
      min:     1,
    },

    periodLength: {
      type:    Number,
      default: null, // calculated as daysBetween(startDate, endDate)
      min:     1,
    },

    // ── Flow tracking ──────────────────────────────────────────────
    flow: {
      type:    [flowEntrySchema],
      default: [],
    },

    // ── Phase tracking (calculated when cycle ends) ────────────────
    phases: {
      menstrual:  { type: phaseDateSchema, default: () => ({}) },
      follicular: { type: phaseDateSchema, default: () => ({}) },
      ovulation:  { type: phaseDateSchema, default: () => ({}) },
      luteal:     { type: phaseDateSchema, default: () => ({}) },
    },

    // ── Meta ───────────────────────────────────────────────────────
    notes: {
      type:      String,
      default:   null,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      trim:      true,
    },

    isRegular: {
      type:    Boolean,
      default: null, // null until system evaluates regularity
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes (from DATABASE.md index strategy) ─────────────────────
// Primary query pattern: "get last N cycles for user" — compound DESC
cycleLogSchema.index({ userId: 1, startDate: -1 });

const CycleLog = mongoose.model('CycleLog', cycleLogSchema);

export default CycleLog;