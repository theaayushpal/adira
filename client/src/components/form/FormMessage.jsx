import Icon from '../Icon.jsx';

const icons = { error: 'alert', success: 'check', info: 'info' };

export default function FormMessage({ type = 'error', children }) {
  if (!children) return null;
  return (
    <div className={`auth-message auth-message-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon name={icons[type]} /><span>{children}</span>
    </div>
  );
}
