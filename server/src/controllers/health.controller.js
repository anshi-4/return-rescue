import { getHealthStatus } from '../services/health.service.js';
import { sendSuccess } from '../utils/response.js';

export function handleGetHealth(_req, res) {
  const data = getHealthStatus();
  return sendSuccess(res, data, 200);
}
