import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = [ROLES.BUYER, ROLES.SELLER];
const FORBIDDEN_PROFILE_FIELDS = ['role', 'email', 'isActive', 'passwordHash', 'tokenVersion', '_id', 'id'];

function requireObjectBody(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
}

export function validateRegister(req, _res, next) {
  try {
    requireObjectBody(req);
    const { name, email, password, role } = req.body;

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Name must be between 2 and 100 characters.');
    }

    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim().toLowerCase())) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Please provide a valid email address.');
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Password must be between 8 and 72 characters.'
      );
    }

    const normalizedRole = typeof role === 'string' ? role.trim().toUpperCase() : '';
    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Role must be either BUYER or SELLER.');
    }

    req.validatedBody = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: normalizedRole,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateLogin(req, _res, next) {
  try {
    requireObjectBody(req);
    const { email, password } = req.body;

    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim().toLowerCase())) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Please provide a valid email address.');
    }

    if (typeof password !== 'string' || password.length === 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Password is required.');
    }

    req.validatedBody = {
      email: email.trim().toLowerCase(),
      password,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateUpdateProfile(req, _res, next) {
  try {
    requireObjectBody(req);

    for (const field of FORBIDDEN_PROFILE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Field "${field}" cannot be modified through profile update.`
        );
      }
    }

    const { name } = req.body;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Name must be between 2 and 100 characters.');
    }

    req.validatedBody = { name: name.trim() };
    return next();
  } catch (err) {
    return next(err);
  }
}
