import test from 'node:test';
import assert from 'node:assert/strict';

// Remove only inherited process-local values; no project environment file is read or changed.
for (const name of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL']) {
  delete process.env[name];
}

const { isGoogleOAuthConfigured } = await import('../src/config/passport.js');
const { googleAuth, googleCallback } = await import('../src/controllers/auth.controller.js');
const { default: app } = await import('../src/app.js');
const googleGuard = googleAuth[0];
const callbackGuard = googleCallback[0];
const googleVariables = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL'];

test('Google OAuth is optional when no Google configuration is present', () => {
  assert.equal(isGoogleOAuthConfigured(), false);
});

test('Express application initializes without Google OAuth configuration', () => {
  assert.equal(typeof app, 'function');
});

test('partial Google OAuth configuration is not treated as configured', () => {
  process.env.GOOGLE_CLIENT_ID = 'test-client-id';

  assert.equal(isGoogleOAuthConfigured(), false);
});

test('Google OAuth routes return a 503 guard error when configuration is absent', () => {
  for (const guard of [googleGuard, callbackGuard]) {
    let receivedError;
    guard({}, {}, (error) => { receivedError = error; });

    assert.equal(receivedError?.statusCode, 503);
    assert.equal(receivedError?.message, 'Google sign-in is not configured');
  }
});

const reportedProviders = async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/providers`);
    assert.equal(response.status, 200);
    return (await response.json()).data;
  } finally {
    server.closeAllConnections();
    server.close();
  }
};

test('Google OAuth is considered configured only when all three variables are present', async () => {
  // One variable is still set by the partial-configuration test above
  assert.deepEqual(await reportedProviders(), { google: false });

  for (const name of googleVariables) process.env[name] = `test-${name.toLowerCase()}`;

  assert.equal(isGoogleOAuthConfigured(), true);
  assert.deepEqual(await reportedProviders(), { google: true });
});
