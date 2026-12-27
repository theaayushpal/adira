import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <section className="auth-status dashboard-shell">
      <p className="auth-eyebrow">YOUR ADIRA SPACE</p>
      <h1>Welcome{user?.name ? `, ${user.name}` : ''}.</h1>
      <p>Your session is active. Your ADIRA account is ready.</p>
    </section>
  );
}
