import { Link } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';

/** Resetting needs an email service on the server. Until then, say so instead of showing a form that does nothing. */
export default function ForgotPasswordPage() {
  return (
    <AuthPanel title="Forgot your password?" showTabs={false}
      footer={<>New to Adira? <Link to="/register">Create an account</Link></>}>
      <p className="auth-card-text">Resetting your password by email isn’t available yet. For now, try these:</p>
      <ul className="auth-tips">
        <li>Check whether your browser or password manager has saved it.</li>
        <li>Use the eye button on the log-in page to check what you’re typing.</li>
        <li>Passwords are case-sensitive, so check Caps Lock.</li>
      </ul>
      <Link className="btn-primary auth-submit" to="/login">Back to log in</Link>
    </AuthPanel>
  );
}
