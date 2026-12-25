import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function tokensMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the Origin header (when present) on state-changing requests.
 * Protects unauthenticated routes like /login and /register from cross-site form posts.
 */
export function verifyOrigin(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (!origin) return next();

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const hostOrigin = `${req.protocol}://${req.get('host')}`;

  if (env.allowedOrigins.includes(normalizedOrigin) || normalizedOrigin === hostOrigin) {
    return next();
  }

  return next(
    new ApiError(403, 'FORBIDDEN', `State-changing request from origin "${origin}" is blocked.`)
  );
}

/**
 * Double-submit CSRF check for authenticated state-changing requests:
 * X-CSRF-Token header must match the rr_csrf cookie.
 */
export function requireCsrf(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!tokensMatch(cookieToken, headerToken)) {
    return next(
      new ApiError(
        403,
        'CSRF_INVALID',
        'Missing or invalid CSRF token. Please refresh and try again.'
      )
    );
  }

  return next();
}
