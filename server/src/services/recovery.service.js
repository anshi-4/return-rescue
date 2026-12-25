import { RECOVERY_ROUTES, ROUTE_STATUSES } from '../config/constants.js';
import { RecoveryRecord } from '../models/RecoveryRecord.js';
import { Return } from '../models/Return.js';
import { ReturnEvent } from '../models/ReturnEvent.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.util.js';
import { withOptionalTransaction } from '../utils/transaction.util.js';
import { assertRecoveryTransition } from './decisionEngine.service.js';

export async function createRecoveryRecord(sellerId, payload) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const ret = await Return.findById(payload.returnId, null, opts);
    if (!ret) {
      throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
    }
    if (!ret.sellerId.equals(sellerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only manage recovery for your own returns.');
    }

    const [record] = await RecoveryRecord.create(
      [
        {
          returnId: ret._id,
          productId: ret.productId,
          sellerId,
          route: payload.route,
          conditionAfterInspection:
            payload.conditionAfterInspection !== 'NOT_INSPECTED'
              ? payload.conditionAfterInspection
              : ret.verifiedCondition || 'NOT_INSPECTED',
          recoveryStatus: ROUTE_STATUSES.SUGGESTED,
          recoveredValuePaise: payload.recoveredValuePaise,
          estimatedCostPaise: payload.estimatedCostPaise,
          isValueEstimate: true,
          notes: payload.notes,
        },
      ],
      opts
    );

    await ReturnEvent.create(
      [
        {
          returnId: ret._id,
          eventType: 'RECOVERY_UPDATE',
          previousStatus: ret.status,
          newStatus: ret.status,
          changedBy: sellerId,
          changedByRole: 'SELLER',
          note: `Recovery route ${payload.route} created (SUGGESTED).${payload.notes ? ` Note: ${payload.notes}` : ''}`,
          metadata: {
            recoveryRecordId: record._id,
            route: payload.route,
            recoveryStatus: ROUTE_STATUSES.SUGGESTED,
          },
        },
      ],
      opts
    );

    return record.toObject();
  });
}

export async function listSellerRecoveryRecords(sellerId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { sellerId };

  if (query.route && Object.values(RECOVERY_ROUTES).includes(query.route)) {
    filter.route = query.route;
  }
  if (query.recoveryStatus && Object.values(ROUTE_STATUSES).includes(query.recoveryStatus)) {
    filter.recoveryStatus = query.recoveryStatus;
  }
  if (query.returnId && /^[a-f\d]{24}$/i.test(query.returnId)) {
    filter.returnId = query.returnId;
  }

  const [items, totalItems] = await Promise.all([
    RecoveryRecord.find(filter)
      .populate('productId', 'name category pricePaise')
      .populate('returnId', 'status reason verifiedCondition isDemo orderId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    RecoveryRecord.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function updateRecoveryStatus(recordId, sellerId, updates) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const record = await RecoveryRecord.findById(recordId, null, opts);
    if (!record) {
      throw new ApiError(404, 'NOT_FOUND', 'Recovery record not found.');
    }
    if (!record.sellerId.equals(sellerId)) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only update your own recovery records.');
    }

    assertRecoveryTransition(record.recoveryStatus, updates.recoveryStatus);

    const previousStatus = record.recoveryStatus;
    record.recoveryStatus = updates.recoveryStatus;

    if (updates.conditionAfterInspection !== undefined) {
      record.conditionAfterInspection = updates.conditionAfterInspection;
    }
    if (updates.recoveredValuePaise !== undefined) {
      record.recoveredValuePaise = updates.recoveredValuePaise;
    }
    if (updates.estimatedCostPaise !== undefined) {
      record.estimatedCostPaise = updates.estimatedCostPaise;
    }
    if (updates.notes !== undefined) {
      record.notes = updates.notes;
    }
    if (updates.recoveryStatus === ROUTE_STATUSES.COMPLETED) {
      record.completedAt = new Date();
    }

    await record.save(opts);

    const ret = await Return.findById(record.returnId, null, opts);
    if (ret) {
      await ReturnEvent.create(
        [
          {
            returnId: ret._id,
            eventType: 'RECOVERY_UPDATE',
            previousStatus: ret.status,
            newStatus: ret.status,
            changedBy: sellerId,
            changedByRole: 'SELLER',
            note: `Recovery route ${record.route} updated: ${previousStatus} → ${updates.recoveryStatus}.${updates.notes ? ` Note: ${updates.notes}` : ''}`,
            metadata: {
              recoveryRecordId: record._id,
              route: record.route,
              previousRecoveryStatus: previousStatus,
              newRecoveryStatus: updates.recoveryStatus,
            },
          },
        ],
        opts
      );
    }

    return {
      recoveryRecord: record.toObject(),
      return: ret ? ret.toObject() : null,
    };
  });
}

export async function getSellerRecoverySummary(sellerId) {
  const records = await RecoveryRecord.find({ sellerId }).lean();

  const byRoute = Object.fromEntries(Object.values(RECOVERY_ROUTES).map((r) => [r, 0]));
  const byStatus = Object.fromEntries(Object.values(ROUTE_STATUSES).map((s) => [s, 0]));

  let estimatedRecoveredPaise = 0;
  let estimatedCostPaise = 0;

  for (const rec of records) {
    byRoute[rec.route] = (byRoute[rec.route] || 0) + 1;
    byStatus[rec.recoveryStatus] = (byStatus[rec.recoveryStatus] || 0) + 1;
    if (rec.recoveryStatus === ROUTE_STATUSES.COMPLETED) {
      estimatedRecoveredPaise += rec.recoveredValuePaise || 0;
      estimatedCostPaise += rec.estimatedCostPaise || 0;
    }
  }

  return {
    byRoute,
    byStatus,
    totalRecords: records.length,
    estimatedRecoveredPaise,
    estimatedCostPaise,
    estimatedNetPaise: estimatedRecoveredPaise - estimatedCostPaise,
    isEstimate: true,
  };
}
