// ─────────────────────────────────────────────────────────────────
// Dependencies — models created inline before the service
// ─────────────────────────────────────────────────────────────────

// server/src/models/Post.js
import mongoose from 'mongoose';
import { POST_CATEGORIES, LIMITS } from '../config/constants.js';

const postSchema = new mongoose.Schema(
  {
    authorId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    isAnonymous: {
      type:    Boolean,
      default: false,
    },

    title: {
      type:      String,
      required:  [true, 'Title is required'],
      trim:      true,
      minlength: [LIMITS.POST_TITLE_MIN, `Title must be at least ${LIMITS.POST_TITLE_MIN} characters`],
      maxlength: [LIMITS.POST_TITLE_MAX, `Title cannot exceed ${LIMITS.POST_TITLE_MAX} characters`],
    },

    body: {
      type:      String,
      required:  [true, 'Body is required'],
      minlength: [LIMITS.POST_BODY_MIN, `Body must be at least ${LIMITS.POST_BODY_MIN} characters`],
      maxlength: [LIMITS.POST_BODY_MAX, `Body cannot exceed ${LIMITS.POST_BODY_MAX} characters`],
    },

    category: {
      type:     String,
      required: [true, 'Category is required'],
      enum:     Object.values(POST_CATEGORIES),
    },

    tags: {
      type:    [String],
      default: [],
    },

    stats: {
      viewCount:    { type: Number, default: 0, min: 0 },
      commentCount: { type: Number, default: 0, min: 0 },
      likeCount:    { type: Number, default: 0, min: 0 },
    },

    isDeleted: {
      type:    Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

postSchema.index({ category: 1, createdAt: -1 });
postSchema.index({ tags: 1 });
postSchema.index({ authorId: 1 });
postSchema.index({ isDeleted: 1, createdAt: -1 });

export const Post = mongoose.model('Post', postSchema);