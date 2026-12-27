import { useRef } from 'react';
import FieldError from './FieldError.jsx';

/** Tappable choices. Radios share `name`; with type="checkbox" each option's value is its own field name.
 * With `clearable`, choosing the selected radio again leaves the question unanswered. */
export default function ChoiceField({ id, legend, help, name, options, selected, type = 'radio', clearable, error }) {
  const current = useRef(String(selected ?? ''));
  function clearOnRepeat({ currentTarget: input }) {
    if (input.value === current.current) input.checked = false;
    current.current = input.checked ? input.value : '';
  }
  const isOn = (value) => (type === 'radio' ? String(selected ?? '') === value : selected.includes(value));
  return (
    <fieldset className="choice-field" aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}>
      <legend>{legend}</legend>
      <div className="choices">
        {options.map(({ value, label }) => (
          <label key={value}>
            <input type={type} name={type === 'radio' ? name : value} value={type === 'radio' ? value : 'yes'}
              defaultChecked={isOn(value)} onClick={clearable ? clearOnRepeat : undefined} aria-invalid={error ? true : undefined} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {help && <p className="field-help" id={`${id}-help`}>{help}</p>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
