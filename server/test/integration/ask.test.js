import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

// Groq is replaced here, so these tests never use the network or a real key
const realFetch = globalThis.fetch;
let sent;
let groq;
globalThis.fetch = (url, options) => {
  if (!String(url).startsWith('https://api.groq.com/')) return realFetch(url, options);
  sent.push({ ...options, body: JSON.parse(options.body) });
  return groq();
};
const replies = (content, status = 200) => async () => new Response(
  JSON.stringify(status === 200 ? { choices: [{ message: { content } }] } : { error: { message: 'secret detail', code: 'x' } }), { status });
const good = (extra) => replies(JSON.stringify({ answer: 'Warmth may help.', sources: [1], urgent: false, ...extra }));

let app;
let client;
before(async () => {
  app = await startTestApp({ GROQ_API_KEY: 'test-key' });
  const { default: Content } = await import('../../src/models/EducationalContent.js');
  const article = (slug, title, tags, status = 'published') => Content.create({
    authorId: new mongoose.Types.ObjectId(), type: 'article', title, slug, tags, status,
    body: `About ${title}. ${'text '.repeat(2000)}`, summary: 'Summary', category: 'menstrual_health',
  });
  await article('period-cramps', 'Period cramps', ['pain']);
  await article('iron-foods', 'Iron and food', ['nutrition']);
  await article('secret-draft', 'Cramps draft', ['pain'], 'draft');
  client = new TestClient(app.baseUrl);
  await client.register('asker@example.com');
});
beforeEach(() => { sent = []; groq = good(); process.env.GROQ_API_KEY = 'test-key'; });
after(async () => { globalThis.fetch = realFetch; delete process.env.GROQ_API_KEY; await app?.stop(); });

test('an answer comes with links to the published articles it used', async () => {
  const { status, body } = await client.post('/ask', { question: 'What helps with painful cramps?' });
  assert.equal(status, 200);
  assert.deepEqual(body.data, { answer: 'Warmth may help.', urgent: false, sources: [{ title: 'Period cramps', slug: 'period-cramps' }] });
  const request = sent[0];
  assert.equal(request.headers.Authorization, 'Bearer test-key');
  assert.match(request.body.messages[0].content, /\[1\] Period cramps/);
  assert.doesNotMatch(request.body.messages[0].content, /draft/);
  assert.ok(request.body.messages[0].content.length < 10_000);
});

test('nothing about the account is sent, and contact details are hidden', async () => {
  await client.post('/ask', { question: 'Mail me at me@example.com or +91 98765 43210 about cramps', previous: ['Is asker@example.com ok?'] });
  const all = JSON.stringify(sent[0].body);
  assert.doesNotMatch(all, /example\.com|98765|Test Person/);
  assert.match(sent[0].body.messages[1].content, /Earlier questions/);
});

test('made-up source numbers are dropped, and odd questions still work', async () => {
  groq = good({ sources: [0, 7, 'x'] });
  for (const question of ['a?', '(((', 'मासिक धर्म क्या है?', "What's $regex .*"]) {
    const { status, body } = await client.post('/ask', { question });
    assert.equal(status, 200, question);
    assert.deepEqual(body.data.sources, []);
  }
});

test('line breaks written as letters become real ones', async () => {
  groq = good({ answer: '- One\\n- Two' });
  assert.equal((await client.post('/ask', { question: 'Cramps?' })).body.data.answer, '- One\n- Two');
});

test('a self-harm message gets support at once and is not sent to the AI', async () => {
  delete process.env.GROQ_API_KEY;
  const { status, body } = await client.post('/ask', { question: 'I want to kill myself' });
  assert.equal(status, 200);
  assert.equal(body.data.urgent, true);
  assert.match(body.data.answer, /emergency number/);
  assert.equal(sent.length, 0);
});

test('problems give a clear message and never the provider’s own text', async () => {
  const ask = () => client.post('/ask', { question: 'What are cramps?' });
  const cases = [
    [replies('', 429), 503, /busy/], [replies('', 503), 503, /busy/], [replies('', 401), 503, /set up correctly/],
    [replies('', 400), 502, /try again/], [replies('not json'), 502, /try again/], [good({ answer: ' ' }), 502, /try again/],
    [async () => { throw new TypeError('network'); }, 503, /busy/],
  ];
  for (const [answer, status, message] of cases) {
    groq = answer;
    const result = await ask();
    assert.equal(result.status, status);
    assert.match(result.body.message, message);
    assert.doesNotMatch(JSON.stringify(result.body), /secret detail/);
  }
  process.env.GROQ_API_KEY = ' ';
  assert.match((await ask()).body.message, /isn’t set up yet/);
});

test('bad input is refused, and only members can ask', async () => {
  for (const body of [{}, { question: ' ' }, { question: 5 }, { question: { $ne: 1 } }, { question: 'a'.repeat(301) },
    { question: 'ok?', previous: 'x' }, { question: 'ok?', previous: ['a', 'b', 'c'] }, { question: 'ok?', previous: [{}] }]) {
    assert.equal((await client.post('/ask', body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await new TestClient(app.baseUrl).post('/ask', { question: 'Hello?' })).status, 401);
  assert.equal(sent.length, 0);
});

test('each member has a daily limit, and failed answers do not use it up', async () => {
  const one = new TestClient(app.baseUrl);
  await one.register('limit-one@example.com');
  groq = replies('', 429);
  await one.post('/ask', { question: 'Cramps?' });
  groq = good();
  for (let i = 0; i < 20; i += 1) assert.equal((await one.post('/ask', { question: 'Cramps?' })).status, 200);
  const refused = await one.post('/ask', { question: 'Cramps?' });
  assert.equal(refused.status, 429);
  assert.match(refused.body.message, /tomorrow/);
  assert.equal((await client.post('/ask', { question: 'Cramps?' })).status, 200);
  assert.equal((await one.post('/ask', { question: 'I want to die' })).body.data.urgent, true); // always answered
});

test('a demo account gets fewer questions', async () => {
  const demo = new TestClient(app.baseUrl);
  await demo.post('/auth/demo');
  for (let i = 0; i < 5; i += 1) assert.equal((await demo.post('/ask', { question: 'Cramps?' })).status, 200);
  const refused = await demo.post('/ask', { question: 'Cramps?' });
  assert.equal(refused.status, 429);
  assert.match(refused.body.message, /Sign up/);
});

test('many accounts on one internet address share a daily limit', async () => {
  const people = [];
  for (let i = 0; i < 4; i += 1) {
    const person = new TestClient(app.baseUrl);
    await person.register(`shared-${i}@example.com`);
    person.ip = `10.9.0.${i}`; // the general limit is per minute, so ask from the shared address one group at a time
    people.push(person);
  }
  const { LIMITS } = await import('../../src/config/constants.js');
  let used = 0;
  let refused;
  for (const person of people) {
    const own = person.ip;
    for (let i = 0; i < 20 && !refused; i += 1) {
      person.ip = own;
      const { body } = await person.get('/auth/csrf-token');
      person.ip = '10.9.1.1';
      const answer = await person.raw('POST', '/ask', { body: { question: 'Cramps?' }, headers: { 'X-CSRF-Token': body.data.csrfToken } });
      if (answer.status === 200) used += 1;
      else refused = answer;
    }
  }
  assert.equal(used, LIMITS.ADDRESS_QUESTIONS_PER_DAY);
  assert.match(refused.body.message, /network/);
});
