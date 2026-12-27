import crypto from 'node:crypto';

export const AUTH_COOKIE_NAME = 'adira_session';
export const CSRF_COOKIE_NAME = 'adira_csrf';
export const OAUTH_STATE_COOKIE_NAME = 'adira_oauth_state';

export const cookieOptions = ({ httpOnly = true, path = '/api/v1', maxAge } = {}) => ({
  httpOnly,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path,
  ...(maxAge === undefined ? {} : { maxAge }),
});

export const parseCookie = (req, name) => {
  const raw = req.headers?.cookie;
  if (typeof raw !== 'string') return null;
  const matches = raw.split(';').map((part) => part.trim()).filter((part) => {
    const separator = part.indexOf('=');
    return separator >= 0 && part.slice(0, separator) === name;
  });
  if (matches.length !== 1) return null;
  try { return decodeURIComponent(matches[0].slice(name.length + 1)); } catch { return null; }
};

const jwtCookieMaxAge = () => {
  const value = process.env.JWT_EXPIRY || '7d';
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const match = value.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return undefined;
  const units = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * units[match[2].toLowerCase()];
};

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, cookieOptions({ maxAge: jwtCookieMaxAge() }));
};
export const clearAuthCookie = (res) => res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());

/** Everything a signed-in browser holds. */
export const clearSessionCookies = (res) => {
  clearAuthCookie(res);
  res.clearCookie(CSRF_COOKIE_NAME, cookieOptions({ httpOnly: false }));
};

const csrfSigningKey = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required to sign CSRF tokens');
  return crypto.createHmac('sha256', secret).update('adira-csrf-token').digest();
};

export const createCsrfToken = (now = Date.now(), sessionToken = null) => {
  const expiresAt = Math.floor(now / 1000) + 2 * 60 * 60;
  const nonce = crypto.randomBytes(32).toString('hex');
  const binding = sessionToken
    ? crypto.createHash('sha256').update(sessionToken).digest('hex')
    : '-';
  const payload = `${expiresAt}.${nonce}.${binding}`;
  const signature = crypto.createHmac('sha256', csrfSigningKey()).update(payload).digest('hex');
  return `${payload}.${signature}`;
};

export const verifyCsrfToken = (token, now = Date.now(), sessionToken = null) => {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 4) return false;
  const [expiryText, nonce, binding, signature] = parts;
  if (!/^\d+$/.test(expiryText) || !/^[a-f0-9]{64}$/i.test(nonce) || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  if (Number(expiryText) < Math.floor(now / 1000)) return false;
  const expectedBinding = sessionToken
    ? crypto.createHash('sha256').update(sessionToken).digest('hex')
    : '-';
  if (binding !== expectedBinding) return false;
  const expected = crypto.createHmac('sha256', csrfSigningKey()).update(`${expiryText}.${nonce}.${binding}`).digest();
  const provided = Buffer.from(signature, 'hex');
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
};


export const matchesOAuthState = (expected, provided) => {
  if (typeof expected !== 'string' || typeof provided !== 'string') return false;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length > 0 && expectedBuffer.length === providedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};
