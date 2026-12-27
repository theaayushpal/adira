import FormMessage from './form/FormMessage.jsx';

/**
 * A list of past entries. `list` comes from usePages; `describe` returns { title, text, notes } for an item.
 * `controls` can add buttons or a form under an item, and `message` shows the result of using them.
 */
export default function HistoryCard({ title, empty, list, items = list.items, describe, controls, message, headingRef }) {
  return (
    <div className="auth-card">
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h2>
      <FormMessage type="success">{message}</FormMessage>
      {list.error && (
        <>
          <FormMessage>{list.error}</FormMessage>
          <button className="btn-secondary" type="button" onClick={() => list.reload()}>Try again</button>
        </>
      )}
      {!list.error && !items && <p className="setup-text" role="status">Loading…</p>}
      {items?.length === 0 && !list.hasMore && <p className="setup-text">{empty}</p>}
      {items?.length > 0 && (
        <ul className="history">
          {items.map((item) => {
            const entry = describe(item);
            return (
              <li key={item._id}>
                <strong>{entry.title}</strong>
                <span>{entry.text}</span>
                {entry.notes && <p>{entry.notes}</p>}
                {controls?.(item, entry)}
              </li>
            );
          })}
        </ul>
      )}
      {!list.error && list.hasMore && <button className="btn-secondary" type="button" onClick={list.loadMore}>Show more</button>}
    </div>
  );
}
