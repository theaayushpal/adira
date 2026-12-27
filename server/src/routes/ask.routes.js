import { Router } from 'express';
import { ask } from '../controllers/ask.controller.js';
import { askRules } from '../validators/ask.validators.js';
import { askAddressLimiter, askLimiter } from '../middlewares/rateLimiter.js';
import validate from '../middlewares/validate.js';
import authenticate from '../middlewares/authenticate.js';

/** Mounted at /api/v1/ask. The limiters come last, so a refused question is not counted. */
const router = Router();

router.post('/', authenticate, askRules, validate, askLimiter, askAddressLimiter, ask);

export default router;
