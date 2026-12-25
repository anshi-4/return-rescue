import { env } from '../config/env.js';
import { RETURN_REASONS, RETURN_STATUSES } from '../config/constants.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Return } from '../models/Return.js';
import { ReturnEvent } from '../models/ReturnEvent.js';
import { ApiError } from '../utils/ApiError.js';
import { evaluateReturnEligibility } from '../utils/eligibility.util.js';
import { detectSafetyHazards } from '../utils/hazard.util.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.util.js';
import { withOptionalTransaction } from '../utils/transaction.util.js';

const CANCELLABLE_STATUSES = [
  RETURN_STATUSES.REQUESTED,
  RETURN_STATUSES.EXCEPTION_REVIEW,
  RETURN_STATUSES.UNDER_REVIEW,
];

function determineInitialStatus({ eligibilityStatus, hasSafetyHazard }) {
  // Expired standard window ALWAYS goes to EXCEPTION_REVIEW (never auto-rejected)
  if (eligibilityStatus === 'EXPIRED_EXCEPTION_REVIEW') {
    return RETURN_STATUSES.EXCEPTION_REVIEW;
  }
  // Safety hazard or unrecorded delivery date goes directly to UNDER_REVIEW
  if (hasSafetyHazard || eligibilityStatus === 'WINDOW_NOT_STARTED') {
    return RETURN_STATUSES.UNDER_REVIEW;
  }
  // Phase 4 deterministic decision engine will propose routes / interventions from REQUESTED
  return RETURN_STATUSES.REQUESTED;
}

export async function createReturnRequest(buyerId, payload, now = new Date()) {
  const order = await Order.findById(payload.orderId);
  if (!order) {
    throw new ApiError(404, 'NOT_FOUND', 'Order not found.');
  }
  if (!order.buyerId.equals(buyerId)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only request returns for your own orders.');
  }
  if (order.status === 'CANCELLED') {
    throw new ApiError(400, 'INVALID_TRANSITION', 'Cannot request a return for a cancelled order.');
  }

  const orderItem = order.items.id(payload.orderItemId);
  if (!orderItem) {
    throw new ApiError(404, 'NOT_FOUND', 'Order item was not found in this order.');
  }

  // Pull product policy from DB (window may extend beyond 7 days, never shorten below 7)
  const product = await Product.findById(orderItem.productId)
    .select('returnPolicy.windowDays')
    .lean();
  const windowDays = Math.max(
    env.defaultReturnWindowDays,
    product?.returnPolicy?.windowDays || env.defaultReturnWindowDays
  );

  // Server-side 7-day Asia/Kolkata eligibility check
  const eligibility = evaluateReturnEligibility({
    deliveredAt: order.deliveredAt,
    windowDays,
    now,
  });

  // Safety hazard gate runs before any suggestion (P0)
  const { safetyFlags, hasSafetyHazard } = detectSafetyHazards({
    safetyFlags: payload.safetyFlags,
    description: payload.description,
    answers: payload.answers,
  });

  const initialStatus = determineInitialStatus({
    eligibilityStatus: eligibility.status,
    hasSafetyHazard,
  });

  // Multi-record write: Return + initial immutable ReturnEvent inside a transaction
  try {
    const result = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};

      const [createdReturn] = await Return.create(
        [
          {
            orderId: order._id,
            orderItemId: orderItem._id,
            buyerId,
            sellerId: order.sellerId,
            productId: orderItem.productId,
            // Full quantity & unitPricePaise copied strictly from database
            quantity: orderItem.quantity,
            unitPricePaise: orderItem.unitPricePaise,
            reason: payload.reason,
            description: payload.description,
            answers: payload.answers,
            safetyFlags,
            hasSafetyHazard,
            images: payload.images,
            reportedCondition: payload.reportedCondition,
            verifiedCondition: 'NOT_INSPECTED',
            eligibility,
            status: initialStatus,
            isActive: true,
            isDemo: Boolean(order.isDemo),
          },
        ],
        opts
      );

      const noteParts = [`Return requested (${payload.reason}).`, eligibility.note];
      if (hasSafetyHazard) {
        noteParts.push(
          `Safety flag detected (${safetyFlags.join(', ')}). Troubleshooting is strictly blocked.`
        );
      }

      const [initialEvent] = await ReturnEvent.create(
        [
          {
            returnId: createdReturn._id,
            eventType: 'STATUS_CHANGE',
            previousStatus: null,
            newStatus: initialStatus,
            changedBy: buyerId,
            changedByRole: 'BUYER',
            note: noteParts.join(' '),
            metadata: {
              eligibilityStatus: eligibility.status,
              hasSafetyHazard,
              safetyFlags,
            },
          },
        ],
        opts
      );

      return {
        returnDoc: createdReturn.toObject(),
        initialEvent: initialEvent.toObject(),
      };
    });

    return result;
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(
        409,
        'DUPLICATE_RETURN',
        'An active return request already exists for this order item.'
      );
    }
    throw err;
  }
}

export async function listBuyerReturns(buyerId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { buyerId };
  if (query.status && Object.values(RETURN_STATUSES).includes(query.status)) {
    filter.status = query.status;
  }
  if (query.reason && RETURN_REASONS.includes(query.reason)) {
    filter.reason = query.reason;
  }

  const [items, totalItems] = await Promise.all([
    Return.find(filter)
      .populate('productId', 'name category')
      .populate('orderId', 'orderNumber deliveredAt isDemo')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Return.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function listSellerReturns(sellerId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { sellerId };
  if (query.status && Object.values(RETURN_STATUSES).includes(query.status)) {
    filter.status = query.status;
  }
  if (query.reason && RETURN_REASONS.includes(query.reason)) {
    filter.reason = query.reason;
  }
  if (query.hasSafetyHazard === 'true') {
    filter.hasSafetyHazard = true;
  }

  const [items, totalItems] = await Promise.all([
    Return.find(filter)
      .populate('productId', 'name category')
      .populate('buyerId', 'name email')
      .populate('orderId', 'orderNumber deliveredAt isDemo')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Return.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function getReturnDetails(returnId, user) {
  const ret = await Return.findById(returnId)
    .populate('productId', 'name category pricePaise')
    .populate('orderId', 'orderNumber orderDate deliveredAt isDemo')
    .lean();

  if (!ret) {
    throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
  }

  const isBuyerOwner = String(ret.buyerId) === String(user._id);
  const isSellerOwner = String(ret.sellerId) === String(user._id);
  if (!isBuyerOwner && !isSellerOwner) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this return request.');
  }

  const events = await ReturnEvent.find({ returnId: ret._id })
    .sort({ timestamp: 1 })
    .lean();

  return { return: ret, events };
}

export async function getReturnTimeline(returnId, user) {
  const ret = await Return.findById(returnId).select('buyerId sellerId').lean();
  if (!ret) {
    throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
  }

  const isBuyerOwner = String(ret.buyerId) === String(user._id);
  const isSellerOwner = String(ret.sellerId) === String(user._id);
  if (!isBuyerOwner && !isSellerOwner) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this return timeline.');
  }

  return ReturnEvent.find({ returnId: ret._id }).sort({ timestamp: 1 }).lean();
}

export async function cancelReturnRequest(returnId, buyerId, note = '') {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.buyerId.equals(buyerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only cancel your own return requests.');
    }
    if (!CANCELLABLE_STATUSES.includes(ret.status)) {
      throw new ApiError(
        400,
        'INVALID_TRANSITION',
        `A return with status "${ret.status}" can no longer be cancelled.`
      );
    }

    const previousStatus = ret.status;
    ret.status = RETURN_STATUSES.CANCELLED;
    ret.resolutionType = 'CANCELLED';
    // Setting isActive: false releases the partial unique index so the buyer can re-open
    ret.isActive = false;
    await ret.save(opts);

    await ReturnEvent.create(
      [
        {
          returnId: ret._id,
          eventType: 'STATUS_CHANGE',
          previousStatus,
          newStatus: RETURN_STATUSES.CANCELLED,
          changedBy: buyerId,
          changedByRole: 'BUYER',
          note: note || 'Return cancelled by buyer. You may re-open a return later under the 7-day rules.',
        },
      ],
      opts
    );

    return ret.toObject();
  });
}
