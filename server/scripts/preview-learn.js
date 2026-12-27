import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import { startTestApp, TestClient } from '../test-support/testApp.js';

/**
 * Shows every ADIRA Learn article on this computer, drafts included, before anything is published.
 * It uses a temporary database that disappears when it stops. It never reads server/.env.
 * Usage: npm run preview:learn, then Ctrl+C to stop.
 */
const PORT = 5180;
const site = `http://localhost:${PORT}`;
const login = { email: 'preview@example.com', password: 'Password1' }; // exists only in the temporary database

const client = fileURLToPath(new URL('../../client', import.meta.url));
const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'adira-preview-'));
let api;
async function stop(code = 0) {
  await api?.stop();
  await fs.rm(folder, { recursive: true, force: true });
  process.exit(code);
}

try {
  console.log('Building the site…');
  const build = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', folder, '--emptyOutDir'],
    { cwd: client, env: { ...process.env, VITE_API_BASE_URL: '/api/v1' }, encoding: 'utf8' });
  if (build.status !== 0) throw new Error(build.stderr);

  api = await startTestApp({ CLIENT_ORIGIN: site });
  const member = new TestClient(api.baseUrl);
  const { user } = (await member.register(login.email, login.password)).body.data;
  await member.post('/users/me/onboarding', { cycleLength: 28, periodLength: 5, ageConfirmed: true });

  const { readArticles, saveArticles } = await import('../src/utils/contentFiles.js');
  const articles = await readArticles(fileURLToPath(new URL('../content', import.meta.url)));
  await saveArticles(articles, user._id);
  // Only here: list drafts too. Each keeps its real status, so the pages label it as not reviewed.
  await mongoose.model('EducationalContent').updateMany({ isPublished: false }, { isPublished: true, publishedAt: new Date() });

  const { default: app } = await import('../src/app.js');
  const web = express();
  web.use((req, res, next) => (req.path.startsWith('/api/') ? app(req, res, next) : next()));
  web.use(express.static(folder));
  web.use((req, res) => res.sendFile('index.html', { root: folder }));
  web.listen(PORT, '127.0.0.1', () => {
    console.log(`\n${articles.length} articles are ready. Open ${site}/learn\nLog in with ${login.email} and ${login.password}\nPress Ctrl+C to stop.`);
  }).on('error', (error) => { console.error(error.message); stop(1); });
} catch (error) {
  console.error(error.message);
  await stop(1);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
