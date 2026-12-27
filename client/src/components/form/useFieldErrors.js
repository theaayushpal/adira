import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Per-field errors for a form. Setting errors focuses the first invalid field;
 * editing a field (via the form's onChange) clears only that field's error.
 */
export default function useFieldErrors() {
  const formRef = useRef(null);
  const [reported, setReported] = useState({});
  const [errors, setVisible] = useState({});

  const setErrors = useCallback((next) => {
    setReported(next);
    setVisible(next);
  }, []);

  const clearFieldError = useCallback(({ target }) => {
    setVisible((current) => {
      if (!(target.name in current)) return current;
      const { [target.name]: _fixed, ...rest } = current;
      return rest;
    });
  }, []);

  useEffect(() => {
    if (Object.keys(reported).length > 0) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [reported]);

  return { errors, setErrors, clearFieldError, formRef };
}
