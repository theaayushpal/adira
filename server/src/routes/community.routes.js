import { Router } from 'express';
import {
  getPosts,
  createNewPost,
  getPost,
  removePost,
  getPostComments,
  createComment,
  removeComment,
  toggleReaction,
  getReactions,
} from '../controllers/community.controller.js';
import {
  postIdRules,
  commentIdRules,
  createPostRules,
  getPostFeedRules,
  createCommentRules,
  getCommentsRules,
  toggleLikeRules,
  getLikesRules,
} from '../validators/community.validators.js';
import validate     from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * community.routes.js
 * All community routes exported as three separate routers
 * mounted in index.js:
 *
 *  postRouter     → /api/v1/posts
 *  commentRouter  → /api/v1/comments
 *  reactionRouter → /api/v1/reactions
 *
 * Post route map:
 *  GET    /api/v1/posts                        → getPosts
 *  POST   /api/v1/posts                        → createNewPost
 *  GET    /api/v1/posts/:postId                → getPost
 *  DELETE /api/v1/posts/:postId                → removePost
 *  GET    /api/v1/posts/:postId/comments       → getPostComments
 *  POST   /api/v1/posts/:postId/comments       → createComment
 *
 * Comment route map:
 *  DELETE /api/v1/comments/:commentId          → removeComment
 *
 * Reaction route map:
 *  POST   /api/v1/reactions                    → toggleReaction
 *  GET    /api/v1/reactions                    → getReactions
 *
 * All routes protected — authenticate applied at router level.
 */

// ── Post Router ───────────────────────────────────────────────────
const postRouter = Router();

postRouter.use(authenticate);

// GET  /api/v1/posts
postRouter.get('/', getPostFeedRules, validate, getPosts);

// POST /api/v1/posts
postRouter.post('/', createPostRules, validate, createNewPost);

// GET  /api/v1/posts/:postId
postRouter.get('/:postId', postIdRules, validate, getPost);

// DELETE /api/v1/posts/:postId
postRouter.delete('/:postId', postIdRules, validate, removePost);

// GET  /api/v1/posts/:postId/comments
postRouter.get('/:postId/comments', getCommentsRules, validate, getPostComments);

// POST /api/v1/posts/:postId/comments
postRouter.post('/:postId/comments', createCommentRules, validate, createComment);

// ── Comment Router ────────────────────────────────────────────────
const commentRouter = Router();

commentRouter.use(authenticate);

// DELETE /api/v1/comments/:commentId
commentRouter.delete('/:commentId', commentIdRules, validate, removeComment);

// ── Reaction Router ───────────────────────────────────────────────
const reactionRouter = Router();

reactionRouter.use(authenticate);

// POST /api/v1/reactions
reactionRouter.post('/', toggleLikeRules, validate, toggleReaction);

// GET  /api/v1/reactions
reactionRouter.get('/', getLikesRules, validate, getReactions);

export { postRouter, commentRouter, reactionRouter };