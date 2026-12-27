import FieldError from './FieldError.jsx';

export default function CheckboxField({ id, label, error, className = '', ...inputProps }) {
  return (
    <div className={`check ${className}`.trim()}>
      <label className="check-field" htmlFor={id}>
        <input id={id} type="checkbox" aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined} {...inputProps} />
        <span>{label}</span>
      </label>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
