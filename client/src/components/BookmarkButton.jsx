import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';

/** Saves or removes an article. The change shows at once and is undone if the server refuses it. */
export default function BookmarkButton({ article, withText = false }) {
  const { withSession } = useAuth();
  const [saved, setSaved] = useState(article.isBookmarked);
  useEffect(() => { setSaved(article.isBookmarked); }, [article.isBookmarked]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function toggle() {
    setPending(true);
    setError('');
    setSaved(!saved);
    try {
      const { data } = await withSession(() => api.post('/bookmarks', { contentId: article._id }));
      setSaved(data.action === 'added');
    } catch (requestError) {
      setSaved(saved);
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button className={`bookmark-button ${withText ? 'btn-secondary' : 'icon-button'}`} type="button" aria-pressed={saved}
        aria-label={withText ? undefined : `Save “${article.title}”`} onClick={toggle} disabled={pending}>
        <Icon name="bookmark" size={withText ? 18 : 20} />{withText && (saved ? 'Saved' : 'Save')}
      </button>
      {error && <small className="bookmark-error" role="alert">{error}</small>}
    </>
  );
}
