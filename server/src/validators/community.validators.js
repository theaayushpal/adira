import { body, param, query } from 'express-validator';
import {
  POST_CATEGORIES,
  REACTION_TARGET_TYPES,
  LIMITS,
  PAGINATION,
} from '../config/constants.js';

/**
 * community.validators.js
 * express-validator rule chains for the Community Forum module.
 *
 * Exported rule sets:
 *  - postIdRules        → any route with :postId param
 *  - commentIdRules     → any route with :commentId param
 *  - createPostRules    → POST /api/v1/posts
 *  - getPostFeedRules   → GET  /api/v1/posts
 *  - createCommentRules → POST /api/v1/posts/:postId/comments
 *  - getCommentsRules   → GET  /api/v1/posts/:postId/comments
 *  - toggleLikeRules    → POST /api/v1/reactions
 *  - getLikesRules      → GET  /api/v1/reactions
 */

// ── Reusable: pagination ──────────────────────────────────────────
const paginationRules = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),

  query('limit')
    .optional()
    .isInt({ min: 1, max: PAGINATION.MAX_LIMIT })
    .withMessage(`Limit must be between 1 and ${PAGINATION.MAX_LIMIT}`)
    .toInt(),
];

// ── Reusable: :postId param ───────────────────────────────────────
export const postIdRules = [
  param('postId')
    .notEmpty()
    .withMessage('Post ID is required')
    .isMongoId()
    .withMessage('Invalid post ID'),
];

// ── Reusable: :commentId param ────────────────────────────────────
export const commentIdRules = [
  param('commentId')
    .notEmpty()
    .withMessage('Comment ID is required')
    .isMongoId()
    .withMessage('Invalid comment ID'),
];

// ── POST /posts ───────────────────────────────────────────────────
export const createPostRules = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ min: LIMITS.POST_TITLE_MIN, max: LIMITS.POST_TITLE_MAX })
    .withMessage(
      `Title must be between ${LIMITS.POST_TITLE_MIN} and ${LIMITS.POST_TITLE_MAX} characters`
    ),

  body('body')
    .trim()
    .notEmpty()
    .withMessage('Body is required')
    .isLength({ min: LIMITS.POST_BODY_MIN, max: LIMITS.POST_BODY_MAX })
    .withMessage(
      `Body must be between ${LIMITS.POST_BODY_MIN} and ${LIMITS.POST_BODY_MAX} characters`
    ),

  body('category')
    .notEmpty()
    .withMessage('Category is required')
    .isIn(Object.values(POST_CATEGORIES))
    .withMessage(
      `Category must be one of: ${Object.values(POST_CATEGORIES).join(', ')}`
    ),

  body('tags')
    .optional()
    .isArray({ max: LIMITS.POST_TAGS_MAX })
    .withMessage(`Tags cannot exceed ${LIMITS.POST_TAGS_MAX} items`)
    .custom((tags) => {
      if (!Array.isArray(tags)) return true;
      const allValid = tags.every(
        (t) =>
          typeof t === 'string' &&
          t.trim().length > 0 &&
          t.trim().length <= LIMITS.TAG_LENGTH_MAX &&
          /^[a-z0-9_-]+$/.test(t.trim().toLowerCase())
      );
      if (!allValid) {
        throw new Error(
          `Each tag must be max ${LIMITS.TAG_LENGTH_MAX} characters, lowercase letters, numbers, hyphens or underscores only`
        );
      }
      return true;
    }),

  body('isAnonymous')
    .optional()
    .isBoolean()
    .withMessage('isAnonymous must be a boolean')
    .toBoolean(),
];

// ── GET /posts ────────────────────────────────────────────────────
export const getPostFeedRules = [
  ...paginationRules,

  query('category')
    .optional()
    .isIn(Object.values(POST_CATEGORIES))
    .withMessage(
      `Category must be one of: ${Object.values(POST_CATEGORIES).join(', ')}`
    ),

  query('tag')
    .optional()
    .isString()
    .withMessage('Tag must be a string')
    .isLength({ min: 1, max: LIMITS.TAG_LENGTH_MAX })
    .withMessage(`Tag cannot exceed ${LIMITS.TAG_LENGTH_MAX} characters`)
    .trim(),

  query('sort')
    .optional()
    .isIn(['latest', 'top_likes', 'top_comments'])
    .withMessage('Sort must be one of: latest, top_likes, top_comments'),
];

// ── POST /posts/:postId/comments ──────────────────────────────────
export const createCommentRules = [
  ...postIdRules,

  body('body')
    .trim()
    .notEmpty()
    .withMessage('Comment body is required')
    .isLength({ min: LIMITS.COMMENT_BODY_MIN, max: LIMITS.COMMENT_BODY_MAX })
    .withMessage(
      `Comment must be between ${LIMITS.COMMENT_BODY_MIN} and ${LIMITS.COMMENT_BODY_MAX} characters`
    ),

  body('isAnonymous')
    .optional()
    .isBoolean()
    .withMessage('isAnonymous must be a boolean')
    .toBoolean(),
];

// ── GET /posts/:postId/comments ───────────────────────────────────
export const getCommentsRules = [
  ...postIdRules,
  ...paginationRules,
];

// ── POST /reactions ───────────────────────────────────────────────
export const toggleLikeRules = [
  body('targetId')
    .notEmpty()
    .withMessage('Target ID is required')
    .isMongoId()
    .withMessage('Target ID must be a valid ID'),

  body('targetType')
    .notEmpty()
    .withMessage('Target type is required')
    .isIn(Object.values(REACTION_TARGET_TYPES))
    .withMessage(
      `Target type must be one of: ${Object.values(REACTION_TARGET_TYPES).join(', ')}`
    ),
];

// ── GET /reactions ────────────────────────────────────────────────
export const getLikesRules = [
  query('targetId')
    .notEmpty()
    .withMessage('Target ID is required')
    .isMongoId()
    .withMessage('Target ID must be a valid ID'),

  query('targetType')
    .notEmpty()
    .withMessage('Target type is required')
    .isIn(Object.values(REACTION_TARGET_TYPES))
    .withMessage(
      `Target type must be one of: ${Object.values(REACTION_TARGET_TYPES).join(', ')}`
    ),
];