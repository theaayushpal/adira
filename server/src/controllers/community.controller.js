import {
  getPostFeed,
  createPost,
  getPostById,
  deletePost,
  getComments,
  addComment,
  deleteComment,
  toggleLike,
  getLikes,
} from '../services/community.service.js';
import ApiResponse  from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * community.controller.js
 * Handles all Community Forum HTTP concerns.
 * No business logic — delegates everything to community.service.js.
 *
 * Post controllers:
 *  - getPosts          → GET    /api/v1/posts
 *  - createNewPost     → POST   /api/v1/posts
 *  - getPost           → GET    /api/v1/posts/:postId
 *  - removePost        → DELETE /api/v1/posts/:postId
 *
 * Comment controllers:
 *  - getPostComments   → GET    /api/v1/posts/:postId/comments
 *  - createComment     → POST   /api/v1/posts/:postId/comments
 *  - removeComment     → DELETE /api/v1/comments/:commentId
 *
 * Reaction controllers:
 *  - toggleReaction    → POST   /api/v1/reactions
 *  - getReactions      → GET    /api/v1/reactions
 */

// ── GET /api/v1/posts ─────────────────────────────────────────────

/**
 * getPosts
 * Paginated community post feed.
 * Supports category, tag, and sort filters.
 */
export const getPosts = asyncHandler(async (req, res) => {
  const { page, limit, category, tag, sort } = req.query;

  const result = await getPostFeed(req.user._id.toString(), {
    page,
    limit,
    category,
    tag,
    sort,
  });

  return ApiResponse.send(res, 200, 'Posts retrieved', result);
});

// ── POST /api/v1/posts ────────────────────────────────────────────

/**
 * createNewPost
 * Creates a new community post.
 * Passes user privacy settings so service can default isAnonymous correctly.
 */
export const createNewPost = asyncHandler(async (req, res) => {
  const { title, body, category, tags, isAnonymous } = req.body;

  const post = await createPost(req.user._id.toString(), {
    title,
    body,
    category,
    tags,
    isAnonymous,
    userPrivacy: req.user.privacy, // used to default isAnonymous
  });

  return ApiResponse.send(res, 201, 'Post created', { post });
});

// ── GET /api/v1/posts/:postId ─────────────────────────────────────

/**
 * getPost
 * Single post by ID.
 * View count incremented atomically in the service.
 */
export const getPost = asyncHandler(async (req, res) => {
  const post = await getPostById(
    req.user._id.toString(),
    req.params.postId
  );

  return ApiResponse.send(res, 200, 'Post retrieved', { post });
});

// ── DELETE /api/v1/posts/:postId ──────────────────────────────────

/**
 * removePost
 * Hard deletes own post.
 * Cascades to comments + reactions in the service.
 */
export const removePost = asyncHandler(async (req, res) => {
  await deletePost(
    req.user._id.toString(),
    req.params.postId
  );

  return ApiResponse.send(res, 200, 'Post deleted', {});
});

// ── GET /api/v1/posts/:postId/comments ───────────────────────────

/**
 * getPostComments
 * Paginated comments for a post, oldest first.
 * isLiked attached per comment.
 */
export const getPostComments = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;

  const result = await getComments(
    req.user._id.toString(),
    req.params.postId,
    { page, limit }
  );

  return ApiResponse.send(res, 200, 'Comments retrieved', result);
});

// ── POST /api/v1/posts/:postId/comments ──────────────────────────

/**
 * createComment
 * Adds a comment to a post.
 * commentCount on the post incremented atomically in the service.
 */
export const createComment = asyncHandler(async (req, res) => {
  const { body, isAnonymous } = req.body;

  const comment = await addComment(
    req.user._id.toString(),
    req.params.postId,
    { body, isAnonymous }
  );

  return ApiResponse.send(res, 201, 'Comment added', { comment });
});

// ── DELETE /api/v1/comments/:commentId ───────────────────────────

/**
 * removeComment
 * Hard deletes own comment.
 * commentCount on the parent post decremented atomically in the service.
 */
export const removeComment = asyncHandler(async (req, res) => {
  await deleteComment(
    req.user._id.toString(),
    req.params.commentId
  );

  return ApiResponse.send(res, 200, 'Comment deleted', {});
});

// ── POST /api/v1/reactions ────────────────────────────────────────

/**
 * toggleReaction
 * Toggles a like on a post or comment.
 * Response message changes based on action: added | removed.
 */
export const toggleReaction = asyncHandler(async (req, res) => {
  const { targetId, targetType } = req.body;

  const result = await toggleLike(
    req.user._id.toString(),
    targetId,
    targetType
  );

  const message = result.action === 'added' ? 'Liked' : 'Unliked';

  return ApiResponse.send(res, 200, message, result);
});

// ── GET /api/v1/reactions ─────────────────────────────────────────

/**
 * getReactions
 * Returns likeCount and isLiked for a post or comment.
 */
export const getReactions = asyncHandler(async (req, res) => {
  const { targetId, targetType } = req.query;

  const result = await getLikes(
    req.user._id.toString(),
    targetId,
    targetType
  );

  return ApiResponse.send(res, 200, 'Likes retrieved', result);
});