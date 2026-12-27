import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

/** Opens a temporary account with made-up data, so a visitor can look around without signing up. */
export default function TryDemo() {
  const { startDemo } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function open() {
    setPending(true);
    setError('');
    try {
      await startDemo();
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.message || 'The demo could not be opened. Please try again.');
      setPending(false);
    }
  }

  return (
    <>
      <button className="btn-secondary" type="button" onClick={open} disabled={pending}>{pending ? 'Opening demo…' : 'Try demo'}</button>
      {error && <p className="demo-error" role="alert">{error}</p>}
    </>
  );
}
