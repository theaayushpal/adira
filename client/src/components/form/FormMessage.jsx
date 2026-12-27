export default function FormMessage({ type = 'error', children }) {
  if (!children) return null;
  return (
    <p className={`auth-message auth-message-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p>
  );
}
