import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import Icon from './Icon.jsx';
import FormMessage from './form/FormMessage.jsx';

function DeletePrompt({ path, noun, text, onDeleted, onCancel }) {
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

/**
 * Saved entries that can be edited or deleted. `list` comes from usePages, and `describe` returns
 * { title, text, notes, group, icon } for an item; entries with the same `group` share one heading.
 * `EditForm` gets { item, onSaved(message), onCancel }, and `onChanged` refreshes the page after a change.
 * `hideMessage` hides the last result when the page shows a newer one.
 * With `addLabel`, a button beside the title opens `AddForm`, which gets { onSaved(message), onCancel }.
 */
export default function HistoryCard({ title, empty, list, describe, path, noun, deleteText, deletedText, EditForm, addLabel, AddForm, hideMessage, onChanged }) {
  const [open, setOpen] = useState(null); // { id, action } for the entry being edited or deleted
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

  const groups = [];
  for (const item of list.items ?? []) {
    const entry = describe(item);
    if (groups.at(-1)?.name !== entry.group || groups.length === 0) groups.push({ name: entry.group, rows: [] });
    groups.at(-1).rows.push({ item, entry });
  }

  function controls(item, { title: entryTitle, group }) {
    if (open?.id === item._id) {
      return open.action === 'edit'
        ? <EditForm item={item} onSaved={finish} onCancel={close} />
        : <DeletePrompt path={`${path}/${item._id}`} noun={noun} text={deleteText} onDeleted={() => finish(deletedText)} onCancel={close} />;
    }
    const name = [group, entryTitle].filter(Boolean).join(', ');
    return (
      <div className="row-actions">
        <button type="button" aria-label={`Edit ${noun}: ${name}`} onClick={show(item._id, 'edit')}><Icon name="pencil" size={16} />Edit</button>
        <button type="button" aria-label={`Delete ${noun}: ${name}`} onClick={show(item._id, 'delete')}><Icon name="trash" size={16} />Delete</button>
      </div>
    );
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
      {list.error && (
        <>
          <FormMessage>{list.error}</FormMessage>
          <button className="btn-secondary" type="button" onClick={() => list.reload()}>Try again</button>
        </>
      )}
      {!list.error && !list.items && <p className="setup-text" role="status">Loading…</p>}
      {list.items?.length === 0 && <p className="setup-text">{empty}</p>}
      {groups.map(({ name, rows }) => (
        <div key={name ?? 'all'}>
          {name && <h3 className="history-day">{name}</h3>}
          <ul className="history">
            {rows.map(({ item, entry }) => (
              <li key={item._id}>
                <div className="history-row">
                  {entry.icon && <Icon name={entry.icon} size={26} />}
                  <div>
                    <strong>{entry.title}</strong>
                    <span>{entry.text}</span>
                    {entry.notes && <p>{entry.notes}</p>}
                  </div>
                  {open?.id !== item._id && controls(item, entry)}
                </div>
                {open?.id === item._id && controls(item, entry)}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!list.error && list.hasMore && (
        <button className="btn-secondary" type="button" onClick={list.loadMore} disabled={list.loadingMore}>
          {list.loadingMore ? 'Loading…' : 'Show more'}
        </button>
      )}
    </section>
  );
}
