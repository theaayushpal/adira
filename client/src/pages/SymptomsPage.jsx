import { useEffect, useState } from 'react';
import HistoryCard from '../components/HistoryCard.jsx';
import CheckboxField from '../components/form/CheckboxField.jsx';
import ChoiceField from '../components/form/ChoiceField.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import NumberField from '../components/form/NumberField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useSubmit from '../components/form/useSubmit.js';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { dateOnly } from '../lib/cycle.js';
import { localDate } from '../lib/onboarding.js';
import {
  ENERGY, MOODS, NOTES_MAX, SEVERITY, SLEEP_MAX, SYMPTOMS, WATER_MAX,
  describeLog, formatTime, localTime, logTime, logValue, longDate, readSymptoms, tickedSymptoms, timeError,
} from '../lib/symptoms.js';
import usePages from '../lib/usePages.js';

/** The clock as { today, time }, kept current while the page stays open, also past midnight. */
function useClock() {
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

/** Adds an entry for today, or edits `log`. An untouched time means "now". */
function SymptomForm({ log, onSaved, onCancel }) {
  const { withSession } = useAuth();
  const clock = useClock();
  const [chosenTime, setChosenTime] = useState(log ? logTime(log) : null);
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const { data, errors: problems } = readSymptoms(form);
    if (chosenTime !== null) {
      data.time = chosenTime;
      const problem = timeError(chosenTime, !log || dateOnly(log.date) === localDate());
      if (problem) problems.time = problem;
    }
    return { data, errors: problems };
  }, async (data) => {
    const response = await withSession(() => (log ? api.patch(`/symptoms/${log._id}`, data) : api.post('/symptoms', data)));
    await onSaved(log ? 'Your changes are saved.' : `Saved for ${formatTime(response.data.log.time)} today.`);
  });
  const prefix = log?._id ?? 'new';
  const field = (path) => ({ id: `${prefix}-${path.replace('.', '-')}`, name: path, error: errors[path] });
  const choice = (path) => ({ ...field(path), selected: logValue(log, path) });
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
      <ChoiceField {...choice('emotional.energyLevel')} legend="Energy (5 is highest)" options={ENERGY} />
      <details className="more-fields" open={hasMore || undefined}>
        <summary>Add sleep, water, exercise or notes</summary>
        <div className="field-pair">
          <NumberField {...input('lifestyle.sleep')} label="Sleep (hours)" min={0} max={SLEEP_MAX} step={0.5} inputMode="decimal" />
          <NumberField {...input('lifestyle.waterIntake')} label="Water (glasses)" min={0} max={WATER_MAX} />
        </div>
        <CheckboxField {...field('lifestyle.exercise')} label="I exercised" defaultChecked={logValue(log, 'lifestyle.exercise') === true} />
        <Field as="textarea" {...input('emotional.notes')} label="Notes" rows={2} maxLength={NOTES_MAX} />
      </details>
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="time-save">
        <Field id={`${prefix}-time`} label="Time" name="time" type="time" value={chosenTime ?? clock.time}
          onChange={(event) => setChosenTime(event.target.value)} error={errors.time} />
        <div className="form-actions">
          <SubmitButton pending={pending} pendingLabel="Saving…">{log ? 'Save changes' : 'Save symptoms'}</SubmitButton>
          {onCancel && <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending}>Cancel</button>}
        </div>
      </div>
    </form>
  );
}

const EditForm = ({ item, ...props }) => <SymptomForm log={item} {...props} />;

export default function SymptomsPage() {
  const history = usePages('/symptoms', 20);
  const { today } = useClock();
  const [notice, setNotice] = useState('');
  const [savedCount, setSavedCount] = useState(0); // a new count gives an empty form after each save

  async function afterSave(text) {
    await history.reload();
    setSavedCount((count) => count + 1);
    setNotice(text);
  }

  const describe = (log) => ({
    group: `${dateOnly(log.date) === today ? 'Today · ' : ''}${longDate(dateOnly(log.date))}`,
    title: formatTime(logTime(log)),
    text: describeLog(log),
    notes: log.emotional?.notes,
  });

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>Symptoms</h1>
        <p>{longDate(today)}. Log how you feel, as often as you like.</p>
      </header>
      <section className="auth-card symptom-card" aria-label="Log symptoms" onChange={() => setNotice('')}>
        <SymptomForm key={savedCount} onSaved={afterSave} />
        <FormMessage type="success">{notice}</FormMessage>
      </section>
      <HistoryCard title="Your symptom log" empty="Symptoms you save will appear here." list={history} describe={describe}
        path="/symptoms" noun="entry" deleteText="Delete this entry? This can’t be undone." deletedText="Entry deleted."
        EditForm={EditForm} onChanged={history.reload} />
    </div>
  );
}
