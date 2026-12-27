import { Link, useLocation } from 'react-router';
import illustration from '../assets/hero-illustration.jpg';
import Icon from './Icon.jsx';

const features = [
  { icon: 'calendar', title: 'Period & cycle tracking', text: 'Predict periods, ovulation and fertile window' },
  { icon: 'chart', title: 'Health insights', text: 'Track symptoms, mood, sleep and more' },
  { icon: 'book', title: 'Learn & grow', text: 'Articles and Myths vs Reality' },
  { icon: 'people', title: 'Supportive community', text: 'Connect, share and learn in a safe space', soon: true },
];

const tabs = [
  { to: '/register', label: 'Sign up' },
  { to: '/login', label: 'Log in' },
];

/** Split-screen frame shared by the sign-up, log-in and forgot-password pages. */
export default function AuthPanel({ title, description, cardTitle, cardText, showTabs = true, children, footer }) {
  const location = useLocation();
  return (
    <section className="auth-page">
      <svg className="auth-waves" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40C140-20 230 40 330 120s260 100 420 60 230-90 370-50 220 70 320 40v50H0z" fill="#fbe3e9" />
        <path d="M0 120c120-50 220-10 330 40s260 50 420 10 250-50 390-10 200 30 300 20v40H0z" fill="#f6d0da" />
      </svg>

      <div className="auth-split">
        <div className="auth-intro">
          <p className="auth-badge">Your menstrual health companion</p>
          <h1>{title}</h1>
          <p className="auth-lead">{description}</p>
          <ul className="auth-features">
            {features.map(({ icon, title: name, text, soon }) => (
              <li key={name}>
                <span className="auth-feature-icon"><Icon name={icon} size={22} /></span>
                <div>
                  <p className="auth-feature-title">{name}{soon && <span className="auth-soon">Coming soon</span>}</p>
                  <p className="auth-feature-text">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="auth-art" aria-hidden="true"><img src={illustration} alt="" /></div>
        </div>

        <div className="auth-card">
          {showTabs && (
            <nav className="auth-tabs" aria-label="Sign up or log in">
              {tabs.map(({ to, label }) => (
                <Link key={to} to={to} state={location.state} replace
                  aria-current={location.pathname === to ? 'page' : undefined}>{label}</Link>
              ))}
            </nav>
          )}
          <h2>{cardTitle}</h2>
          <p className="auth-card-text">{cardText}</p>
          {children}
          {footer && <p className="auth-switch">{footer}</p>}
        </div>
      </div>
    </section>
  );
}
