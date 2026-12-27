import FormMessage from '../components/form/FormMessage.jsx';

function LegalPage({ title, children }) {
  return (
    <article className="legal auth-card">
      <h1>{title}</h1>
      <FormMessage type="info">Draft. This page is a placeholder and must be replaced with reviewed text before ADIRA launches.</FormMessage>
      {children}
    </article>
  );
}

export function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <h2>Who can use ADIRA</h2>
      <p>You must be 13 or older.</p>
      <h2>Not medical advice</h2>
      <p>Predictions are estimates. They are not medical advice, a diagnosis or a method of contraception. Speak to a health professional about any concerns.</p>
      <h2>Still to be written</h2>
      <p>Account rules, liability, ending an account, governing law and contact details.</p>
    </LegalPage>
  );
}

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <h2>What ADIRA stores</h2>
      <ul>
        <li>Your name and email address, and a scrambled (hashed) version of your password.</li>
        <li>Your name, email address and profile picture from Google, if you sign in with Google.</li>
        <li>Health details you choose to add, such as cycle dates, symptoms and mood.</li>
      </ul>
      <h2>Ask ADIRA</h2>
      <p>When you use Ask ADIRA, the questions you type are sent to Groq, an outside AI service, to write the answer. Your account details and health logs are not sent, and ADIRA does not save the chat. Please do not type personal details.</p>
      <h2>Cookies</h2>
      <p>ADIRA uses cookies to keep you signed in and to protect your account.</p>
      <h2>Still to be written</h2>
      <p>Why each item is collected, consent for health information, sharing, service providers, how long data is kept, your rights, deletion and contact details.</p>
    </LegalPage>
  );
}
