const capital = (word) => word[0].toUpperCase() + word.slice(1);
const numbers = [1, 2, 3, 4, 5].map((level) => ({ value: String(level), label: String(level) }));

export const MOODS = ['happy', 'calm', 'energetic', 'neutral', 'tired', 'low', 'sad', 'stressed', 'anxious', 'irritable', 'angry']
  .map((value) => ({ value, label: capital(value) }));
export const SEVERITY = [{ value: '0', label: 'None' }, ...numbers];
export const ENERGY = numbers;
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

/** What an entry recorded, as short labels. */
export function logTags(log) {
  const parts = [];
  const add = (path, format) => {
    const value = logValue(log, path);
    if (value !== null) parts.push(format(value));
  };
  add('emotional.mood', capital);
  add('physical.cramps', (level) => (level === 0 ? 'No cramps' : `Cramps ${level}/5`));
  add('physical.fatigue', (level) => (level === 0 ? 'No tiredness' : `Tiredness ${level}/5`));
  add('emotional.energyLevel', (level) => `Energy ${level}/5`);
  parts.push(...SYMPTOMS.filter(({ value }) => logValue(log, value)).map(({ label }) => label));
  add('lifestyle.sleep', (hours) => `Sleep ${hours} h`);
  add('lifestyle.waterIntake', (glasses) => `Water ${glasses}`);
  add('lifestyle.exercise', (done) => (done ? 'Exercise' : 'No exercise'));
  return parts;
}

/** The user's time of day as "HH:MM". */
export const localTime = (now = new Date()) =>
  [now.getHours(), now.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');

/** "18:40" as { hour: 6, minute: '40', half: 'PM' }, and back again. */
export const toTwelveHour = (time) => {
  const [hour, minute] = time.split(':');
  return { hour: hour % 12 || 12, minute, half: hour < 12 ? 'AM' : 'PM' };
};
export const fromTwelveHour = ({ hour, minute, half }) =>
  `${String((hour % 12) + (half === 'PM' ? 12 : 0)).padStart(2, '0')}:${minute}`;

/** An entry's time. Entries from before times could be chosen use the moment they were first saved. */
export const logTime = (log) => log.time ?? localTime(new Date(log.createdAt));

export const formatTime = (time, locale) =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' }).format(new Date(`2000-01-01T${time}:00Z`));

/** "Sunday, 27 December 2026" from YYYY-MM-DD. */
export const longDate = (isoDate, locale) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

/** "Today, Dec 27, 2026" or "Sat, Dec 26, 2026" from YYYY-MM-DD. */
export function entryDate(isoDate, today, locale) {
  const format = (options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));
  return `${isoDate === today ? 'Today' : format({ weekday: 'short' })}, ${format({ dateStyle: 'medium' })}`;
}

export const timeError = (time, isToday, now = new Date()) => {
  if (!time) return 'Choose a time.';
  return isToday && time > localTime(now) ? 'This time hasn’t happened yet today.' : null;
};
