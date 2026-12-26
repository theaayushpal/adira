import ApiError from '../utils/ApiError.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, parseCookie, verifyCsrfToken } from '../utils/authCookie.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

const requireCsrf = (req, res, next) => {
  if (safeMethods.has(req.method)) return next();
  const cookieToken = parseCookie(req, CSRF_COOKIE_NAME);
  const sessionToken = parseCookie(req, AUTH_COOKIE_NAME);
  const headerToken = req.get('X-CSRF-Token');
  if (!cookieToken || !headerToken || cookieToken !== headerToken ||
      !verifyCsrfToken(headerToken, Date.now(), sessionToken)) {
    return next(new ApiError(403, 'CSRF validation failed'));
  }
  return next();
};

export default requireCsrf;
