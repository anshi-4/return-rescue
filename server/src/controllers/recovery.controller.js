import {
  createRecoveryRecord,
  getSellerRecoverySummary,
  listSellerRecoveryRecords,
  updateRecoveryStatus,
} from '../services/recovery.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleCreateRecovery(req, res, next) {
  try {
    const recoveryRecord = await createRecoveryRecord(req.user._id, req.validatedBody);
    return sendSuccess(res, { recoveryRecord }, 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleListRecovery(req, res, next) {
  try {
    const data = await listSellerRecoveryRecords(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateRecoveryStatus(req, res, next) {
  try {
    const data = await updateRecoveryStatus(req.params.id, req.user._id, req.validatedBody);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleRecoverySummary(req, res, next) {
  try {
    const summary = await getSellerRecoverySummary(req.user._id);
    return sendSuccess(res, summary, 200);
  } catch (err) {
    return next(err);
  }
}
