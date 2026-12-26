// server/src/models/Reaction.js
import mongoose from 'mongoose';
import { REACTION_TARGET_TYPES } from '../config/constants.js';

const reactionSchema = new mongoose.Schema(
  {
    userId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    targetId: {
      type:     mongoose.Schema.Types.ObjectId,
      required: true,
    },

    targetType: {
      type:     String,
      required: true,
      enum:     Object.values(REACTION_TARGET_TYPES),
    },
  },
  { timestamps: true }
);

// Compound unique — one like per user per target
reactionSchema.index({ userId: 1, targetId: 1, targetType: 1 }, { unique: true });
reactionSchema.index({ targetId: 1, targetType: 1 });

export const Reaction = mongoose.model('Reaction', reactionSchema);