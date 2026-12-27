import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import GoogleSignIn from '../components/GoogleSignIn.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { signIn, user, status } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState(searchParams.get('error') === 'google_auth_failed'
    ? 'Google sign-in could not be completed. You can try again or sign in with email.'
    : '');
  const [notice, setNotice] = useState(location.state?.notice || '');

  // The notice is already on screen; drop it from history so a reload doesn't repeat it.
  useEffect(() => {
    if (!location.state?.notice) return;
    const { notice: _shown, ...state } = location.state;
    navigate(`${location.pathname}${location.search}`, { replace: true, state });
  }, [location, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);
    setError('');
    setNotice('');
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      await signIn({ email: String(form.get('email')).trim(), password: String(form.get('password')) });
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination.startsWith('/') ? destination : '/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Sign in failed. Please try again.');
    } finally {
      setPending(false);
    }
  }

  if (user && status === 'authenticated' && !hasSubmitted) return <Navigate to="/dashboard" replace />;

  return (
    <AuthPanel title="Welcome back" description="Sign in to continue getting to know your rhythm."
      switchText="New to ADIRA?" switchLabel="Create an account" switchTo="/register">
      <FormMessage type="success">{notice}</FormMessage>
      <FormMessage>{error}</FormMessage>
      <form className="auth-form" onSubmit={handleSubmit}>
        <Field id="login-email" label="Email" name="email" type="email" autoComplete="email" required />
        <Field id="login-password" label="Password" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="auth-submit" pending={pending} pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <GoogleSignIn />
      <p className="auth-note">Your session stays in a secure, HttpOnly browser cookie.</p>
    </AuthPanel>
  );
}
