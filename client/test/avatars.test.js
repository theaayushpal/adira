import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import * as server from '../../server/src/config/constants.js';
import { AVATARS, avatarOf } from '../src/lib/avatars.js';

test('the site and the server know the same 25 avatars, and each has its own image', () => {
  const ids = AVATARS.map(({ id }) => id);
  assert.equal(new Set(ids).size, 25);
  assert.deepEqual(ids, server.AVATAR_IDS);
  const images = readdirSync(new URL('../public/assets/avatars/', import.meta.url));
  assert.deepEqual(images.sort(), ids.map((id) => `${id}.webp`).sort());
});

test('a user without a chosen avatar gets the default one', () => {
  assert.equal(avatarOf({}), 'high-bun');
  assert.equal(avatarOf({ avatarId: 'reader' }), 'reader');
});
