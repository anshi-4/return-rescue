import mongoose from 'mongoose';
import {
  RECOVERY_ROUTES,
  REPORTED_CONDITIONS,
  ROUTE_STATUSES,
} from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const INSPECTION_CONDITIONS = [...REPORTED_CONDITIONS, 'NOT_INSPECTED', 'HAZARDOUS'];

function assertIntegerPaise(val, fieldName) {
  if (val === undefined) return 0;
  if (!Number.isInteger(val) || val < 0) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be a non-negative integer (INR paise).`
    );
  }
  return val;
}

export function validateCreateRecovery(req, _res, next) {
  try {
    const {
      returnId,
      route,
      conditionAfterInspection,
      recoveredValuePaise,
      estimatedCostPaise,
      notes,
    } = req.body || {};

    if (typeof returnId !== 'string' || !mongoose.Types.ObjectId.isValid(returnId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid returnId is required.');
    }
    if (!Object.values(RECOVERY_ROUTES).includes(route)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `route must be one of: ${Object.values(RECOVERY_ROUTES).join(', ')}.`
      );
    }

    const cond = conditionAfterInspection || 'NOT_INSPECTED';
    if (!INSPECTION_CONDITIONS.includes(cond)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid conditionAfterInspection value.');
    }

    req.validatedBody = {
      returnId,
      route,
      conditionAfterInspection: cond,
      recoveredValuePaise: assertIntegerPaise(recoveredValuePaise, 'recoveredValuePaise'),
      estimatedCostPaise: assertIntegerPaise(estimatedCostPaise, 'estimatedCostPaise'),
      notes: typeof notes === 'string' ? notes.trim().slice(0, 1000) : '',
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateUpdateRecoveryStatus(req, _res, next) {
  try {
    const {
      recoveryStatus,
      conditionAfterInspection,
      recoveredValuePaise,
      estimatedCostPaise,
      notes,
    } = req.body || {};

    if (!Object.values(ROUTE_STATUSES).includes(recoveryStatus)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `recoveryStatus must be one of: ${Object.values(ROUTE_STATUSES).join(', ')}.`
      );
    }

    const updates = { recoveryStatus };

    if (conditionAfterInspection !== undefined) {
      if (!INSPECTION_CONDITIONS.includes(conditionAfterInspection)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid conditionAfterInspection value.');
      }
      updates.conditionAfterInspection = conditionAfterInspection;
    }
    if (recoveredValuePaise !== undefined) {
      updates.recoveredValuePaise = assertIntegerPaise(recoveredValuePaise, 'recoveredValuePaise');
    }
    if (estimatedCostPaise !== undefined) {
      updates.estimatedCostPaise = assertIntegerPaise(estimatedCostPaise, 'estimatedCostPaise');
    }
    if (notes !== undefined) {
      updates.notes = typeof notes === 'string' ? notes.trim().slice(0, 1000) : '';
    }

    req.validatedBody = updates;
    return next();
  } catch (err) {
    return next(err);
  }
}
