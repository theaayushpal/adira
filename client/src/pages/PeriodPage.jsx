import { useCallback, useEffect, useState } from 'react';
import HistoryCard from '../components/HistoryCard.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import ChoiceField from '../components/form/ChoiceField.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useSubmit from '../components/form/useSubmit.js';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { addDays, dateOnly, dateRangeError, days, shortDate } from '../lib/cycle.js';
import { formatDate, localDate } from '../lib/onboarding.js';
import usePages from '../lib/usePages.js';

const BACKDATE_DAYS_MAX = 7; // LIMITS.BACKDATE_DAYS_MAX on the server
const PERIOD_DAYS_AFTER_START = 10; // the longest period the server accepts
const FLOW = [
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
  { value: 'very_heavy', label: 'Very heavy' },
];
const flowLabel = (value) => FLOW.find((option) => option.value === value)?.label;

/** Keeps only the errors that have a message. */
const problems = (checks) => Object.fromEntries(Object.entries(checks).filter(([, message]) => message));

function StartForm({ onSaved }) {
  const { withSession } = useAuth();
  const min = localDate(-BACKDATE_DAYS_MAX);
  const max = localDate();
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const data = { startDate: form.get('startDate') };
    return { data, errors: problems({ startDate: dateRangeError(data.startDate, min, max) }) };
  }, async (data) => {
    await withSession(() => api.post('/cycles', data));
    await onSaved('Period started. You can add your flow each day.');
  });

  return (
    <form {...formProps}>
      <Field id="period-start" label="First day of bleeding" name="startDate" type="date" min={min} max={max} defaultValue={max}
        error={errors.startDate} help="You can choose a day in the last week. Check it first, because it can’t be changed after saving yet." />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton pending={pending} pendingLabel="Saving…">My period started</SubmitButton></div>
    </form>
  );
}

function FlowForm({ cycle, lastDay, onSaved }) {
  const { withSession } = useAuth();
  const min = dateOnly(cycle.startDate);
  const [date, setDate] = useState(lastDay);
  const saved = cycle.flow.find((entry) => dateOnly(entry.date) === date)?.intensity;
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const data = { date: form.get('date'), intensity: form.get('intensity') };
    return {
      data,
      errors: problems({ date: dateRangeError(data.date, min, lastDay), intensity: data.intensity ? null : 'Choose how heavy it was.' }),
    };
  }, async (data) => {
    await withSession(() => api.post(`/cycles/${cycle._id}/flow`, data));
    await onSaved();
    return `Saved for ${shortDate(data.date)}.`;
  });

  return (
    <form {...formProps}>
      <Field id="flow-date" label="Day" name="date" type="date" min={min} max={lastDay} value={date}
        onChange={(event) => setDate(event.target.value)} error={errors.date} />
      <ChoiceField key={`${date}-${saved}`} id="flow-intensity" legend="How heavy was your flow?" name="intensity"
        options={FLOW} selected={saved} error={errors.intensity} />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton pending={pending} pendingLabel="Saving…">Save flow</SubmitButton></div>
    </form>
  );
}

function EndForm({ cycle, lastDay, onSaved }) {
  const { withSession } = useAuth();
  const min = dateOnly(cycle.startDate);
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const notes = form.get('notes').trim();
    const data = { endDate: form.get('endDate'), ...(notes && { notes }) };
    return { data, errors: problems({ endDate: dateRangeError(data.endDate, min, lastDay) }) };
  }, async (data) => {
    await withSession(() => api.patch(`/cycles/${cycle._id}`, data));
    await onSaved('Period saved to your history.');
  });

  return (
    <form {...formProps}>
      <Field id="period-end" label="Last day of bleeding" name="endDate" type="date" min={min} max={lastDay} defaultValue={lastDay}
        error={errors.endDate} help="Check it first, because it can’t be changed after saving yet." />
      <Field as="textarea" id="period-notes" label="Notes (optional)" name="notes" rows={2} maxLength={500} error={errors.notes} />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton className="btn-outline" pending={pending} pendingLabel="Saving…">My period ended</SubmitButton></div>
    </form>
  );
}

const describePeriod = (cycle) => ({
  title: cycle.endDate ? `${shortDate(cycle.startDate)} – ${shortDate(cycle.endDate)}` : `Started ${shortDate(cycle.startDate)}`,
  text: [
    cycle.endDate ? days(cycle.periodLength) : 'In progress',
    cycle.cycleLength && `${days(cycle.cycleLength)} since the one before`,
  ].filter(Boolean).join(' · '),
  notes: cycle.notes,
});

export default function PeriodPage() {
  const { withSession, refreshUser } = useAuth();
  const [active, setActive] = useState(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const history = usePages('/cycles', 10);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await withSession(() => api.get('/cycles/active'));
      setActive(data.cycle);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [withSession]);

  useEffect(() => { load(); }, [load]);

  const afterFlow = load;
  async function afterChange(text) {
    setNotice(text);
    await Promise.all([load(), history.reload(), refreshUser()]); // refreshing the user also updates the estimate
  }

  const lastPossible = active && addDays(dateOnly(active.startDate), PERIOD_DAYS_AFTER_START);
  const lastDay = active && (lastPossible < localDate() ? lastPossible : localDate());

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>Cycle Tracker</h1>
        <p>Log your period so your estimates are based on real dates.</p>
      </header>
      <FormMessage type="success">{notice}</FormMessage>
      {error ? (
        <div className="auth-card">
          <FormMessage>{error}</FormMessage>
          <button className="btn-primary" type="button" onClick={load}>Try again</button>
        </div>
      ) : active === undefined ? <p className="setup-text" role="status">Loading…</p> : active ? (
        <>
          <div className="auth-card">
            <SectionHeading icon="drop" title="Your period">Started {formatDate(dateOnly(active.startDate))}.</SectionHeading>
            <FlowForm key={active._id} cycle={active} lastDay={lastDay} onSaved={afterFlow} />
            {active.flow.length > 0 && (
              <ul className="flow-list" aria-label="Flow logged so far">
                {[...active.flow].sort((a, b) => a.date.localeCompare(b.date)).map((entry) => (
                  <li key={entry.date}>{shortDate(entry.date)}: <strong>{flowLabel(entry.intensity)}</strong></li>
                ))}
              </ul>
            )}
          </div>
          <div className="auth-card">
            <SectionHeading icon="check" title="Has it ended?">Save the last day when your bleeding stops.</SectionHeading>
            <EndForm key={active._id} cycle={active} lastDay={lastDay} onSaved={afterChange} />
          </div>
        </>
      ) : (
        <div className="auth-card">
          <SectionHeading icon="drop" title="Log your period">Tell us when it started. You can add your flow after that.</SectionHeading>
          <StartForm onSaved={afterChange} />
        </div>
      )}
      <HistoryCard title="Past periods" empty="Periods you log will appear here." list={history} describe={describePeriod} />
    </div>
  );
}
