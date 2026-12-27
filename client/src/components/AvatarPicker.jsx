import { useLayoutEffect, useRef, useState } from 'react';
import { AVATARS, avatarOf } from '../lib/avatars.js';
import Avatar from './Avatar.jsx';
import FormMessage from './form/FormMessage.jsx';
import SubmitButton from './form/SubmitButton.jsx';

/** Chooses an illustrated picture. Nothing changes on the site until Save. */
export default function AvatarPicker({ user, save, onClose }) {
  const saved = avatarOf(user);
  const [chosen, setChosen] = useState(saved);
  const [state, setState] = useState({ pending: false, error: '' });
  const ref = useRef(null);

  // Closed before it leaves the page, so the browser puts the focus back on the button that opened it
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('.avatar-grid input:checked')?.focus();
    return () => dialog.close();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (chosen === saved) { onClose(); return; }
    setState({ pending: true, error: '' });
    try {
      await save({ avatarId: chosen });
      onClose();
    } catch (error) {
      setState({ pending: false, error: error.message });
    }
  }

  return (
    <dialog ref={ref} className="confirm-dialog avatar-dialog" aria-labelledby="avatar-title"
      onCancel={(event) => { event.preventDefault(); if (!state.pending) onClose(); }}>
      <form onSubmit={handleSubmit}>
        <div className="avatar-preview">
          <Avatar user={user} id={chosen} className="avatar-large" />
          <div>
            <h2 id="avatar-title">Choose your avatar</h2>
            <p aria-live="polite">{AVATARS.find(({ id }) => id === chosen)?.label}</p>
          </div>
        </div>
        <fieldset className="avatar-grid">
          <legend className="sr-only">Avatar</legend>
          {AVATARS.map(({ id, label }) => (
            <label key={id} title={label}>
              <input type="radio" name="avatar" value={id} aria-label={label} checked={chosen === id} onChange={() => setChosen(id)} />
              <Avatar user={user} id={id} />
            </label>
          ))}
        </fieldset>
        <FormMessage>{state.error}</FormMessage>
        <div className="form-actions">
          <button className="btn-secondary" type="button" onClick={onClose} disabled={state.pending}>Cancel</button>
          <SubmitButton pending={state.pending} pendingLabel="Saving…">Save</SubmitButton>
        </div>
      </form>
    </dialog>
  );
}
