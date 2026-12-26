import { todayIn } from '../utils/dateHelpers.js';

/**
 * requestContext
 * Sets values every controller and validator can rely on:
 *  - req.body  → always an object (Express 5 leaves it undefined with no body)
 *  - req.today → the user's own calendar date, from the X-Timezone header
 */
const requestContext = (req, res, next) => {
  req.body ??= {};
  req.today = todayIn(req.get('X-Timezone'));
  next();
};

export default requestContext;
