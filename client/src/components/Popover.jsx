import { useRef, useState } from 'react';
import useDismiss from '../lib/useDismiss.js';

/** A button that opens a small panel. Choosing a link inside closes it. */
export default function Popover({ label, trigger, className = '', children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const buttonRef = useRef(null);
  useDismiss(open, setOpen, ref, buttonRef);
  return (
    <div className={`popover ${className}`.trim()} ref={ref}>
      <button className="popover-button" type="button" ref={buttonRef} aria-label={label} aria-expanded={open}
        onClick={() => setOpen((current) => !current)}>{trigger}</button>
      {open && (
        <div className="popover-panel" onClick={(event) => { if (event.target.closest('a')) setOpen(false); }}>{children}</div>
      )}
    </div>
  );
}
