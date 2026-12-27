import mongoose from 'mongoose';
import { CONTENT_TYPES, CONTENT_CATEGORIES, CONTENT_STATUS } from '../config/constants.js';

/**
 * EducationalContent Model
 * Admin-managed content for the Educational Hub (Myths vs Reality).
 *
 * Key design decisions (from DATABASE.md):
 *  - slug is unique + URL-friendly — public facing identifier, never expose raw _id
 *  - isPublished gates public visibility — drafts never returned to users
 *  - readTime is auto-calculated from body length on pre-save
 *  - stats are denormalized — updated via $inc, never recalculated on read
 *  - helpful votes are tracked separately via a Set on the document
 *    to enforce one-vote-per-user without a separate collection
 */

// ── Media sub-schema ──────────────────────────────────────────────
const mediaSchema = new mongoose.Schema(
  {
    thumbnail: { type: String, default: null },
    banner:    { type: String, default: null },
  },
  { _id: false }
);

// ── Stats sub-schema ──────────────────────────────────────────────
const statsSchema = new mongoose.Schema(
  {
    viewCount:     { type: Number, default: 0, min: 0 },
    bookmarkCount: { type: Number, default: 0, min: 0 },
    helpfulCount:  { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

// "Reviewed" needs a named reviewer and a date. An article can be published without them,
// and the pages then say it is not expert-reviewed. Naming only one of the two is a mistake.
function needsReviewer() {
  return this.status === CONTENT_STATUS.REVIEWED || Boolean(this.reviewedBy || this.reviewedOn);
}

// ── Main EducationalContent Schema ────────────────────────────────
const educationalContentSchema = new mongoose.Schema(
  {
    authorId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    // ── Content type + identity ────────────────────────────────────
    type: {
      type:     String,
      required: [true, 'Content type is required'],
      enum:     Object.values(CONTENT_TYPES),
    },

    title: {
      type:      String,
      required:  [true, 'Title is required'],
      trim:      true,
      minlength: [5,   'Title must be at least 5 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    // Unique URL-friendly identifier — e.g. "can-you-swim-during-your-period"
    slug: {
      type:     String,
      required: [true, 'Slug is required'],
      unique:   true,
      trim:     true,
      lowercase: true,
      match: [
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Slug must be lowercase, hyphen-separated (e.g. my-article-title)',
      ],
    },

    // Markdown content — rendered on frontend
    body: {
      type:     String,
      required: [true, 'Body content is required'],
    },

    // Short summary for card/preview display
    summary: {
      type:      String,
      required:  [true, 'Summary is required'],
      trim:      true,
      maxlength: [500, 'Summary cannot exceed 500 characters'],
    },

    tags: {
      type:    [String],
      default: [],
    },

    category: {
      type:     String,
      required: [true, 'Category is required'],
      enum:     Object.values(CONTENT_CATEGORIES),
    },

    media: {
      type:    mediaSchema,
      default: () => ({}),
    },

    // ── Publishing ─────────────────────────────────────────────────
    status: {
      type:    String,
      enum:    Object.values(CONTENT_STATUS),
      default: CONTENT_STATUS.DRAFT,
    },

    // Follows status, set on pre-validate. Queries use this field.
    isPublished: {
      type:    Boolean,
      default: false,
    },

    reviewedBy: {
      type:     String,
      trim:     true,
      default:  null,
      required: [needsReviewer, 'Add both reviewedBy and reviewedOn'],
    },

    reviewedOn: {
      type:     Date,
      default:  null,
      required: [needsReviewer, 'Add both reviewedBy and reviewedOn'],
    },

    // When the text last changed. (updatedAt also moves with every view.)
    updatedOn: {
      type:    Date,
      default: null,
    },

    publishedAt: {
      type:    Date,
      default: null,
    },

    // Auto-calculated on pre-save from body word count
    // Average reading speed: 200 words per minute
    readTime: {
      type:    Number,
      default: 1,
      min:     1,
    },

    // ── Denormalized stats ─────────────────────────────────────────
    stats: {
      type:    statsSchema,
      default: () => ({}),
    },

    // ── Helpful votes ──────────────────────────────────────────────
    // Stores userIds who voted helpful — enables toggle without extra collection.
    // select: false — never returned in public API responses.
    helpfulVoters: {
      type:    [mongoose.Schema.Types.ObjectId],
      default: [],
      select:  false,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes (from DATABASE.md index strategy) ─────────────────────
educationalContentSchema.index({ isPublished: 1, publishedAt: -1 }); // public feed
educationalContentSchema.index({ type:        1, category: 1 });     // filter by type + category
educationalContentSchema.index({ tags:        1 });                   // tag filtering

educationalContentSchema.pre('validate', function () {
  this.isPublished = this.status === CONTENT_STATUS.PUBLISHED;
});

// ── Pre-save hook — auto-calculate readTime ───────────────────────
// Runs whenever body is modified.
// Average reading speed: 200 words per minute, minimum 1 minute.
educationalContentSchema.pre('save', function () {
  if (this.isModified('body') && this.body) {
    const wordCount = this.body.trim().split(/\s+/).length;
    this.readTime   = Math.max(1, Math.ceil(wordCount / 200));
  }

  // Set publishedAt when isPublished is first set to true
  if (this.isModified('isPublished') && this.isPublished && !this.publishedAt) {
    this.publishedAt = new Date();
  }
});

const EducationalContent = mongoose.model('EducationalContent', educationalContentSchema);

export default EducationalContent;