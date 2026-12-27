const capital = (word) => word[0].toUpperCase() + word.slice(1);
const SKIP = { value: '', label: 'Skip' };
const numbers = [1, 2, 3, 4, 5].map((level) => ({ value: String(level), label: String(level) }));

export const MOODS = [SKIP, ...['happy', 'calm', 'energetic', 'neutral', 'tired', 'low', 'sad', 'stressed', 'anxious', 'irritable', 'angry']
  .map((value) => ({ value, label: capital(value) }))];
export const SEVERITY = [SKIP, { value: '0', label: 'None' }, ...numbers];
export const ENERGY = [SKIP, ...numbers];
export const SYMPTOMS = [
  { value: 'physical.headache', label: 'Headache' },
  { value: 'physical.bloating', label: 'Bloating' },
  { value: 'physical.backPain', label: 'Back pain' },
  { value: 'physical.breastTenderness', label: 'Breast tenderness' },
  { value: 'physical.nausea', label: 'Nausea' },
  { value: 'physical.acne', label: 'Acne' },
];
export const SLEEP_MAX = 24;
export const WATER_MAX = 30;
export const NOTES_MAX = 500;

/** Reads one "group.field" value from a saved log. */
export const logValue = (log, path) => path.split('.').reduce((value, key) => value?.[key], log) ?? null;

export const tickedSymptoms = (log) => SYMPTOMS.map(({ value }) => value).filter((path) => logValue(log, path));

const numberOrNull = (value) => (String(value ?? '').trim() === '' ? null : Number(value));

/** Turns the form into the API's shape. Anything left empty is sent as null, which also clears an old answer. */
export function readSymptoms(form) {
  const number = (path) => numberOrNull(form.get(path));
  const ticked = (path) => (form.has(path) ? true : null);
  const text = (path) => String(form.get(path) ?? '').trim() || null;
  const data = {
    physical: {
      cramps: number('physical.cramps'),
      fatigue: number('physical.fatigue'),
      ...Object.fromEntries(SYMPTOMS.map(({ value }) => [value.split('.')[1], ticked(value)])),
    },
    emotional: { mood: text('emotional.mood'), energyLevel: number('emotional.energyLevel'), notes: text('emotional.notes') },
    lifestyle: {
      sleep: number('lifestyle.sleep'),
      waterIntake: number('lifestyle.waterIntake'),
      exercise: ticked('lifestyle.exercise'),
    },
  };

  const errors = {};
  const { sleep, waterIntake } = data.lifestyle;
  if (sleep !== null && !(sleep >= 0 && sleep <= SLEEP_MAX)) errors['lifestyle.sleep'] = `Enter hours from 0 to ${SLEEP_MAX}.`;
  if (waterIntake !== null && !(Number.isInteger(waterIntake) && waterIntake >= 0 && waterIntake <= WATER_MAX)) {
    errors['lifestyle.waterIntake'] = `Enter a whole number from 0 to ${WATER_MAX}.`;
  }
  const isEmpty = Object.values(data).every((group) => Object.values(group).every((value) => value === null));
  if (isEmpty) errors.symptoms = 'Choose at least one thing to save.';
  return { data, errors };
}

/** One line about an entry, for the history list. */
export function describeLog(log) {
  const parts = [];
  const add = (path, format) => {
    const value = logValue(log, path);
    if (value !== null) parts.push(format(value));
  };
  add('emotional.mood', capital);
  add('physical.cramps', (level) => (level === 0 ? 'No cramps' : `Cramps ${level} of 5`));
  add('physical.fatigue', (level) => (level === 0 ? 'No tiredness' : `Tiredness ${level} of 5`));
  add('emotional.energyLevel', (level) => `Energy ${level} of 5`);
  parts.push(...SYMPTOMS.filter(({ value }) => logValue(log, value)).map(({ label }) => label));
  add('lifestyle.sleep', (hours) => `Sleep ${hours} h`);
  add('lifestyle.waterIntake', (glasses) => `Water ${glasses}`);
  add('lifestyle.exercise', (done) => (done ? 'Exercise' : 'No exercise'));
  return parts.join(' · ') || 'Nothing recorded';
}

/** The user's time of day as "HH:MM". */
export const localTime = (now = new Date()) =>
  [now.getHours(), now.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');

/** An entry's time. Entries from before times could be chosen use the moment they were first saved. */
export const logTime = (log) => log.time ?? localTime(new Date(log.createdAt));

export const formatTime = (time, locale) =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' }).format(new Date(`2000-01-01T${time}:00Z`));

/** "Sunday, 27 December 2026" from YYYY-MM-DD. */
export const longDate = (isoDate, locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

export const timeError = (time, isToday, now = new Date()) => {
  if (!time) return 'Choose a time.';
  return isToday && time > localTime(now) ? 'This time hasn’t happened yet today.' : null;
};
