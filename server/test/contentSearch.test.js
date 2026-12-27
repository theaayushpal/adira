import assert from 'node:assert/strict';
import test from 'node:test';
import { rankArticles, searchFilter } from '../src/utils/contentSearch.js';

const article = (title, tags = [], body = '') => ({ title, tags, summary: '', body });
/** Does what the database does with the filter, then ranks the result. */
const search = (articles, text) => rankArticles(articles.filter((item) => searchFilter(text).$and
  .every(({ $or }) => $or.some((rule) => Object.entries(rule)
    .some(([field, { $regex }]) => [item[field]].flat().some((value) => new RegExp($regex, 'i').test(value)))))), text).map(({ title }) => title);

const articles = [
  article('Hormones', ['cycle'], 'Periods can come later. Some pain is common.'),
  article('PCOS basics', ['pcos', 'irregular'], 'Cramps can happen in a period.'),
  article('Cramps: what helps', ['pain', 'periods'], 'Rest **well**.'),
];

test('everyday words find the right articles, best match first', () => {
  assert.deepEqual(search(articles, 'PCOD'), ['PCOS basics']);
  assert.deepEqual(search(articles, 'period pain'), ['Cramps: what helps', 'Hormones', 'PCOS basics']); // passing mentions last
  assert.deepEqual(search(articles, 'why is my period late'), ['PCOS basics']); // "later" is another word
  assert.equal(search([...articles, article('Period pain 2'), article('Period pain 3')], 'period pain').length, 3); // enough good ones
});

test('a word that is only in the text still finds the article, and symbols are plain text', () => {
  assert.deepEqual(search(articles, 'rest'), ['Cramps: what helps']);
  assert.deepEqual(search(articles, '.* ('), []);
  assert.deepEqual(search(articles, 'the'), []);
});
