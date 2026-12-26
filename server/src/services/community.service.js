// server/src/services/community.service.js
import mongoose from 'mongoose';
import { Post }     from '../models/Post.js';
import { Comment }  from '../models/Comment.js';
import { Reaction } from '../models/Reaction.js';
import ApiError     from '../utils/ApiError.js';
import {
  POST_CATEGORIES,
  REACTION_TARGET_TYPES,
  PAGINATION,
} from '../config/constants.js';

/**
 * community.service.js
 * All business logic for Posts, Comments, and Reactions.
 * No req/res — pure data in, data out.
 *
 * Post functions:
 *  - getPostFeed      → paginated feed with isLiked per item
 *  - createPost       → create post, default isAnonymous from user privacy
 *  - getPostById      → single post + view count increment + isLiked
 *  - deletePost       → hard delete with ownership check
 *
 * Comment functions:
 *  - getComments      → paginated comments for a post with isLiked per item
 *  - addComment       → create comment + $inc commentCount on post
 *  - deleteComment    → hard delete with ownership check + $inc -1 commentCount
 *
 * Reaction functions:
 *  - toggleLike       → add/remove like + atomic $inc on target likeCount
 *  - getLikes         → likeCount + isLiked for a target
 */

// ─────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────

/**
 * validateObjectId — throws 400 if not a valid MongoDB ObjectId
 */
const validateObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

/**
 * getLikedTargetIds
 * Returns a Set of targetId strings the user has liked.
 * One DB call per page — not per item.
 *
 * @param {string}   userId
 * @param {string[]} targetIds
 * @param {string}   targetType - 'post' | 'comment'
 * @returns {Set<string>}
 */
const getLikedTargetIds = async (userId, targetIds, targetType) => {
  const reactions = await Reaction.find({
    userId,
    targetId:   { $in: targetIds },
    targetType,
  }).select('targetId');

  return new Set(reactions.map((r) => r.targetId.toString()));
};

/**
 * buildAuthor
 * Returns author object for API response.
 * Returns null when isAnonymous — authorId never exposed to client.
 *
 * @param {object} post - populated post/comment document
 * @returns {object|null}
 */
const buildAuthor = (doc) => {
  if (doc.isAnonymous) return null;
  if (!doc.authorId)   return null;

  return {
    _id:      doc.authorId._id,
    username: doc.authorId.username,
    avatar:   doc.authorId.avatar,
  };
};

/**
 * buildSortStage
 * Maps sort query param to Mongoose sort object.
 */
const buildSortStage = (sort) => {
  switch (sort) {
    case 'top_likes':    return { 'stats.likeCount':    -1 };
    case 'top_comments': return { 'stats.commentCount': -1 };
    case 'latest':
    default:             return { createdAt:            -1 };
  }
};

// ─────────────────────────────────────────────────────────────────
// Post functions
// ─────────────────────────────────────────────────────────────────

/**
 * getPostFeed
 * Paginated post feed — excludes deleted posts.
 * Attaches isLiked per item for the current user.
 * Supports filter by category, tag, sort.
 *
 * @param {string} userId
 * @param {object} filters - { page, limit, category, tag, sort }
 * @returns {object} { items, pagination }
 */
export const getPostFeed = async (userId, filters = {}) => {
  const {
    page     = PAGINATION.DEFAULT_PAGE,
    limit    = PAGINATION.DEFAULT_LIMIT,
    category,
    tag,
    sort     = 'latest',
  } = filters;

  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(parseInt(limit) || PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const skip      = (safePage - 1) * safeLimit;

  const query = { isDeleted: false };
  if (category) query.category = category;
  if (tag)      query.tags     = tag;

  const sortStage = buildSortStage(sort);

  const [rawItems, totalItems] = await Promise.all([
    Post.find(query)
      .sort(sortStage)
      .skip(skip)
      .limit(safeLimit)
      .populate('authorId', 'username avatar')
      .lean(),
    Post.countDocuments(query),
  ]);

  // Attach isLiked per item — one DB call for the whole page
  const postIds  = rawItems.map((p) => p._id.toString());
  const likedSet = await getLikedTargetIds(userId, postIds, REACTION_TARGET_TYPES.POST);

  const items = rawItems.map((post) => ({
    ...post,
    author:   buildAuthor(post),
    authorId: undefined, // strip raw authorId from response
    isLiked:  likedSet.has(post._id.toString()),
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
 * createPost
 * Creates a new community post.
 * isAnonymous defaults to user's privacy.anonymousPosting setting.
 * Tags are lowercased and trimmed.
 *
 * @param {string} userId
 * @param {object} data - { title, body, category, tags, isAnonymous, userPrivacy }
 * @returns {object} created post
 */
export const createPost = async (userId, data) => {
  const {
    title,
    body,
    category,
    tags        = [],
    isAnonymous,
    userPrivacy = {},
  } = data;

  // Default isAnonymous to user's privacy setting if not explicitly provided
  const anonymous = isAnonymous !== undefined
    ? isAnonymous
    : (userPrivacy.anonymousPosting || false);

  // Sanitise tags — lowercase, trim, deduplicate
  const sanitisedTags = [...new Set(
    tags.map((t) => t.toLowerCase().trim()).filter(Boolean)
  )];

  const post = await Post.create({
    authorId:    userId,
    isAnonymous: anonymous,
    title:       title.trim(),
    body:        body.trim(),
    category,
    tags:        sanitisedTags,
  });

  return post.toObject();
};

/**
 * getPostById
 * Fetches a single post by ID.
 * Increments view count atomically.
 * Attaches isLiked for the current user.
 * Throws 404 if not found or deleted.
 *
 * @param {string} userId
 * @param {string} postId
 * @returns {object} post with author + isLiked
 */
export const getPostById = async (userId, postId) => {
  validateObjectId(postId, 'post ID');

  const post = await Post.findOneAndUpdate(
    { _id: postId, isDeleted: false },
    { $inc: { 'stats.viewCount': 1 } },
    { new: true }
  )
    .populate('authorId', 'username avatar')
    .lean();

  if (!post) throw new ApiError(404, 'Post not found');

  const reaction = await Reaction.findOne({
    userId,
    targetId:   post._id,
    targetType: REACTION_TARGET_TYPES.POST,
  });

  return {
    ...post,
    author:   buildAuthor(post),
    authorId: undefined,
    isLiked:  !!reaction,
  };
};

/**
 * deletePost
 * Hard deletes a post with ownership check (V1 — no soft delete).
 * Also deletes all comments on the post.
 *
 * @param {string} userId
 * @param {string} postId
 */
export const deletePost = async (userId, postId) => {
  validateObjectId(postId, 'post ID');

  const post = await Post.findOne({ _id: postId, isDeleted: false });

  if (!post) throw new ApiError(404, 'Post not found');

  if (post.authorId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this post');
  }

  // Hard delete post + cascade delete comments + reactions
  await Promise.all([
    Post.findByIdAndDelete(postId),
    Comment.deleteMany({ postId }),
    Reaction.deleteMany({ targetId: postId, targetType: REACTION_TARGET_TYPES.POST }),
  ]);
};

// ─────────────────────────────────────────────────────────────────
// Comment functions
// ─────────────────────────────────────────────────────────────────

/**
 * getComments
 * Paginated comments for a post, oldest first.
 * Attaches isLiked per comment for the current user.
 *
 * @param {string} userId
 * @param {string} postId
 * @param {object} options - { page, limit }
 * @returns {object} { items, pagination }
 */
export const getComments = async (userId, postId, options = {}) => {
  validateObjectId(postId, 'post ID');

  const post = await Post.findOne({ _id: postId, isDeleted: false }).select('_id');
  if (!post) throw new ApiError(404, 'Post not found');

  const {
    page  = PAGINATION.DEFAULT_PAGE,
    limit = PAGINATION.DEFAULT_LIMIT,
  } = options;

  const safePage  = Math.max(1, parseInt(page));
  const safeLimit = Math.min(parseInt(limit) || PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const skip      = (safePage - 1) * safeLimit;

  const [rawItems, totalItems] = await Promise.all([
    Comment.find({ postId, isDeleted: false })
      .sort({ createdAt: 1 }) // oldest first for thread readability
      .skip(skip)
      .limit(safeLimit)
      .populate('authorId', 'username avatar')
      .lean(),
    Comment.countDocuments({ postId, isDeleted: false }),
  ]);

  // Attach isLiked per comment — one DB call
  const commentIds = rawItems.map((c) => c._id.toString());
  const likedSet   = await getLikedTargetIds(userId, commentIds, REACTION_TARGET_TYPES.COMMENT);

  const items = rawItems.map((comment) => ({
    ...comment,
    author:   buildAuthor(comment),
    authorId: undefined,
    isLiked:  likedSet.has(comment._id.toString()),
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
 * addComment
 * Adds a comment to a post.
 * Atomically increments post.stats.commentCount via $inc.
 *
 * @param {string} userId
 * @param {string} postId
 * @param {object} data - { body, isAnonymous }
 * @returns {object} created comment
 */
export const addComment = async (userId, postId, data) => {
  validateObjectId(postId, 'post ID');

  const post = await Post.findOne({ _id: postId, isDeleted: false }).select('_id');
  if (!post) throw new ApiError(404, 'Post not found');

  const { body, isAnonymous = false } = data;

  const comment = await Comment.create({
    postId,
    authorId:    userId,
    isAnonymous,
    body:        body.trim(),
  });

  // Atomically increment commentCount on the post
  await Post.findByIdAndUpdate(postId, {
    $inc: { 'stats.commentCount': 1 },
  });

  return comment.toObject();
};

/**
 * deleteComment
 * Hard deletes a comment with ownership check.
 * Atomically decrements post.stats.commentCount via $inc.
 *
 * @param {string} userId
 * @param {string} commentId
 */
export const deleteComment = async (userId, commentId) => {
  validateObjectId(commentId, 'comment ID');

  const comment = await Comment.findOne({ _id: commentId, isDeleted: false });

  if (!comment) throw new ApiError(404, 'Comment not found');

  if (comment.authorId.toString() !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this comment');
  }

  await Promise.all([
    Comment.findByIdAndDelete(commentId),
    Reaction.deleteMany({
      targetId:   commentId,
      targetType: REACTION_TARGET_TYPES.COMMENT,
    }),
    Post.findByIdAndUpdate(comment.postId, {
      $inc: { 'stats.commentCount': -1 },
    }),
  ]);
};

// ─────────────────────────────────────────────────────────────────
// Reaction functions
// ─────────────────────────────────────────────────────────────────

/**
 * toggleLike
 * Adds or removes a like on a post or comment.
 * Atomically updates likeCount on the target via $inc.
 *
 * @param {string} userId
 * @param {string} targetId
 * @param {string} targetType - 'post' | 'comment'
 * @returns {object} { action, isLiked, targetId, targetType }
 */
export const toggleLike = async (userId, targetId, targetType) => {
  validateObjectId(targetId, 'target ID');

  // Verify target exists
  if (targetType === REACTION_TARGET_TYPES.POST) {
    const post = await Post.findOne({ _id: targetId, isDeleted: false }).select('_id');
    if (!post) throw new ApiError(404, 'Post not found');
  } else {
    const comment = await Comment.findOne({ _id: targetId, isDeleted: false }).select('_id');
    if (!comment) throw new ApiError(404, 'Comment not found');
  }

  const existing = await Reaction.findOne({ userId, targetId, targetType });

  const targetModel = targetType === REACTION_TARGET_TYPES.POST ? Post : Comment;
  const likeField   = targetType === REACTION_TARGET_TYPES.POST
    ? 'stats.likeCount'
    : 'likeCount';

  if (existing) {
    // Remove like
    await Promise.all([
      Reaction.findByIdAndDelete(existing._id),
      targetModel.findByIdAndUpdate(targetId, { $inc: { [likeField]: -1 } }),
    ]);

    return { action: 'removed', isLiked: false, targetId, targetType };
  } else {
    // Add like
    await Promise.all([
      Reaction.create({ userId, targetId, targetType }),
      targetModel.findByIdAndUpdate(targetId, { $inc: { [likeField]: 1 } }),
    ]);

    return { action: 'added', isLiked: true, targetId, targetType };
  }
};

/**
 * getLikes
 * Returns likeCount and isLiked for a specific post or comment.
 *
 * @param {string} userId
 * @param {string} targetId
 * @param {string} targetType
 * @returns {object} { likeCount, isLiked }
 */
export const getLikes = async (userId, targetId, targetType) => {
  validateObjectId(targetId, 'target ID');

  let likeCount = 0;

  if (targetType === REACTION_TARGET_TYPES.POST) {
    const post = await Post.findOne({ _id: targetId, isDeleted: false }).select('stats.likeCount');
    if (!post) throw new ApiError(404, 'Post not found');
    likeCount = post.stats.likeCount;
  } else {
    const comment = await Comment.findOne({ _id: targetId, isDeleted: false }).select('likeCount');
    if (!comment) throw new ApiError(404, 'Comment not found');
    likeCount = comment.likeCount;
  }

  const reaction = await Reaction.findOne({ userId, targetId, targetType });

  return { likeCount, isLiked: !!reaction };
};