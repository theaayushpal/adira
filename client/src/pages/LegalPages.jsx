import { Link } from 'react-router';

const UPDATED = '28 December 2026';
const CONTACT = 'https://github.com/theaayushpal';

const External = ({ href, children }) => <a className="auth-inline-link" href={href} target="_blank" rel="noreferrer">{children}</a>;

function LegalPage({ title, children }) {
  return (
    <article className="legal auth-card">
      <h1>{title}</h1>
      <p>Last updated: {UPDATED}</p>
      {children}
      <h2>Contact</h2>
      <p>ADIRA is a personal student project. You can reach its maker through <External href={CONTACT}>GitHub</External>. GitHub is public, so please don’t post health details there.</p>
    </article>
  );
}

export function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>By using ADIRA you agree to these terms.</p>
      <h2>Who can use ADIRA</h2>
      <p>You must be 13 or older. If you’re under 18, please ask a parent or guardian before you sign up.</p>
      <h2>Not medical advice</h2>
      <p>Predictions, articles and Ask ADIRA’s answers are general information and estimates. They can be wrong. They are not medical advice, a diagnosis or a method of contraception. The articles have not been reviewed by a health professional. Speak to a health professional about any concerns, and call your local emergency number in an emergency.</p>
      <h2>Your account</h2>
      <ul>
        <li>Use your own email address and keep your password private.</li>
        <li>Only add information about yourself.</li>
        <li>Don’t try to break ADIRA, get into other people’s accounts or overload it.</li>
      </ul>
      <p>Accounts that break these rules may be removed.</p>
      <h2>A free project</h2>
      <p>ADIRA is free and comes as it is. It may be slow, change or stop at any time, and saved information could be lost, so keep your own copy of anything important.</p>
      <h2>Leaving</h2>
      <p>You can delete your account at any time in <Link className="auth-inline-link" to="/profile">Settings</Link>.</p>
      <h2>Changes</h2>
      <p>If these terms change, the new version and its date will appear on this page.</p>
    </LegalPage>
  );
}

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>ADIRA has no ads and does not sell your information.</p>
      <h2>What ADIRA stores, and why</h2>
      <ul>
        <li><strong>Your name and email address,</strong> to run your account. If you use a password, only a scrambled (hashed) version is stored.</li>
        <li><strong>Your name, email address, profile picture and account number from Google,</strong> if you sign in with Google.</li>
        <li><strong>Health details you choose to add,</strong> such as cycle dates, symptoms, mood and notes, to show your calendar, estimates and patterns.</li>
        <li><strong>Your settings, saved articles and “helpful” votes.</strong></li>
        <li><strong>Basic visit records,</strong> such as internet address, browser and page opened, to keep the site working and stop misuse.</li>
      </ul>
      <p>Adding health details is your choice. By adding them, you agree to ADIRA storing them for the reasons above. You can change or delete them at any time.</p>
      <h2>Services ADIRA uses</h2>
      <ul>
        <li><strong>MongoDB Atlas</strong> stores the information above.</li>
        <li><strong>Vercel</strong> shows the website, and <strong>Render</strong> runs the server behind it. Both handle visit records.</li>
        <li><strong>Google</strong> handles Google sign-in and supplies the site’s font, so it receives your internet address.</li>
        <li><strong>Groq</strong> writes Ask ADIRA’s answers.</li>
      </ul>
      <p>These companies may keep information in other countries and follow their own privacy policies. The person who runs ADIRA can also reach the database to look after it.</p>
      <h2>Ask ADIRA</h2>
      <p>The questions you type are sent to Groq to write the answer. Your account details and health logs are not sent, and ADIRA does not save the chat. Please don’t type personal details.</p>
      <h2>Cookies</h2>
      <p>ADIRA only uses cookies it needs: to keep you signed in and to protect your account. There are no advertising or tracking cookies.</p>
      <h2>How long it is kept</h2>
      <p>Your information stays until you delete it. Demo accounts are temporary: once they are 24 hours old, they are deleted the next time someone opens a demo.</p>
      <h2>Your choices</h2>
      <ul>
        <li>See and correct your information in ADIRA at any time.</li>
        <li>Delete your account in <Link className="auth-inline-link" to="/profile">Settings</Link>. This removes your account and everything you logged from ADIRA’s database straight away. Visit records at Vercel and Render are removed on their own schedules.</li>
      </ul>
      <h2>Young people</h2>
      <p>ADIRA is not for children under 13. If you’re under 18, please ask a parent or guardian before you add health details.</p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version and its date will appear on this page.</p>
    </LegalPage>
  );
}
