import dotenv from 'dotenv';

dotenv.config();

const ALLOWED_NODE_ENVS = ['development', 'production', 'test'];

function parsePositiveInteger(rawValue, fallback, name) {
  if (rawValue === undefined || rawValue === '') return fallback;
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid environment variable ${name}: expected a positive integer.`);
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
const enableDemoFeatures = parseBoolean(process.env.ENABLE_DEMO_FEATURES, false);
const mongoTransactionsEnabled = parseBoolean(
  process.env.MONGO_TRANSACTIONS_ENABLED,
  false
);
const allowedOrigins = parseOrigins(process.env.CLIENT_URL, 'http://localhost:5173');

if (nodeEnv === 'production' && !mongoUri) {
  throw new Error('MONGODB_URI is required when NODE_ENV=production.');
}

if (nodeEnv !== 'production' && !mongoUri) {
  console.warn(
    '[config] Warning: MONGODB_URI is not set. Server will start without a database connection.'
  );
}

export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port,
  mongoUri,
  allowedOrigins,
  defaultReturnWindowDays,
  enableDemoFeatures,
  mongoTransactionsEnabled,
});
