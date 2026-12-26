import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { user, status, sessionError, restoreSession } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <div className="auth-status" role="status">Checking your ADIRA session…</div>;
  }
  if (status === 'error') {
    return (
      <div className="auth-status" role="alert">
        <p>{sessionError}</p>
        <button className="btn-primary" type="button" onClick={() => restoreSession().catch(() => {})}>Try again</button>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}
