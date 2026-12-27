import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import connectDB, { closeDB } from '../src/config/db.js';
import SymptomLog from '../src/models/SymptomLog.js';

const OLD_INDEX = 'userId_1_date_1';

/** Removes the old "one symptom log per day" database rule. No logs are changed or deleted. */
export async function removeOneLogPerDayRule(save) {
  const rule = (await SymptomLog.collection.indexes()).find(({ name, unique }) => name === OLD_INDEX && unique);
  if (!rule) return 'The one-log-per-day rule is not there. Nothing to do.';
  if (!save) return 'The one-log-per-day rule is still there. Add --save to remove it.';
  const before = await SymptomLog.countDocuments();
  await SymptomLog.collection.dropIndex(OLD_INDEX);
  return `Rule removed. Symptom logs: ${before} before, ${await SymptomLog.countDocuments()} after.`;
}

/** Usage: node scripts/allow-several-logs.js [--save] */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await connectDB();
    console.log(await removeOneLogPerDayRule(process.argv.includes('--save')));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}
