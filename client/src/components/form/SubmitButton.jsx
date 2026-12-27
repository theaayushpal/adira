export default function SubmitButton({ pending = false, pendingLabel, className = '', children, ...props }) {
  return (
    <button className={`btn-primary ${className}`.trim()} type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </button>
  );
}
