import { createContext, useContext, useRef, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import HistoryCard from '../components/HistoryCard.jsx';
import Icon from '../components/Icon.jsx';
import PeriodCalendar from '../components/PeriodCalendar.jsx';
import { useClock } from '../components/SymptomForm.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import TimeField from '../components/form/TimeField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useSubmit from '../components/form/useSubmit.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCycle } from '../context/CycleContext.jsx';
import { api } from '../lib/api.js';
import { PERIOD_DAYS_AFTER_START, closePeriodQuestion, lastPeriodDay, markDays, periodStatus, pickDay } from '../lib/calendar.js';
import { addDays, dateOnly, dateRangeError, days, describeCycle, shortDate } from '../lib/cycle.js';
import { BACKDATE_DAYS_MAX, localDate } from '../lib/onboarding.js';
import { formatTime, localTime, longDate, timeError } from '../lib/symptoms.js';
import usePages from '../lib/usePages.js';

const START_CORRECTION_DAYS_MAX = 30; // LIMITS.START_CORRECTION_DAYS_MAX on the server
const FLOW = [
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
  { value: 'very_heavy', label: 'Very heavy' },
];
const ENDED = 'Period saved. You can change its dates or add notes in “Your periods” below.';

/** Keeps only the errors that have a message. */
const problems = (checks) => Object.fromEntries(Object.entries(checks).filter(([, message]) => message));

/** `(start, ownId)` gives false when a period is very close to another one and the user decides not to save it. */
const ConfirmStart = createContext(async () => true);

/** Runs a one-tap save, and reports whether it is busy or failed. */
function useAction() {
  const { withSession } = useAuth();
  const [state, setState] = useState({ pending: false, error: '' });
  const run = async (request, onSaved) => {
    setState({ pending: true, error: '' });
    try {
      await withSession(request);
      await onSaved();
      setState({ pending: false, error: '' });
    } catch (error) {
      setState({ pending: false, error: error.message });
    }
  };
  return { ...state, run };
}

/** Saves the flow of one day with one tap. */
function FlowPicker({ cycle, date, legend, onSaved }) {
  const { pending, error, run } = useAction();
  const saved = cycle.flow.find((entry) => dateOnly(entry.date) === date)?.intensity;
  return (
    <div className="flow-picker" role="group" aria-label={legend}>
      <p>{legend}</p>
      <div className="flow-choices">
        {FLOW.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={value === saved} disabled={pending}
            onClick={() => run(() => api.post(`/cycles/${cycle._id}/flow`, { date, intensity: value }), onSaved)}>{label}</button>
        ))}
      </div>
      <FormMessage>{error}</FormMessage>
    </div>
  );
}

/** The cycle day and phase. A late, due or unfinished period has no phase to show. */
function CycleFacts({ cycle }) {
  const known = !cycle.late && !cycle.due && !cycle.needsEndDate;
  return (
    <dl className="cycle-facts">
      <div>
        <Icon name="calendar" size={30} />
        <dt>Cycle day</dt>
        <dd><strong>{cycle.day}</strong>{known && <span>of {days(cycle.length)}</span>}</dd>
      </div>
      {known && (
        <div>
          <Icon name={cycle.icon} size={30} />
          <dt>Current phase</dt>
          <dd>{cycle.title}</dd>
        </div>
      )}
    </dl>
  );
}

/** Today's status, with one-tap buttons to start or end a period. */
function StatusCard({ predictions, active, today, canStart, notice, onSaved, onFlow }) {
  const { pending, error, run } = useAction();
  const { title, text } = periodStatus(predictions, active, today);
  const cycle = describeCycle(predictions);
  const confirmStart = useContext(ConfirmStart);
  const canUseToday = active && lastPeriodDay(active, today) === today;
  async function start() {
    if (!await confirmStart(localDate())) return;
    await run(() => api.post('/cycles', { startDate: localDate() }),
      () => onSaved('Period started. If this was a mistake, delete it in “Your periods” below.'));
  }
  const end = () => run(() => api.patch(`/cycles/${active._id}`, { endDate: localDate() }), () => onSaved(ENDED));

  return (
    <section className="auth-card status-card" aria-label="Your period now">
      <div className="status-top">
        <span className="icon-tile"><Icon name={active ? 'drop' : 'calendar'} size={26} /></span>
        <div>
          <h2>{title}</h2>
          <p className="setup-text">{text}</p>
        </div>
        {canStart && <button className="btn-primary" type="button" onClick={start} disabled={pending}>{pending ? 'Saving…' : 'My period started today'}</button>}
        {canUseToday && <button className="btn-secondary btn-outline" type="button" onClick={end} disabled={pending}>{pending ? 'Saving…' : 'My period ended today'}</button>}
      </div>
      {canUseToday && <FlowPicker cycle={active} date={today} legend="How heavy is it today?" onSaved={onFlow} />}
      <FormMessage>{error}</FormMessage>
      <FormMessage type="success">{notice}</FormMessage>
      {cycle && <CycleFacts cycle={cycle} />}
    </section>
  );
}

/** What can be done with the tapped day or days, or the result of the last save. */
function DayPanel({ picked, marks, active, today, notice, onSaved, onFlow, onClear }) {
  const { pending, error, run } = useAction();
  const { date, range } = picked;
  const cycle = date && marks[date]?.cycle;
  const confirmStart = useContext(ConfirmStart);
  const save = async (data, text) => {
    if (await confirmStart(data.startDate)) await run(() => api.post('/cycles', data), () => onSaved(text));
  };
  const clear = <button className="btn-secondary" type="button" onClick={onClear} disabled={pending}>Clear</button>;

  if (cycle) {
    return (
      <div className="day-panel">
        <div className="day-top">
          <h3>{longDate(date)}</h3>
          {!cycle.endDate && (
            <button className="btn-secondary btn-outline" type="button" disabled={pending}
              onClick={() => run(() => api.patch(`/cycles/${cycle._id}`, { endDate: date }), () => onSaved(ENDED))}>
              {pending ? 'Saving…' : 'My period ended this day'}
            </button>
          )}
        </div>
        {cycle.time && date === dateOnly(cycle.startDate) && <p>{startedAt(cycle)}</p>}
        <FlowPicker key={date} cycle={cycle} date={date} legend="How heavy was it?" onSaved={onFlow} />
        <FormMessage>{error}</FormMessage>
      </div>
    );
  }
  if (range?.end) {
    const length = (Date.parse(range.end) - Date.parse(range.start)) / 86_400_000 + 1;
    return (
      <div className="day-panel" role="status">
        <h3>{rangeText(range.start, range.end)}</h3>
        <p>{days(length)}</p>
        <div className="form-actions">
          <button className="btn-primary" type="button" disabled={pending}
            onClick={() => save({ startDate: range.start, endDate: range.end }, ENDED)}>{pending ? 'Saving…' : 'Save period'}</button>
          {clear}
        </div>
        <FormMessage>{error}</FormMessage>
      </div>
    );
  }
  if (range) {
    const canBeActive = !active && addDays(range.start, PERIOD_DAYS_AFTER_START) >= today;
    return (
      <div className="day-panel" role="status">
        <h3>First day: {shortDate(range.start)}</h3>
        <p>Now tap the last day.</p>
        <div className="form-actions">
          {canBeActive && (
            <button className="btn-secondary btn-outline" type="button" disabled={pending}
              onClick={() => save({ startDate: range.start }, 'Period started. You can add your flow each day.')}>{pending ? 'Saving…' : 'It’s still going'}</button>
          )}
          {clear}
        </div>
        <FormMessage>{error}</FormMessage>
      </div>
    );
  }
  return notice ? <div className="day-panel"><FormMessage type="success">{notice}</FormMessage></div> : null;
}

/** Logs a period by typing its dates. `finished` asks for a period that is over, so its last day is required. */
function LogForm({ finished, onSaved, onCancel }) {
  const { withSession } = useAuth();
  const confirmStart = useContext(ConfirmStart);
  const min = localDate(-BACKDATE_DAYS_MAX);
  const today = localDate();
  const clock = useClock();
  const [chosenTime, setChosenTime] = useState(null); // untouched, it means now
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const startDate = form.get('startDate');
    const time = chosenTime ?? localTime();
    const endDate = form.get('endDate');
    const checks = { startDate: dateRangeError(startDate, min, today), time: timeError(time, startDate === localDate()) };
    if (!checks.startDate) {
      const lastPossible = addDays(startDate, PERIOD_DAYS_AFTER_START);
      if (endDate) checks.endDate = dateRangeError(endDate, startDate, lastPossible < today ? lastPossible : today);
      else if (finished) checks.endDate = 'Choose the last day.';
      else if (lastPossible < today) checks.endDate = `Add the last day, because this started more than ${PERIOD_DAYS_AFTER_START} days ago.`;
    }
    return { data: { startDate, time, ...(endDate && { endDate }) }, errors: problems(checks) };
  }, async (data) => {
    if (!await confirmStart(data.startDate)) return;
    await withSession(() => api.post('/cycles', data));
    await onSaved(data.endDate ? 'Period saved and your estimate is updated.' : 'Period started. You can add your flow each day.');
  });

  return (
    <form {...formProps}>
      <div className="field-pair">
        <Field id="period-start" label="First day" name="startDate" type="date" min={min} max={today}
          defaultValue={finished ? '' : today} autoFocus error={errors.startDate} help="Up to 6 months ago." />
        <Field id="period-end" label={finished ? 'Last day' : 'Last day (optional)'} name="endDate" type="date" min={min} max={today}
          error={errors.endDate} help={finished ? undefined : 'Leave empty if it’s still going.'} />
      </div>
      <TimeField id="period-time" value={chosenTime ?? clock.time} onChange={setChosenTime} error={errors.time} />
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
      <div className="form-actions">
        <SubmitButton pending={pending} pendingLabel="Saving…">Save period</SubmitButton>
        <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending}>Cancel</button>
      </div>
    </form>
  );
}

/** Corrects the dates, time and notes of a logged period. An active one has no last day yet. */
function EditForm({ item: cycle, onSaved, onCancel }) {
  const { withSession } = useAuth();
  const confirmStart = useContext(ConfirmStart);
  const id = (field) => `${field}-${cycle._id}`;
  const oldStart = dateOnly(cycle.startDate);
  const today = localDate();
  const [time, setTime] = useState(cycle.time ?? null); // periods from before times have none
  const furthest = addDays(oldStart, START_CORRECTION_DAYS_MAX);
  const starts = { min: addDays(oldStart, -START_CORRECTION_DAYS_MAX), max: furthest < today ? furthest : today };
  const { errors, message, pending, formProps } = useSubmit((form) => {
    const data = { startDate: form.get('startDate'), notes: form.get('notes').trim() };
    const checks = { startDate: dateRangeError(data.startDate, starts.min, starts.max) };
    if (time) {
      data.time = time;
      checks.time = timeError(time, data.startDate === localDate());
    }
    if (cycle.endDate) {
      data.endDate = form.get('endDate');
      const lastPossible = addDays(data.startDate || oldStart, PERIOD_DAYS_AFTER_START);
      checks.endDate = checks.startDate ? null
        : dateRangeError(data.endDate, data.startDate, lastPossible < today ? lastPossible : today);
    }
    return { data, errors: problems(checks) };
  }, async (data) => {
    if (data.startDate !== oldStart && !await confirmStart(data.startDate, cycle._id)) return;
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
      <TimeField id={id('time')} value={time} onChange={setTime} error={errors.time} />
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

const rangeText = (first, last) => (first === last ? shortDate(first) : `${shortDate(first)} – ${shortDate(last)}`);

const startedAt = ({ time }) => `Started at ${formatTime(time)}`;

/** For adding a period while another is still going. */
const LogFinishedForm = (props) => <LogForm finished {...props} />;

const describePeriod = (uncounted = []) => (cycle) => ({
  icon: 'calendar',
  title: cycle.endDate ? rangeText(cycle.startDate, cycle.endDate) : `Started ${shortDate(cycle.startDate)}`,
  text: [
    cycle.endDate ? days(cycle.periodLength) : 'In progress',
    cycle.time && startedAt(cycle),
    cycle.cycleLength && `${days(cycle.cycleLength)} since the one before${uncounted.includes(cycle._id) ? ' (not counted in your average)' : ''}`,
  ].filter(Boolean).join(' · '),
  notes: cycle.notes,
});

const LISTED = 10; // periods shown at first
const NOTHING = { date: null, range: null };

export default function PeriodPage() {
  const { refreshUser } = useAuth();
  const { predictions } = useCycle();
  const history = usePages('/cycles', 50); // the calendar needs every period of the last 6 months
  const [listed, setListed] = useState(LISTED);
  const [picked, setPicked] = useState(NOTHING); // a logged day, or the days of a new period
  const [notice, setNotice] = useState({});
  const [question, setQuestion] = useState(null); // { text, answer }, while asking about a period close to another
  const cardsRef = useRef(null);
  const today = localDate();
  const cycles = history.items ?? [];
  const active = cycles.find(({ endDate }) => !endDate);
  const list = {
    ...history,
    items: history.items?.slice(0, listed),
    hasMore: history.hasMore || cycles.length > listed,
    loadMore: () => {
      if (cycles.length < listed + LISTED && history.hasMore) history.loadMore();
      setListed(listed + LISTED);
    },
  };
  const marks = markDays(cycles, predictions, today);

  async function confirmStart(start, ownId) {
    const text = closePeriodQuestion(start, cycles, ownId);
    if (!text) return true;
    const isSure = await new Promise((answer) => { setQuestion({ text, answer }); });
    setQuestion(null);
    return isSure;
  }

  // Refreshing the user also updates the estimate
  const refresh = () => Promise.allSettled([history.reload(), refreshUser()]);
  const afterSave = (place) => async (text) => {
    await refresh();
    setPicked(NOTHING);
    setNotice({ [place]: text });
    cardsRef.current?.focus({ preventScroll: true }); // the button that was used is gone
  };
  const afterFlow = async () => { setNotice({}); await history.reload(); };
  function pick(date) {
    setNotice({});
    setPicked(marks[date]?.kind === 'period' ? { date, range: null } : { date: null, range: pickDay(picked.range, date, marks) });
  }

  return (
    <ConfirmStart value={confirmStart}>
      <div className="member-page tracker">
        <header className="page-intro">
          <h1>Cycle Tracker</h1>
          <p>Log your period so your estimates are based on real dates.</p>
        </header>
        {history.items && (
          <div ref={cardsRef} tabIndex={-1} className="tracker-cards">
            <section className="auth-card calendar-card" aria-label="Period calendar">
              <PeriodCalendar marks={marks} today={today} firstDay={localDate(-BACKDATE_DAYS_MAX)}
                selected={picked.date} range={picked.range} onPick={pick} />
              <p className="field-help">Tap a period day to add its flow. To add a period you missed, tap its first day, then its last day.</p>
            </section>
            <DayPanel key={`${picked.date}-${picked.range?.start}-${picked.range?.end}`} picked={picked} marks={marks} active={active} today={today}
              notice={notice.calendar} onSaved={afterSave('calendar')} onFlow={afterFlow} onClear={() => setPicked(NOTHING)} />
            <StatusCard predictions={predictions} active={active} today={today} canStart={!active && marks[today]?.kind !== 'period'} notice={notice.status} onSaved={afterSave('status')} onFlow={afterFlow} />
          </div>
        )}
        <HistoryCard title="Your periods" empty="Periods you log will appear here." list={list} describe={describePeriod(predictions?.uncountedCycles)}
          path="/cycles" noun="period" deleteText="Delete this period and its flow? This can’t be undone. Your symptom logs stay."
          deletedText="Period deleted and your estimate is updated." EditForm={EditForm}
          addLabel="Log Period" AddForm={active ? LogFinishedForm : LogForm} hideMessage={Boolean(notice.status || notice.calendar)}
          onChanged={async () => { setNotice({}); setPicked(NOTHING); await refresh(); }} />
        {question && (
          <ConfirmDialog title="Are you sure?" text={question.text} confirmLabel="Yes, save" cancelLabel="Go back"
            onConfirm={() => question.answer(true)} onCancel={() => question.answer(false)} />
        )}
      </div>
    </ConfirmStart>
  );
}
