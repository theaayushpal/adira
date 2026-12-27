import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import * as server from '../../server/src/config/constants.js';
import { BACKGROUNDS, MASCOTS, mascotImage, mascotOf } from '../src/lib/mascots.js';

test('the site and the server know the same mascots, and each has an image', () => {
  assert.deepEqual(MASCOTS.map(({ name }) => name), server.MASCOTS);
  assert.deepEqual(BACKGROUNDS.map(({ value }) => value), server.MASCOT_BACKGROUNDS);
  for (const { name } of MASCOTS) assert.ok(existsSync(new URL(`../public${mascotImage(name)}`, import.meta.url)), name);
});

test('a user without a mascot gets the default one', () => {
  assert.deepEqual(mascotOf({}), { name: 'cat-headphones', background: 'sky' });
  const mascot = { name: 'cat-reader', background: 'blush' };
  assert.deepEqual(mascotOf({ mascot }), mascot);
});
