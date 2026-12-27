/**
 * contentSearch.js
 * Lets members search ADIRA Learn in everyday words. Matches in the title, tags and summary
 * come before matches in the text.
 */

/** Different words for the same thing. */
const SAME = [
  ['pcod', 'pcos', 'pmos'],
  ['pain', 'painful', 'cramp', 'cramping', 'ache'],
  ['late', 'delayed', 'missed', 'skipped', 'irregular'],
  ['pregnant', 'pregnancy'],
  ['anemia', 'anemic', 'anaemia', 'anaemic'],
  ['tired', 'tiredness', 'fatigue'],
  ['depression', 'depressed', 'low mood'],
  ['pad', 'napkin'],
  ['pimple', 'acne'],
  ['food', 'diet', 'nutrition'],
];

/** Words that say nothing about the topic, as in "why is my period late". */
const FILLER = new Set('a an the and or of in on at to for with is are am was be do does can i me my your you it why what when how during after before'.split(' '));

const WORDS_MAX = 8;
const ENOUGH = 3; // with this many good matches, passing mentions are left out
const WEIGHTS = { title: 10, tags: 6, summary: 4, body: 1 };

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const singular = (word) => (word.length > 4 && /[^s]s$/.test(word) ? word.slice(0, -1) : word);

/** One pattern for each word of the search. Symbols are matched as plain text. */
const wordPatterns = (search) => {
  const typed = search.toLowerCase().split(/\s+/).filter(Boolean);
  const useful = typed.filter((word) => !FILLER.has(word));
  return (useful.length > 0 ? useful : typed).slice(0, WORDS_MAX).map((entry) => {
    const word = singular(entry);
    const same = SAME.find((group) => group.includes(word));
    // A listed word matches whole; any other word also finds longer ones, such as "sex" and "sexual"
    return `(?<![a-z0-9])${same ? `(?:${same.join('|')})s?(?![a-z0-9])` : escape(word)}`;
  });
};

/** The database filter for articles that contain every word, or any of them. */
export const searchFilter = (search, any = false) => ({
  [any ? '$or' : '$and']: wordPatterns(search).map((pattern) => ({
    $or: Object.keys(WEIGHTS).map((field) => ({ [field]: { $regex: pattern, $options: 'i' } })),
  })),
});

/** Puts the best matches first, and articles that only mention a word in passing last. */
export function rankArticles(articles, search) {
  const patterns = wordPatterns(search).map((pattern) => new RegExp(pattern, 'i'));
  const ranked = articles.map((article) => {
    const scores = patterns.map((pattern) => Object.entries(WEIGHTS)
      .reduce((sum, [field, weight]) => sum + (pattern.test([article[field]].flat().join(' ')) ? weight : 0), 0));
    return { article, score: scores.reduce((sum, score) => sum + score, 0), strong: scores.every((score) => score > WEIGHTS.body) };
  }).sort((a, b) => b.score - a.score);
  const strong = ranked.filter((entry) => entry.strong);
  const passing = ranked.filter((entry) => !entry.strong);
  return (strong.length >= ENOUGH ? strong : [...strong, ...passing]).map(({ article }) => article);
}
