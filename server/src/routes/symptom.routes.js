import { Router } from 'express';
import {
  create,
  update,
  remove,
  history,
} from '../controllers/symptom.controller.js';
import {
  createLogRules,
  updateLogRules,
  logIdRules,
  historyRules,
} from '../validators/symptom.validators.js';
import validate from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * symptom.routes.js
 * All routes mounted at /api/v1/symptoms
 *
 * Route map:
 *  GET    /api/v1/symptoms           → history  (paginated + filtered)
 *  POST   /api/v1/symptoms           → create
 *  PATCH  /api/v1/symptoms/:logId    → update
 *  DELETE /api/v1/symptoms/:logId    → remove
 *
 * All routes are protected — authenticate applied at router level.
 */

const router = Router();

// Apply authenticate to ALL routes in this router
router.use(authenticate);

// ── GET /api/v1/symptoms ──────────────────────────────────────────
// Paginated history with optional date + cycle filters
router.get('/', historyRules, validate, history);

// ── POST /api/v1/symptoms ─────────────────────────────────────────
// Add a log for today — all fields optional
router.post('/', createLogRules, validate, create);

// ── PATCH /api/v1/symptoms/:logId ─────────────────────────────────
router.patch('/:logId', updateLogRules, validate, update);

// ── DELETE /api/v1/symptoms/:logId ────────────────────────────────
router.delete('/:logId', logIdRules, validate, remove);

export default router;