import test from 'node:test';
import assert from 'node:assert/strict';
import shutdownServer from '../src/utils/shutdownServer.js';

test('HTTP closes before the database connection', async () => {
  const events = [];
  const logger = { info: (message) => events.push(message) };
  const server = {
    close(callback) {
      events.push('server.close');
      callback();
    },
  };

  await shutdownServer({
    server,
    closeDatabase: async () => events.push('database.close'),
    logger,
    signal: 'SIGTERM',
  });

  assert.ok(events.indexOf('server.close') < events.indexOf('database.close'));
  assert.ok(events.includes('MongoDB connection closed'));
});

test('database shutdown errors are propagated', async () => {
  const expected = new Error('close failed');
  const server = { close: (callback) => callback() };
  const logger = { info() {} };

  await assert.rejects(
    shutdownServer({
      server,
      closeDatabase: async () => { throw expected; },
      logger,
      signal: 'SIGINT',
    }),
    expected
  );
});
