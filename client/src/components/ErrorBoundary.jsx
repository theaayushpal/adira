import { Component } from 'react';
import Icon from './Icon.jsx';

/** Shown in place of a page that crashed. */
export function CrashMessage() {
  return (
    <section className="crash">
      <div className="auth-card" role="alert">
        <span className="icon-tile"><Icon name="alert" size={26} /></span>
        <h1>Something went wrong</h1>
        <p className="setup-text">This page couldn’t be shown. What you saved before is safe.</p>
        <div className="form-actions">
          <button className="btn-primary" type="button" onClick={() => window.location.reload()}>Try again</button>
          <a className="btn-secondary" href="/">Go to the home page</a>
        </div>
      </div>
    </section>
  );
}

/** Keeps the rest of the site working when a page crashes. Opening another page (`resetKey`) clears it. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate({ resetKey }) {
    if (this.state.failed && resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? <CrashMessage /> : this.props.children;
  }
}
