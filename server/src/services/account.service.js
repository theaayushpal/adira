import User from '../models/User.js';
import CycleLog from '../models/CycleLog.js';
import SymptomLog from '../models/SymptomLog.js';
import Bookmark from '../models/Bookmark.js';
import { Post } from '../models/Post.js';
import { Comment } from '../models/Comment.js';
import { Reaction } from '../models/Reaction.js';
import EducationalContent from '../models/EducationalContent.js';
import ApiError from '../utils/ApiError.js';

/**
 * Permanently deletes these accounts and everything stored under them.
 * The accounts go last, so if something fails their owners can sign in and try again.
 */
export const deleteAccounts = async (ids) => {
  if (ids.length === 0) return;
  const mine = { $in: ids };
  const posts = await Post.distinct('_id', { authorId: mine });
  await Promise.all([
    ...[CycleLog, SymptomLog, Bookmark, Reaction].map((model) => model.deleteMany({ userId: mine })),
    Comment.deleteMany({ $or: [{ authorId: mine }, { postId: { $in: posts } }] }),
    Post.deleteMany({ authorId: mine }),
    // Takes back "helpful" votes, one person at a time so each vote lowers the count once
    ...ids.map((id) => EducationalContent.updateMany(
      { helpfulVoters: id },
      { $pull: { helpfulVoters: id }, $inc: { 'stats.helpfulCount': -1 } },
    )),
  ]);
  await User.deleteMany({ _id: mine });
};

/**
 * Deletes the signed-in person's own account. An account with a password needs that password;
 * a Google or demo account has none, so its owner types DELETE instead.
 */
export const deleteOwnAccount = async (userId, { password, confirm }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) throw new ApiError(404, 'User not found');
  if (user.password) {
    if (!password || !(await user.comparePassword(password))) {
      const message = password ? 'That password is not correct.' : 'Enter your password.';
      throw new ApiError(400, message, [{ field: 'password', message }]);
    }
  } else if (confirm !== 'DELETE') {
    const message = 'Type DELETE to confirm.';
    throw new ApiError(400, message, [{ field: 'confirm', message }]);
  }
  await deleteAccounts([user._id]);
};
