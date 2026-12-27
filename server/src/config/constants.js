export const USER_ROLES = {
  USER: 'user',
  MODERATOR: 'moderator',
  ADMIN: 'admin',
};

export const THEMES = {
  LIGHT: 'light',
  DARK: 'dark',
  SYSTEM: 'system',
};

/** Profile pictures. The images are client/public/assets/avatars/<id>.webp; the first is the default. */
export const AVATAR_IDS = [
  'high-bun', 'auburn-waves', 'short-crop', 'cream-hijab', 'warm-drink',
  'braided-bun', 'silver-bob', 'silver-earrings', 'claw-clip', 'curls-flower',
  'headphones', 'auburn-book', 'headscarf', 'sleek-hair', 'cozy-sweater',
  'silver-waves', 'reader', 'lilac-hijab', 'hair-bow', 'sunglasses-bob',
  'cap', 'scrunchie', 'side-braid', 'lilac-flower', 'half-up',
];

export const REMINDER_DAYS_OPTIONS = [1, 2, 3, 5, 7];

export const CYCLE_PHASES = {
  MENSTRUAL: 'menstrual',
  FOLLICULAR: 'follicular',
  OVULATION: 'ovulation',
  LUTEAL: 'luteal',
};

export const FLOW_INTENSITY = {
  SPOTTING: 'spotting',
  LIGHT: 'light',
  MEDIUM: 'medium',
  HEAVY: 'heavy',
  VERY_HEAVY: 'very_heavy',
};

export const MOODS = {
  HAPPY: 'happy',
  CALM: 'calm',
  NEUTRAL: 'neutral',
  TIRED: 'tired',
  SAD: 'sad',
  STRESSED: 'stressed',
  ANXIOUS: 'anxious',
  ANGRY: 'angry',
  IRRITABLE: 'irritable',
  ENERGETIC: 'energetic',
  LOW: 'low',
};

export const POST_CATEGORIES = {
  QUESTION: 'question',
  STORY: 'story',
  TIP: 'tip',
  RANT: 'rant',
  SUPPORT: 'support',
};

export const REACTION_TARGET_TYPES = {
  POST: 'post',
  COMMENT: 'comment',
};

export const CONTENT_TYPES = {
  MYTH_VS_REALITY: 'myth_vs_reality',
  ARTICLE: 'article',
  FAQ: 'faq',
  TIP: 'tip',
};

export const CONTENT_CATEGORIES = {
  MENSTRUAL_HEALTH: 'menstrual_health',
  AYURVEDA: 'ayurveda',
  HISTORY_CULTURE: 'history_culture',
  WELLNESS: 'wellness',
  READING: 'reading',
};

/** Editorial steps for ADIRA Learn. Members only see published articles. */
export const CONTENT_STATUS = {
  DRAFT: 'draft',
  REVIEW_REQUIRED: 'review_required',
  REVIEWED: 'reviewed',
  PUBLISHED: 'published',
};

export const LIMITS = {
  // Existing keys from config/constants.js
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  USERNAME_MIN_LENGTH: 3,
  USERNAME_MAX_LENGTH: 20,
  NAME_MAX_LENGTH: 50,
  BIO_MAX_LENGTH: 300,

  // Additional keys required by backend
  USERNAME_MIN: 3,
  USERNAME_MAX: 20,
  CYCLE_LENGTH_MIN: 15,
  CYCLE_LENGTH_MAX: 90,
  PERIOD_LENGTH_MIN: 1,
  PERIOD_LENGTH_MAX: 11, // the longest period that can be logged
  DEMO_HOURS: 24, // how long a demo account is kept
  DEMO_ACCOUNTS_MAX: 100,
  DEMOS_PER_DAY: 10, // per internet address
  WRONG_PASSWORDS_MAX: 10, // per account, in WRONG_PASSWORD_MINUTES
  WRONG_PASSWORD_MINUTES: 15,
  PASSWORD_BYTES_MAX: 72, // bcrypt ignores everything after this
  POST_TITLE_MIN: 5,
  POST_TITLE_MAX: 150,
  POST_BODY_MIN: 10,
  POST_BODY_MAX: 5000,
  COMMENT_BODY_MIN: 1,
  COMMENT_BODY_MAX: 1000,
  POST_TAGS_MAX: 5,
  TAG_LENGTH_MAX: 30,
  NOTES_MAX: 500,
  CUSTOM_SYMPTOMS_MAX: 10,
  CUSTOM_SYMPTOM_MAX: 50,
  DIET_MAX: 200,
  MIN_AGE_YEARS: 13,
  BACKDATE_DAYS_MAX: 183, // 6 months: how long ago a period or symptom entry can be
  QUESTION_MAX: 300, // Ask ADIRA
  QUESTIONS_REMEMBERED: 2,
  QUESTIONS_PER_DAY: 20,
  DEMO_QUESTIONS_PER_DAY: 5,
  ADDRESS_QUESTIONS_PER_DAY: 60, // everyone on one internet address together
  START_CORRECTION_DAYS_MAX: 30, // how far a logged start date can be moved
};

/** A 24-hour time of day, like "09:05" */
export const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 50,
  CYCLES_DEFAULT_LIMIT: 6,
  CONTENT_DEFAULT_LIMIT: 12,
  SYMPTOMS_DEFAULT_LIMIT: 30,
};