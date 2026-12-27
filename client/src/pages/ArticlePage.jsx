import { useCallback, useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import { Link, useParams } from 'react-router';
import ArticleList from '../components/ArticleList.jsx';
import BookmarkButton from '../components/BookmarkButton.jsx';
import Icon from '../components/Icon.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { articleHeadings, articleMeta, headingId, reviewNote, updatedNote } from '../lib/content.js';

const markdownParts = {
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  h2: ({ children }) => <h2 id={headingId(String(children))}>{children}</h2>,
};

function ArticleActions({ article }) {
  const { withSession } = useAuth();
  const [helpful, setHelpful] = useState(article.hasVotedHelpful);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);

  async function vote() {
    setPending(true);
    setMessage(null);
    try {
      const { data } = await withSession(() => api.post(`/content/${article.slug}/helpful`));
      setHelpful(data.action === 'added');
    } catch (error) {
      setMessage({ text: error.message });
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage({ type: 'success', text: 'Link copied.' });
    } catch {
      setMessage({ text: 'Could not copy the link. Copy it from the address bar instead.' });
    }
  }

  return (
    <div className="article-actions">
      <p>Was this helpful?</p>
      <button className="btn-secondary" type="button" aria-pressed={helpful} onClick={vote} disabled={pending}>
        {helpful && <Icon name="check" size={18} />}Yes, it helped
      </button>
      <BookmarkButton article={article} withText />
      <button className="btn-secondary" type="button" onClick={copyLink}>Copy link</button>
      <FormMessage type={message?.type}>{message?.text}</FormMessage>
    </div>
  );
}

function Contents({ body }) {
  const headings = articleHeadings(body);
  if (headings.length < 5) return null;
  return (
    <details className="article-contents">
      <summary>On this page<Icon name="chevronDown" size={18} /></summary>
      <nav aria-label="On this page">
        <ul>{headings.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ul>
      </nav>
    </details>
  );
}

function Article({ slug }) {
  const { withSession } = useAuth();
  const [article, setArticle] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async (signal) => {
    setError(null);
    try {
      const { data } = await withSession(() => api.get(`/content/${encodeURIComponent(slug)}`, { signal }));
      setArticle(data.article);
      document.title = `${data.article.title} · ADIRA`;
    } catch (requestError) {
      if (requestError.name !== 'AbortError') setError(requestError);
    }
  }, [slug, withSession]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (error) {
    const missing = [400, 404].includes(error.status);
    return (
      <div className="auth-card">
        <h1>{missing ? 'We couldn’t find this article' : 'This article didn’t load'}</h1>
        <p className="setup-text">{missing ? 'It may have been moved or removed.' : error.message}</p>
        {!missing && <button className="btn-primary" type="button" onClick={() => load()}>Try again</button>}
      </div>
    );
  }
  if (!article) return <p className="setup-text" role="status">Loading…</p>;

  return (
    <>
      <article className="auth-card article">
        <p className="article-meta">{articleMeta(article)}</p>
        <h1>{article.title}</h1>
        <p className="article-summary">{article.summary}</p>
        <p className="article-dates">{[updatedNote(article), article.reviewedBy && reviewNote(article)].filter(Boolean).join(' · ')}</p>
        {!article.reviewedBy && (
          <FormMessage type="info">{reviewNote(article)}. Written with AI help from the sources below. For general reading, not medical advice.</FormMessage>
        )}
        <Contents body={article.body} />
        <Markdown components={markdownParts}>{article.body}</Markdown>
        <p className="field-help">This article is for learning only. It can’t replace advice from a health professional.</p>
        <ArticleActions article={article} />
      </article>
      {article.relatedArticles.length > 0 && (
        <section className="auth-card">
          <h2>Related articles</h2>
          <ArticleList articles={article.relatedArticles} />
        </section>
      )}
    </>
  );
}

export default function ArticlePage() {
  const { slug } = useParams();
  return (
    <div className="member-page">
      <Link className="auth-inline-link" to="/learn">← ADIRA Learn</Link>
      <Article key={slug} slug={slug} />
    </div>
  );
}
