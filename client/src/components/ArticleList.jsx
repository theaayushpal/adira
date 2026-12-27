import { Link } from 'react-router';
import { articleMeta } from '../lib/content.js';

export default function ArticleList({ articles }) {
  return (
    <ul className="article-list">
      {articles.map((article) => (
        <li key={article.slug}>
          <span>{articleMeta(article)}</span>
          <h3><Link to={`/learn/${article.slug}`}>{article.title}</Link></h3>
          <p>{article.summary}</p>
        </li>
      ))}
    </ul>
  );
}
