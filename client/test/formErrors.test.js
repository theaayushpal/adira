import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldErrors } from '../src/lib/formErrors.js';

test('API errors are grouped by field, keeping the first message', () => {
  assert.deepEqual(fieldErrors({ errors: [
    { field: 'name', message: 'Too short' },
    { field: 'name', message: 'Required' },
    { field: 'email', message: 'Invalid' },
  ] }), { name: 'Too short', email: 'Invalid' });
  assert.deepEqual(fieldErrors({}), {});
});
