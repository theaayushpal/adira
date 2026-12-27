import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

let app;
let Content;
let client;
before(async () => {
  app = await startTestApp();
  ({ default: Content } = await import('../../src/models/EducationalContent.js'));
  client = new TestClient(app.baseUrl);
  await client.register('reader@example.com');
});
after(() => app?.stop());

const article = (slug, extra = {}) => Content.create({
  authorId: new mongoose.Types.ObjectId(), type: 'article', title: `Article ${slug}`, slug,
  body: 'word '.repeat(401), summary: 'Summary', category: 'menstrual_health', tags: ['basics'], status: 'published',
  reviewedBy: 'Dr Test', reviewedOn: '2026-01-02', ...extra,
});

test('articles can be saved, with read time and publish date filled in', async () => {
  const saved = await article('first');
  assert.equal(saved.readTime, 3);
  assert.ok(saved.publishedAt instanceof Date);
});

test('feed hides drafts and search treats symbols as plain text', async () => {
  await article('draft', { status: 'review_required', isPublished: true }); // only the status can publish
  await article('checked', { status: 'reviewed' });
  await article('cramps', { title: 'Cramps (and relief)' });
  const slugs = (r) => r.body.data.items.map((i) => i.slug).sort();
  assert.deepEqual(slugs(await client.get('/content')), ['cramps', 'first']);
  const search = await client.get(`/content?search=${encodeURIComponent('(and')}`);
  assert.equal(search.status, 200);
  assert.deepEqual(slugs(search), ['cramps']);
  await article('rest', { summary: 'How naps feel', category: 'wellness' });
  assert.deepEqual(slugs(await client.get('/content?search=NAPS')), ['rest']);
  assert.deepEqual(slugs(await client.get('/content?category=wellness')), ['rest']);
  assert.equal((await client.get('/content?category=health')).status, 400);
  assert.deepEqual(slugs(await client.get(`/content?search=${encodeURIComponent('.*')}`)), []);
  assert.ok((await client.get('/content?search=a&search=b')).status < 500);
});

test('articles can be read, voted on and bookmarked', async () => {
  const read = await client.get('/content/first');
  assert.equal(read.status, 200);
  assert.equal(read.body.data.article.stats.viewCount, 1);
  assert.equal(read.body.data.article.helpfulVoters, undefined);
  assert.equal(read.body.data.article.hasVotedHelpful, false);
  assert.equal((await client.post('/content/first/helpful')).body.data.helpfulCount, 1);
  assert.equal((await client.get('/content/first')).body.data.article.hasVotedHelpful, true);
  assert.equal((await client.post('/content/first/helpful')).body.data.helpfulCount, 0);
  const contentId = read.body.data.article._id;
  assert.equal((await client.post('/bookmarks', { contentId })).status, 201);
  assert.equal((await client.get('/bookmarks')).body.data.items[0].contentId.slug, 'first');
  assert.equal((await client.get('/content/first')).body.data.article.isBookmarked, true);
  assert.equal((await client.delete(`/bookmarks/${contentId}`)).status, 200);
  assert.equal((await client.delete(`/bookmarks/${contentId}`)).status, 404);
});

test('article files are drafts until they are reviewed, and saving again keeps votes', async () => {
  const { readArticles, saveArticles } = await import('../../src/utils/contentFiles.js');
  const authorId = new mongoose.Types.ObjectId();
  const drafts = await readArticles(fileURLToPath(new URL('../../content', import.meta.url)));
  await saveArticles(drafts, authorId);
  for (const { slug, status } of drafts) {
    assert.equal((await client.get(`/content/${slug}`)).status, status === 'published' ? 200 : 404);
  }

  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'adira-content-'));
  const sources = '## Sources\n\n- [A page](https://example.com/)';
  const write = (details, body = `Body\n\n${sources}`) => fs.writeFile(path.join(folder, 'sleep.md'),
    `---\ntitle: Sleep: a guide\ntype: tip\ncategory: wellness\ntags: sleep, rest\nsummary: Short.\nupdatedOn: 2026-01-01\n${details}\n---\n${body}\n`);
  try {
    for (const details of ['status: reviewed', 'status: published\nreviewedBy: Dr Test']) {
      await write(details);
      await assert.rejects(readArticles(folder), /sleep\.md: .*Add both reviewedBy/);
    }
    await write('status: published');
    assert.equal((await readArticles(folder))[0].reviewedBy, null);
    await write('status: checked');
    await assert.rejects(readArticles(folder), /status must be one of/);
    await write('status: draft\nreviewedOn: soon');
    await assert.rejects(readArticles(folder), /reviewedOn must be a date/);
    await write('status: draft', 'No sources');
    await assert.rejects(readArticles(folder), /Sources/);
    await write('status: published\nreviewedBy: Dr Test\nreviewedOn: 2026-01-02');
    await saveArticles(await readArticles(folder), authorId);
    await client.post('/content/sleep/helpful');
    await saveArticles(await readArticles(folder), authorId);
    const { article: saved } = (await client.get('/content/sleep')).body.data;
    assert.deepEqual([saved.title, saved.tags, saved.stats.helpfulCount], ['Sleep: a guide', ['sleep', 'rest'], 1]);
    assert.deepEqual([saved.reviewedBy, saved.reviewedOn.slice(0, 10), saved.updatedOn.slice(0, 10)], ['Dr Test', '2026-01-02', '2026-01-01']);
    await write('status: review_required');
    await saveArticles(await readArticles(folder), authorId);
    assert.equal((await client.get('/content/sleep')).status, 404);
  } finally {
    await fs.rm(folder, { recursive: true });
  }
});
