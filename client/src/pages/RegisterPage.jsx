import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import GoogleSignIn from '../components/GoogleSignIn.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fieldErrors } from '../lib/formErrors.js';

export default function RegisterPage() {
  const { signUp, user, status } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);
    setError('');
    setErrors({});
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    const confirmation = String(form.get('confirmPassword'));
    if (name.length < 2 || name.length > 50) {
      setErrors({ name: 'Name must be between 2 and 50 characters.' });
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setErrors({ password: 'Use at least 8 characters, including one uppercase letter and one number.' });
      return;
    }
    if (password !== confirmation) {
      setErrors({ confirmPassword: 'The passwords do not match.' });
      return;
    }
    setPending(true);
    try {
      await signUp({ name, email, password });
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination.startsWith('/') ? destination : '/dashboard', { replace: true });
    } catch (requestError) {
      const details = fieldErrors(requestError);
      setErrors(details);
      setError(Object.keys(details).length > 0 ? 'Please check the details below.'
        : requestError.message || 'Account creation failed. Please try again.');
    } finally {
      setPending(false);
    }
  }

  if (user && status === 'authenticated' && !hasSubmitted) return <Navigate to="/dashboard" replace />;

  return (
    <AuthPanel title="Make space for you" description="Create your account and begin understanding your cycle and wellbeing."
      switchText="Already have an account?" switchLabel="Sign in" switchTo="/login">
      <FormMessage>{error}</FormMessage>
      <form className="auth-form" onSubmit={handleSubmit}>
        <Field id="register-name" label="Name" name="name" type="text" autoComplete="name" minLength="2" maxLength="50" required error={errors.name} />
        <Field id="register-email" label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
        <Field id="register-password" label="Password" name="password" type="password" autoComplete="new-password" minLength="8" required
          help="At least 8 characters, one uppercase letter and one number." error={errors.password} />
        <Field id="register-confirm" label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" minLength="8" required
          error={errors.confirmPassword} />
        <SubmitButton className="auth-submit" pending={pending} pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
      <GoogleSignIn />
      <p className="auth-note">Your session stays in a secure, HttpOnly browser cookie.</p>
    </AuthPanel>
  );
}
