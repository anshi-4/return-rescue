import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function requireDemoFeatures(_req, _res, next) {
  if (!env.enableDemoFeatures) {
    return next(
      new ApiError(
        403,
        'DEMO_FEATURES_DISABLED',
        'Demo endpoints are disabled. Set ENABLE_DEMO_FEATURES=true only in a demo/development environment.'
      )
    );
  }
  return next();
}
