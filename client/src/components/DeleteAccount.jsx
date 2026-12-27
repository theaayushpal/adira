import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { fieldErrors } from '../lib/formErrors.js';
import Icon from './Icon.jsx';
import Field from './form/Field.jsx';
import FormMessage from './form/FormMessage.jsx';
import PasswordField from './form/PasswordField.jsx';
import SubmitButton from './form/SubmitButton.jsx';
import useFieldErrors from './form/useFieldErrors.js';

/** Deleting asks for the password first, or for the word DELETE when the account has none (Google and demo). */
export default function DeleteAccount() {
  const { user, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const hasPassword = user.authProvider === 'local' && !user.isDemo;

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answer = hasPassword
      ? { password: String(form.get('password')) }
      : { confirm: String(form.get('confirm')).trim().toUpperCase() };
    setMessage('');
    setErrors({});
    setPending(true);
    try {
      await deleteAccount(answer);
      navigate('/login', { replace: true });
    } catch (error) {
      const details = fieldErrors(error);
      setErrors(details);
      if (Object.keys(details).length === 0) setMessage(error.message);
      setPending(false);
    }
  }

  function close() {
    setErrors({});
    setMessage('');
    setOpen(false);
  }

  if (!open) {
    return (
      <div className="auth-card">
        <button className="btn-secondary btn-outline" type="button" onClick={() => setOpen(true)}>Delete my account</button>
      </div>
    );
  }
  return (
    <div className="auth-card">
      <form className="auth-form" ref={formRef} onSubmit={handleSubmit} onChange={clearFieldError} noValidate>
        <p className="info-note"><Icon name="info" />This deletes your account, periods, symptoms and saved settings forever. It can’t be undone.</p>
        {hasPassword
          ? <PasswordField id="delete-password" label="Your password" name="password" autoComplete="current-password" autoFocus error={errors.password} />
          : <Field id="delete-confirm" label="Type DELETE to confirm" name="confirm" type="text" autoComplete="off" autoFocus error={errors.confirm} />}
        <FormMessage type="error">{message}</FormMessage>
        <div className="form-actions">
          <SubmitButton pending={pending} pendingLabel="Deleting…"><Icon name="trash" size={18} />Delete forever</SubmitButton>
          <button className="btn-secondary" type="button" onClick={close} disabled={pending}>Keep my account</button>
        </div>
      </form>
    </div>
  );
}
