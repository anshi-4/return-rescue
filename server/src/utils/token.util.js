import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from '../config/constants.js';
import { ApiError } from './ApiError.js';

const UNIT_TO_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || env.jwtSecret || '').trim();
  if (!secret) {
    throw new ApiError(
      500,
      'CONFIG_ERROR',
      'JWT_SECRET is not configured in server/.env.'
    );
  }
  return secret;
}

export function parseExpiryToMs(expiresIn) {
  const match = /^(\d+)([smhd])$/.exec(String(expiresIn || '').trim());
  if (!match) return 24 * 60 * 60 * 1000;
  return Number(match[1]) * UNIT_TO_MS[match[2]];
}

export function signAuthToken(user) {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    tv: user.tokenVersion,
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: env.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

export function verifyAuthToken(token) {
  try {
    return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }
}

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: parseExpiryToMs(env.jwtExpiresIn),
  };
}

export function getCsrfCookieOptions() {
  return {
    // Readable by frontend JS so Axios can echo it back in X-CSRF-Token header
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: parseExpiryToMs(env.jwtExpiresIn),
  };
}

export function setAuthCookies(res, token, csrfToken) {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
}

export function clearAuthCookies(res) {
  const clearOpts = {
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };
  res.clearCookie(AUTH_COOKIE_NAME, { ...clearOpts, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...clearOpts, httpOnly: false });
}
