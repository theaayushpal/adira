import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import BarList from '../components/BarList.jsx';
import Icon from '../components/Icon.jsx';
import ChoiceField from '../components/form/ChoiceField.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCycle } from '../context/CycleContext.jsx';
import { api } from '../lib/api.js';
import { days } from '../lib/cycle.js';
import { LOGS_NEEDED, RANGES, cycleInsights, logDays, logsInRange, symptomBars, wellbeingFacts } from '../lib/insights.js';
import { localDate } from '../lib/onboarding.js';

const LONGEST = Math.max(...RANGES);

/** The latest cycles and the last 90 days of symptom logs, 50 at a time. */
function useInsightsData() {
  const { withSession } = useAuth();
  const [state, setState] = useState({ data: null, error: '' });

  const load = useCallback(async (signal) => {
    setState((current) => ({ ...current, error: '' }));
    const get = (path) => withSession(() => api.get(path, { signal }));
    const logsPage = (page) => get(`/symptoms?startDate=${localDate(1 - LONGEST)}&limit=50&page=${page}`);
    try {
      const [cycles, first] = await Promise.all([get('/cycles?limit=7'), logsPage(1)]);
      const others = Array.from({ length: Math.max(0, first.data.pagination.totalPages - 1) }, (_, index) => logsPage(index + 2));
      const logs = [first, ...await Promise.all(others)].flatMap(({ data }) => data.items);
      setState({ data: { cycles: cycles.data.items, logs }, error: '' });
    } catch (error) {
      if (error.name !== 'AbortError') setState((current) => ({ ...current, error: error.message }));
    }
  }, [withSession]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return { ...state, reload: () => load() };
}

function Card({ icon, title, note, children }) {
  return (
    <section className="auth-card">
      <h2 className="icon-title"><Icon name={icon} size={24} />{title}</h2>
      {note && <p className="insight-note">{note}</p>}
      {children}
    </section>
  );
}

function NeedsMore({ to, action, children }) {
  return <p className="setup-text">{children} <Link className="auth-inline-link" to={to}>{action}</Link></p>;
}

const averageText = (average) => (average === null ? 'No average yet' : `Average: ${days(average)}`);

function CycleCards({ cycles: logged }) {
  const { predictions } = useCycle();
  const { missing, cycles, periods } = cycleInsights(logged, predictions);
  const cycleNote = averageText(cycles.average) + (cycles.average === null ? '' : '. Newer cycles count more.');
  return (
    <div className="insight-row">
      <Card icon="repeat" title="Cycle length" note={missing === 0 && predictions && cycleNote}>
        {missing > 0
          ? <NeedsMore to="/period" action="Log a period">Log {missing} more {missing === 1 ? 'period' : 'periods'} to see this.</NeedsMore>
          : <BarList bars={cycles.bars} />}
      </Card>
      <Card icon="drop" title="Period length" note={periods.bars.length > 0 && averageText(periods.average)}>
        {periods.bars.length === 0
          ? <NeedsMore to="/period" action="Log a period">Log a finished period to see this.</NeedsMore>
          : <BarList bars={periods.bars} />}
      </Card>
    </div>
  );
}

function SymptomCards({ logs: all, range }) {
  const logged = logDays(logsInRange(all, range));
  const missing = LOGS_NEEDED - logged.length;
  const symptoms = symptomBars(logged);
  const needsMore = missing > 0 && (
    <NeedsMore to="/symptoms" action="Log symptoms">
      {logDays(logsInRange(all, LONGEST)).length >= LOGS_NEEDED ? `Choose ${LONGEST} days, or log` : 'Log'} {missing} more {missing === 1 ? 'day' : 'days'} to see this.
    </NeedsMore>
  );
  const note = !needsMore && `From ${days(logged.length)} you logged`;
  return (
    <div className="insight-row" aria-live="polite">
      <Card icon="pulse" title="Common symptoms" note={note}>
        {needsMore || (symptoms.length > 0
          ? <BarList bars={symptoms} max={logged.length} />
          : <p className="setup-text">You didn’t log any symptoms on these days.</p>)}
      </Card>
      <Card icon="smile" title="Mood, energy and sleep" note={note}>
        {needsMore || (
          <dl className="insight-facts">
            {wellbeingFacts(logged).map((fact) => (
              <div key={fact.label}>
                <Icon name={fact.icon} size={24} />
                <dt>{fact.label}</dt>
                <dd>{fact.value}{fact.note && <span>{fact.note}</span>}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
    </div>
  );
}

export default function InsightsPage() {
  const { data, error, reload } = useInsightsData();
  const [range, setRange] = useState(RANGES[0]);

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>Insights</h1>
        <p>Patterns from the periods and symptoms you’ve logged.</p>
      </header>
      {error ? (
        <div className="auth-card">
          <FormMessage>{error}</FormMessage>
          <button className="btn-primary" type="button" onClick={reload}>Try again</button>
        </div>
      ) : !data ? <p className="setup-text" role="status">Loading…</p> : (
        <>
          <CycleCards cycles={data.cycles} />
          <form className="insight-range" onChange={(event) => setRange(Number(event.target.value))}>
            <ChoiceField id="insight-range" legend="Show symptoms from the last" name="range" selected={range}
              options={RANGES.map((count) => ({ value: String(count), label: days(count) }))} />
          </form>
          <SymptomCards logs={data.logs} range={range} />
          <p className="field-help">Insights show only what you’ve logged. They can’t diagnose anything or replace a health professional.</p>
        </>
      )}
    </div>
  );
}
