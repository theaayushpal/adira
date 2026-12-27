import test from 'node:test';
import assert from 'node:assert/strict';
import { emailError, validateSignup } from '../src/lib/signup.js';

const valid = { name: 'Test Person', email: 'test@example.com', password: 'Password1', confirmPassword: 'Password1', agreed: true };
const invalidFields = (changes) => Object.keys(validateSignup({ ...valid, ...changes }));

test('a complete sign-up passes', () => {
  assert.deepEqual(validateSignup(valid), {});
});

test('each problem is reported on its own field', () => {
  assert.deepEqual(invalidFields({ name: 'A' }), ['name']);
  assert.deepEqual(invalidFields({ email: 'nope' }), ['email']);
  for (const password of ['Short1', 'nouppercase1', 'NoNumbers']) {
    assert.deepEqual(invalidFields({ password, confirmPassword: password }), ['password'], password);
  }
  for (const [password, fields] of [[`Aa1${'x'.repeat(69)}`, []], [`Aa1${'x'.repeat(70)}`, ['password']]]) {
    assert.deepEqual(invalidFields({ password, confirmPassword: password }), fields);
  }
  assert.deepEqual(invalidFields({ confirmPassword: 'Password2' }), ['confirmPassword']);
  assert.deepEqual(invalidFields({ agreed: false }), ['agreed']);
});

test('an empty form reports every field at once', () => {
  assert.deepEqual(invalidFields({ name: '', email: '', password: '', confirmPassword: '', agreed: false }),
    ['name', 'email', 'password', 'confirmPassword', 'agreed']);
  assert.equal(emailError('a@b.co'), null);
});
