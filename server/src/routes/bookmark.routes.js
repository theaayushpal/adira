import { Router } from 'express';
import {
  addOrRemoveBookmark,
  getBookmarks,
  removeBookmark,
} from '../controllers/content.controller.js';
import {
  bookmarkBodyRules,
  bookmarkParamRules,
  paginationRules,
} from '../validators/content.validators.js';
import validate     from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * bookmark.routes.js
 * All routes mounted at /api/v1/bookmarks
 *
 * Route map:
 *  GET    /api/v1/bookmarks              → getBookmarks
 *  POST   /api/v1/bookmarks              → addOrRemoveBookmark (toggle)
 *  DELETE /api/v1/bookmarks/:contentId   → removeBookmark (explicit delete)
 *
 * All routes protected — authenticate applied at router level.
 */

const router = Router();

router.use(authenticate);

// GET /api/v1/bookmarks
router.get('/', paginationRules, validate, getBookmarks);

// POST /api/v1/bookmarks
router.post('/', bookmarkBodyRules, validate, addOrRemoveBookmark);

// DELETE /api/v1/bookmarks/:contentId
router.delete('/:contentId', bookmarkParamRules, validate, removeBookmark);

export default router;