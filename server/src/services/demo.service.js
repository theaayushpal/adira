import { randomUUID } from 'node:crypto';
import User from '../models/User.js';
import CycleLog from '../models/CycleLog.js';
import SymptomLog from '../models/SymptomLog.js';
import Bookmark from '../models/Bookmark.js';
import ApiError from '../utils/ApiError.js';
import { addDays, daysBetween } from '../utils/dateHelpers.js';
import { LIMITS } from '../config/constants.js';
import { generateToken } from './auth.service.js';
import { startCycle } from './period.service.js';

/**
 * demo.service.js
 * "Try demo": each visitor gets their own account with made-up data, so visitors
 * never see each other's changes. Old demo accounts are removed when a new one starts.
 */

const PERIOD_STARTS = [125, 97, 67, 40, 11]; // days ago, oldest first
const PERIOD_DAYS = 5;
const LOGGED_DAYS = 90;

/** Only ever touches accounts marked isDemo. */
const deleteOldDemos = async () => {
  const oldest = new Date(Date.now() - LIMITS.DEMO_HOURS * 3_600_000);
  const userId = { $in: await User.distinct('_id', { isDemo: true, createdAt: { $lt: oldest } }) };
  if (userId.$in.length === 0) return;
  await Promise.all([CycleLog, SymptomLog, Bookmark].map((model) => model.deleteMany({ userId })));
  await User.deleteMany({ _id: userId, isDemo: true });
};

/** Made-up entries for two of every three days, following a typical cycle. Today is left for the visitor. */
const sampleLogs = (userId, today, cycles) => {
  const logs = [];
  for (let ago = LOGGED_DAYS; ago >= 1; ago -= 1) {
    if (ago % 3 === 2) continue;
    const date = addDays(today, -ago);
    const index = cycles.findLastIndex(({ startDate }) => startDate <= date);
    const day = daysBetween(cycles[index].startDate, date) + 1;
    const next = cycles[index + 1];
    const onPeriod = day <= PERIOD_DAYS;
    const beforePeriod = Boolean(next) && daysBetween(date, next.startDate) <= 5;
    const mood = onPeriod ? ['tired', 'low'] : beforePeriod ? ['irritable', 'stressed'] : ['calm', 'happy', 'energetic'];
    logs.push({
      userId,
      cycleLogId: onPeriod ? cycles[index]._id : null,
      date,
      time: ago % 2 ? '20:30' : '09:15',
      physical: {
        cramps: onPeriod ? Math.max(1, 5 - day) : beforePeriod ? 1 : 0,
        fatigue: onPeriod || beforePeriod ? 3 : Number(ago % 4 === 0),
        bloating: beforePeriod || day <= 2 || null,
        headache: ago % 7 === 0 || null,
        backPain: day <= 2 || null,
        acne: (beforePeriod && ago % 2 === 0) || null,
      },
      emotional: { mood: mood[ago % mood.length], energyLevel: onPeriod ? 2 : beforePeriod ? 3 : 4 },
      lifestyle: { sleep: 6 + (ago % 3), waterIntake: 5 + (ago % 4), exercise: !onPeriod && ago % 2 === 0 },
    });
  }
  return logs;
};

/**
 * startDemo
 * @param {{ today: Date, time: string }} now - the visitor's local date and time
 * @returns {{ user: object, token: string }}
 */
export const startDemo = async (now) => {
  await deleteOldDemos();
  if (await User.countDocuments({ isDemo: true }) >= LIMITS.DEMO_ACCOUNTS_MAX) {
    throw new ApiError(503, 'The demo is busy right now. Please try again later or sign up.');
  }

  const { today } = now;
  const user = await User.create({
    name: 'Demo',
    email: `demo-${randomUUID()}@example.invalid`, // can never be a real address
    isDemo: true,
    profile: { cycleLength: 28, periodLength: PERIOD_DAYS, onboardingDone: true },
  });
  const userId = user._id.toString();

  const dates = PERIOD_STARTS.map((ago) => ({
    startDate: addDays(today, -ago),
    endDate: addDays(today, PERIOD_DAYS - 1 - ago),
  }));
  const earlier = await CycleLog.insertMany(dates.slice(0, -1).map((period) => ({ userId, ...period })));
  const latest = await startCycle(userId, dates.at(-1), now); // also works out every length and phase
  await SymptomLog.insertMany(sampleLogs(userId, today, [...earlier, latest]));

  const ready = await User.findById(userId);
  return { user: ready.toSafeObject(), token: generateToken(ready) };
};
