/** Decorative artwork in the ADIRA palette. Hidden from screen readers. */
export function Sprig({ className = '' }) {
  return (
    <svg className={`sprig ${className}`.trim()} viewBox="0 0 80 120" aria-hidden="true">
      <path className="sprig-stem" d="M40 118C40 84 44 50 60 14" />
      {[[41, 96, -48], [42, 96, 42], [43, 70, -52], [46, 70, 40], [49, 46, -48], [52, 44, 46], [60, 15, 18]].map(([x, y, angle]) => (
        <path key={`${x}-${y}-${angle}`} d="M0 0C-9-8-9-20 0-30C9-20 9-8 0 0z" transform={`translate(${x} ${y}) rotate(${angle})`} />
      ))}
    </svg>
  );
}

export function CalendarArt() {
  return (
    <div className="calendar-art" aria-hidden="true">
      <Sprig />
      <svg viewBox="0 0 120 104">
        <rect x="6" y="14" width="108" height="84" rx="14" fill="#fff" stroke="#8b1e3f" strokeWidth="2" />
        <path d="M6 38V28a14 14 0 0 1 14-14h80a14 14 0 0 1 14 14v10z" fill="#e9a9bd" />
        <path d="M32 6v16M60 6v16M88 6v16" stroke="#8b1e3f" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M60 48c7 9 11 14 11 20a11 11 0 0 1-22 0c0-6 4-11 11-20z" fill="#8b1e3f" />
        {[[26, 54], [26, 74], [94, 54], [94, 74]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5" fill="#f7d9e3" />)}
      </svg>
      <Sprig className="sprig-flip" />
    </div>
  );
}

function Book({ x, y, cover, spine }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 45l68 24 72-28v3L68 72 0 48z" fill={spine} stroke={spine} />
      <path d="M68 48l68-26v18L68 66z" fill="#fff" />
      <path d="M68 54l68-26M68 60l68-26" stroke="#f0d3de" fill="none" />
      <path d="M0 24l68 24v22L0 46z" fill={spine} stroke={spine} />
      <path d="M0 24L70 0l70 18-72 30z" fill={cover} stroke={cover} />
    </g>
  );
}

export function Books() {
  return (
    <svg className="books" viewBox="0 0 160 106" aria-hidden="true" strokeLinejoin="round" strokeWidth="3">
      <Book x={4} y={29} cover="#b03058" spine="#8b1e3f" />
      <Book x={14} y={4} cover="#f4abc0" spine="#e07f9b" />
    </svg>
  );
}

export function ChatArt() {
  return (
    <svg className="chat-art" viewBox="0 0 120 104" aria-hidden="true" strokeLinejoin="round" strokeWidth="3">
      <path d="M52 14h42a20 20 0 0 1 20 20v26a20 20 0 0 1-12 18v18L86 80H52a20 20 0 0 1-20-20V34a20 20 0 0 1 20-20z" fill="#f7c6d4" />
      <path d="M26 6h50a20 20 0 0 1 20 20v24a20 20 0 0 1-20 20H40L22 86V69.600A20 20 0 0 1 6 50V26A20 20 0 0 1 26 6z" fill="#fff6f8" stroke="#e07f9b" />
      {[34, 51, 68].map((cx) => <circle key={cx} cx={cx} cy="38" r="4.500" fill="#8b1e3f" />)}
    </svg>
  );
}

/** Soft curves behind every page except the homepage. */
export function PageBackdrop() {
  return (
    <div className="page-backdrop" aria-hidden="true">
      <svg className="auth-curve auth-curve-top" viewBox="0 0 300 210" preserveAspectRatio="none">
        <path d="M0 0h300c-24 62-66 96-124 128C112 163 48 182 0 210z" />
      </svg>
      <svg className="auth-curve auth-curve-bottom" viewBox="0 0 450 270" preserveAspectRatio="none">
        <path d="M450 0c-40 62-92 86-172 106C168 134 62 176 0 270h450z" />
      </svg>
    </div>
  );
}
