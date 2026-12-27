/** An on/off switch with a title and a short explanation. */
export default function ToggleField({ id, label, help, ...inputProps }) {
  return (
    <div className="toggle-field">
      <div>
        <label htmlFor={id}>{label}</label>
        <p className="field-help" id={`${id}-help`}>{help}</p>
      </div>
      <input id={id} type="checkbox" role="switch" className="toggle" aria-describedby={`${id}-help`} {...inputProps} />
    </div>
  );
}
