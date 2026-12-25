import mongoose from 'mongoose';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_RETURN_IMAGES,
  RECOVERY_ROUTES,
  REPORTED_CONDITIONS,
  RETURN_REASONS,
  RETURN_STATUSES,
  SAFETY_FLAGS,
} from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

function validateReasonAnswers(reason, rawAnswers) {
  const answers = rawAnswers && typeof rawAnswers === 'object' && !Array.isArray(rawAnswers)
    ? rawAnswers
    : {};

  switch (reason) {
    case 'WRONG_SIZE_OR_VARIANT': {
      const receivedSize = String(answers.receivedSize || '').trim().slice(0, 60);
      const requestedSize = String(answers.requestedSize || '').trim().slice(0, 60);
      if (!receivedSize || !requestedSize) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Wrong size/variant requires both receivedSize and requestedSize.'
        );
      }
      return {
        receivedSize,
        requestedSize,
        tagsAttached: Boolean(answers.tagsAttached),
      };
    }

    case 'NOT_WORKING': {
      if (typeof answers.turnsOn !== 'boolean' || typeof answers.troubleshootingAttempted !== 'boolean') {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Not working requires boolean answers for turnsOn and troubleshootingAttempted.'
        );
      }
      return {
        turnsOn: answers.turnsOn,
        troubleshootingAttempted: answers.troubleshootingAttempted,
        issueStarted: String(answers.issueStarted || '').trim().slice(0, 200),
      };
    }

    case 'DAMAGED': {
      const allowedSeverity = ['MINOR', 'MODERATE', 'SEVERE'];
      const allowedPackaging = ['INTACT', 'DAMAGED', 'MISSING'];
      if (!allowedSeverity.includes(answers.damageSeverity)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Damaged returns require damageSeverity: MINOR, MODERATE, or SEVERE.'
        );
      }
      if (!allowedPackaging.includes(answers.packagingCondition)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Damaged returns require packagingCondition: INTACT, DAMAGED, or MISSING.'
        );
      }
      return {
        damageSeverity: answers.damageSeverity,
        packagingCondition: answers.packagingCondition,
        isFixable: typeof answers.isFixable === 'boolean' ? answers.isFixable : null,
      };
    }

    case 'NOT_AS_DESCRIBED': {
      const mismatchDetail = String(answers.mismatchDetail || '').trim().slice(0, 500);
      if (!mismatchDetail || typeof answers.opened !== 'boolean') {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Not as described requires mismatchDetail and boolean opened.'
        );
      }
      return { mismatchDetail, opened: answers.opened };
    }

    case 'NO_LONGER_NEEDED': {
      if (typeof answers.opened !== 'boolean' || typeof answers.originalPackaging !== 'boolean') {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'No longer needed requires boolean answers for opened and originalPackaging.'
        );
      }
      return {
        opened: answers.opened,
        originalPackaging: answers.originalPackaging,
      };
    }

    case 'MISSING_PARTS': {
      const missingPartsList = String(answers.missingPartsList || '').trim().slice(0, 500);
      const allowedPackaging = ['INTACT', 'DAMAGED', 'MISSING'];
      if (!missingPartsList || !allowedPackaging.includes(answers.packagingCondition)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Missing parts requires missingPartsList and packagingCondition (INTACT, DAMAGED, or MISSING).'
        );
      }
      return {
        missingPartsList,
        packagingCondition: answers.packagingCondition,
      };
    }

    case 'OTHER': {
      const details = String(answers.details || '').trim().slice(0, 600);
      if (!details) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Other reason requires details.');
      }
      return { details };
    }

    default:
      throw new ApiError(400, 'VALIDATION_ERROR', 'Unsupported return reason.');
  }
}

function validateImages(rawImages) {
  if (rawImages === undefined) return [];
  if (!Array.isArray(rawImages)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'images must be an array.');
  }
  if (rawImages.length > MAX_RETURN_IMAGES) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `At most ${MAX_RETURN_IMAGES} optional photos are allowed per return.`
    );
  }

  return rawImages.map((img, idx) => {
    if (!img || typeof img !== 'object') {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} must be an object.`);
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(img.url);
    } catch {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} has an invalid URL.`);
    }
    if (parsedUrl.protocol !== 'https:') {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} URL must use https://.`);
    }
    if (typeof img.publicId !== 'string' || !img.publicId.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} is missing publicId.`);
    }
    if (!ALLOWED_IMAGE_MIMES.includes(img.mimeType)) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} has unsupported mimeType.`);
    }
    if (!Number.isInteger(img.sizeBytes) || img.sizeBytes < 1) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Photo #${idx + 1} has invalid sizeBytes.`);
    }
    return {
      url: parsedUrl.toString(),
      publicId: img.publicId.trim().slice(0, 200),
      mimeType: img.mimeType,
      sizeBytes: img.sizeBytes,
    };
  });
}

export function validateCreateReturn(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    }

    const {
      orderId,
      orderItemId,
      reason,
      description,
      answers,
      reportedCondition,
      safetyFlags,
      images,
    } = req.body;

    if (!isValidObjectId(orderId) || !isValidObjectId(orderItemId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid orderId and orderItemId are required.');
    }

    if (!RETURN_REASONS.includes(reason)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `reason must be one of: ${RETURN_REASONS.join(', ')}.`
      );
    }

    if (!REPORTED_CONDITIONS.includes(reportedCondition)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `reportedCondition must be one of: ${REPORTED_CONDITIONS.join(', ')}.`
      );
    }

    const cleanedSafetyFlags = Array.isArray(safetyFlags)
      ? safetyFlags.filter((f) => SAFETY_FLAGS.includes(f))
      : [];

    const cleanedAnswers = validateReasonAnswers(reason, answers);
    const cleanedImages = validateImages(images);

    req.validatedBody = {
      orderId,
      orderItemId,
      reason,
      description: typeof description === 'string' ? description.trim().slice(0, 1500) : '',
      answers: cleanedAnswers,
      reportedCondition,
      safetyFlags: cleanedSafetyFlags,
      images: cleanedImages,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateCancelReturn(req, _res, next) {
  const rawNote = req.body?.note;
  req.validatedBody = {
    note: typeof rawNote === 'string' ? rawNote.trim().slice(0, 500) : '',
  };
  return next();
}

export function validateInterventionResponse(req, _res, next) {
  const response = req.body?.response;
  if (response !== 'ACCEPTED' && response !== 'DECLINED') {
    return next(
      new ApiError(400, 'VALIDATION_ERROR', 'response must be either ACCEPTED or DECLINED.')
    );
  }
  const rawNote = req.body?.note;
  req.validatedBody = {
    response,
    note: typeof rawNote === 'string' ? rawNote.trim().slice(0, 500) : '',
  };
  return next();
}

export function validateInterventionOutcome(req, _res, next) {
  const successful = req.body?.successful;
  if (typeof successful !== 'boolean') {
    return next(
      new ApiError(400, 'VALIDATION_ERROR', 'successful must be a boolean (true or false).')
    );
  }
  const rawNote = req.body?.note;
  req.validatedBody = {
    successful,
    note: typeof rawNote === 'string' ? rawNote.trim().slice(0, 500) : '',
  };
  return next();
}

export function validateAssessReturn(req, _res, next) {
  const verifiedCondition = req.body?.verifiedCondition;
  if (!REPORTED_CONDITIONS.includes(verifiedCondition)) {
    return next(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        `verifiedCondition must be one of: ${REPORTED_CONDITIONS.join(', ')}.`
      )
    );
  }
  const rawNote = req.body?.note;
  req.validatedBody = {
    verifiedCondition,
    note: typeof rawNote === 'string' ? rawNote.trim().slice(0, 500) : '',
  };
  return next();
}

export function validateSellerDecision(req, _res, next) {
  const action = req.body?.action;
  if (!['APPROVE', 'REJECT', 'MODIFY_ROUTE'].includes(action)) {
    return next(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        'action must be one of: APPROVE, REJECT, or MODIFY_ROUTE.'
      )
    );
  }

  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason || reason.length < 3 || reason.length > 1000) {
    return next(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        'A plain-English reason (3–1000 characters) is required for every seller decision.'
      )
    );
  }

  const suggestedRoute = req.body?.suggestedRoute;
  if (suggestedRoute !== undefined && suggestedRoute !== null && suggestedRoute !== '') {
    if (!Object.values(RECOVERY_ROUTES).includes(suggestedRoute)) {
      return next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          `suggestedRoute must be one of: ${Object.values(RECOVERY_ROUTES).join(', ')}.`
        )
      );
    }
  }

  if (action === 'MODIFY_ROUTE' && !suggestedRoute) {
    return next(
      new ApiError(400, 'VALIDATION_ERROR', 'suggestedRoute is required when action is MODIFY_ROUTE.')
    );
  }

  req.validatedBody = {
    action,
    suggestedRoute: suggestedRoute || null,
    reason,
  };
  return next();
}

export function validateStatusUpdate(req, _res, next) {
  const newStatus = req.body?.newStatus;
  if (!Object.values(RETURN_STATUSES).includes(newStatus)) {
    return next(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        `newStatus must be one of: ${Object.values(RETURN_STATUSES).join(', ')}.`
      )
    );
  }

  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 1000) : '';
  if (!note) {
    return next(
      new ApiError(400, 'VALIDATION_ERROR', 'A note is required when updating return status.')
    );
  }

  const refundStatus = req.body?.refundStatus;
  if (
    refundStatus !== undefined &&
    !['NOT_APPLICABLE', 'SIMULATED_PENDING', 'SIMULATED_COMPLETED'].includes(refundStatus)
  ) {
    return next(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid refundStatus value.')
    );
  }

  req.validatedBody = {
    newStatus,
    note,
    refundStatus: refundStatus || undefined,
  };
  return next();
}
