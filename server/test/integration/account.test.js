import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { startTestApp, TestClient } from '../../test-support/testApp.js';

let app;
let models;
let article;
before(async () => {
  app = await startTestApp();
  models = mongoose.models;
  article = await models.EducationalContent.create({
    authorId: new mongoose.Types.ObjectId(), type: 'article', title: 'Cramps', slug: 'cramps', status: 'published',
    body: 'Text', summary: 'Summary', category: 'menstrual_health',
  });
});
after(() => app?.stop());

/** A member with something in every collection. */
const member = async (email) => {
  const client = new TestClient(app.baseUrl);
  const { user } = (await client.register(email)).body.data;
  assert.equal((await client.post('/cycles', {})).status, 201);
  assert.equal((await client.post('/symptoms', { physical: { cramps: 1 } })).status, 201);
  assert.ok((await client.post('/bookmarks', { contentId: article._id })).status < 300);
  assert.equal((await client.post('/content/cramps/helpful')).status, 200);
  const post = await models.Post.collection.insertOne({ authorId: new mongoose.Types.ObjectId(user._id) });
  await models.Comment.collection.insertOne({ authorId: new mongoose.Types.ObjectId(), postId: post.insertedId });
  await models.Reaction.collection.insertOne({ userId: new mongoose.Types.ObjectId(user._id), targetId: post.insertedId, targetType: 'post' });
  return { client, id: user._id };
};
const stored = async (id) => Promise.all([
  models.User.countDocuments({ _id: id }),
  ...['CycleLog', 'SymptomLog', 'Bookmark', 'Reaction'].map((name) => models[name].countDocuments({ userId: id })),
  models.Post.countDocuments({ authorId: id }),
  models.EducationalContent.countDocuments({ helpfulVoters: id }),
]);

test('deleting an account removes all of its data and nobody else’s', async () => {
  const [leaving, staying] = [await member('leaving@example.com'), await member('staying@example.com')];
  const copied = new Map(leaving.client.cookies);
  assert.deepEqual(await stored(leaving.id), Array(7).fill(1));

  assert.equal((await leaving.client.post('/users/me/delete', { password: 'Password1' })).status, 200);
  assert.deepEqual(await stored(leaving.id), Array(7).fill(0));
  assert.deepEqual(await stored(staying.id), Array(7).fill(1));
  assert.equal(await models.Comment.countDocuments(), 1); // only the one on the other person's post
  assert.equal((await models.EducationalContent.findById(article._id)).stats.helpfulCount, 1);

  assert.equal(leaving.client.cookies.has('adira_session'), false);
  leaving.client.cookies = copied;
  assert.equal((await leaving.client.get('/auth/me')).status, 401);
  assert.equal((await leaving.client.post('/auth/login', { email: 'leaving@example.com', password: 'Password1' })).status, 401);
  assert.equal((await new TestClient(app.baseUrl).register('leaving@example.com')).status, 201);
});

test('the right password is needed, and nothing is deleted without it', async () => {
  const { client, id } = await member('careful@example.com');
  for (const body of [undefined, {}, { confirm: 'DELETE' }, { password: '' }, { password: 'Wrong1234' }, { password: { $ne: 1 } }]) {
    const { status, body: reply } = await client.post('/users/me/delete', body);
    assert.equal(status, 400, JSON.stringify(body));
    assert.equal(reply.errors[0].field, 'password');
  }
  assert.deepEqual(await stored(id), Array(7).fill(1));
  assert.equal((await new TestClient(app.baseUrl).post('/users/me/delete', { password: 'Password1' })).status, 401);
  assert.equal((await client.raw('POST', '/users/me/delete', { body: { password: 'Password1' } })).status, 403); // no CSRF token
  assert.equal(await models.User.countDocuments({ _id: id }), 1);
});

test('accounts without a password confirm with a word', async () => {
  const { findOrCreateGoogleUser } = await import('../../src/services/auth.service.js');
  const { token, user } = await findOrCreateGoogleUser({ googleId: 'g-1', email: 'g@example.com', name: 'Google Person', avatar: null, verifiedEmail: true });
  const google = new TestClient(app.baseUrl);
  google.cookies.set('adira_session', token);
  const demo = new TestClient(app.baseUrl);
  const { _id } = (await demo.post('/auth/demo')).body.data.user;
  for (const [client, id] of [[google, user._id], [demo, _id]]) {
    assert.equal((await client.post('/users/me/delete', { password: 'x' })).body.errors[0].field, 'confirm');
    assert.equal((await client.post('/users/me/delete', { confirm: 'DELETE' })).status, 200);
    assert.deepEqual(await stored(id), Array(7).fill(0));
  }
});

test('wrong passwords are limited per account, from any address and in either Gmail form', async () => {
  const { LIMITS } = await import('../../src/config/constants.js');
  const login = (email, password) => new TestClient(app.baseUrl).post('/auth/login', { email, password });
  await new TestClient(app.baseUrl).register('jane.doe@gmail.com');
  await new TestClient(app.baseUrl).register('other@example.com');
  for (let i = 0; i < 3; i += 1) assert.equal((await login('jane.doe@gmail.com', 'Password1')).status, 200); // not counted
  for (let i = 0; i < LIMITS.WRONG_PASSWORDS_MAX; i += 1) {
    assert.equal((await login(i % 2 ? 'jane.doe@gmail.com' : 'JANEDOE@gmail.com', 'Wrong1234')).status, 401);
  }
  const refused = await login('jane.doe@gmail.com', 'Password1');
  assert.equal(refused.status, 429);
  assert.match(refused.body.message, /15 minutes/);
  assert.equal((await login('other@example.com', 'Password1')).status, 200);

  for (let i = 0; i < LIMITS.WRONG_PASSWORDS_MAX; i += 1) await login('nobody@example.com', 'Wrong1234');
  assert.equal((await login('nobody@example.com', 'Wrong1234')).status, 429); // same for emails with no account
});
