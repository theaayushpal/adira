export default function CheckboxField({ id, label, error, ...inputProps }) {
  return (
    <>
      <label className="check-field" htmlFor={id}>
        <input id={id} type="checkbox" aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined} {...inputProps} />
        <span>{label}</span>
      </label>
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </>
  );
}
