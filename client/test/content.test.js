import test from 'node:test';
import assert from 'node:assert/strict';
import { articleMeta, feedPath } from '../src/lib/content.js';

test('article details read naturally', () => {
  assert.equal(articleMeta({ type: 'faq', category: 'mental_health', readTime: 3 }), 'FAQ · Mental health · 3 min read');
  assert.equal(articleMeta({ readTime: 2 }), '2 min read'); // related articles have no type
});

test('only valid filters reach the server', () => {
  const path = (query) => feedPath(new URLSearchParams(query));
  assert.equal(path(''), '/content');
  assert.equal(path('type=faq&category=health&search= a%26b '), '/content?type=faq&category=health&search=a%26b');
  assert.equal(path('type=toString&category=nope&search=%20'), '/content');
});
