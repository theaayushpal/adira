import { body, query, param } from 'express-validator';
import { CONTENT_TYPES, CONTENT_CATEGORIES, PAGINATION } from '../config/constants.js';

/**
 * content.validators.js
 * express-validator rule chains for the Educational Content
 * and Bookmark modules.
 *
 * Exported rule sets:
 *  - contentFeedRules    → GET  /api/v1/content
 *  - slugParamRules      → GET  /api/v1/content/:slug
 *                          POST /api/v1/content/:slug/helpful
 *  - bookmarkBodyRules   → POST /api/v1/bookmarks
 *  - bookmarkParamRules  → DELETE /api/v1/bookmarks/:contentId
 *  - paginationRules     → GET  /api/v1/bookmarks
 */

// ── Reusable: pagination query params ────────────────────────────
export const paginationRules = [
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

// ── Reusable: :slug param ─────────────────────────────────────────
export const slugParamRules = [
  param('slug')
    .notEmpty()
    .withMessage('Slug is required')
    .isString()
    .withMessage('Slug must be a string')
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .withMessage('Slug must be lowercase and hyphen-separated'),
];

// ── GET /content ──────────────────────────────────────────────────
export const contentFeedRules = [
  ...paginationRules,

  query('type')
    .optional()
    .isIn(Object.values(CONTENT_TYPES))
    .withMessage(
      `Type must be one of: ${Object.values(CONTENT_TYPES).join(', ')}`
    ),

  query('category')
    .optional()
    .isIn(Object.values(CONTENT_CATEGORIES))
    .withMessage(
      `Category must be one of: ${Object.values(CONTENT_CATEGORIES).join(', ')}`
    ),

  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string')
    .isLength({ min: 1, max: 100 })
    .withMessage('Search term must be between 1 and 100 characters')
    .trim(),

  query('sort')
    .optional()
    .isIn(['latest', 'most_viewed', 'most_helpful'])
    .withMessage('Sort must be one of: latest, most_viewed, most_helpful'),
];

// ── POST /bookmarks ───────────────────────────────────────────────
export const bookmarkBodyRules = [
  body('contentId')
    .notEmpty()
    .withMessage('Content ID is required')
    .isMongoId()
    .withMessage('Content ID must be a valid ID'),
];

// ── DELETE /bookmarks/:contentId ──────────────────────────────────
export const bookmarkParamRules = [
  param('contentId')
    .notEmpty()
    .withMessage('Content ID is required')
    .isMongoId()
    .withMessage('Content ID must be a valid ID'),
];