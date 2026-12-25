import dotenv from 'dotenv';

dotenv.config();

const ALLOWED_NODE_ENVS = ['development', 'production', 'test'];
const ALLOWED_SAMESITE = ['lax', 'strict', 'none'];

function parsePositiveInteger(rawValue, fallback, name) {
  if (rawValue === undefined || rawValue === '') return fallback;
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid environment variable ${name}: expected a positive integer.`);
  }
  return parsed;
}

function parseNonNegativeInteger(rawValue, fallback, name) {
  if (rawValue === undefined || rawValue === '') return fallback;
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid environment variable ${name}: expected a non-negative integer.`);
  }
  return parsed;
}

function parseBoolean(rawValue, fallback = false) {
  if (rawValue === undefined || rawValue === '') return fallback;
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`Invalid boolean environment value "${rawValue}". Use "true" or "false".`);
}

function parseOrigins(rawValue, fallback) {
  const source = rawValue && rawValue.trim() ? rawValue : fallback;
  return source
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const nodeEnv = (process.env.NODE_ENV || 'development').trim();
if (!ALLOWED_NODE_ENVS.includes(nodeEnv)) {
  throw new Error(
    `Invalid NODE_ENV "${nodeEnv}". Expected one of: ${ALLOWED_NODE_ENVS.join(', ')}.`
  );
}

const port = parsePositiveInteger(process.env.PORT, 5000, 'PORT');
const defaultReturnWindowDays = parsePositiveInteger(
  process.env.DEFAULT_RETURN_WINDOW_DAYS,
  7,
  'DEFAULT_RETURN_WINDOW_DAYS'
);

const mongoUri = (process.env.MONGODB_URI || '').trim();
const jwtSecret = (process.env.JWT_SECRET || '').trim();
const jwtExpiresIn = (process.env.JWT_EXPIRES_IN || '1d').trim();

const cookieSameSite = (process.env.COOKIE_SAMESITE || 'lax').trim().toLowerCase();
if (!ALLOWED_SAMESITE.includes(cookieSameSite)) {
  throw new Error(
    `Invalid COOKIE_SAMESITE "${cookieSameSite}". Expected one of: ${ALLOWED_SAMESITE.join(', ')}.`
  );
}

const defaultCookieSecure = nodeEnv === 'production' || cookieSameSite === 'none';
const cookieSecure = parseBoolean(process.env.COOKIE_SECURE, defaultCookieSecure);
if (cookieSameSite === 'none' && !cookieSecure) {
  throw new Error('COOKIE_SECURE must be true when COOKIE_SAMESITE=none.');
}

const authRateLimitMax = parsePositiveInteger(
  process.env.AUTH_RATE_LIMIT_MAX,
  15,
  'AUTH_RATE_LIMIT_MAX'
);
const trustProxyHops = parseNonNegativeInteger(
  process.env.TRUST_PROXY_HOPS,
  nodeEnv === 'production' ? 1 : 0,
  'TRUST_PROXY_HOPS'
);

const enableDemoFeatures = parseBoolean(process.env.ENABLE_DEMO_FEATURES, false);
const mongoTransactionsEnabled = parseBoolean(
  process.env.MONGO_TRANSACTIONS_ENABLED,
  false
);
const allowedOrigins = parseOrigins(process.env.CLIENT_URL, 'http://localhost:5173');

const cloudinaryCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const cloudinaryApiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
const cloudinaryApiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const geminiModel = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const geminiTimeoutMs = parsePositiveInteger(process.env.GEMINI_TIMEOUT_MS, 8000, 'GEMINI_TIMEOUT_MS');
const geminiMaxRetries = Math.min(
  3,
  Math.max(0, Number.parseInt(process.env.GEMINI_MAX_RETRIES ?? '1', 10) || 0)
);

if (nodeEnv === 'production') {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required when NODE_ENV=production.');
  }
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET (minimum 32 characters) is required when NODE_ENV=production.');
  }
} else {
  if (!mongoUri && nodeEnv !== 'test') {
    console.warn(
      '[config] Warning: MONGODB_URI is not set. Server will start without a database connection.'
    );
  }
  if (!jwtSecret && nodeEnv !== 'test') {
    console.warn(
      '[config] Warning: JWT_SECRET is not set. Auth endpoints will return an error until you add it to server/.env.'
    );
  }
}

export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port,
  mongoUri,
  jwtSecret,
  jwtExpiresIn,
  cookieSameSite,
  cookieSecure,
  authRateLimitMax,
  trustProxyHops,
  allowedOrigins,
  defaultReturnWindowDays,
  enableDemoFeatures,
  mongoTransactionsEnabled,
  cloudinaryCloudName,
  cloudinaryApiKey,
  cloudinaryApiSecret,
  geminiApiKey,
  geminiModel,
  geminiTimeoutMs,
  geminiMaxRetries,
});
