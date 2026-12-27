import { dateOnly } from '../lib/cycle.js';
import { entryDate, formatTime, logTags, logTime } from '../lib/symptoms.js';
import { DeletePrompt, ListStatus, RowActions, useOpenEntry } from './HistoryCard.jsx';
import Icon from './Icon.jsx';
import SymptomForm from './SymptomForm.jsx';
import FormMessage from './form/FormMessage.jsx';

const SHORT = 3; // tags shown before an entry is opened

/** Numbered symptom entries, newest first. Opening one shows everything in it, with Edit and Delete. */
export default function SymptomLog({ title, text, list, today, hideMessage, onChanged, children }) {
  const { open, message, headingRef, show, close, finish } = useOpenEntry(onChanged);

  function details(log, name) {
    if (open.action === 'edit') return <SymptomForm log={log} onSaved={finish} onCancel={close} />;
    if (open.action === 'delete') {
      return <DeletePrompt path={`/symptoms/${log._id}`} noun="entry" text="Delete this entry? This can’t be undone." onDeleted={() => finish('Entry deleted.')} onCancel={close} />;
    }
    return (
      <>
        {log.emotional?.notes && <p>{log.emotional.notes}</p>}
        <RowActions noun="entry" name={name} onEdit={show(log._id, 'edit')} onDelete={show(log._id, 'delete')} />
      </>
    );
  }

  return (
    <section className="auth-card log-card">
      <h2 ref={headingRef} tabIndex={-1}>{title}</h2>
      <p className="setup-text">{text}</p>
      <FormMessage type="success">{hideMessage ? '' : message}</FormMessage>
      <ListStatus list={list} empty="Symptoms you save will appear here." />
      <ol className="log-list">
        {(list.items ?? []).map((log, index) => {
          const isOpen = open?.id === log._id;
          const tags = logTags(log);
          const shown = isOpen ? tags : tags.slice(0, SHORT);
          const date = entryDate(dateOnly(log.date), today);
          const time = formatTime(logTime(log));
          return (
            <li key={log._id} className={isOpen ? 'log-open' : undefined}>
              <button className="log-entry" type="button" aria-expanded={isOpen} onClick={isOpen ? close : show(log._id, 'view')}>
                <span className="log-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="log-main">
                  <span className="log-when"><strong>{date}</strong> <span>{time}</span></span>
                  <span className="log-tags">
                    {shown.map((tag) => <span key={tag}>{tag}</span>)}
                    {tags.length > shown.length && <span>+{tags.length - shown.length} more</span>}
                    {tags.length === 0 && <span>{log.emotional?.notes ? 'Notes' : 'Nothing recorded'}</span>}
                  </span>
                </span>
                <Icon name="chevronRight" size={18} />
              </button>
              {isOpen && <div className="log-details">{details(log, `${date}, ${time}`)}</div>}
            </li>
          );
        })}
      </ol>
      {children}
    </section>
  );
}
