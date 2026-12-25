export const ROLES = Object.freeze({
  BUYER: 'BUYER',
  SELLER: 'SELLER',
});

export const RETURN_STATUSES = Object.freeze({
  REQUESTED: 'REQUESTED',
  EXCEPTION_REVIEW: 'EXCEPTION_REVIEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  ITEM_RECEIVED: 'ITEM_RECEIVED',
  INSPECTED: 'INSPECTED',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
});

export const ROUTE_STATUSES = Object.freeze({
  SUGGESTED: 'SUGGESTED',
  ACCEPTED: 'ACCEPTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
});

export const RECOVERY_ROUTES = Object.freeze({
  EXCHANGE: 'EXCHANGE',
  TROUBLESHOOTING: 'TROUBLESHOOTING',
  RESALE: 'RESALE',
  REPAIR: 'REPAIR',
  DONATION: 'DONATION',
  RECYCLING: 'RECYCLING',
});

export const SAFETY_FLAGS = Object.freeze([
  'SMOKE',
  'BURNING_SMELL',
  'OVERHEATING',
  'SWOLLEN_BATTERY',
  'LIQUID_NEAR_ELECTRICALS',
]);

export const MAX_RETURN_IMAGES = 3;
export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIMES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export const RETURN_WINDOW_TIMEZONE = 'Asia/Kolkata';

export const PRODUCT_CATEGORIES = Object.freeze([
  'APPAREL',
  'FOOTWEAR',
  'ELECTRONICS',
  'HOME_KITCHEN',
  'ACCESSORIES',
  'OTHER',
]);

export const ORDER_STATUSES = Object.freeze([
  'PLACED',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

export const RETURN_REASONS = Object.freeze([
  'WRONG_SIZE_OR_VARIANT',
  'NOT_WORKING',
  'DAMAGED',
  'NOT_AS_DESCRIBED',
  'NO_LONGER_NEEDED',
  'MISSING_PARTS',
  'OTHER',
]);

export const REPORTED_CONDITIONS = Object.freeze([
  'UNOPENED',
  'UNUSED_OPENED',
  'LIGHTLY_USED',
  'DAMAGED_FIXABLE',
  'DAMAGED_UNUSABLE',
  'DEFECTIVE',
  'UNKNOWN',
]);

export const AUTH_COOKIE_NAME = 'rr_token';
export const CSRF_COOKIE_NAME = 'rr_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
