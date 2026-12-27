import { useRef } from 'react';
import Icon from '../Icon.jsx';
import Field from './Field.jsx';

/** A number box with up and down buttons. Keyboard users have the arrow keys, so Tab skips the buttons. */
export default function NumberField({ label, disabled, ...props }) {
  const buttonsRef = useRef(null);

  function step(direction) {
    const input = buttonsRef.current.parentElement.querySelector('input');
    if (direction > 0) input.stepUp();
    else input.stepDown();
    input.dispatchEvent(new Event('input', { bubbles: true })); // lets React see the new value
  }

  const buttons = (
    <span className="field-steps" ref={buttonsRef}>
      <button type="button" tabIndex={-1} disabled={disabled} aria-label={`Increase ${label.toLowerCase()}`} onClick={() => step(1)}>
        <Icon name="chevronUp" size={16} />
      </button>
      <button type="button" tabIndex={-1} disabled={disabled} aria-label={`Decrease ${label.toLowerCase()}`} onClick={() => step(-1)}>
        <Icon name="chevronDown" size={16} />
      </button>
    </span>
  );
  return <Field label={label} type="number" inputMode="numeric" disabled={disabled} action={buttons} {...props} />;
}
