import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateCsrfToken, signAuthToken } from '../utils/token.util.js';

const BCRYPT_SALT_ROUNDS = 10;

export async function registerUser({ name, email, password, role }) {
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  let user;
  try {
    user = await User.create({ name, email, passwordHash, role });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    }
    throw err;
  }

  const token = signAuthToken(user);
  const csrfToken = generateCsrfToken();

  return { user: user.toSafeObject(), token, csrfToken };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Your account has been deactivated.');
  }

  const token = signAuthToken(user);
  const csrfToken = generateCsrfToken();

  return { user: user.toSafeObject(), token, csrfToken };
}

export async function updateUserProfile(userId, { name }) {
  // Explicitly allow updating name only; role is immutable on the schema too.
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name } },
    { returnDocument: 'after', runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'NOT_FOUND', 'User account not found.');
  }

  return user.toSafeObject();
}

export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
}
