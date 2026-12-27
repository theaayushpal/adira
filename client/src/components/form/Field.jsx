import Icon from '../Icon.jsx';

/**
 * Label, input, help text and error, linked together for screen readers.
 * With an `icon`, the label sits inside the box and moves up once the field is in use.
 * `action` is an optional control at the end of an icon field.
 */
export default function Field({ id, label, help, error, icon, action, ...inputProps }) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  const input = (
    <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined}
      {...(icon ? { placeholder: ' ' } : {})} {...inputProps} />
  );
  const messages = (
    <>
      {help && <div className="auth-field-help" id={`${id}-help`}>{help}</div>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </>
  );

  if (!icon) return <><label htmlFor={id}>{label}</label>{input}{messages}</>;
  return (
    <div className="icon-field">
      <div className="icon-field-box">
        <span className="icon-field-icon"><Icon name={icon} /></span>
        {input}
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      {messages}
    </div>
  );
}
