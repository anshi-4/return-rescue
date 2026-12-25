import { RETURN_WINDOW_TIMEZONE } from '../config/constants.js';

// Asia/Kolkata is fixed UTC+05:30 with no daylight saving time.
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/**
 * Calculates the exact UTC Date representing 23:59:59.999 Asia/Kolkata
 * on the `windowDays`-th calendar day after `deliveredAt`.
 */
export function computeReturnWindowEndsAt(deliveredAt, windowDays = 7) {
  if (!deliveredAt) return null;
  const delivered = deliveredAt instanceof Date ? deliveredAt : new Date(deliveredAt);
  if (Number.isNaN(delivered.getTime())) return null;

  // Shift UTC timestamp into IST clock fields so getUTC* returns IST calendar date
  const istShifted = new Date(delivered.getTime() + IST_OFFSET_MS);
  const year = istShifted.getUTCFullYear();
  const month = istShifted.getUTCMonth();
  const day = istShifted.getUTCDate();

  // 23:59:59.999 on (delivery date + windowDays) in IST, converted back to UTC
  const istEndMs = Date.UTC(year, month, day + windowDays, 23, 59, 59, 999);
  return new Date(istEndMs - IST_OFFSET_MS);
}

/**
 * Evaluates server-side return eligibility strictly in Asia/Kolkata.
 * Never auto-rejects expired windows: returns EXPIRED_EXCEPTION_REVIEW.
 */
export function evaluateReturnEligibility({
  deliveredAt,
  windowDays = 7,
  now = new Date(),
}) {
  const evaluatedAt = now instanceof Date ? now : new Date(now);
  const safeWindowDays = Math.max(7, Number.isInteger(windowDays) ? windowDays : 7);

  if (!deliveredAt) {
    return {
      windowDays: safeWindowDays,
      deliveredAt: null,
      windowEndsAt: null,
      evaluatedAt,
      status: 'WINDOW_NOT_STARTED',
      timezone: RETURN_WINDOW_TIMEZONE,
      note: 'No delivery date is recorded yet, so the standard 7-day return window has not started.',
    };
  }

  const delivered = deliveredAt instanceof Date ? deliveredAt : new Date(deliveredAt);
  const windowEndsAt = computeReturnWindowEndsAt(delivered, safeWindowDays);

  if (evaluatedAt.getTime() <= windowEndsAt.getTime()) {
    return {
      windowDays: safeWindowDays,
      deliveredAt: delivered,
      windowEndsAt,
      evaluatedAt,
      status: 'ELIGIBLE',
      timezone: RETURN_WINDOW_TIMEZONE,
      note: `Within the ${safeWindowDays}-day standard return window (${RETURN_WINDOW_TIMEZONE}).`,
    };
  }

  return {
    windowDays: safeWindowDays,
    deliveredAt: delivered,
    windowEndsAt,
    evaluatedAt,
    status: 'EXPIRED_EXCEPTION_REVIEW',
    timezone: RETURN_WINDOW_TIMEZONE,
    note: `The standard ${safeWindowDays}-day return window has ended. This request is routed to EXCEPTION_REVIEW and is not automatically rejected.`,
  };
}
