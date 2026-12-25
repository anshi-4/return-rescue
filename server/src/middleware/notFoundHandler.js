import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(
    new ApiError(
      404,
      'NOT_FOUND',
      `Route ${req.method} ${req.originalUrl} was not found.`
    )
  );
}
