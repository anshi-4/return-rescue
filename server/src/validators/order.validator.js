import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function validateCreateDemoOrder(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    }

    const { productId, quantity, size, variant, deliveredDaysAgo } = req.body;

    if (typeof productId !== 'string' || !mongoose.Types.ObjectId.isValid(productId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid productId is required.');
    }

    const qty = quantity === undefined ? 1 : quantity;
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'quantity must be an integer between 1 and 20.');
    }

    let parsedDaysAgo = null;
    if (deliveredDaysAgo !== undefined && deliveredDaysAgo !== null && deliveredDaysAgo !== '') {
      if (!Number.isInteger(deliveredDaysAgo) || deliveredDaysAgo < 0 || deliveredDaysAgo > 60) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'deliveredDaysAgo must be an integer between 0 and 60, or null.'
        );
      }
      parsedDaysAgo = deliveredDaysAgo;
    }

    // Never read pricePaise, unitPricePaise, totalPaise, or sellerId from client!
    req.validatedBody = {
      productId,
      quantity: qty,
      size: typeof size === 'string' ? size.trim().slice(0, 40) : '',
      variant: typeof variant === 'string' ? variant.trim().slice(0, 60) : '',
      deliveredDaysAgo: parsedDaysAgo,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateDemoDeliver(req, _res, next) {
  try {
    const rawDate = req.body?.deliveredAt;
    if (rawDate === undefined || rawDate === null || rawDate === '') {
      req.validatedBody = { deliveredAt: new Date() };
      return next();
    }

    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'deliveredAt must be a valid ISO date string.');
    }

    req.validatedBody = { deliveredAt: parsed };
    return next();
  } catch (err) {
    return next(err);
  }
}
