import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import ArticleList from '../components/ArticleList.jsx';
import Icon from '../components/Icon.jsx';
import Field from '../components/form/Field.jsx';
import FormMessage from '../components/form/FormMessage.jsx';
import { CONTENT_TOPICS, CONTENT_TYPES, feedPath } from '../lib/content.js';
import usePages from '../lib/usePages.js';

/** Planned sections, shown until the first article is published. */
const sections = [
  { icon: 'book', title: 'Articles', text: 'Short, clear reads on everyday questions.' },
  { icon: 'repeat', title: 'Your menstrual cycle', text: 'How a cycle works, phase by phase.' },
  { icon: 'drop', title: 'Period and hormonal health', text: 'Periods, hormones and looking after yourself.' },
  { icon: 'heart', title: 'PCOS and endometriosis', text: 'What these conditions are and where to find support.' },
  { icon: 'check', title: 'Doctor-reviewed resources', text: 'Guides checked by a health professional.' },
  { icon: 'bookmark', title: 'Books and trusted links', text: 'Recommended reading outside ADIRA.' },
];

function ComingSoon() {
  return (
    <>
      <FormMessage type="info">Coming soon. We’ll add content here once it has been checked.</FormMessage>
      <section className="auth-card">
        <h2>What you’ll find here</h2>
        <ul className="topic-list">
          {sections.map(({ icon, title, text }) => (
            <li key={title}><Icon name={icon} size={24} /><div><h3>{title}</h3><p>{text}</p></div></li>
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
  const select = (name, label, options) => (
    <Field as="select" id={`learn-${name}`} label={label} value={params.get(name) ?? ''} onChange={(event) => update(name, event.target.value)}>
      <option value="">All</option>
      {Object.entries(options).map(([value, optionLabel]) => <option key={value} value={value}>{optionLabel}</option>)}
    </Field>
  );

  return (
    <form className="learn-filters" role="search" onSubmit={(event) => { event.preventDefault(); update('search', text.trim()); }}>
      <Field id="learn-search" label="Search" type="search" maxLength={100} placeholder="Try “cramps”" value={text}
        onChange={(event) => setText(event.target.value)} />
      <button className="btn-secondary" type="submit">Search</button>
      {select('type', 'Type', CONTENT_TYPES)}
      {select('category', 'Topic', CONTENT_TOPICS)}
    </form>
  );
}

export default function LearnPage() {
  const [params, setParams] = useSearchParams();
  const path = feedPath(params);
  const { items, error, hasMore, reload, loadMore } = usePages(path, 12);
  const nothingPublished = items?.length === 0 && path === '/content';

  return (
    <div className="member-page">
      <header className="page-intro">
        <h1>ADIRA Learn</h1>
        <p>Articles, guides and resources for your menstrual health.</p>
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
            : items.length === 0 ? <p className="setup-text" role="status">No articles match. Try another word or filter.</p>
              : <ArticleList articles={items} />}
          {!error && hasMore && <button className="btn-secondary" type="button" onClick={loadMore}>Show more</button>}
        </section>
      )}
    </div>
  );
}
