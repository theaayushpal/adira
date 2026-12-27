import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const serverDir = fileURLToPath(new URL('../../', import.meta.url));

test('startup fails clearly when the port is already in use', async (t) => {
  const mongo = await MongoMemoryServer.create();
  t.after(() => mongo.stop());

  const occupied = net.createServer().listen(0);
  await new Promise((resolve) => occupied.once('listening', resolve));
  t.after(() => occupied.close());
  const { port } = occupied.address();

  const child = spawn(process.execPath, ['server.js'], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      MONGO_URI: mongo.getUri(), // set here, so server/.env cannot override it
      DNS_SERVERS: '',
      JWT_SECRET: 'integration-test-secret-only',
      JWT_EXPIRY: '7d',
      CLIENT_ORIGIN: 'http://localhost:5173',
    },
  });
  t.after(() => child.kill());

  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  const exitCode = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve('still running'), 15_000);
    child.once('exit', (code) => { clearTimeout(timer); resolve(code); });
  });

  assert.equal(exitCode, 1, output);
  assert.match(output, new RegExp(`Port ${port} is already in use`));
  assert.doesNotMatch(output, /API running/);
});
