import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import ArticleList from '../components/ArticleList.jsx';
import Icon from '../components/Icon.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { CONTENT_TOPICS, CONTENT_TYPES, feedPath, toArticle } from '../lib/content.js';
import usePages from '../lib/usePages.js';

const sections = [
  { icon: 'drop', topic: 'menstrual_health', text: 'Your cycle, hormones, pain, PMOS (PCOS), endometriosis and when to get help.' },
  { icon: 'book', topic: 'ayurveda', text: 'What the classical texts say, next to what modern research shows.' },
  { icon: 'repeat', topic: 'history_culture', text: 'Stories, festivals and beliefs, and how they changed.' },
  { icon: 'heart', topic: 'wellness', text: 'Food, movement, sleep and feelings.' },
  { icon: 'bookmark', topic: 'reading', text: 'Books, translations, research papers and trusted websites.' },
];

function ComingSoon() {
  return (
    <>
      <FormMessage type="info">Coming soon. We’ll add articles here once an expert has checked them.</FormMessage>
      <section className="auth-card">
        <h2>What you’ll find here</h2>
        <ul className="topic-list">
          {sections.map(({ icon, topic, text }) => (
            <li key={topic}><Icon name={icon} size={24} /><div><h3>{CONTENT_TOPICS[topic]}</h3><p>{text}</p></div></li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The filters live in the page address, so the back button and shared links keep them. */
function Filters({ params, setParams }) {
  const search = params.get('search') ?? '';
  const [text, setText] = useState(search);
  useEffect(() => { setText(search); }, [search]);

  function update(name, value) {
    setParams((current) => {
      if (value) current.set(name, value);
      else current.delete(name);
      return current;
    });
  }
  const saved = Boolean(params.get('saved'));
  const topic = saved ? 'saved' : params.get('category') ?? '';
  const chips = [['', 'All'], ...Object.entries(CONTENT_TOPICS), ['saved', 'Saved']];

  return (
    <div className="learn-filters">
      {!saved && (
        <form role="search" onSubmit={(event) => { event.preventDefault(); update('search', text.trim()); }}>
          <Field id="learn-search" label="Search" type="search" maxLength={100} placeholder="Try “cramps”" value={text}
            onChange={(event) => setText(event.target.value)} />
          <button className="btn-secondary" type="submit">Search</button>
          <Field as="select" id="learn-type" label="Type" value={params.get('type') ?? ''} onChange={(event) => update('type', event.target.value)}>
            <option value="">All</option>
            {Object.entries(CONTENT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Field>
        </form>
      )}
      <div className="choices" role="group" aria-label="Topic">
        {chips.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={topic === value}
            onClick={() => (value === 'saved' ? setParams({ saved: '1' }) : setParams((current) => {
              current.delete('saved');
              if (value) current.set('category', value);
              else current.delete('category');
              return current;
            }))}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function LearnPage() {
  const [params, setParams] = useSearchParams();
  const path = feedPath(params);
  const { items, error, hasMore, reload, loadMore } = usePages(path, 12);
  const saved = path === '/bookmarks';
  const nothingPublished = items?.length === 0 && path === '/content';

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>ADIRA Learn</h1>
        <p>Clear, sourced reading on your cycle, your health and the stories around them.</p>
      </header>
      {nothingPublished && !error ? <ComingSoon /> : (
        <section className="auth-card" aria-label="Articles">
          <Filters params={params} setParams={setParams} />
          {error ? (
            <>
              <FormMessage>{error}</FormMessage>
              <button className="btn-secondary" type="button" onClick={() => reload()}>Try again</button>
            </>
          ) : !items ? <p className="setup-text" role="status">Loading…</p>
            : items.length === 0 ? <p className="setup-text" role="status">{saved ? 'Nothing saved yet. Use the bookmark on any article to keep it here.' : 'No articles match. Try another word or topic.'}</p>
              : <ArticleList key={path} articles={items.map(toArticle)} />}
          {!error && hasMore && <button className="btn-secondary" type="button" onClick={loadMore}>Show more</button>}
        </section>
      )}
    </div>
  );
}
