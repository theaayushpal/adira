import { useLayoutEffect, useRef, useState } from 'react';
import { BACKGROUNDS, MASCOTS, mascotOf } from '../lib/mascots.js';
import Avatar from './Avatar.jsx';
import FormMessage from './form/FormMessage.jsx';
import SubmitButton from './form/SubmitButton.jsx';

/** Chooses a mascot and its background. Nothing changes on the site until Save. */
export default function AvatarPicker({ user, save, onClose }) {
  const saved = mascotOf(user);
  const [mascot, setMascot] = useState(saved);
  const [state, setState] = useState({ pending: false, error: '' });
  const ref = useRef(null);
  const { label } = MASCOTS.find(({ name }) => name === mascot.name);

  // Closed before it leaves the page, so the browser puts the focus back on the button that opened it
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('.avatar-grid input:checked').focus();
    return () => dialog.close();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (mascot.name === saved.name && mascot.background === saved.background) { onClose(); return; }
    setState({ pending: true, error: '' });
    try {
      await save({ mascot });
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
          <Avatar user={user} mascot={mascot} className="avatar-large" />
          <div>
            <h2 id="avatar-title">Choose your avatar</h2>
            <p aria-live="polite">{label}</p>
            <fieldset className="avatar-backgrounds">
              <legend className="sr-only">Background</legend>
              {BACKGROUNDS.map(({ value, label: colour }) => (
                <label key={value} title={colour}>
                  <input type="radio" name="background" value={value} aria-label={colour} checked={mascot.background === value}
                    onChange={() => setMascot({ ...mascot, background: value })} />
                  <span className={`mascot-${value}`} />
                </label>
              ))}
            </fieldset>
          </div>
        </div>
        <fieldset className="avatar-grid">
          <legend className="sr-only">Mascot</legend>
          {MASCOTS.map(({ name, label: title }) => (
            <label key={name} title={title}>
              <input type="radio" name="mascot" value={name} aria-label={title} checked={mascot.name === name}
                onChange={() => setMascot({ ...mascot, name })} />
              <Avatar user={user} mascot={{ ...mascot, name }} />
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
