import { Link } from 'react-router';
import AuthPanel from '../components/AuthPanel.jsx';

/** Resetting needs an email service on the server. Until then, say so instead of showing a form that does nothing. */
export default function ForgotPasswordPage() {
  return (
    <AuthPanel title="Let’s get you back in" description="It happens to all of us. Here’s what you can do for now."
      showTabs={false} cardTitle="Forgot your password?"
      cardText="Resetting your password by email isn’t available yet. We’re working on it."
      footer={<>New to Adira? <Link to="/register">Create an account</Link></>}>
      <ul className="auth-tips">
        <li>Check whether your browser or password manager has saved it.</li>
        <li>Use the eye button on the log-in page to check what you’re typing.</li>
        <li>Passwords are case-sensitive, so check Caps Lock.</li>
      </ul>
      <Link className="btn-primary auth-submit" to="/login">Back to log in</Link>
    </AuthPanel>
  );
}
