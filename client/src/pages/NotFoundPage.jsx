import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="auth-status">
      <p className="auth-eyebrow">404 · PAGE NOT FOUND</p>
      <h1>Let’s find your way back.</h1>
      <p>We couldn’t find that page.</p>
      <Link className="btn-primary" to="/">Return home</Link>
    </section>
  );
}
