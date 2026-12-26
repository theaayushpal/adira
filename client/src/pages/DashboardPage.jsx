import { useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <section className="auth-status dashboard-shell">
      {location.state?.notice && <p className="auth-message auth-message-success" role="status">{location.state.notice}</p>}
      <p className="auth-eyebrow">YOUR ADIRA SPACE</p>
      <h1>Welcome{user?.name ? `, ${user.name}` : ''}.</h1>
      <p>Your session is active. Your ADIRA account is ready.</p>
    </section>
  );
}
