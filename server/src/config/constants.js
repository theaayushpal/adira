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

/** Profile pictures. The images are client/public/assets/mascots/<name>.webp; the first of each is the default. */
export const MASCOTS = [
  'cat-headphones', 'bunny-heart', 'penguin-scarf', 'cat-goggles', 'penguin-star', 'cat-reader',
  'bunny-music', 'cat-sleepy', 'cat-flower', 'penguin-adventure', 'bunny-coffee', 'cat-hoodie',
];
export const MASCOT_BACKGROUNDS = ['sky', 'lilac', 'night', 'blush'];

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
  CYCLE_LENGTH_MIN: 20,
  CYCLE_LENGTH_MAX: 45,
  PERIOD_LENGTH_MIN: 2,
  PERIOD_LENGTH_MAX: 10,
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