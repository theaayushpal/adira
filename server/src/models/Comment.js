// server/src/models/Comment.js
import mongoose from 'mongoose';
import { LIMITS } from '../config/constants.js';

const commentSchema = new mongoose.Schema(
  {
    postId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Post',
      required: true,
    },

    authorId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    isAnonymous: {
      type:    Boolean,
      default: false,
    },

    body: {
      type:      String,
      required:  [true, 'Comment body is required'],
      trim:      true,
      minlength: [LIMITS.COMMENT_BODY_MIN, `Comment must be at least ${LIMITS.COMMENT_BODY_MIN} character`],
      maxlength: [LIMITS.COMMENT_BODY_MAX, `Comment cannot exceed ${LIMITS.COMMENT_BODY_MAX} characters`],
    },

    likeCount: {
      type:    Number,
      default: 0,
      min:     0,
    },

    isDeleted: {
      type:    Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

commentSchema.index({ postId: 1, createdAt: 1 });

export const Comment = mongoose.model('Comment', commentSchema);