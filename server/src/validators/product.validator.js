import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

function isSafeHttpsUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeVariants(rawVariants) {
  if (rawVariants === undefined) return undefined;
  if (!Array.isArray(rawVariants)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'variants must be an array.');
  }
  if (rawVariants.length > 50) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A product can have at most 50 variants.');
  }

  return rawVariants.map((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      throw new ApiError(400, 'VALIDATION_ERROR', `Variant #${idx + 1} must be an object.`);
    }
    if (!Number.isInteger(entry.stock) || entry.stock < 0) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `Variant #${idx + 1} stock must be a non-negative integer.`
      );
    }
    return {
      sku: typeof entry.sku === 'string' ? entry.sku.trim().slice(0, 60) : '',
      size: typeof entry.size === 'string' ? entry.size.trim().slice(0, 40) : '',
      variant: typeof entry.variant === 'string' ? entry.variant.trim().slice(0, 60) : '',
      stock: entry.stock,
    };
  });
}

function sanitizeReturnPolicy(rawPolicy) {
  if (rawPolicy === undefined) return undefined;
  if (!rawPolicy || typeof rawPolicy !== 'object' || Array.isArray(rawPolicy)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'returnPolicy must be an object.');
  }

  const windowDays = rawPolicy.windowDays ?? 7;
  if (!Number.isInteger(windowDays) || windowDays < 7 || windowDays > 90) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'returnPolicy.windowDays must be a whole number between 7 and 90.'
    );
  }

  return {
    windowDays,
    allowsExchange: rawPolicy.allowsExchange !== false,
    allowsTroubleshooting: rawPolicy.allowsTroubleshooting !== false,
    notes: typeof rawPolicy.notes === 'string' ? rawPolicy.notes.trim().slice(0, 400) : '',
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    if (!isValidObjectId(req.params[paramName])) {
      return next(
        new ApiError(400, 'VALIDATION_ERROR', `Invalid ID format for "${paramName}".`)
      );
    }
    return next();
  };
}

export function validateCreateProduct(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    }

    const { name, description, category, pricePaise, imageUrl, inventory, variants, returnPolicy } =
      req.body;

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 150) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Product name must be 2–150 characters.');
    }
    if (typeof description !== 'string' || description.trim().length < 2 || description.trim().length > 2000) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Description must be 2–2000 characters.');
    }
    if (!PRODUCT_CATEGORIES.includes(category)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `Category must be one of: ${PRODUCT_CATEGORIES.join(', ')}.`
      );
    }
    if (!Number.isInteger(pricePaise) || pricePaise < 0) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'pricePaise must be a non-negative integer (INR paise).'
      );
    }
    if (!Number.isInteger(inventory) || inventory < 0) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'inventory must be a non-negative whole number.'
      );
    }
    if (imageUrl !== undefined && !isSafeHttpsUrl(imageUrl)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'imageUrl must be a valid https:// URL.');
    }

    const cleanedVariants = sanitizeVariants(variants) || [];
    const cleanedPolicy = sanitizeReturnPolicy(returnPolicy) || {
      windowDays: 7,
      allowsExchange: true,
      allowsTroubleshooting: true,
      notes: '',
    };

    req.validatedBody = {
      name: name.trim(),
      description: description.trim(),
      category,
      pricePaise,
      inventory,
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
      variants: cleanedVariants,
      returnPolicy: cleanedPolicy,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateUpdateProduct(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'sellerId')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'sellerId cannot be modified.');
    }

    const updates = {};
    const { name, description, category, pricePaise, imageUrl, inventory, variants, returnPolicy } =
      req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 150) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Product name must be 2–150 characters.');
      }
      updates.name = name.trim();
    }
    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length < 2 || description.trim().length > 2000) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Description must be 2–2000 characters.');
      }
      updates.description = description.trim();
    }
    if (category !== undefined) {
      if (!PRODUCT_CATEGORIES.includes(category)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Category must be one of: ${PRODUCT_CATEGORIES.join(', ')}.`
        );
      }
      updates.category = category;
    }
    if (pricePaise !== undefined) {
      if (!Number.isInteger(pricePaise) || pricePaise < 0) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'pricePaise must be a non-negative integer (INR paise).'
        );
      }
      updates.pricePaise = pricePaise;
    }
    if (inventory !== undefined) {
      if (!Number.isInteger(inventory) || inventory < 0) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'inventory must be a non-negative whole number.'
        );
      }
      updates.inventory = inventory;
    }
    if (imageUrl !== undefined) {
      if (!isSafeHttpsUrl(imageUrl)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'imageUrl must be a valid https:// URL.');
      }
      updates.imageUrl = typeof imageUrl === 'string' ? imageUrl.trim() : '';
    }
    if (variants !== undefined) {
      updates.variants = sanitizeVariants(variants);
    }
    if (returnPolicy !== undefined) {
      updates.returnPolicy = sanitizeReturnPolicy(returnPolicy);
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
    }

    req.validatedBody = updates;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function validateArchiveProduct(req, _res, next) {
  try {
    const isActive = req.body?.isActive;
    if (typeof isActive !== 'boolean') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'isActive must be a boolean (true or false).');
    }
    req.validatedBody = { isActive };
    return next();
  } catch (err) {
    return next(err);
  }
}
