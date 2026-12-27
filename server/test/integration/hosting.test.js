import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import serveWebsite from '../../src/middlewares/website.js';
import { startTestApp } from '../../test-support/testApp.js';

let app;
let site;
let folder;
before(async () => {
  app = await startTestApp();
  const { default: api } = await import('../../src/app.js');
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'adira-site-'));
  await fs.writeFile(path.join(folder, 'index.html'), '<title>ADIRA</title>');
  await fs.writeFile(path.join(folder, 'app.js'), 'ok');
  site = express().use(serveWebsite(folder)).use(api).listen(0, '127.0.0.1');
  await new Promise((resolve) => site.once('listening', resolve));
});
after(async () => {
  site?.close();
  await fs.rm(folder, { recursive: true, force: true });
  await app?.stop();
});

test('one address serves the website and the API', async () => {
  const get = async (address) => {
    const response = await fetch(`http://127.0.0.1:${site.address().port}${address}`);
    return [response.status, (await response.text()).slice(0, 20)];
  };
  assert.deepEqual(await get('/'), [200, '<title>ADIRA</title>']);
  assert.deepEqual(await get('/dashboard'), [200, '<title>ADIRA</title>']); // refreshing a page works
  assert.deepEqual(await get('/app.js'), [200, 'ok']);
  assert.equal((await get('/missing.js'))[0], 404);
  assert.equal((await get('/api/v1/nothing'))[0], 404);
  assert.equal((await get('/api/v1/cycles'))[0], 401);
  assert.throws(() => serveWebsite(path.join(folder, 'none')), /not built/);
});

test('the health check notices a lost database', async () => {
  const status = async () => (await fetch(`${app.baseUrl}/health`)).status;
  assert.equal(await status(), 200);
  await mongoose.disconnect();
  assert.equal(await status(), 503);
});
