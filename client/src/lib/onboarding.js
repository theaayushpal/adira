/** Mirrors LIMITS in server/src/config/constants.js; the server has the final say. */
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

const wholeNumberError = (value, { min, max }, label) => {
  const number = Number(value);
  return String(value).trim() !== '' && Number.isInteger(number) && number >= min && number <= max
    ? null
    : `${label} must be a whole number from ${min} to ${max} days.`;
};

const validators = {
  welcome: ({ ageConfirmed }) => (ageConfirmed ? {} : {
    ageConfirmed: 'Please confirm you are 13 or older to use ADIRA.',
  }),
  lastPeriod: ({ lastPeriodDate, dateUnknown }, now) => {
    if (dateUnknown) return {};
    if (!lastPeriodDate) return { lastPeriodDate: 'Choose a date, or select “I don’t remember”.' };
    if (lastPeriodDate > localDate(0, now)) return { lastPeriodDate: 'This date can’t be in the future.' };
    if (lastPeriodDate < localDate(-LAST_PERIOD_MAX_DAYS_AGO, now)) {
      return { lastPeriodDate: `Choose a date in the last ${LAST_PERIOD_MAX_DAYS_AGO} days, or select “I don’t remember”.` };
    }
    return {};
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

/** Sends only what the user told us, and only from the steps they finished. */
export function toPayload(answers, finishedSteps = STEPS) {
  const payload = {};
  if (finishedSteps.includes('lastPeriod') && !answers.dateUnknown) {
    payload.lastPeriodDate = answers.lastPeriodDate;
  }
  if (finishedSteps.includes('cycle') && !answers.lengthsUnknown) {
    payload.cycleLength = Number(answers.cycleLength);
    payload.periodLength = Number(answers.periodLength);
  }
  return payload;
}
