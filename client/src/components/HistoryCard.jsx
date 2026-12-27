import FormMessage from './form/FormMessage.jsx';

/** A list of past entries. `list` comes from usePages; `describe` returns { title, text } for an item. */
export default function HistoryCard({ title, empty, list, items = list.items, describe }) {
  return (
    <div className="auth-card">
      <h2>{title}</h2>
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
            return <li key={item._id}><strong>{entry.title}</strong><span>{entry.text}</span>{entry.notes && <p>{entry.notes}</p>}</li>;
          })}
        </ul>
      )}
      {!list.error && list.hasMore && <button className="btn-secondary" type="button" onClick={list.loadMore}>Show more</button>}
    </div>
  );
}
