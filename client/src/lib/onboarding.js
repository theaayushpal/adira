/** Mirrors LIMITS in server/src/config/constants.js; the server has the final say. The 90 days also apply to logged periods. */
export const CYCLE_LENGTH = { min: 20, max: 45, typical: 28 };
export const PERIOD_LENGTH = { min: 2, max: 10, typical: 5 };
export const LAST_PERIOD_MAX_DAYS_AGO = 90;

/** The user's own calendar date as YYYY-MM-DD, `days` from now. */
export function localDate(days = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (value, length = 2) => String(value).padStart(length, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formats YYYY-MM-DD without shifting it into another time zone. */
export const formatDate = (isoDate, locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

export const initialAnswers = {
  ageConfirmed: false,
  lastPeriodDate: '',
  dateUnknown: false,
  cycleLength: String(CYCLE_LENGTH.typical),
  periodLength: String(PERIOD_LENGTH.typical),
  lengthsUnknown: false,
};

export const wholeNumberError = (value, { min, max }, label) => {
  const number = Number(value);
  return String(value).trim() !== '' && Number.isInteger(number) && number >= min && number <= max
    ? null
    : `${label} must be a whole number from ${min} to ${max} days.`;
};

export const lastPeriodError = (date, now = new Date(), alternative = '') => {
  if (!date) return `Choose a date${alternative}.`;
  if (date > localDate(0, now)) return 'This date can’t be in the future.';
  if (date < localDate(-LAST_PERIOD_MAX_DAYS_AGO, now)) {
    return `Choose a date in the last ${LAST_PERIOD_MAX_DAYS_AGO} days${alternative}.`;
  }
  return null;
};

const validators = {
  welcome: ({ ageConfirmed }) => (ageConfirmed ? {} : {
    ageConfirmed: 'Please confirm you are 13 or older to use ADIRA.',
  }),
  lastPeriod: ({ lastPeriodDate, dateUnknown }, now) => {
    if (dateUnknown) return {};
    const error = lastPeriodError(lastPeriodDate, now, ', or select “I don’t remember”');
    return error ? { lastPeriodDate: error } : {};
  },
  cycle: ({ cycleLength, periodLength, lengthsUnknown }) => {
    if (lengthsUnknown) return {};
    const errors = {
      cycleLength: wholeNumberError(cycleLength, CYCLE_LENGTH, 'Cycle length'),
      periodLength: wholeNumberError(periodLength, PERIOD_LENGTH, 'Period length'),
    };
    return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
  },
  review: () => ({}),
};

export const STEPS = Object.keys(validators);

export const validateStep = (step, answers, now = new Date()) => validators[step](answers, now);

/** Sends the age confirmation plus only what the user told us in the steps they finished. */
export function toPayload(answers, finishedSteps = STEPS) {
  const payload = { ageConfirmed: answers.ageConfirmed };
  if (finishedSteps.includes('lastPeriod') && !answers.dateUnknown) {
    payload.lastPeriodDate = answers.lastPeriodDate;
  }
  if (finishedSteps.includes('cycle') && !answers.lengthsUnknown) {
    payload.cycleLength = Number(answers.cycleLength);
    payload.periodLength = Number(answers.periodLength);
  }
  return payload;
}
