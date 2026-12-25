import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken } from '../utils/token.util.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required. Please log in.');
    }

    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Account no longer exists.');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Your account has been deactivated.');
    }

    if (user.tokenVersion !== payload.tv) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Session expired. Please log in again.');
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) return next();

  try {
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (user && user.isActive && user.tokenVersion === payload.tv) {
      req.user = user;
    }
  } catch {
    // Public routes ignore invalid/stale cookies rather than blocking guests
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required. Please log in.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          'FORBIDDEN',
          `Access denied. This action requires role: ${allowedRoles.join(' or ')}.`
        )
      );
    }

    return next();
  };
}
