import { Router } from 'express';
import {
  getFeed,
  getArticle,
  voteHelpful,
} from '../controllers/content.controller.js';
import {
  contentFeedRules,
  slugParamRules,
} from '../validators/content.validators.js';
import validate     from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * content.routes.js
 * All routes mounted at /api/v1/content
 *
 * Route map:
 *  GET  /api/v1/content               → getFeed
 *  GET  /api/v1/content/:slug         → getArticle
 *  POST /api/v1/content/:slug/helpful → voteHelpful
 *
 * Bookmark routes are in bookmark.routes.js → /api/v1/bookmarks
 *
 * All routes protected — authenticate applied at router level.
 */

const router = Router();

router.use(authenticate);

// GET /api/v1/content
router.get('/', contentFeedRules, validate, getFeed);

// GET /api/v1/content/:slug
router.get('/:slug', slugParamRules, validate, getArticle);

// POST /api/v1/content/:slug/helpful
router.post('/:slug/helpful', slugParamRules, validate, voteHelpful);

export default router;