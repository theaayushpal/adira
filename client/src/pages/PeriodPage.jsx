import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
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
import { CYCLE_LENGTH, LAST_PERIOD_MAX_DAYS_AGO, formatDate, localDate } from '../lib/onboarding.js';
import usePages from '../lib/usePages.js';

const PERIOD_DAYS_AFTER_START = 10; // the longest period the server accepts
const START_CORRECTION_DAYS_MAX = 30; // LIMITS.START_CORRECTION_DAYS_MAX on the server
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

/** Logs a period. `finished` asks for a period that is over, so its last day is required. */
function LogForm({ finished = false, onSaved }) {
  const { withSession } = useAuth();
  const id = finished ? 'past' : 'period';
  const min = localDate(-LAST_PERIOD_MAX_DAYS_AGO);
  const today = localDate();
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const startDate = form.get('startDate');
    const endDate = form.get('endDate');
    const checks = { startDate: dateRangeError(startDate, min, today) };
    if (!checks.startDate) {
      const lastPossible = addDays(startDate, PERIOD_DAYS_AFTER_START);
      if (endDate) checks.endDate = dateRangeError(endDate, startDate, lastPossible < today ? lastPossible : today);
      else if (finished) checks.endDate = 'Choose the last day.';
      else if (lastPossible < today) checks.endDate = `Add the last day, because this started more than ${PERIOD_DAYS_AFTER_START} days ago.`;
    }
    return { data: { startDate, ...(endDate && { endDate }) }, errors: problems(checks) };
  }, async (data) => {
    await withSession(() => api.post('/cycles', data));
    await onSaved(data.endDate ? 'Period saved to your history.' : 'Period started. You can add your flow each day.');
  });

  return (
    <form {...formProps}>
      <div className="field-pair">
        <Field id={`${id}-start`} label="First day" name="startDate" type="date" min={min} max={today}
          defaultValue={finished ? '' : today} error={errors.startDate} help={`Up to ${LAST_PERIOD_MAX_DAYS_AGO} days ago.`} />
        <Field id={`${id}-end`} label={finished ? 'Last day' : 'Last day (optional)'} name="endDate" type="date" min={min} max={today}
          error={errors.endDate} help={finished ? undefined : 'Leave empty if it’s still going.'} />
      </div>
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton pending={pending} pendingLabel="Saving…">{finished ? 'Save past period' : 'Save period'}</SubmitButton></div>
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
        error={errors.endDate} />
      <Field as="textarea" id="period-notes" label="Notes (optional)" name="notes" rows={2} maxLength={500} error={errors.notes} />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions"><SubmitButton className="btn-outline" pending={pending} pendingLabel="Saving…">My period ended</SubmitButton></div>
    </form>
  );
}

/** Corrects the dates and notes of a logged period. An active one has no last day yet. */
function EditForm({ cycle, onSaved, onCancel }) {
  const { withSession } = useAuth();
  const id = (field) => `${field}-${cycle._id}`;
  const oldStart = dateOnly(cycle.startDate);
  const today = localDate();
  const furthest = addDays(oldStart, START_CORRECTION_DAYS_MAX);
  const starts = { min: addDays(oldStart, -START_CORRECTION_DAYS_MAX), max: furthest < today ? furthest : today };
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const data = { startDate: form.get('startDate'), notes: form.get('notes').trim() };
    const checks = { startDate: dateRangeError(data.startDate, starts.min, starts.max) };
    if (cycle.endDate) {
      data.endDate = form.get('endDate');
      const lastPossible = addDays(data.startDate || oldStart, PERIOD_DAYS_AFTER_START);
      checks.endDate = checks.startDate ? null
        : dateRangeError(data.endDate, data.startDate, lastPossible < today ? lastPossible : today);
    }
    return { data, errors: problems(checks) };
  }, async (data) => {
    await withSession(() => api.patch(`/cycles/${cycle._id}`, data));
    await onSaved('Your changes are saved and your estimate is updated.');
  });

  return (
    <form {...formProps}>
      <div className="field-pair">
        <Field id={id('start')} label="First day" name="startDate" type="date" {...starts} defaultValue={oldStart} autoFocus error={errors.startDate} />
        {cycle.endDate && (
          <Field id={id('end')} label="Last day" name="endDate" type="date" min={starts.min} max={today}
            defaultValue={dateOnly(cycle.endDate)} error={errors.endDate} />
        )}
      </div>
      <Field as="textarea" id={id('notes')} label="Notes (optional)" name="notes" rows={2} maxLength={500}
        defaultValue={cycle.notes ?? ''} error={errors.notes} />
      {cycle.flow.length > 0 && <p className="field-help">Flow logged on days outside the new dates will be removed.</p>}
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions">
        <SubmitButton pending={pending} pendingLabel="Saving…">Save changes</SubmitButton>
        <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending}>Cancel</button>
      </div>
    </form>
  );
}

function DeletePrompt({ cycle, onDeleted, onCancel }) {
  const { withSession } = useAuth();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    setError('');
    try {
      await withSession(() => api.delete(`/cycles/${cycle._id}`));
    } catch (requestError) {
      setError(requestError.message);
      setPending(false);
      return;
    }
    await onDeleted('Period deleted and your estimate is updated.');
  }

  return (
    <div className="delete-prompt" role="group" aria-label="Delete this period">
      <p>Delete this period and its flow? This can’t be undone. Your symptom logs stay.</p>
      <FormMessage>{error}</FormMessage>
      <div className="form-actions">
        <button className="btn-primary" type="button" onClick={remove} disabled={pending}>{pending ? 'Deleting…' : 'Yes, delete'}</button>
        <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending} autoFocus>Keep it</button>
      </div>
    </div>
  );
}

/** A gap outside the usual range is most likely a period that was not logged. */
const isCounted = ({ cycleLength }) => cycleLength >= CYCLE_LENGTH.min && cycleLength <= CYCLE_LENGTH.max;

const describePeriod = (cycle) => ({
  title: cycle.endDate ? `${shortDate(cycle.startDate)} – ${shortDate(cycle.endDate)}` : `Started ${shortDate(cycle.startDate)}`,
  text: [
    cycle.endDate ? days(cycle.periodLength) : 'In progress',
    cycle.cycleLength && `${days(cycle.cycleLength)} since the one before${isCounted(cycle) ? '' : ' (not counted in your average)'}`,
  ].filter(Boolean).join(' · '),
  notes: cycle.notes,
});

export default function PeriodPage() {
  const { withSession, refreshUser } = useAuth();
  const [active, setActive] = useState(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedCount, setSavedCount] = useState(0); // a new count gives an empty form after each save
  const [open, setOpen] = useState(null); // { id, action } for the period being edited or deleted
  const [historyNotice, setHistoryNotice] = useState('');
  const historyRef = useRef(null);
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

  // Refreshing the user also updates the estimate
  const refresh = () => Promise.allSettled([load(), history.reload(), refreshUser()]);
  async function afterChange(text) {
    setNotice(text);
    setHistoryNotice('');
    await refresh();
    setSavedCount((count) => count + 1);
  }
  async function afterCorrection(text) {
    await refresh();
    setNotice('');
    setOpen(null);
    setHistoryNotice(text);
    historyRef.current?.focus();
  }

  function controls(cycle, { title }) {
    if (open?.id === cycle._id) {
      const close = () => { setOpen(null); historyRef.current?.focus(); };
      return open.action === 'edit'
        ? <EditForm cycle={cycle} onSaved={afterCorrection} onCancel={close} />
        : <DeletePrompt cycle={cycle} onDeleted={afterCorrection} onCancel={close} />;
    }
    const show = (action) => () => { setHistoryNotice(''); setOpen({ id: cycle._id, action }); };
    return (
      <div className="row-actions">
        <button type="button" aria-label={`Edit period: ${title}`} onClick={show('edit')}><Icon name="pencil" size={16} />Edit</button>
        <button type="button" aria-label={`Delete period: ${title}`} onClick={show('delete')}><Icon name="trash" size={16} />Delete</button>
      </div>
    );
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
            <FlowForm key={`${active._id}-${active.startDate}`} cycle={active} lastDay={lastDay} onSaved={refresh} />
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
            <EndForm key={`${active._id}-${active.startDate}`} cycle={active} lastDay={lastDay} onSaved={afterChange} />
          </div>
          <details className="auth-card past-card">
            <summary>Missed an earlier period? Add it</summary>
            <LogForm key={savedCount} finished onSaved={afterChange} />
          </details>
        </>
      ) : (
        <div className="auth-card">
          <SectionHeading icon="drop" title="Log your period">Add a current period, or one you missed.</SectionHeading>
          <LogForm key={savedCount} onSaved={afterChange} />
        </div>
      )}
      <HistoryCard title="Your periods" empty="Periods you log will appear here." list={history} describe={describePeriod}
        controls={controls} message={historyNotice} headingRef={historyRef} />
    </div>
  );
}
