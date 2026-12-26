import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);
    setNotice('');
    try {
      await signOut();
      navigate('/login', { replace: true, state: { notice: 'You are signed out.' } });
    } catch (error) {
      if (error.status === 401) {
        navigate('/login', { replace: true, state: { notice: 'Your session has ended.' } });
      } else {
        setNotice('Could not confirm sign out. Check your connection and try again.');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <nav aria-label="Main navigation">
        <Link to="/" className="logo" aria-label="Adira home">
          <span className="logo-moon" aria-hidden="true" />
          <span className="logo-text">Adira</span>
        </Link>
        <ul className="nav-links">
          <li><a href="/#period-tracking">Tracker</a></li>
          <li><a href="/#daily-logs">Symptoms</a></li>
          <li><a href="/#learn">Learn</a></li>
          <li><a href="/#community">Community</a></li>
        </ul>
        {user ? (
          <button className="nav-cta" type="button" onClick={handleSignOut} disabled={pending}>
            {pending ? 'Signing out…' : 'Sign out'}
          </button>
        ) : <Link className="nav-cta" to="/login">Sign in</Link>}
      </nav>
      {notice && <p className="nav-notice" role="alert">{notice}</p>}
    </>
  );
}
