import { Router } from 'express';
import {
  getAllCycles,
  createCycle,
  getActive,
  getCyclePredictions,
  getCycle,
  patchCycle,
  removeCycle,
  addFlow,
} from '../controllers/period.controller.js';
import {
  startCycleRules,
  updateCycleRules,
  logFlowRules,
  cycleIdRules,
  paginationRules,
} from '../validators/period.validators.js';
import validate from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/**
 * period.routes.js
 * All routes mounted at /api/v1/cycles
 *
 * Route map:
 *  GET   /api/v1/cycles                    → getAllCycles
 *  POST  /api/v1/cycles                    → createCycle
 *  GET   /api/v1/cycles/active             → getActive
 *  GET   /api/v1/cycles/predictions        → getCyclePredictions
 *  GET   /api/v1/cycles/:cycleId           → getCycle
 *  PATCH /api/v1/cycles/:cycleId           → patchCycle
 *  POST  /api/v1/cycles/:cycleId/flow      → addFlow
 *
 * IMPORTANT — route ordering:
 *  /cycles/active and /cycles/predictions MUST be registered BEFORE
 *  /cycles/:cycleId — otherwise Express matches "active" and
 *  "predictions" as cycleId param values.
 *
 * All routes are protected — authenticate applied at router level.
 */

const router = Router();

// Apply authenticate to ALL routes in this router
router.use(authenticate);

// ── GET /api/v1/cycles ────────────────────────────────────────────
router.get('/', paginationRules, validate, getAllCycles);

// ── POST /api/v1/cycles ───────────────────────────────────────────
router.post('/', startCycleRules, validate, createCycle);

// ── GET /api/v1/cycles/active ─────────────────────────────────────
// Must be before /:cycleId
router.get('/active', getActive);

// ── GET /api/v1/cycles/predictions ───────────────────────────────
// Must be before /:cycleId
router.get('/predictions', getCyclePredictions);

// ── GET /api/v1/cycles/:cycleId ───────────────────────────────────
router.get('/:cycleId', cycleIdRules, validate, getCycle);

// ── PATCH /api/v1/cycles/:cycleId ────────────────────────────────
router.patch('/:cycleId', updateCycleRules, validate, patchCycle);

// DELETE /api/v1/cycles/:cycleId
router.delete('/:cycleId', cycleIdRules, validate, removeCycle);

// ── POST /api/v1/cycles/:cycleId/flow ────────────────────────────
router.post('/:cycleId/flow', logFlowRules, validate, addFlow);

export default router;