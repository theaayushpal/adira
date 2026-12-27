import { Link } from 'react-router';
import BookmarkButton from './BookmarkButton.jsx';
import { articleMeta, reviewNote } from '../lib/content.js';

/** Article cards. Related articles come without a saved state, so they show no bookmark. */
export default function ArticleList({ articles }) {
  return (
    <ul className="article-list">
      {articles.map((article) => (
        <li key={article.slug}>
          <span>{articleMeta(article)}</span>
          <h3><Link to={`/learn/${article.slug}`}>{article.title}</Link></h3>
          <p>{article.summary}</p>
          {article.status !== 'published' && <small>{reviewNote(article)}</small>}
          {article.isBookmarked !== undefined && <BookmarkButton article={article} />}
        </li>
      ))}
    </ul>
  );
}
