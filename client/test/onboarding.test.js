import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, initialAnswers, localDate, toPayload, validateStep } from '../src/lib/onboarding.js';

const now = new Date(2026, 2, 1, 0, 30); // 1 March 2026, just after local midnight

test('dates use the local calendar and cross month boundaries', () => {
  assert.equal(localDate(0, now), '2026-03-01');
  assert.equal(localDate(-1, now), '2026-02-28');
  assert.equal(formatDate('2026-03-01', 'en-GB'), '1 March 2026');
});

test('age must be confirmed before continuing', () => {
  assert.ok(validateStep('welcome', initialAnswers).ageConfirmed);
  assert.deepEqual(validateStep('welcome', { ...initialAnswers, ageConfirmed: true }), {});
});

test('last period accepts today to 6 months ago, or not remembered', () => {
  const check = (lastPeriodDate, dateUnknown = false) =>
    Object.keys(validateStep('lastPeriod', { ...initialAnswers, lastPeriodDate, dateUnknown }, now)).length === 0;
  assert.equal(check(localDate(0, now)), true);
  assert.equal(check(localDate(-183, now)), true);
  assert.equal(check(localDate(1, now)), false);
  assert.equal(check(localDate(-184, now)), false);
  assert.equal(check(''), false);
  assert.equal(check('', true), true);
});

test('lengths must be whole numbers in range unless not known', () => {
  const errors = (cycleLength, periodLength, lengthsUnknown = false) =>
    Object.keys(validateStep('cycle', { ...initialAnswers, cycleLength, periodLength, lengthsUnknown }));
  assert.deepEqual(errors('20', '10'), []);
  assert.deepEqual(errors('45', '2'), []);
  assert.deepEqual(errors('19', '11'), ['cycleLength', 'periodLength']);
  assert.deepEqual(errors('28.5', ''), ['cycleLength', 'periodLength']);
  assert.deepEqual(errors('', '', true), []);
});

test('only finished and known answers are sent', () => {
  const answers = { ...initialAnswers, ageConfirmed: true, lastPeriodDate: '2026-02-20', cycleLength: '30', periodLength: '4' };
  assert.deepEqual(toPayload(answers), { ageConfirmed: true, lastPeriodDate: '2026-02-20', cycleLength: 30, periodLength: 4 });
  assert.deepEqual(toPayload(answers, ['welcome']), { ageConfirmed: true });
  assert.deepEqual(toPayload(answers, ['welcome', 'lastPeriod']), { ageConfirmed: true, lastPeriodDate: '2026-02-20' });
  assert.deepEqual(toPayload({ ...answers, dateUnknown: true, lengthsUnknown: true }), { ageConfirmed: true });
});
