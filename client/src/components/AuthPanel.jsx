import { Link } from 'react-router';

export default function AuthPanel({ title, description, children, switchText, switchLabel, switchTo }) {
  return (
    <section className="auth-page">
      <div className="auth-intro">
        <p className="auth-eyebrow">ADIRA · KNOW YOUR RHYTHM</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="auth-card">
        {children}
        <p className="auth-switch">{switchText} <Link to={switchTo}>{switchLabel}</Link></p>
      </div>
    </section>
  );
}
