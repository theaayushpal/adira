import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { Link } from 'react-router';
import AiBadge from '../components/AiBadge.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';

const QUESTION_MAX = 300;
const examples = [
  'What happens in each phase of my cycle?',
  'How is a cycle length counted?',
  'What should I ask my doctor about painful periods?',
];
/** Text only: an answer can never add links or pictures of its own. */
const answerParts = ['p', 'ul', 'ol', 'li', 'strong', 'em'];

function Answer({ answer, urgent, sources }) {
  return (
    <div className="ask-answer">
      {urgent && <FormMessage>If this is happening now, contact your local emergency services or a doctor straight away.</FormMessage>}
      <Markdown allowedElements={answerParts} unwrapDisallowed>{answer}</Markdown>
      {sources.length > 0 && (
        <p className="ask-sources">
          <span>Read more:</span>
          {sources.map(({ slug, title }) => <Link key={slug} to={`/learn/${slug}`}>{title}</Link>)}
        </p>
      )}
    </div>
  );
}

/** The chat lives only in this page: leaving or clearing it removes it. */
export default function AskPage() {
  const { withSession } = useAuth();
  const [turns, setTurns] = useState([]);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const request = useRef(null);
  const input = useRef(null);
  const latest = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (pending || turns.length > 0) latest.current?.scrollIntoView({ block: 'nearest' });
  }, [pending, turns]);

  async function ask(text) {
    const asked = text.trim();
    if (pending) return;
    input.current?.focus({ preventScroll: true });
    if (asked.length < 2) { setError('Type a question first.'); return; }
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setPending(asked);
    setQuestion('');
    try {
      const previous = turns.slice(-2).map((turn) => turn.question);
      const { data } = await withSession(() => api.post('/ask', { question: asked, previous }, { signal: controller.signal }));
      if (!controller.signal.aborted) setTurns((current) => [...current, { question: asked, ...data }]);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setError(requestError.message);
      setQuestion((typed) => typed || asked); // so it can be sent again
    }
    if (!controller.signal.aborted) setPending(null);
  }

  function clearChat() {
    setTurns([]);
    setError(null);
    input.current?.focus();
  }

  const started = pending || turns.length > 0;
  return (
    <div className="member-page">
      <header className="page-intro">
        <h1 className="title-badge">Ask ADIRA <AiBadge /></h1>
        <p>An AI assistant for questions about periods and women’s wellness.</p>
      </header>
      <section className="auth-card">
        {!started && (
          <>
            <SectionHeading icon="sparkle" title="What would you like to know?">Type a question, or tap one of these.</SectionHeading>
            <ul className="ask-examples">
              {examples.map((example) => <li key={example}><button type="button" onClick={() => ask(example)}>{example}</button></li>)}
            </ul>
          </>
        )}
        <div className="ask-chat" role="log" aria-label="Your chat">
          {turns.map((turn, index) => (
            <div className="ask-turn" key={index} ref={!pending && index === turns.length - 1 ? latest : undefined}>
              <p className="ask-question">{turn.question}</p>
              <Answer {...turn} />
            </div>
          ))}
          {pending && (
            <div className="ask-turn" ref={latest}>
              <p className="ask-question">{pending}</p>
              <p className="ask-answer ask-waiting">Thinking…</p>
            </div>
          )}
        </div>
        <FormMessage>{error}</FormMessage>
        <form className="ask-box" onSubmit={(event) => { event.preventDefault(); ask(question); }}>
          <input ref={input} type="text" aria-label="Your question" placeholder="Type your question…" autoComplete="off"
            maxLength={QUESTION_MAX} value={question} onChange={(event) => setQuestion(event.target.value)} />
          <button className="btn-primary" type="submit" disabled={Boolean(pending)}>Ask</button>
        </form>
        {turns.length > 0 && !pending && <button className="link-button" type="button" onClick={clearChat}>Clear chat</button>}
        <p className="field-help">Your questions go to an outside AI service (Groq), without your account details or health logs. Please don’t type your name or other personal details. ADIRA doesn’t save this chat.</p>
        <p className="field-help">AI can make mistakes. Ask ADIRA is for learning only. It can’t diagnose you or replace a health professional. If you need urgent help, contact your local emergency services.</p>
      </section>
    </div>
  );
}
