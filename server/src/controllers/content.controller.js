import {
  getContentFeed,
  getArticleBySlug,
  toggleHelpful,
  toggleBookmark,
  getUserBookmarks,
} from '../services/content.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * content.controller.js
 * Handles all Educational Content and Bookmark HTTP concerns.
 * No business logic here — delegates everything to content.service.js.
 *
 * Content controllers:
 *  - getFeed          → GET  /api/v1/content
 *  - getArticle       → GET  /api/v1/content/:slug
 *  - voteHelpful      → POST /api/v1/content/:slug/helpful
 *
 * Bookmark controllers:
 *  - addOrRemoveBookmark  → POST   /api/v1/bookmarks
 *  - getBookmarks         → GET    /api/v1/bookmarks
 *  - removeBookmark       → DELETE /api/v1/bookmarks/:contentId
 *
 * req.user is always populated by authenticate middleware.
 */

// ── GET /api/v1/content ───────────────────────────────────────────

/**
 * getFeed
 * Returns paginated published content with optional filters.
 * isBookmarked is attached per item for the current user.
 */
export const getFeed = asyncHandler(async (req, res) => {
  const { page, limit, type, category, search, sort } = req.query;

  const result = await getContentFeed(req.user._id.toString(), {
    page,
    limit,
    type,
    category,
    search,
    sort,
  });

  return ApiResponse.send(res, 200, 'Content retrieved', result);
});

// ── GET /api/v1/content/:slug ─────────────────────────────────────

/**
 * getArticle
 * Returns a single published article by slug.
 * View count is incremented atomically in the service.
 * Includes relatedArticles and isBookmarked.
 */
export const getArticle = asyncHandler(async (req, res) => {
  const article = await getArticleBySlug(
    req.user._id.toString(),
    req.params.slug
  );

  return ApiResponse.send(res, 200, 'Article retrieved', { article });
});

// ── POST /api/v1/content/:slug/helpful ───────────────────────────

/**
 * voteHelpful
 * Toggles a helpful vote on an article.
 * Response message changes based on whether vote was added or removed.
 */
export const voteHelpful = asyncHandler(async (req, res) => {
  const result = await toggleHelpful(
    req.user._id.toString(),
    req.params.slug
  );

  const message = result.action === 'added'
    ? 'Marked as helpful'
    : 'Removed helpful vote';

  return ApiResponse.send(res, 200, message, result);
});

// ── POST /api/v1/bookmarks ────────────────────────────────────────

/**
 * addOrRemoveBookmark
 * Toggles a bookmark on an article.
 * Single endpoint handles both add and remove — API.md design.
 */
export const addOrRemoveBookmark = asyncHandler(async (req, res) => {
  const { contentId } = req.body;

  const result = await toggleBookmark(
    req.user._id.toString(),
    contentId
  );

  const message = result.action === 'added'
    ? 'Article bookmarked'
    : 'Bookmark removed';

  return ApiResponse.send(res, result.action === 'added' ? 201 : 200, message, result);
});

// ── GET /api/v1/bookmarks ─────────────────────────────────────────

/**
 * getBookmarks
 * Returns paginated bookmarks for the current user.
 * Content details are populated via Mongoose populate.
 */
export const getBookmarks = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;

  const result = await getUserBookmarks(req.user._id.toString(), {
    page,
    limit,
  });

  return ApiResponse.send(res, 200, 'Bookmarks retrieved', result);
});

// ── DELETE /api/v1/bookmarks/:contentId ──────────────────────────

/**
 * removeBookmark
 * Explicit delete from the bookmarks page by contentId.
 * Reuses toggleBookmark from the service — if bookmark doesn't
 * exist, the service would add it, so we check first via Bookmark model.
 * For simplicity and consistency, this delegates to the service's
 * toggle but only proceeds if removing (not adding).
 */
export const removeBookmark = asyncHandler(async (req, res) => {
  const Bookmark = (await import('../models/Bookmark.js')).default;

  const existing = await Bookmark.findOne({
    userId:    req.user._id,
    contentId: req.params.contentId,
  });

  if (!existing) {
    throw new ApiError(404, 'Bookmark not found');
  }

  await toggleBookmark(req.user._id.toString(), req.params.contentId);

  return ApiResponse.send(res, 200, 'Bookmark removed', {});
});