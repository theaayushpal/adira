import { useEffect, useRef } from 'react';

/** A question that must be answered first. Escape counts as `onCancel`. */
export default function ConfirmDialog({ title, text, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-text"
      onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-text">{text}</p>
      <div className="form-actions">
        <button className="btn-secondary btn-outline" type="button" onClick={onCancel} autoFocus>{cancelLabel}</button>
        <button className="btn-primary" type="button" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
