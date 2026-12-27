import { useCallback, useEffect, useState } from 'react';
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
import { formatDate, localDate } from '../lib/onboarding.js';
import {
  ENERGY, MOODS, NOTES_MAX, SEVERITY, SLEEP_MAX, SYMPTOMS, WATER_MAX, describeLog, logValue, readSymptoms, tickedSymptoms,
} from '../lib/symptoms.js';
import usePages from '../lib/usePages.js';

function SymptomForm({ log, onSaved }) {
  const { withSession } = useAuth();
  const { errors, message, pending, formProps } = useSubmit((form) => readSymptoms(form, !log), async (data) => {
    const response = await withSession(() => (log ? api.patch(`/symptoms/${log._id}`, data) : api.post('/symptoms', data)));
    onSaved(response.data.log);
    return 'Saved for today.';
  });
  const field = (path) => ({ id: path.replace('.', '-'), name: path, error: errors[path] });
  const choice = (path) => ({ ...field(path), selected: logValue(log, path) });
  const input = (path) => ({ ...field(path), defaultValue: logValue(log, path) ?? '' });

  return (
    <form {...formProps}>
      <ChoiceField {...choice('emotional.mood')} legend="Mood" options={MOODS} />
      <ChoiceField {...choice('physical.cramps')} legend="Cramps" options={SEVERITY} help="1 is mild, 5 is very strong." />
      <ChoiceField {...choice('physical.fatigue')} legend="Tiredness" options={SEVERITY} help="1 is mild, 5 is very strong." />
      <ChoiceField {...choice('emotional.energyLevel')} legend="Energy" options={ENERGY} help="1 is very low, 5 is very high." />
      <ChoiceField id="other-symptoms" legend="Other symptoms" type="checkbox" options={SYMPTOMS} selected={tickedSymptoms(log)} />
      <div className="field-pair">
        <NumberField {...input('lifestyle.sleep')} label="Sleep (hours)" min={0} max={SLEEP_MAX} step={0.5} inputMode="decimal" />
        <NumberField {...input('lifestyle.waterIntake')} label="Water (glasses)" min={0} max={WATER_MAX} />
      </div>
      <CheckboxField {...field('lifestyle.exercise')} label="I exercised today" defaultChecked={logValue(log, 'lifestyle.exercise') === true} />
      <Field as="textarea" {...input('emotional.notes')} label="Notes" rows={3} maxLength={NOTES_MAX} />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton pending={pending} pendingLabel="Saving…">{log ? 'Update today' : 'Save today'}</SubmitButton></div>
    </form>
  );
}

const describeDay = (log) => ({ title: formatDate(dateOnly(log.date)), text: describeLog(log), notes: log.emotional?.notes });

export default function SymptomsPage() {
  const { withSession } = useAuth();
  const [log, setLog] = useState(undefined);
  const [error, setError] = useState('');
  const history = usePages('/symptoms', 10);
  const today = localDate();

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await withSession(() => api.get('/symptoms/today'));
      setLog(data.log);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [withSession]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>Symptoms</h1>
        <p>How are you today, {formatDate(today)}? Everything is optional.</p>
      </header>
      <div className="auth-card">
        {error ? (
          <>
            <FormMessage>{error}</FormMessage>
            <button className="btn-primary" type="button" onClick={load}>Try again</button>
          </>
        ) : log === undefined ? <p className="setup-text" role="status">Loading…</p> : <SymptomForm log={log} onSaved={setLog} />}
      </div>
      <HistoryCard title="Past days" empty="Days you log will appear here from tomorrow." list={history}
        items={history.items?.filter((item) => dateOnly(item.date) !== today)} describe={describeDay} />
    </div>
  );
}
