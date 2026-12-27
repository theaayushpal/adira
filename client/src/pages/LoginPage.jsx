import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import PasswordField from '../components/form/PasswordField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useFieldErrors from '../components/form/useFieldErrors.js';
import GoogleSignIn from '../components/GoogleSignIn.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { emailError } from '../lib/signup.js';

export default function LoginPage() {
  const { signIn, user, status, sessionNotice } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [error, setError] = useState(searchParams.get('error') === 'google_auth_failed'
    ? 'Google sign-in could not be completed. You can try again or sign in with email.'
    : '');

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSubmitted(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    const problems = {};
    const invalidEmail = emailError(email);
    if (invalidEmail) problems.email = invalidEmail;
    if (!password) problems.password = 'Enter your password.';
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    setPending(true);
    try {
      await signIn({ email, password });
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
    <AuthPanel title="Welcome back to Adira" description="Log in to continue getting to know your rhythm."
      cardTitle="Log in to Adira" cardText="It’s good to see you again."
      footer={<>New to Adira? <Link to="/register" state={location.state}>Create an account</Link></>}>
      <FormMessage type="success">{sessionNotice}</FormMessage>
      <FormMessage>{error}</FormMessage>
      <GoogleSignIn divider="or log in with email" />
      <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={clearFieldError} noValidate>
        <Field id="login-email" icon="mail" label="Email address" name="email" type="email" autoComplete="email" required error={errors.email} />
        <PasswordField id="login-password" label="Password" name="password" autoComplete="current-password" required error={errors.password} />
        <Link className="auth-forgot" to="/forgot-password">Forgot password?</Link>
        <SubmitButton className="auth-submit" pending={pending} pendingLabel="Logging in…">Log in</SubmitButton>
      </form>
    </AuthPanel>
  );
}
