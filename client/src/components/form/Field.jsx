import Icon from '../Icon.jsx';
import FieldError from './FieldError.jsx';

/**
 * Label, control, help text and error, linked together for screen readers.
 * `as="select"` turns it into a dropdown; `icon` sits at the start of the box
 * and `action` is an optional control at the end.
 */
export default function Field({ id, label, help, error, icon, action, as: Control = 'input', ...controlProps }) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  const boxClass = ['field-box', icon && 'has-icon', action && 'has-action'].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={boxClass}>
        {icon && <span className="field-icon"><Icon name={icon} /></span>}
        <Control id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined} {...controlProps} />
        {action}
        {Control === 'select' && <span className="field-chevron"><Icon name="chevronDown" size={18} /></span>}
      </div>
      {help && <div className="field-help" id={`${id}-help`}>{help}</div>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
