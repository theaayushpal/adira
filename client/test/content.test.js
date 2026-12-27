import test from 'node:test';
import assert from 'node:assert/strict';
import { articleHeadings, articleMeta, feedPath, reviewNote, toArticle, updatedNote } from '../src/lib/content.js';

test('article details read naturally', () => {
  assert.equal(articleMeta({ type: 'faq', category: 'wellness', readTime: 3 }), 'FAQ · Wellness · 3 min read');
  assert.equal(articleMeta({ category: 'health', readTime: 2 }), '2 min read'); // unknown topics are left out
});

test('only valid filters reach the server', () => {
  const path = (query) => feedPath(new URLSearchParams(query));
  assert.equal(path(''), '/content');
  assert.equal(path('type=faq&category=ayurveda&search= a%26b '), '/content?type=faq&category=ayurveda&search=a%26b');
  assert.equal(path('type=toString&category=nope&search=%20'), '/content');
  assert.equal(path('saved=1&category=ayurveda'), '/bookmarks');
});

test('an article is only called reviewed when a reviewer and date are named', () => {
  const review = { reviewedBy: 'Dr Test', reviewedOn: '2026-01-02T00:00:00.000Z' };
  assert.equal(reviewNote({ status: 'published', ...review }), 'Reviewed by Dr Test on 2 January 2026');
  assert.equal(reviewNote({ status: 'published' }), 'Not expert-reviewed');
  assert.equal(reviewNote({ status: 'draft' }), 'Draft: still being written');
  for (const article of [{ status: 'review_required', ...review }, {}]) {
    assert.equal(reviewNote(article), 'Draft: waiting for expert review');
  }
  assert.equal(updatedNote({ updatedOn: '2026-12-27T00:00:00.000Z' }), 'Last updated 27 December 2026');
  assert.equal(updatedNote({}), '');
});

test('headings become links, and bookmarks read like articles', () => {
  assert.deepEqual(articleHeadings('Hi\n\n## Is it “normal”?\ntext\n### Small\n## Sources'),
    [{ id: 'is-it-normal', title: 'Is it “normal”?' }, { id: 'sources', title: 'Sources' }]);
  assert.deepEqual(toArticle({ _id: 'b', contentId: { _id: 'a' } }), { _id: 'a', isBookmarked: true });
  assert.deepEqual(toArticle({ _id: 'a' }), { _id: 'a' });
});
