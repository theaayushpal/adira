import mongoose from 'mongoose';

/**
 * Bookmark Model
 * Lean join-table between users and educational_content.
 *
 * Key design decisions (from DATABASE.md):
 *  - Separate collection — keeps user document lean and unbounded growth avoided
 *  - Compound unique index on { userId, contentId } — one bookmark per user per article
 *  - No extra fields needed — createdAt from timestamps is enough for "saved on" display
 *  - Deletes are by { userId, contentId } — no need to know the bookmark _id on the frontend
 */
const bookmarkSchema = new mongoose.Schema(
  {
    userId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    contentId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'EducationalContent',
      required: true,
    },
  },
  {
    timestamps: true, // createdAt = "saved on" date shown in bookmarks list
  }
);

// ── Indexes (from DATABASE.md index strategy) ─────────────────────
// Compound unique — one bookmark per user per article
bookmarkSchema.index({ userId: 1, contentId: 1 }, { unique: true });

const Bookmark = mongoose.model('Bookmark', bookmarkSchema);

export default Bookmark;