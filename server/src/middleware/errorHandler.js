import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/response.js';

function redactLogMessage(message) {
  return String(message || '')
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_API_KEY]');
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, err.statusCode, err.code, err.message);
  }

  // Invalid JSON body sent by client
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON in request body.');
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return sendError(res, 400, 'VALIDATION_ERROR', `Invalid value for field "${err.path}".`);
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors || {})[0]?.message || 'Validation failed.';
    return sendError(res, 400, 'VALIDATION_ERROR', firstMessage);
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    const errorCode = field === 'orderItemId' ? 'DUPLICATE_RETURN' : 'CONFLICT';
    return sendError(res, 409, errorCode, `Duplicate value for "${field}".`);
  }

  if (!env.isProduction) {
    console.error('[error]', redactLogMessage(err.message));
  } else {
    console.error('[error] Unexpected server error occurred.');
  }

  return sendError(
    res,
    500,
    'INTERNAL_ERROR',
    env.isProduction ? 'An unexpected error occurred.' : err.message || 'Internal server error.'
  );
}
