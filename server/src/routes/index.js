import { Router } from 'express';
import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';

/**
 * index.js — Root API Router
 * Mounted at /api/v1 in app.js.
 * Registers the health check endpoint here.
 * All resource routers are imported and mounted below as they are built.
 *
 * Addition order mirrors the implementation phases in ARCHITECTURE.md:
 *   Phase 1 → health (here)
 *   Phase 2 → auth, users
 *   Phase 3 → cycles, symptoms
 *   Phase 4 → content, bookmarks
 *   Phase 5 → posts, comments, reactions
 */

const router = Router();

// ── Health Check ─────────────────────────────────────────────────
// GET /api/v1/health
// Public — no auth required.
// Used by Render, UptimeRobot, or any deployment platform to confirm
// the server is live and can reach its database.
router.get('/health', (req, res) => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
    throw new ApiError(503, 'The database is not connected');
  }
  return ApiResponse.send(res, 200, 'Server is healthy', { status: 'OK' });
});

// ── Phase 2 — Auth & Users ────────────────────────────────────────
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
router.use('/auth', authRoutes);
router.use('/users', userRoutes);

// ── Phase 3 — Core Product ────────────────────────────────────────
import cycleRoutes from './period.routes.js';
import symptomRoutes from './symptom.routes.js';
router.use('/cycles', cycleRoutes);
router.use('/symptoms', symptomRoutes);

// ── Phase 4 — Content ─────────────────────────────────────────────
import contentRoutes  from './content.routes.js';
import bookmarkRoutes from './bookmark.routes.js';
router.use('/content',   contentRoutes);
router.use('/bookmarks', bookmarkRoutes);

// ── Ask ADIRA ─────────────────────────────────────────────────────
import askRoutes from './ask.routes.js';
router.use('/ask', askRoutes);

// ── Phase 5 — Community ───────────────────────────────────────────
import { postRouter, commentRouter, reactionRouter } from './community.routes.js';
// Postponed until the core app is stable and reporting/moderation exists.
// The code is kept; set COMMUNITY_ENABLED=true to switch the routes on.
if (process.env.COMMUNITY_ENABLED === 'true') {
  router.use('/posts',     postRouter);
  router.use('/comments',  commentRouter);
  router.use('/reactions', reactionRouter);
}

export default router;