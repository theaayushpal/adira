/** Mirrors CONTENT_TYPES and CONTENT_CATEGORIES in server/src/config/constants.js. */
export const CONTENT_TYPES = { article: 'Article', myth_vs_reality: 'Myth vs Reality', faq: 'FAQ', tip: 'Tip' };
export const CONTENT_TOPICS = {
  health: 'Health', nutrition: 'Nutrition', mental_health: 'Mental health', hygiene: 'Hygiene', science: 'Science',
};

export const articleMeta = ({ type, category, readTime }) =>
  [CONTENT_TYPES[type], CONTENT_TOPICS[category], readTime && `${readTime} min read`].filter(Boolean).join(' · ');

/** The API path for the filters in the page address. Unknown filter values are ignored. */
export function feedPath(params) {
  const query = new URLSearchParams();
  const search = params.get('search')?.trim().slice(0, 100);
  if (Object.hasOwn(CONTENT_TYPES, params.get('type') ?? '')) query.set('type', params.get('type'));
  if (Object.hasOwn(CONTENT_TOPICS, params.get('category') ?? '')) query.set('category', params.get('category'));
  if (search) query.set('search', search);
  const text = query.toString();
  return text ? `/content?${text}` : '/content';
}
