import heroIllustration from '../assets/hero-illustration.jpg';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import SectionHeading from '../components/SectionHeading.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import Icon from '../components/Icon.jsx';
import { Sprig } from '../components/Illustrations.jsx';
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
          <h2 className="icon-title"><Icon name={cycle.icon} size={24} />{cycle.title}</h2>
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
        <dl className="fact-cards">
          {cycle.facts.map(({ icon, label, value, note }) => (
            <div key={label}>
              <span className="icon-tile"><Icon name={icon} size={24} /></span>
              <dt>{label}</dt>
              <dd>{value}<span>{note}</span></dd>
            </div>
          ))}
        </dl>
      )}
      <p className="info-note"><Icon name="info" />{cycle.source}</p>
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
      <header className="welcome">
        <div className="page-intro">
          <h1>Welcome back{user?.name && <>, <span>{user.name}.</span></>} <span aria-hidden="true">👋</span></h1>
          <p>Track • Understand • Take care</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <Sprig />
          <img src={heroIllustration} alt="" />
          <Sprig className="sprig-flip" />
        </div>
      </header>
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
            <SectionHeading icon="calendar" title="When did your last period start?">
              Add the date to see your cycle day and an estimate of your next period.
            </SectionHeading>
            <Link className="btn-primary" to="/profile">Add the date</Link>
          </>
        )}
      </div>
    </section>
  );
}
