import { useEffect, useState } from 'react';
import { api, apiUrl } from '../lib/api.js';

/** Shown only when the server reports that Google sign-in is set up. */
export default function GoogleSignIn() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/auth/providers', { signal: controller.signal })
      .then((response) => setAvailable(response?.data?.google === true))
      .catch(() => {}); // email sign-in still works without it
    return () => controller.abort();
  }, []);

  if (!available) return null;
  return (
    <>
      <div className="auth-divider"><span>or</span></div>
      <a className="auth-google" href={apiUrl('/auth/google')}>Continue with Google</a>
    </>
  );
}
