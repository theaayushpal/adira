import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';
import CheckboxField from '../components/form/CheckboxField.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import PasswordField from '../components/form/PasswordField.jsx';
import SubmitButton from '../components/form/SubmitButton.jsx';
import useFieldErrors from '../components/form/useFieldErrors.js';
import GoogleSignIn from '../components/GoogleSignIn.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fieldErrors } from '../lib/formErrors.js';
import { PASSWORD_RULES, validateSignup } from '../lib/signup.js';

function PasswordRules({ password }) {
  return (
    <ul className="password-rules">
      {PASSWORD_RULES.map(({ label, test }) => {
        const met = test(password);
        return (
          <li key={label} className={met ? 'met' : undefined}>
            <span className="password-rule-mark">{met && <Icon name="check" size={12} />}</span>
            {label}{met && <span className="sr-only"> (done)</span>}
          </li>
        );
      })}
    </ul>
  );
}

export default function RegisterPage() {
  const { signUp, user, status } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState('');
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [passwordValue, setPasswordValue] = useState('');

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
    const problems = validateSignup({
      name, email, password, confirmPassword: confirmation, agreed: form.get('agreed') === 'on',
    });
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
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
    <AuthPanel title="Create your Adira account"
      description="Track your period, understand your body, learn about menstrual health, and find your own rhythm."
      cardTitle="Get started with Adira" cardText="Create your free account in less than a minute."
      footer={<>Already have an account? <Link to="/login" state={location.state}>Log in</Link></>}>
      <FormMessage>{error}</FormMessage>
      <GoogleSignIn divider="or sign up with email" />
      <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={clearFieldError} noValidate>
        <Field id="register-name" icon="user" label="Full name" name="name" type="text" autoComplete="name" maxLength="50" required error={errors.name} />
        <Field id="register-email" icon="mail" label="Email address" name="email" type="email" autoComplete="email" required error={errors.email} />
        <PasswordField id="register-password" label="Password" name="password" autoComplete="new-password" required
          onChange={(event) => setPasswordValue(event.target.value)}
          help={<PasswordRules password={passwordValue} />} error={errors.password} />
        <PasswordField id="register-confirm" label="Confirm password" name="confirmPassword" autoComplete="new-password" required
          error={errors.confirmPassword} />
        <CheckboxField id="register-agree" name="agreed" required error={errors.agreed} label={(
          <>I agree to Adira’s <a href="/terms" target="_blank">Terms of Service</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</>
        )} />
        <SubmitButton className="auth-submit" pending={pending} pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
    </AuthPanel>
  );
}
