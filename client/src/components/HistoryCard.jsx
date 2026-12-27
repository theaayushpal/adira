import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import Icon from './Icon.jsx';
import FormMessage from './form/FormMessage.jsx';

export function DeletePrompt({ path, noun, text, onDeleted, onCancel }) {
  const { withSession } = useAuth();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    setError('');
    try {
      await withSession(() => api.delete(path));
    } catch (requestError) {
      setError(requestError.message);
      setPending(false);
      return;
    }
    await onDeleted();
  }

  return (
    <div className="delete-prompt" role="group" aria-label={`Delete this ${noun}`}>
      <p>{text}</p>
      <FormMessage>{error}</FormMessage>
      <div className="form-actions">
        <button className="btn-primary" type="button" onClick={remove} disabled={pending}>{pending ? 'Deleting…' : 'Yes, delete'}</button>
        <button className="btn-secondary" type="button" onClick={onCancel} disabled={pending} autoFocus>Keep it</button>
      </div>
    </div>
  );
}

/** Which entry is open, as { id, action }, and the result of the last change. */
export function useOpenEntry(onChanged) {
  const [open, setOpen] = useState(null);
  const [message, setMessage] = useState('');
  const headingRef = useRef(null);

  const show = (id, action) => () => { setMessage(''); setOpen({ id, action }); };
  function close() {
    setOpen(null);
    headingRef.current?.focus();
  }
  async function finish(text) {
    await onChanged();
    close();
    setMessage(text);
  }
  return { open, message, headingRef, show, close, finish };
}

/** The states of a list with nothing to show: failed, loading or empty. */
export function ListStatus({ list, empty }) {
  if (list.error) {
    return (
      <>
        <FormMessage>{list.error}</FormMessage>
        <button className="btn-secondary" type="button" onClick={() => list.reload()}>Try again</button>
      </>
    );
  }
  if (!list.items) return <p className="setup-text" role="status">Loading…</p>;
  return list.items.length === 0 ? <p className="setup-text">{empty}</p> : null;
}

export function ShowMore({ list }) {
  if (list.error || !list.hasMore) return null;
  return (
    <button className="btn-secondary" type="button" onClick={list.loadMore} disabled={list.loadingMore}>
      {list.loadingMore ? 'Loading…' : 'Show more'}
    </button>
  );
}

export function RowActions({ noun, name, onEdit, onDelete }) {
  return (
    <div className="row-actions">
      <button type="button" aria-label={`Edit ${noun}: ${name}`} onClick={onEdit}><Icon name="pencil" size={16} />Edit</button>
      <button type="button" aria-label={`Delete ${noun}: ${name}`} onClick={onDelete}><Icon name="trash" size={16} />Delete</button>
    </div>
  );
}

/**
 * Saved entries that can be edited or deleted. `list` comes from usePages, and `describe` returns
 * { title, text, notes, icon } for an item.
 * `EditForm` gets { item, onSaved(message), onCancel }, and `onChanged` refreshes the page after a change.
 * `hideMessage` hides the last result when the page shows a newer one.
 * With `addLabel`, a button beside the title opens `AddForm`, which gets { onSaved(message), onCancel }.
 */
export default function HistoryCard({ title, empty, list, describe, path, noun, deleteText, deletedText, EditForm, addLabel, AddForm, hideMessage, onChanged }) {
  const { open, message, headingRef, show, close, finish } = useOpenEntry(onChanged);

  function editor(item) {
    if (open?.id !== item._id) return null;
    return open.action === 'edit'
      ? <EditForm item={item} onSaved={finish} onCancel={close} />
      : <DeletePrompt path={`${path}/${item._id}`} noun={noun} text={deleteText} onDeleted={() => finish(deletedText)} onCancel={close} />;
  }

  return (
    <section className="auth-card">
      <div className="history-top">
        <h2 ref={headingRef} tabIndex={-1}>{title}</h2>
        {addLabel && list.items && open?.action !== 'add' && (
          <button className="btn-primary" type="button" onClick={show(null, 'add')}><Icon name="plus" size={18} />{addLabel}</button>
        )}
      </div>
      {open?.action === 'add' && <AddForm onSaved={finish} onCancel={close} />}
      <FormMessage type="success">{hideMessage ? '' : message}</FormMessage>
      <ListStatus list={list} empty={empty} />
      <ul className="history">
        {(list.items ?? []).map((item) => {
          const entry = describe(item);
          return (
            <li key={item._id}>
              <div className="history-row">
                {entry.icon && <Icon name={entry.icon} size={26} />}
                <div>
                  <strong>{entry.title}</strong>
                  <span>{entry.text}</span>
                  {entry.notes && <p>{entry.notes}</p>}
                </div>
                {open?.id !== item._id && <RowActions noun={noun} name={entry.title} onEdit={show(item._id, 'edit')} onDelete={show(item._id, 'delete')} />}
              </div>
              {editor(item)}
            </li>
          );
        })}
      </ul>
      <ShowMore list={list} />
    </section>
  );
}
