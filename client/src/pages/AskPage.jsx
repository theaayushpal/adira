import AiBadge from '../components/AiBadge.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import FormMessage from '../components/form/FormMessage.jsx';

const examples = [
  'What happens in each phase of my cycle?',
  'How is a cycle length counted?',
  'What should I ask my doctor about painful periods?',
];

/** Layout only: the assistant is not connected yet, so nothing can be typed or sent. */
export default function AskPage() {
  return (
    <div className="member-page">
      <header className="page-intro">
        <h1 className="title-badge">Ask ADIRA <AiBadge /></h1>
        <p>An AI assistant for questions about periods and women’s wellness.</p>
      </header>
      <FormMessage type="info">Coming soon. The assistant isn’t connected yet, so you can’t send a question.</FormMessage>
      <section className="auth-card">
        <SectionHeading icon="sparkle" title="What would you like to know?">Here are some questions you’ll be able to ask.</SectionHeading>
        <ul className="ask-examples">{examples.map((question) => <li key={question}>{question}</li>)}</ul>
        <div className="ask-box">
          <input type="text" aria-label="Your question" placeholder="Type your question…" disabled />
          <button className="btn-primary" type="button" disabled>Ask</button>
        </div>
        <p className="field-help">Ask ADIRA is for learning only. It can’t diagnose you or replace a health professional. If you need urgent help, contact your local emergency services.</p>
      </section>
    </div>
  );
}
