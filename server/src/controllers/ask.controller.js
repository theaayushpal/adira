import { askQuestion } from '../services/ask.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/** POST /api/v1/ask */
export const ask = asyncHandler(async (req, res) => {
  const { question, previous } = req.body;
  return ApiResponse.send(res, 200, 'Question answered', await askQuestion(question, previous));
});
