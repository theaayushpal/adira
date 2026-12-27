/** Mirrors CONTENT_TYPES and CONTENT_CATEGORIES in server/src/config/constants.js. */
export const CONTENT_TYPES = { article: 'Article', myth_vs_reality: 'Myth vs Reality', faq: 'FAQ', tip: 'Tip' };
export const CONTENT_TOPICS = {
  menstrual_health: 'Menstrual health', ayurveda: 'Ayurveda', history_culture: 'History and culture', wellness: 'Wellness', reading: 'Books and reading',
};

export const articleMeta = ({ type, category, readTime }) =>
  [CONTENT_TYPES[type], CONTENT_TOPICS[category], readTime && `${readTime} min read`].filter(Boolean).join(' · ');

/** The API path for the filters in the page address. Unknown filter values are ignored. */
export function feedPath(params) {
  if (params.get('saved')) return '/bookmarks';
  const query = new URLSearchParams();
  const search = params.get('search')?.trim().slice(0, 100);
  if (Object.hasOwn(CONTENT_TYPES, params.get('type') ?? '')) query.set('type', params.get('type'));
  if (Object.hasOwn(CONTENT_TOPICS, params.get('category') ?? '')) query.set('category', params.get('category'));
  if (search) query.set('search', search);
  const text = query.toString();
  return text ? `/content?${text}` : '/content';
}

/** Bookmarks arrive with the article inside contentId; the feed sends the article itself. */
export const toArticle = (item) => (item.contentId ? { ...item.contentId, isBookmarked: true } : item);

export const headingId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Section headings of an article, for the "On this page" list. */
export const articleHeadings = (body) =>
  [...body.matchAll(/^## (.+)$/gm)].map(([, title]) => ({ id: headingId(title), title: title.trim() }));

const formatDate = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** What members see about checking. Never says "reviewed" without a named reviewer. */
export function reviewNote({ status, reviewedBy, reviewedOn }) {
  if (['reviewed', 'published'].includes(status) && reviewedBy && reviewedOn) return `Reviewed by ${reviewedBy} on ${formatDate(reviewedOn)}`;
  if (status === 'published') return 'Not expert-reviewed';
  return status === 'draft' ? 'Draft: still being written' : 'Draft: waiting for expert review';
}

export const updatedNote = ({ updatedOn, publishedAt }) => {
  const date = updatedOn ?? publishedAt;
  return date ? `Last updated ${formatDate(date)}` : '';
};
