import { CSRF_COOKIE_NAME } from '../config/constants.js';
import {
  clearAuthCookies,
  generateCsrfToken,
  getCsrfCookieOptions,
  setAuthCookies,
} from '../utils/token.util.js';
import { sendSuccess } from '../utils/response.js';
import {
  loginUser,
  logoutUser,
  registerUser,
  updateUserProfile,
} from '../services/auth.service.js';

export async function handleRegister(req, res, next) {
  try {
    const { user, token, csrfToken } = await registerUser(req.validatedBody);
    setAuthCookies(res, token, csrfToken);
    return sendSuccess(res, { user }, 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleLogin(req, res, next) {
  try {
    const { user, token, csrfToken } = await loginUser(req.validatedBody);
    setAuthCookies(res, token, csrfToken);
    return sendSuccess(res, { user }, 200);
  } catch (err) {
    return next(err);
  }
}

export function handleGetMe(req, res) {
  // Ensure the client always has a CSRF cookie paired with its active session
  if (!req.cookies?.[CSRF_COOKIE_NAME]) {
    res.cookie(CSRF_COOKIE_NAME, generateCsrfToken(), getCsrfCookieOptions());
  }
  return sendSuccess(res, { user: req.user.toSafeObject() }, 200);
}

export async function handleUpdateMe(req, res, next) {
  try {
    const user = await updateUserProfile(req.user._id, req.validatedBody);
    return sendSuccess(res, { user }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleLogout(req, res, next) {
  try {
    await logoutUser(req.user._id);
    clearAuthCookies(res);
    return sendSuccess(res, { message: 'Logged out successfully.' }, 200);
  } catch (err) {
    return next(err);
  }
}
