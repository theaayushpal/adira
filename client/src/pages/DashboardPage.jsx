import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import womanLineArt from '../assets/woman-line-art.svg';
import Icon from '../components/Icon.jsx';
import { Books } from '../components/Illustrations.jsx';
import Popover from '../components/Popover.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCycle } from '../context/CycleContext.jsx';
import { api } from '../lib/api.js';
import { cyclePattern, cycleTimeline, days, describeCycle, reminderText } from '../lib/cycle.js';
import { wellbeing } from '../lib/symptoms.js';

function CycleRing({ cycle }) {
  return (
    <div className="cycle-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" />
        <circle className="cycle-ring-on" cx="60" cy="60" r="54" pathLength="1" strokeDasharray={`${cycle.progress} 1`} />
      </svg>
      <p><span>Cycle day</span> <strong>{cycle.day}</strong> {!cycle.late && <span>of {days(cycle.length)}</span>}</p>
    </div>
  );
}

function CycleCard({ cycle }) {
  return (
    <>
      <div className="cycle-now">
        <CycleRing cycle={cycle} />
        <div>
          <h2 className="icon-title"><Icon name={cycle.icon} size={26} />{cycle.title}</h2>
          <p className="setup-text">{cycle.text}</p>
          {cycle.late && (
            <p className="setup-text">
              Had a period since? <Link className="auth-inline-link" to="/period">Log your period</Link>.
              If you’re worried, a health professional can help.
            </p>
          )}
        </div>
      </div>
      {cycle.facts.length > 0 && (
        <dl className="fact-cards">
          {cycle.facts.map(({ icon, label, value, note }) => (
            <div key={label}>
              <Icon name={icon} size={32} />
              <dt>{label}</dt>
              <dd>{value}<span>{note}</span></dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function InfoTip({ label, children }) {
  return <Popover className="info-tip" label={label} trigger={<Icon name="info" size={18} />}><p>{children}</p></Popover>;
}

function CycleOverview({ timeline, source }) {
  const place = ({ from, to }) => ({ left: `${from * 100}%`, width: `${(to - from) * 100}%` });
  return (
    <section className="auth-card">
      <div className="card-top">
        <h2>Cycle Overview</h2>
        <InfoTip label="About this estimate">{source} The dates are estimates and can change.</InfoTip>
        <p className="card-date">{timeline.range}</p>
      </div>
      <div className="timeline" role="img" aria-label={timeline.description}>
        <span className="tl-fertile" style={place(timeline.fertile)} />
        <span className="tl-period" style={place(timeline.period)} />
        <span className="tl-ovulation" style={place(timeline.ovulation)} />
        {timeline.today !== null && <i style={{ left: `${timeline.today * 100}%` }}>Today</i>}
      </div>
      <ul className="legend">
        <li className="tl-period">Period</li>
        <li className="tl-fertile">Fertile window</li>
        <li className="tl-ovulation">Ovulation</li>
        <li>Rest of cycle</li>
      </ul>
    </section>
  );
}

function AtAGlance({ cycleLength, periodLength, cycles }) {
  const facts = [
    { icon: 'calendar', value: days(cycleLength), label: 'Cycle length' },
    { icon: 'drop', value: days(periodLength), label: 'Period length' },
    { icon: 'repeat', value: cyclePattern(cycles), label: 'Cycle pattern' },
  ];
  return (
    <section className="auth-card">
      <h2>This Cycle at a Glance</h2>
      <dl className="glance">
        {facts.map(({ icon, value, label }) => (
          <div key={label}><Icon name={icon} size={30} /><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}

/** Today's symptom log and recent cycles. The page still works if either cannot load. */
function useDashboardExtras() {
  const { withSession } = useAuth();
  const [extras, setExtras] = useState({ log: undefined, cycles: [] });

  useEffect(() => {
    const controller = new AbortController();
    const get = (path) => withSession(() => api.get(path, { signal: controller.signal }));
    Promise.allSettled([get('/symptoms/today'), get('/cycles?limit=6')]).then(([today, cycles]) => {
      if (controller.signal.aborted) return;
      setExtras({ log: today.value?.data.log, cycles: cycles.value?.data.items ?? [] });
    });
    return () => controller.abort();
  }, [withSession]);

  return extras;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { predictions, error, reload } = useCycle();
  const { log, cycles } = useDashboardExtras();
  const { cycleLength, periodLength } = user.profile;
  const cycle = describeCycle(predictions);
  const timeline = cycleTimeline(predictions, periodLength);

  return (
    <div className="dash">
      <header className="dash-welcome">
        <div className="page-intro">
          <h1>Welcome back, {user.name.trim().split(/\s+/)[0]}.</h1>
          <p>Track • Understand • Take care</p>
        </div>
        <img src={womanLineArt} alt="" width="204" height="232" />
      </header>
      <FormMessage type="info">{reminderText(predictions, user.preferences)}</FormMessage>

      <div className="dash-row dash-row-main">
        <section className="auth-card" aria-label="Your cycle today">
          {error ? (
            <>
              <FormMessage>{error}</FormMessage>
              <button className="btn-primary" type="button" onClick={reload}>Try again</button>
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
        </section>
        <section className="auth-card">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <Link to="/symptoms"><Icon name="plus" size={26} />Log Symptoms<Icon name="chevronRight" /></Link>
            <Link to="/period"><Icon name="calendar" size={26} />Log Period<Icon name="chevronRight" /></Link>
          </div>
        </section>
      </div>

      <div className="dash-row">
        {timeline && <CycleOverview timeline={timeline} source={cycle.source} />}
        <AtAGlance cycleLength={predictions?.averageCycleLength ?? cycleLength} periodLength={periodLength} cycles={cycles} />
      </div>

      <div className="dash-row">
        <section className="auth-card learn-card">
          <div>
            <h2>Know Your Rhythm, Better</h2>
            <p className="setup-text">Personalized insights, expert content, and tools to help you feel your best, every cycle.</p>
            <button className="btn-primary" type="button" disabled>Explore Learn <span aria-hidden="true">→</span><small>Soon</small></button>
          </div>
          <Books />
        </section>
        <section className="auth-card">
          <div className="card-top">
            <h2>Your Well-being</h2>
            <InfoTip label="About well-being">These come from the symptoms you log today. Tap one to add or change it.</InfoTip>
          </div>
          <div className="wellbeing">
            {wellbeing(log).map(({ key, icon, label, value }) => (
              <Link key={key} className={`well-${key}`} to="/symptoms">
                <Icon name={icon} size={30} />{label}<span>{log === undefined ? '–' : value}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
