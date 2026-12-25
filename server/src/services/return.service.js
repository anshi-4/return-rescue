import { env } from '../config/env.js';
import { RETURN_REASONS, RETURN_STATUSES, ROUTE_STATUSES } from '../config/constants.js';
import { AiAssessment } from '../models/AiAssessment.js';
import { Intervention } from '../models/Intervention.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { RecoveryRecord } from '../models/RecoveryRecord.js';
import { Return } from '../models/Return.js';
import { ReturnEvent } from '../models/ReturnEvent.js';
import { ApiError } from '../utils/ApiError.js';
import { evaluateReturnEligibility } from '../utils/eligibility.util.js';
import { detectSafetyHazards } from '../utils/hazard.util.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.util.js';
import { withOptionalTransaction } from '../utils/transaction.util.js';
import {
  assertReturnTransition,
  checkVariantStock,
  evaluateBuyerDeclineDecision,
  evaluateDecision,
} from './decisionEngine.service.js';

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

  // Pull product policy & variant stock from DB (window may extend beyond 7 days, never shorten below 7)
  const product = await Product.findById(orderItem.productId)
    .select('category variants returnPolicy')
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

  // Check exact variant stock ONLY when buyer requests an exchange
  const exchangeAvailable =
    payload.reason === 'WRONG_SIZE_OR_VARIANT'
      ? checkVariantStock(
          product,
          payload.answers?.requestedSize,
          payload.answers?.requestedVariant
        )
      : false;

  // Deterministic decision engine (before inspection, routes are proposals only)
  const decisionResult = evaluateDecision({
    stage: 'INITIAL',
    eligibilityStatus: eligibility.status,
    hasSafetyHazard,
    safetyFlags,
    reason: payload.reason,
    category: product?.category || 'OTHER',
    answers: payload.answers,
    reportedCondition: payload.reportedCondition,
    allowsExchange: product?.returnPolicy?.allowsExchange !== false,
    allowsTroubleshooting: product?.returnPolicy?.allowsTroubleshooting !== false,
    exchangeAvailable,
    now,
  });

  const initialStatus = decisionResult.initialStatus;
  const { interventionPlan, initialStatus: _discardStatus, ...decisionSnapshot } = decisionResult;

  // Multi-record write: Return + optional Intervention + initial immutable ReturnEvent inside a transaction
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
            decision: decisionSnapshot,
            status: initialStatus,
            isActive: true,
            isDemo: Boolean(order.isDemo),
          },
        ],
        opts
      );

      let interventions = [];
      if (interventionPlan) {
        const [createdIntervention] = await Intervention.create(
          [
            {
              returnId: createdReturn._id,
              type: interventionPlan.type,
              description: interventionPlan.description,
              steps: interventionPlan.steps,
              requestedExchange: interventionPlan.requestedExchange,
              source: 'RULE_ENGINE',
              status: ROUTE_STATUSES.SUGGESTED,
              buyerResponse: 'PENDING',
            },
          ],
          opts
        );
        interventions = [createdIntervention.toObject()];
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
            note: `Return requested (${payload.reason}). ${decisionSnapshot.explanation}`,
            metadata: {
              eligibilityStatus: eligibility.status,
              ruleId: decisionSnapshot.ruleId,
              suggestedRoute: decisionSnapshot.suggestedRoute,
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
        interventions,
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

  const [events, interventions, recoveryRecords, latestAiAssessment] = await Promise.all([
    ReturnEvent.find({ returnId: ret._id }).sort({ timestamp: 1 }).lean(),
    Intervention.find({ returnId: ret._id }).sort({ createdAt: -1 }).lean(),
    RecoveryRecord.find({ returnId: ret._id }).sort({ createdAt: -1 }).lean(),
    AiAssessment.findOne({ returnId: ret._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return { return: ret, events, interventions, recoveryRecords, latestAiAssessment };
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
    assertReturnTransition(previousStatus, RETURN_STATUSES.CANCELLED);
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

export async function respondToIntervention(returnId, interventionId, buyerId, { response, note = '' }) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.buyerId.equals(buyerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only respond to suggestions on your own returns.');
    }

    const intervention = await Intervention.findOne({ _id: interventionId, returnId: ret._id }, null, opts);
    if (!intervention) {
      throw new ApiError(404, 'NOT_FOUND', 'Suggested intervention not found.');
    }
    if (intervention.status !== ROUTE_STATUSES.SUGGESTED) {
      throw new ApiError(
        400,
        'INVALID_TRANSITION',
        `Cannot respond to an intervention with status "${intervention.status}".`
      );
    }

    const now = new Date();
    const previousStatus = ret.status;

    if (response === 'ACCEPTED') {
      intervention.buyerResponse = 'ACCEPTED';
      intervention.buyerResponseNote = note;
      intervention.status = ROUTE_STATUSES.ACCEPTED;
      intervention.acceptedAt = now;
      await intervention.save(opts);

      await ReturnEvent.create(
        [
          {
            returnId: ret._id,
            eventType: 'INTERVENTION_RESPONSE',
            previousStatus,
            newStatus: ret.status,
            changedBy: buyerId,
            changedByRole: 'BUYER',
            note: `Buyer accepted suggested ${intervention.type}.${note ? ` Note: ${note}` : ''}`,
            metadata: { interventionId: intervention._id, type: intervention.type, response: 'ACCEPTED' },
          },
        ],
        opts
      );
    } else {
      intervention.buyerResponse = 'DECLINED';
      intervention.buyerResponseNote = note;
      intervention.status = ROUTE_STATUSES.FAILED;
      intervention.successful = false;
      intervention.completedAt = now;
      await intervention.save(opts);

      assertReturnTransition(previousStatus, RETURN_STATUSES.UNDER_REVIEW);
      const declineDecision = evaluateBuyerDeclineDecision(now);
      const { initialStatus: nextStatus, ...decisionSnapshot } = declineDecision;

      ret.status = nextStatus;
      ret.decision = decisionSnapshot;
      await ret.save(opts);

      await ReturnEvent.create(
        [
          {
            returnId: ret._id,
            eventType: 'INTERVENTION_RESPONSE',
            previousStatus,
            newStatus: nextStatus,
            changedBy: buyerId,
            changedByRole: 'BUYER',
            note: `Buyer declined suggested ${intervention.type}. ${decisionSnapshot.explanation}${note ? ` Note: ${note}` : ''}`,
            metadata: { interventionId: intervention._id, type: intervention.type, response: 'DECLINED' },
          },
        ],
        opts
      );
    }

    return {
      intervention: intervention.toObject(),
      return: ret.toObject(),
    };
  });
}

export async function recordInterventionOutcome(
  returnId,
  interventionId,
  buyerId,
  { successful, note = '' }
) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.buyerId.equals(buyerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only update outcomes on your own returns.');
    }

    const intervention = await Intervention.findOne({ _id: interventionId, returnId: ret._id }, null, opts);
    if (!intervention) {
      throw new ApiError(404, 'NOT_FOUND', 'Intervention not found.');
    }
    if (
      intervention.status !== ROUTE_STATUSES.ACCEPTED &&
      intervention.status !== ROUTE_STATUSES.IN_PROGRESS
    ) {
      throw new ApiError(
        400,
        'INVALID_TRANSITION',
        `Cannot record outcome while intervention is "${intervention.status}".`
      );
    }

    const now = new Date();
    const previousStatus = ret.status;
    intervention.completedAt = now;
    intervention.successful = successful;

    if (successful) {
      assertReturnTransition(previousStatus, RETURN_STATUSES.CLOSED);
      intervention.status = ROUTE_STATUSES.COMPLETED;
      await intervention.save(opts);

      ret.status = RETURN_STATUSES.CLOSED;
      ret.resolutionType =
        intervention.type === 'EXCHANGE' ? 'EXCHANGED' : 'PREVENTED_BY_INTERVENTION';
      ret.closedAt = now;
      await ret.save(opts);

      await ReturnEvent.create(
        [
          {
            returnId: ret._id,
            eventType: 'INTERVENTION_RESPONSE',
            previousStatus,
            newStatus: RETURN_STATUSES.CLOSED,
            changedBy: buyerId,
            changedByRole: 'BUYER',
            note: `${intervention.type} succeeded. Return closed as ${ret.resolutionType}.${note ? ` Note: ${note}` : ''}`,
            metadata: { interventionId: intervention._id, type: intervention.type, successful: true },
          },
        ],
        opts
      );
    } else {
      assertReturnTransition(previousStatus, RETURN_STATUSES.UNDER_REVIEW);
      intervention.status = ROUTE_STATUSES.FAILED;
      await intervention.save(opts);

      const fallback = evaluateDecision({
        stage: 'INITIAL',
        eligibilityStatus: ret.eligibility?.status || 'ELIGIBLE',
        hasSafetyHazard: ret.hasSafetyHazard,
        safetyFlags: ret.safetyFlags || [],
        reason: ret.reason,
        reportedCondition: ret.reportedCondition,
        troubleshootingFailedOrDeclined: true,
        now,
      });
      const { interventionPlan: _p, initialStatus: _s, ...decisionSnapshot } = fallback;

      ret.status = RETURN_STATUSES.UNDER_REVIEW;
      ret.decision = decisionSnapshot;
      await ret.save(opts);

      await ReturnEvent.create(
        [
          {
            returnId: ret._id,
            eventType: 'INTERVENTION_RESPONSE',
            previousStatus,
            newStatus: RETURN_STATUSES.UNDER_REVIEW,
            changedBy: buyerId,
            changedByRole: 'BUYER',
            note: `${intervention.type} did not resolve the issue. Return moved to UNDER_REVIEW.${note ? ` Note: ${note}` : ''}`,
            metadata: { interventionId: intervention._id, type: intervention.type, successful: false },
          },
        ],
        opts
      );
    }

    return {
      intervention: intervention.toObject(),
      return: ret.toObject(),
    };
  });
}

export async function assessAndInspectReturn(
  returnId,
  sellerId,
  { verifiedCondition, note = '' }
) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.sellerId.equals(sellerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only inspect returns belonging to your products.');
    }

    const previousStatus = ret.status;
    // Allow inspection from ITEM_RECEIVED (moves to INSPECTED) or re-assessment while INSPECTED
    if (previousStatus !== RETURN_STATUSES.INSPECTED) {
      assertReturnTransition(previousStatus, RETURN_STATUSES.INSPECTED);
    }

    const decisionResult = evaluateDecision({
      stage: 'INSPECTION',
      eligibilityStatus: ret.eligibility?.status || 'ELIGIBLE',
      hasSafetyHazard: ret.hasSafetyHazard,
      safetyFlags: ret.safetyFlags || [],
      reason: ret.reason,
      reportedCondition: ret.reportedCondition,
      verifiedCondition,
      now: new Date(),
    });
    const { interventionPlan: _p, initialStatus: _s, ...decisionSnapshot } = decisionResult;

    ret.verifiedCondition = verifiedCondition;
    ret.decision = decisionSnapshot;
    ret.status = RETURN_STATUSES.INSPECTED;
    await ret.save(opts);

    await ReturnEvent.create(
      [
        {
          returnId: ret._id,
          eventType: 'DECISION_EVALUATED',
          previousStatus,
          newStatus: RETURN_STATUSES.INSPECTED,
          changedBy: sellerId,
          changedByRole: 'SELLER',
          note: `Inspection recorded (${verifiedCondition}). ${decisionSnapshot.explanation}${note ? ` Seller note: ${note}` : ''}`,
          metadata: {
            verifiedCondition,
            ruleId: decisionSnapshot.ruleId,
            suggestedRoute: decisionSnapshot.suggestedRoute,
          },
        },
      ],
      opts
    );

    return {
      return: ret.toObject(),
      decision: decisionSnapshot,
    };
  });
}

export async function recordSellerDecision(
  returnId,
  sellerId,
  { action, suggestedRoute = null, reason }
) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.sellerId.equals(sellerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only decide returns belonging to your products.');
    }

    const now = new Date();
    const previousStatus = ret.status;
    let recoveryRecord = null;

    if (action === 'APPROVE') {
      assertReturnTransition(previousStatus, RETURN_STATUSES.APPROVED);
      ret.status = RETURN_STATUSES.APPROVED;
      ret.sellerDecisionReason = reason;
      if (!ret.decidedAt) ret.decidedAt = now;
      if (suggestedRoute) {
        ret.decision = {
          ...(ret.decision || {}),
          suggestedRoute,
          isProposal: false,
          evaluatedBy: 'SELLER',
          evaluatedAt: now,
          explanation: reason,
        };
      }
      await ret.save(opts);

      if (suggestedRoute) {
        const [createdRec] = await RecoveryRecord.create(
          [
            {
              returnId: ret._id,
              productId: ret.productId,
              sellerId,
              route: suggestedRoute,
              conditionAfterInspection: ret.verifiedCondition || 'NOT_INSPECTED',
              recoveryStatus: ROUTE_STATUSES.SUGGESTED,
              isValueEstimate: true,
              notes: reason,
            },
          ],
          opts
        );
        recoveryRecord = createdRec.toObject();
      }
    } else if (action === 'REJECT') {
      assertReturnTransition(previousStatus, RETURN_STATUSES.REJECTED);
      ret.status = RETURN_STATUSES.REJECTED;
      ret.resolutionType = 'REJECTED';
      ret.sellerDecisionReason = reason;
      if (!ret.decidedAt) ret.decidedAt = now;
      ret.closedAt = now;
      await ret.save(opts);
    } else if (action === 'MODIFY_ROUTE') {
      // Override route with required recorded reason
      ret.decision = {
        ...(ret.decision || {}),
        ruleId: 'SELLER_OVERRIDE',
        suggestedRoute,
        isProposal: false,
        reasonCode: 'SELLER_MODIFIED_ROUTE',
        explanation: `Seller selected ${suggestedRoute}: ${reason}`,
        evaluatedBy: 'SELLER',
        evaluatedAt: now,
      };
      ret.sellerDecisionReason = reason;
      if (!ret.decidedAt) ret.decidedAt = now;
      await ret.save(opts);

      const [createdRec] = await RecoveryRecord.create(
        [
          {
            returnId: ret._id,
            productId: ret.productId,
            sellerId,
            route: suggestedRoute,
            conditionAfterInspection: ret.verifiedCondition || 'NOT_INSPECTED',
            recoveryStatus: ROUTE_STATUSES.SUGGESTED,
            isValueEstimate: true,
            notes: `Seller route override: ${reason}`,
          },
        ],
        opts
      );
      recoveryRecord = createdRec.toObject();
    }

    await ReturnEvent.create(
      [
        {
          returnId: ret._id,
          eventType: 'SELLER_DECISION',
          previousStatus,
          newStatus: ret.status,
          changedBy: sellerId,
          changedByRole: 'SELLER',
          note: `Seller decision (${action}${suggestedRoute ? ` → ${suggestedRoute}` : ''}): ${reason}`,
          metadata: { action, suggestedRoute },
        },
      ],
      opts
    );

    return {
      return: ret.toObject(),
      recoveryRecord,
    };
  });
}

export async function updateReturnStatus(returnId, sellerId, { newStatus, note, refundStatus }) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.sellerId.equals(sellerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only update returns belonging to your products.');
    }

    const previousStatus = ret.status;
    assertReturnTransition(previousStatus, newStatus);

    ret.status = newStatus;
    if (refundStatus) {
      ret.refundStatus = refundStatus;
    }
    if (newStatus === RETURN_STATUSES.CLOSED) {
      ret.closedAt = new Date();
      if (ret.resolutionType === 'PENDING') {
        ret.resolutionType = 'RETURN_COMPLETED';
      }
    }
    await ret.save(opts);

    await ReturnEvent.create(
      [
        {
          returnId: ret._id,
          eventType: 'STATUS_CHANGE',
          previousStatus,
          newStatus,
          changedBy: sellerId,
          changedByRole: 'SELLER',
          note,
          metadata: refundStatus ? { refundStatus } : {},
        },
      ],
      opts
    );

    return ret.toObject();
  });
}
