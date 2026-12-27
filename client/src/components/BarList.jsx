/** Horizontal bars that start at zero. Every value is also written out, so nothing depends on seeing the bar. */
export default function BarList({ bars, max = Math.max(...bars.map(({ value }) => value)) }) {
  return (
    <ul className="bar-list">
      {bars.map(({ key, label, value, text, note }) => (
        <li key={key} className={note ? 'bar-muted' : undefined}>
          <span>{label}</span>
          <div aria-hidden="true"><i style={{ width: `${(value / max) * 100}%` }} /></div>
          <strong>{text}{note && <small> ({note})</small>}</strong>
        </li>
      ))}
    </ul>
  );
}
