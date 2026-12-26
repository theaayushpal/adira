import { validationResult } from 'express-validator';

/**
 * validate.js
 * Middleware that reads the result of express-validator rule chains
 * and short-circuits the request with a 400 if any rule failed.
 *
 * Usage in a route file:
 *   import validate from '../middleware/validate.js';
 *   import { createPostRules } from '../validators/post.validators.js';
 *
 *   router.post('/', createPostRules, validate, createPost);
 *
 * Flow:
 *   express-validator rules run first (they are middleware arrays)
 *   → validate reads their results
 *   → if errors exist: return 400 with errors[] array
 *   → if clean: call next() and let the controller handle the request
 */
const validate = (req, res, next) => {
  const result = validationResult(req);

  // No validation errors — proceed to controller
  if (result.isEmpty()) {
    return next();
  }

  // Map express-validator errors to our standard { field, message } shape
  const errors = result.array().map((err) => ({
    field:   err.path ?? err.param ?? 'unknown',
    message: err.msg,
  }));

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors,
  });
};

export default validate;
