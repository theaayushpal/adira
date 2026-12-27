import { useEffect, useState } from 'react';
import { api, apiUrl } from '../lib/api.js';
import FormMessage from './form/FormMessage.jsx';

/**
 * Starts the server's Google sign-in. If the server reports that Google is not
 * set up, the button says so here instead of opening an error page.
 */
export default function GoogleSignIn() {
  const [available, setAvailable] = useState(true);
  const [explain, setExplain] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/auth/providers', { signal: controller.signal })
      .then((response) => setAvailable(response?.data?.google === true))
      .catch((error) => { if (error.name !== 'AbortError') setAvailable(false); });
    return () => controller.abort();
  }, []);

  const label = (
    <>
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-2.7-.4-3.9H24v7.1h12.1c-.2 1.8-1.6 4.5-4.5 6.3l6.9 5.3c4.2-3.8 6.6-9.4 6.6-14.8z" />
        <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.3c-1.8 1.3-4.3 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9.1l-7.1 5.5C8 41.1 15.4 46 24 46z" />
        <path fill="#FBBC05" d="M11.5 28.5c-.5-1.4-.7-2.9-.7-4.5s.3-3.1.7-4.5l-7.1-5.5A22 22 0 0 0 2 24c0 3.6.9 6.9 2.4 10z" />
        <path fill="#EA4335" d="M24 10.4c4.1 0 6.9 1.8 8.5 3.3l6.2-6C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14l7.1 5.5c1.8-5.3 6.7-9.1 12.5-9.1z" />
      </svg>
      Continue with Google
    </>
  );
  return (
    <>
      {available
        ? <a className="auth-google" href={apiUrl('/auth/google')}>{label}</a>
        : <button className="auth-google" type="button" onClick={() => setExplain(true)}>{label}</button>}
      {explain && !available && (
        <FormMessage type="info">Google sign-in isn’t available yet. Please use your email for now.</FormMessage>
      )}
      <p className="auth-consent">
        By using Google, you accept our <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.
      </p>
      <div className="auth-divider"><span>or</span></div>
    </>
  );
}
