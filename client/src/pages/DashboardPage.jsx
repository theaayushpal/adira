import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import FormMessage from '../components/form/FormMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { describeCycle, reminderText } from '../lib/cycle.js';

function CycleRing({ day, progress }) {
  return (
    <div className="cycle-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" />
        <circle className="cycle-ring-on" cx="60" cy="60" r="52" pathLength="1" strokeDasharray={`${progress} 1`} />
      </svg>
      <p><span>Cycle day</span> <strong>{day}</strong></p>
    </div>
  );
}

function CycleCard({ cycle }) {
  return (
    <>
      <div className="cycle-now">
        <CycleRing day={cycle.day} progress={cycle.progress} />
        <div>
          <h2>{cycle.title}</h2>
          <p className="setup-text">{cycle.text}</p>
          {cycle.late && (
            <p className="setup-text">
              Had a period since? <Link className="auth-inline-link" to="/profile">Update your last period date</Link>.
              If you’re worried, a health professional can help.
            </p>
          )}
        </div>
      </div>
      {cycle.facts.length > 0 && (
        <dl className="setup-summary">
          {cycle.facts.map(({ label, value, note }) => (
            <div key={label}><dt>{label}</dt><dd>{value}{note && <span>{note}</span>}</dd></div>
          ))}
        </dl>
      )}
      <p className="auth-field-help">{cycle.source}</p>
    </>
  );
}

export default function DashboardPage() {
  const { user, withSession } = useAuth();
  const [predictions, setPredictions] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async (signal) => {
    setError('');
    try {
      const response = await withSession(() => api.get('/cycles/predictions', { signal }));
      setPredictions(response.data.predictions);
    } catch (requestError) {
      if (requestError.name !== 'AbortError') setError(requestError.message);
    }
  }, [withSession]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cycle = describeCycle(predictions);

  return (
    <section className="member-page">
      <h1>Welcome{user?.name ? `, ${user.name}` : ''}.</h1>
      <FormMessage type="info">{reminderText(predictions, user?.preferences)}</FormMessage>
      <div className="auth-card">
        {error ? (
          <>
            <FormMessage>{error}</FormMessage>
            <button className="btn-primary" type="button" onClick={() => load()}>Try again</button>
          </>
        ) : !predictions ? (
          <p className="setup-text" role="status">Loading your cycle…</p>
        ) : cycle ? <CycleCard cycle={cycle} /> : (
          <>
            <h2>When did your last period start?</h2>
            <p className="setup-text">Add the date to see your cycle day and an estimate of your next period.</p>
            <Link className="btn-primary" to="/profile">Add the date</Link>
          </>
        )}
      </div>
    </section>
  );
}
