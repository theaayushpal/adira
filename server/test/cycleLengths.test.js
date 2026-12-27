import test from 'node:test';
import assert from 'node:assert/strict';
import { countedLengths, summariseLengths } from '../src/utils/cycleLengths.js';

const average = (...lengths) => summariseLengths(lengths).average;

test('newer cycles count more', () => {
  assert.equal(average(28, 28, 28, 28, 35, 35), 32); // a plain average would say 30
  assert.equal(average(null, 28, 28, 28), 28);
  assert.equal(average(), null);
});

test('regular means the longest and shortest are within a week', () => {
  const isRegular = (...lengths) => summariseLengths(lengths).isRegular;
  assert.equal(isRegular(23, 36, 27, 24, 31), false);
  assert.deepEqual([isRegular(27, 34), isRegular(27, 35)], [true, false]);
  assert.deepEqual([isRegular(28), isRegular(null)], [null, null]);
});

test('a single double gap is a forgotten period, repeated ones are real', () => {
  assert.deepEqual(countedLengths([null, 21, 21, 42]), [false, true, true, false]);
  assert.deepEqual(countedLengths([18, 18, 18, 36]), [true, true, true, false]);
  assert.deepEqual(countedLengths([22, 40, 22, 40, 22]), [true, true, true, true, true]);
  assert.deepEqual(countedLengths([28, 56]), [true, false]);
});

test('steady cycles count at any length a person can have', () => {
  assert.equal(average(50, 50), 50);
  assert.equal(average(18, 18, 18), 18);
  assert.equal(average(44, 46, 47), 46);
  assert.equal(average(47, 56, 51), 52); // always long, though not steady
  assert.equal(average(60), null); // one long gap says nothing yet
  assert.equal(average(100, 100, 100), null);
  assert.equal(average(28, 28, 50, 51, 50), 50); // the rhythm changed
});
