import mongoose from 'mongoose';
import EducationalContent from '../models/EducationalContent.js';
import Bookmark from '../models/Bookmark.js';
import ApiError from '../utils/ApiError.js';
import { PAGINATION } from '../config/constants.js';
import { rankArticles, searchFilter } from '../utils/contentSearch.js';

/**
 * content.service.js
 * All business logic for the Educational Content and Bookmark modules.
 * No req/res — pure data in, data out.
 *
 * Functions:
 *  - getContentFeed       → paginated feed with filters + isBookmarked flag
 *  - getArticleBySlug     → single article + related content + isBookmarked
 *  - toggleHelpful        → add/remove helpful vote (one per user, toggle)
 *  - toggleBookmark       → add/remove bookmark (one per user, toggle)
 *  - getUserBookmarks     → paginated bookmarks for the current user
 */

// ─────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────

/**
 * getBookmarkedIds
 * Returns a Set of contentId strings the user has bookmarked.
 * Used to populate isBookmarked on feed items efficiently —
 * one DB call for the whole page rather than N calls per item.
 *
 * @param {string} userId
 * @param {string[]} contentIds - array of content _id strings
 * @returns {Set<string>}
 */
const getBookmarkedIds = async (userId, contentIds) => {
  const bookmarks = await Bookmark.find({
    userId,
    contentId: { $in: contentIds },
  }).select('contentId');

  return new Set(bookmarks.map((b) => b.contentId.toString()));
};

/**
 * buildSortStage
 * Maps the sort query param to a Mongoose sort object.
 * @param {string} sort
 * @returns {object}
 */
const buildSortStage = (sort) => {
  switch (sort) {
    case 'most_viewed':   return { 'stats.viewCount':    -1 };
    case 'most_helpful':  return { 'stats.helpfulCount': -1 };
    case 'latest':
    default:              return { publishedAt: -1, _id: -1 }; // _id keeps pages stable when dates match
  }
};

// ─────────────────────────────────────────────────────────────────
// Content functions
// ─────────────────────────────────────────────────────────────────

/**
 * getContentFeed
 * Returns paginated published content with optional filters.
 * Attaches isBookmarked per item for the current user.
 *
 * Filters:
 *  - type      → exact enum match
 *  - category  → exact enum match
 *  - search    → everyday words, best matches first (see contentSearch.js)
 *  - sort      → latest | most_viewed | most_helpful
 *
 * @param {string} userId
 * @param {object} filters - { page, limit, type, category, search, sort }
 * @returns {object} { items, pagination }
 */
export const getContentFeed = async (userId, filters = {}) => {
  const {
    page     = PAGINATION.DEFAULT_PAGE,
    limit    = PAGINATION.CONTENT_DEFAULT_LIMIT,
    type,
    category,
    search,
    sort     = 'latest',
  } = filters;

  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(
    parseInt(limit) || PAGINATION.CONTENT_DEFAULT_LIMIT,
    PAGINATION.MAX_LIMIT
  );
  const skip = (safePage - 1) * safeLimit;

  // ── Build query ──────────────────────────────────────────────────
  const query = { isPublished: true };

  if (type)     query.type     = type;
  if (category) query.category = category;

  const sortStage = buildSortStage(sort);

  // ── Execute query + count ────────────────────────────────────────
  let rawItems;
  let totalItems;
  if (search?.trim()) {
    // Every match is ranked before one page is taken, so the best ones come first
    const find = (filter) => EducationalContent.find({ ...query, ...filter }).sort(sortStage).select('-helpfulVoters -__v').lean();
    let matches = await find(searchFilter(search));
    if (matches.length === 0) matches = await find(searchFilter(search, true)); // no article has every word
    const ranked = rankArticles(matches, search);
    totalItems = ranked.length;
    rawItems = ranked.slice(skip, skip + safeLimit).map(({ body: _text, ...card }) => card);
  } else {
    [rawItems, totalItems] = await Promise.all([
      EducationalContent.find(query)
        .sort(sortStage)
        .skip(skip)
        .limit(safeLimit)
        .select('-body -helpfulVoters -__v') // body not needed for cards
        .lean(),
      EducationalContent.countDocuments(query),
    ]);
  }

  // ── Attach isBookmarked per item ─────────────────────────────────
  const contentIds    = rawItems.map((item) => item._id.toString());
  const bookmarkedSet = await getBookmarkedIds(userId, contentIds);

  const items = rawItems.map((item) => ({
    ...item,
    isBookmarked: bookmarkedSet.has(item._id.toString()),
  }));

  const totalPages = Math.ceil(totalItems / safeLimit);

  return {
    items,
    pagination: {
      page:        safePage,
      limit:       safeLimit,
      totalItems,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  };
};

/**
 * getArticleBySlug
 * Fetches a single published article by slug.
 * Increments view count atomically.
 * Attaches isBookmarked and hasVotedHelpful for the current user.
 * Attaches up to 3 related articles by matching tags.
 *
 * @param {string} userId
 * @param {string} slug
 * @returns {object} article with relatedArticles + isBookmarked
 */
export const getArticleBySlug = async (userId, slug) => {
  // Increment view count and return updated doc in one atomic operation
  const article = await EducationalContent.findOneAndUpdate(
    { slug, isPublished: true },
    { $inc: { 'stats.viewCount': 1 } },
    { new: true }
  )
    .select('-helpfulVoters -__v')
    .lean();

  if (!article) {
    throw new ApiError(404, 'Article not found');
  }

  // ── isBookmarked ─────────────────────────────────────────────────
  const bookmark = await Bookmark.findOne({
    userId,
    contentId: article._id,
  });

  const hasVotedHelpful = Boolean(await EducationalContent.exists({ _id: article._id, helpfulVoters: userId }));

  // ── Related articles ─────────────────────────────────────────────
  // Up to 3 articles sharing at least one tag, excluding current article
  const relatedArticles = await EducationalContent.find({
    _id:         { $ne: article._id },
    isPublished: true,
    tags:        { $in: article.tags },
  })
    .sort({ publishedAt: -1 })
    .limit(3)
    .select('title slug summary type category status readTime media')
    .lean();

  return {
    ...article,
    isBookmarked:    !!bookmark,
    hasVotedHelpful,
    relatedArticles,
  };
};

/**
 * toggleHelpful
 * Adds or removes a helpful vote for the current user on an article.
 * One vote per user — calling again removes the vote (toggle).
 * Uses $addToSet / $pull on helpfulVoters + $inc on stats.helpfulCount atomically.
 *
 * @param {string} userId
 * @param {string} slug
 * @returns {object} { action: 'added'|'removed', helpfulCount }
 */
export const toggleHelpful = async (userId, slug) => {
  // Fetch with helpfulVoters to check existing vote
  const article = await EducationalContent.findOne({
    slug,
    isPublished: true,
  }).select('helpfulVoters stats.helpfulCount');

  if (!article) {
    throw new ApiError(404, 'Article not found');
  }

  const userObjectId  = new mongoose.Types.ObjectId(userId);
  const hasVoted      = article.helpfulVoters.some(
    (id) => id.toString() === userId
  );

  let updated;

  if (hasVoted) {
    // Remove vote
    updated = await EducationalContent.findByIdAndUpdate(
      article._id,
      {
        $pull: { helpfulVoters: userObjectId },
        $inc:  { 'stats.helpfulCount': -1 },
      },
      { new: true }
    ).select('stats.helpfulCount');

    return { action: 'removed', helpfulCount: updated.stats.helpfulCount };
  } else {
    // Add vote
    updated = await EducationalContent.findByIdAndUpdate(
      article._id,
      {
        $addToSet: { helpfulVoters: userObjectId },
        $inc:      { 'stats.helpfulCount': 1 },
      },
      { new: true }
    ).select('stats.helpfulCount');

    return { action: 'added', helpfulCount: updated.stats.helpfulCount };
  }
};

// ─────────────────────────────────────────────────────────────────
// Bookmark functions
// ─────────────────────────────────────────────────────────────────

/**
 * toggleBookmark
 * Adds or removes a bookmark for the current user on an article.
 * Returns action: 'added' | 'removed'.
 * Updates bookmarkCount on the article via $inc.
 *
 * @param {string} userId
 * @param {string} contentId - ObjectId string of the article
 * @returns {object} { action, bookmark? }
 */
export const toggleBookmark = async (userId, contentId) => {
  if (!mongoose.Types.ObjectId.isValid(contentId)) {
    throw new ApiError(400, 'Invalid content ID');
  }

  // Verify content exists and is published
  const article = await EducationalContent.findOne({
    _id:         contentId,
    isPublished: true,
  }).select('_id');

  if (!article) {
    throw new ApiError(404, 'Article not found');
  }

  const existing = await Bookmark.findOne({ userId, contentId });

  if (existing) {
    // Remove bookmark
    await Bookmark.findByIdAndDelete(existing._id);

    // Decrement bookmarkCount — floor at 0
    await EducationalContent.findByIdAndUpdate(contentId, {
      $inc: { 'stats.bookmarkCount': -1 },
    });

    return { action: 'removed' };
  } else {
    // Add bookmark
    const bookmark = await Bookmark.create({ userId, contentId });

    await EducationalContent.findByIdAndUpdate(contentId, {
      $inc: { 'stats.bookmarkCount': 1 },
    });

    return { action: 'added', bookmark };
  }
};

/**
 * getUserBookmarks
 * Returns paginated bookmarks for the current user.
 * Populates the content details via populate.
 *
 * @param {string} userId
 * @param {object} options - { page, limit }
 * @returns {object} { items, pagination }
 */
export const getUserBookmarks = async (userId, options = {}) => {
  const {
    page  = PAGINATION.DEFAULT_PAGE,
    limit = PAGINATION.CONTENT_DEFAULT_LIMIT,
  } = options;

  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(
    parseInt(limit) || PAGINATION.CONTENT_DEFAULT_LIMIT,
    PAGINATION.MAX_LIMIT
  );
  const skip = (safePage - 1) * safeLimit;

  const [rawItems, totalItems] = await Promise.all([
    Bookmark.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate({
        path:   'contentId',
        select: 'title slug summary readTime type category status media publishedAt stats',
        match:  { isPublished: true }, // only return published content
      })
      .lean(),
    Bookmark.countDocuments({ userId }),
  ]);

  // Filter out any bookmarks where populate returned null
  // (content was unpublished after bookmarking)
  const items = rawItems.filter((b) => b.contentId !== null);

  const totalPages = Math.ceil(totalItems / safeLimit);

  return {
    items,
    pagination: {
      page:        safePage,
      limit:       safeLimit,
      totalItems,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  };
};