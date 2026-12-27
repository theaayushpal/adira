import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { dateOnly, shortDate } from '../lib/cycle.js';
import { BACKDATE_DAYS_MAX, lastPeriodError as dateError, localDate } from '../lib/onboarding.js';
import {
  ENERGY, MOODS, NOTES_MAX, SEVERITY, SLEEP_MAX, SYMPTOMS, WATER_MAX,
  formatTime, localTime, logTime, logValue, readSymptoms, tickedSymptoms, timeError,
} from '../lib/symptoms.js';
import { useUnsaved } from '../lib/unsaved.js';
import Icon from './Icon.jsx';
import CheckboxField from './form/CheckboxField.jsx';
import ChoiceField from './form/ChoiceField.jsx';
import Field from './form/Field.jsx';
import FormMessage from './form/FormMessage.jsx';
import NumberField from './form/NumberField.jsx';
import SubmitButton from './form/SubmitButton.jsx';
import TimeField from './form/TimeField.jsx';
import useSubmit from './form/useSubmit.js';

/** The clock as { today, time }, kept current while the page stays open, also past midnight. */
export function useClock() {
  const read = () => ({ today: localDate(), time: localTime() });
  const [clock, setClock] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setClock((current) => {
      const next = read();
      return next.time === current.time && next.today === current.today ? current : next;
    }), 5000);
    return () => clearInterval(timer);
  }, []);
  return clock;
}

const WHEN = ['date', 'time']; // the clock changes these by itself

/** Adds an entry, or edits `log`. An untouched date and time mean "now". */
export default function SymptomForm({ log, onSaved, onCancel }) {
  const { withSession } = useAuth();
  const clock = useClock();
  const savedDate = log ? dateOnly(log.date) : null;
  const [chosenDate, setChosenDate] = useState(savedDate);
  const [chosenTime, setChosenTime] = useState(log ? logTime(log) : null);
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const { data, errors: problems } = readSymptoms(form);
    if (chosenDate !== savedDate) {
      data.date = chosenDate;
      const problem = dateError(chosenDate);
      if (problem) problems.date = problem;
    }
    if (chosenTime !== null) {
      data.time = chosenTime;
      const problem = timeError(chosenTime, (chosenDate ?? localDate()) === localDate());
      if (problem) problems.time = problem;
    }
    return { data, errors: problems };
  }, async (data) => {
    const response = await withSession(() => (log ? api.patch(`/symptoms/${log._id}`, data) : api.post('/symptoms', data)));
    const { date, time } = response.data.log;
    const day = dateOnly(date) === localDate() ? 'today' : `on ${shortDate(date)}`;
    await onSaved(log ? 'Your changes are saved.' : `Saved for ${formatTime(time)} ${day}.`);
  });
  useUnsaved(formProps.ref, WHEN);
  const prefix = log?._id ?? 'new';
  const field = (path) => ({ id: `${prefix}-${path.replace('.', '-')}`, name: path, error: errors[path] });
  const choice = (path) => ({ ...field(path), clearable: true, selected: logValue(log, path) });
  const input = (path) => ({ ...field(path), defaultValue: logValue(log, path) ?? '' });
  const hasMore = ['lifestyle.sleep', 'lifestyle.waterIntake', 'lifestyle.exercise', 'emotional.notes'].some((path) => logValue(log, path) !== null);

  return (
    <form {...formProps}>
      <ChoiceField id={`${prefix}-symptoms`} legend="Symptoms" type="checkbox" options={SYMPTOMS} selected={tickedSymptoms(log)} error={errors.symptoms} />
      <div className="choice-pair">
        <ChoiceField {...choice('physical.cramps')} legend="Cramps (5 is strongest)" options={SEVERITY} />
        <ChoiceField {...choice('physical.fatigue')} legend="Tiredness (5 is strongest)" options={SEVERITY} />
      </div>
      <ChoiceField {...choice('emotional.mood')} legend="Mood" options={MOODS} />
      <ChoiceField {...choice('emotional.energyLevel')} legend="Energy (5 is highest)" options={ENERGY} help="Tap a choice again to clear it." />
      <details className="more-fields" open={hasMore || undefined}>
        <summary><Icon name="plus" />Add sleep, water, exercise or notes<Icon name="chevronRight" /></summary>
        <div className="field-pair">
          <NumberField {...input('lifestyle.sleep')} label="Sleep (hours)" min={0} max={SLEEP_MAX} step={0.5} inputMode="decimal" />
          <NumberField {...input('lifestyle.waterIntake')} label="Water (glasses)" min={0} max={WATER_MAX} />
        </div>
        <CheckboxField {...field('lifestyle.exercise')} label="I exercised" defaultChecked={logValue(log, 'lifestyle.exercise') === true} />
        <Field as="textarea" {...input('emotional.notes')} label="Notes" rows={2} maxLength={NOTES_MAX} />
      </details>
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="time-save">
        <Field id={`${prefix}-date`} label="Date" name="date" type="date" min={localDate(-BACKDATE_DAYS_MAX)} max={clock.today}
          value={chosenDate ?? clock.today} onChange={(event) => setChosenDate(event.target.value)} error={errors.date} />
        <TimeField id={`${prefix}-time`} value={chosenTime ?? clock.time} onChange={setChosenTime} error={errors.time} />
        <div className="form-actions">
          <SubmitButton pending={pending} pendingLabel="Saving…">{log ? 'Save changes' : 'Save symptoms'}</SubmitButton>
          {onCancel && <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending}>Cancel</button>}
        </div>
      </div>
    </form>
  );
}
