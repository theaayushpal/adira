import { useState } from 'react';
import { fieldErrors } from '../../lib/formErrors.js';
import useFieldErrors from './useFieldErrors.js';

/**
 * Checks and saves a form. `read` turns the FormData into { data, errors };
 * `save` sends the data and may return a success message.
 */
export default function useSubmit(read, save) {
  const { errors, setErrors, clearFieldError, formRef } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setMessage(null);
    const { data, errors: problems = {} } = read(new FormData(event.currentTarget));
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    setPending(true);
    try {
      const text = await save(data);
      if (text) setMessage({ type: 'success', text });
    } catch (error) {
      const details = fieldErrors(error);
      setErrors(details);
      if (Object.keys(details).length === 0) setMessage({ type: 'error', text: error.message });
    } finally {
      setPending(false);
    }
  }

  function onChange(event) {
    clearFieldError(event);
    setMessage(null);
  }

  return { errors, message, pending, formProps: { className: 'auth-form', ref: formRef, onSubmit, onChange, noValidate: true } };
}
