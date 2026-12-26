import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiUrl } from '../lib/api.js';

export default function RegisterPage() {
  const { signUp, user, status } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    const confirmation = String(form.get('confirmPassword'));
    if (name.length < 2 || name.length > 50) {
      setError('Name must be between 2 and 50 characters.');
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Use at least 8 characters, including one uppercase letter and one number.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setPending(true);
    try {
      const createdUser = await signUp({ name, email, password });
      const notice = createdUser?.name ? `Your account is ready, ${createdUser.name}.` : 'Your account was created successfully.';
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination.startsWith('/') ? destination : '/dashboard', { replace: true, state: { notice } });
    } catch (requestError) {
      setError(requestError.message || 'Account creation failed. Please try again.');
    } finally {
      setPending(false);
    }
  }

  if (user && status === 'authenticated' && !hasSubmitted) return <Navigate to="/dashboard" replace />;

  return (
    <AuthPanel title="Make space for you" description="Create your account and begin understanding your cycle and wellbeing."
      switchText="Already have an account?" switchLabel="Sign in" switchTo="/login">
      {error && <p className="auth-message auth-message-error" role="alert">{error}</p>}
      <form className="auth-form" onSubmit={handleSubmit}>
        <label htmlFor="register-name">Name</label>
        <input id="register-name" name="name" type="text" autoComplete="name" minLength="2" maxLength="50" required />
        <label htmlFor="register-email">Email</label>
        <input id="register-email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="register-password">Password</label>
        <input id="register-password" name="password" type="password" autoComplete="new-password" minLength="8" required aria-describedby="password-help" />
        <p className="auth-field-help" id="password-help">At least 8 characters, one uppercase letter and one number.</p>
        <label htmlFor="register-confirm">Confirm password</label>
        <input id="register-confirm" name="confirmPassword" type="password" autoComplete="new-password" minLength="8" required />
        <button className="btn-primary auth-submit" type="submit" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <div className="auth-divider"><span>or</span></div>
      <a className="auth-google" href={apiUrl('/auth/google')}>Continue with Google</a>
      <p className="auth-note">Your session stays in a secure, HttpOnly browser cookie.</p>
    </AuthPanel>
  );
}
