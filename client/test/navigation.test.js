import assert from 'node:assert/strict';
import test from 'node:test';
import { returnPath } from '../src/lib/authPaths.js';
import { pageTitle } from '../src/lib/pageTitles.js';

test('sign-in returns to the full address, including a search', () => {
  assert.equal(returnPath({ from: { pathname: '/learn', search: '?search=cramps', hash: '' } }), '/learn?search=cramps');
  assert.equal(returnPath(null), '/dashboard');
  assert.equal(returnPath({ from: { pathname: 'https://example.com' } }), '/dashboard');
});

test('every page names itself in the browser tab', () => {
  assert.equal(pageTitle('/period'), 'Cycle Tracker · ADIRA');
  assert.equal(pageTitle('/learn/some-article'), 'Learn · ADIRA');
  assert.equal(pageTitle('/'), 'ADIRA — Know Your Rhythm');
});
