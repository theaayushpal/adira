import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, cookieOptions, createCsrfToken, matchesOAuthState, parseCookie, setAuthCookie, verifyCsrfToken } from '../src/utils/authCookie.js';
import requireCsrf from '../src/middlewares/requireCsrf.js';
import authenticate from '../src/middlewares/authenticate.js';
import { getCsrfToken } from '../src/controllers/auth.controller.js';
import { findOrCreateGoogleUser } from '../src/services/auth.service.js';

process.env.JWT_SECRET = 'unit-test-secret-only';
const makeRequest = ({ method = 'POST', cookie, header } = {}) => ({ method, headers: { cookie }, get: (name) => name.toLowerCase() === 'x-csrf-token' ? header : undefined });

test('cookie options are HttpOnly, same-site, API-scoped and secure in production', () => {
  const prior = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  assert.deepEqual(cookieOptions(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/v1' });
  if (prior === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prior;
  assert.equal(cookieOptions().secure, false);
  assert.equal(AUTH_COOKIE_NAME, 'adira_session');
});

test('CSRF token verifies, expires and rejects tampering', () => {
  const now = 1_800_000_000_000;
  const token = createCsrfToken(now);
  assert.equal(verifyCsrfToken(token, now), true);
  const sessionToken = 'session-cookie-value';
  const boundToken = createCsrfToken(now, sessionToken);
  assert.equal(verifyCsrfToken(boundToken, now, sessionToken), true);
  assert.equal(verifyCsrfToken(boundToken, now, 'different-session'), false);
  assert.equal(verifyCsrfToken(boundToken, now), false);
  assert.equal(verifyCsrfToken(token, now + 2 * 60 * 60 * 1000 + 1000), false);
  assert.equal(verifyCsrfToken(`${token}x`, now), false);
});

test('cookie parser rejects malformed and duplicate cookie names', () => {
  assert.equal(parseCookie(makeRequest({ cookie: `${CSRF_COOKIE_NAME}=abc` }), CSRF_COOKIE_NAME), 'abc');
  assert.equal(parseCookie(makeRequest({ cookie: `${CSRF_COOKIE_NAME}=a; ${CSRF_COOKIE_NAME}=b` }), CSRF_COOKIE_NAME), null);
  assert.equal(parseCookie(makeRequest({ cookie: `${CSRF_COOKIE_NAME}=%ZZ` }), CSRF_COOKIE_NAME), null);
});

test('CSRF middleware allows safe methods and requires matching valid cookie and header for writes', () => {
  let nextValue = 'unset';
  const next = (error) => { nextValue = error || null; };
  requireCsrf(makeRequest({ method: 'GET' }), {}, next);
  assert.equal(nextValue, null);
  nextValue = 'unset';
  requireCsrf(makeRequest(), {}, next);
  assert.equal(nextValue?.statusCode, 403);
  const token = createCsrfToken();
  nextValue = 'unset';
  requireCsrf(makeRequest({ cookie: `${CSRF_COOKIE_NAME}=${token}`, header: token }), {}, next);
  assert.equal(nextValue, null);
});


test('CSRF token endpoint returns a token and sets a matching readable cookie', async () => {
  let cookie;
  let response;
  const res = {
    cookie: (name, value, options) => { cookie = { name, value, options }; },
    status(code) { this.statusCode = code; return this; },
    json(body) { response = body; return this; },
  };
  await getCsrfToken({}, res, () => {});
  assert.equal(res.statusCode, 200);
  assert.equal(cookie.name, CSRF_COOKIE_NAME);
  assert.equal(cookie.options.httpOnly, false);
  assert.equal(cookie.options.path, '/api/v1');
  assert.equal(response.data.csrfToken, cookie.value);
  assert.equal(verifyCsrfToken(cookie.value), true);
});

test('authentication middleware rejects Bearer-only requests', async () => {
  const error = await new Promise((resolve) => {
    authenticate({ headers: { authorization: 'Bearer test-only-token' } }, {}, resolve);
  });
  assert.equal(error?.statusCode, 401);
});

test('Google account linking rejects an unverified email before any database lookup', async () => {
  await assert.rejects(
    findOrCreateGoogleUser({ googleId: 'test-id', email: 'test@example.com', name: 'Test', verifiedEmail: false }),
    (error) => error.statusCode === 403 && /verified Google email/.test(error.message),
  );
});


test('auth cookie setter uses the HttpOnly API-scoped policy and never returns a token payload', () => {
  let cookie;
  const res = { cookie: (...args) => { cookie = args; } };
  setAuthCookie(res, 'opaque-test-jwt');
  assert.equal(cookie[0], AUTH_COOKIE_NAME);
  assert.equal(cookie[1], 'opaque-test-jwt');
  assert.equal(cookie[2].httpOnly, true);
  assert.equal(cookie[2].sameSite, 'lax');
  assert.equal(cookie[2].path, '/api/v1');
});


test('OAuth state comparison accepts only matching non-empty values', () => {
  assert.equal(matchesOAuthState('state-value', 'state-value'), true);
  assert.equal(matchesOAuthState('state-value', 'other-value'), false);
  assert.equal(matchesOAuthState('', ''), false);
  assert.equal(matchesOAuthState(undefined, 'state-value'), false);
});


test('CSRF endpoint binds its token to an existing auth cookie', async () => {
  const sessionToken = 'session-cookie-value';
  let cookie;
  let response;
  const res = {
    cookie: (name, value, options) => { cookie = { name, value, options }; },
    status(code) { this.statusCode = code; return this; },
    json(body) { response = body; return this; },
  };
  await getCsrfToken({ headers: { cookie: `${AUTH_COOKIE_NAME}=${sessionToken}` } }, res, () => {});
  assert.equal(verifyCsrfToken(response.data.csrfToken, Date.now(), sessionToken), true);
  assert.equal(verifyCsrfToken(response.data.csrfToken), false);
  assert.equal(cookie.value, response.data.csrfToken);
});
