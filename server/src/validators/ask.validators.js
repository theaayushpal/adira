import { body } from 'express-validator';
import { LIMITS } from '../config/constants.js';

const { QUESTION_MAX, QUESTIONS_REMEMBERED } = LIMITS;

/** POST /ask */
export const askRules = [
  body('question')
    .isString().withMessage('Type a question first').bail()
    .trim()
    .isLength({ min: 2 }).withMessage('Type a question first')
    .isLength({ max: QUESTION_MAX }).withMessage(`Keep your question under ${QUESTION_MAX} characters`),
  body('previous')
    .optional()
    .isArray({ max: QUESTIONS_REMEMBERED }).withMessage(`Send at most ${QUESTIONS_REMEMBERED} earlier questions`),
  body('previous.*')
    .isString().withMessage('Earlier questions must be text').bail()
    .isLength({ max: QUESTION_MAX }).withMessage(`Earlier questions must be under ${QUESTION_MAX} characters`),
];
