import { Link, useLocation } from 'react-router';
import Logo from './Logo.jsx';

const tabs = [
  { to: '/register', label: 'Sign up' },
  { to: '/login', label: 'Log in' },
];

/** Centred card shared by the sign-up, log-in and forgot-password pages. */
export default function AuthPanel({ title, showTabs = true, children, footer }) {
  const location = useLocation();
  return (
    <section className="auth-page">
      <svg className="auth-curve auth-curve-top" viewBox="0 0 300 210" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0h300c-24 62-66 96-124 128C112 163 48 182 0 210z" />
      </svg>
      <svg className="auth-curve auth-curve-bottom" viewBox="0 0 450 270" preserveAspectRatio="none" aria-hidden="true">
        <path d="M450 0c-40 62-92 86-172 106C168 134 62 176 0 270h450z" />
      </svg>

      <div className="auth-card">
        <div className="auth-brand"><Logo /></div>
        {showTabs && (
          <nav className="auth-tabs" aria-label="Sign up or log in">
            {tabs.map(({ to, label }) => (
              <Link key={to} to={to} state={location.state} replace
                aria-current={location.pathname === to ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {children}
        <p className="auth-switch">{footer}</p>
      </div>

      <p className="auth-quote"><span>“Every phase of your cycle is a part of your strength.”</span></p>
    </section>
  );
}
