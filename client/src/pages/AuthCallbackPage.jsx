import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthCallbackPage() {
  const { restoreSession } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const complete = async () => {
    setPending(true);
    setFailed(false);
    try {
      const authenticated = await restoreSession();
      navigate(authenticated ? '/dashboard' : '/login?error=google_auth_failed', { replace: true });
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  useEffect(() => { complete(); }, []);

  return (
    <section className="auth-status" aria-live="polite">
      <p className="auth-eyebrow">ADIRA · KNOW YOUR RHYTHM</p>
      {failed ? (
        <>
          <h1>We couldn’t verify your sign-in.</h1>
          <p>Check your connection and try again, or use email sign-in.</p>
          <button className="btn-primary" type="button" onClick={complete} disabled={pending}>Try again</button>
          <Link className="auth-inline-link" to="/login">Return to sign in</Link>
        </>
      ) : <p>Finishing your secure sign-in…</p>}
    </section>
  );
}
