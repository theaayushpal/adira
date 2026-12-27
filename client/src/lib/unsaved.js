import { useEffect } from 'react';

const checks = new Set(); // one for each open form that can hold unsaved answers

export const hasUnsaved = () => [...checks].some((check) => check());

/** What the user has entered, without the fields named in `ignore`. */
const answers = (form, ignore) => JSON.stringify([...new FormData(form)].filter(([name]) => !ignore.includes(name)));

/** Asks before the user leaves the page while this form has changes. See UnsavedGuard. */
export function useUnsaved(formRef, ignore) {
  useEffect(() => {
    const form = formRef.current;
    const before = answers(form, ignore);
    const check = () => answers(form, ignore) !== before;
    checks.add(check);
    return () => checks.delete(check);
  }, []);
}
