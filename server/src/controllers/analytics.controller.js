import {
  getAnalyticsInterventions,
  getAnalyticsOverview,
  getAnalyticsProducts,
  getAnalyticsReasons,
  getAnalyticsRecovery,
  getAnalyticsRiver,
} from '../services/analytics.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleOverview(req, res, next) {
  try {
    const data = await getAnalyticsOverview(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleReasons(req, res, next) {
  try {
    const data = await getAnalyticsReasons(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleProducts(req, res, next) {
  try {
    const data = await getAnalyticsProducts(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleRecovery(req, res, next) {
  try {
    const data = await getAnalyticsRecovery(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleInterventions(req, res, next) {
  try {
    const data = await getAnalyticsInterventions(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleRiver(req, res, next) {
  try {
    const data = await getAnalyticsRiver(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}
