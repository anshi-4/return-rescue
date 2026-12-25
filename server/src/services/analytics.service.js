import { RECOVERY_ROUTES, ROUTE_STATUSES } from '../config/constants.js';
import { Intervention } from '../models/Intervention.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { RecoveryRecord } from '../models/RecoveryRecord.js';
import { Return } from '../models/Return.js';

const REVERSE_LOGISTICS_ROUTES = new Set(['RESALE', 'REPAIR', 'DONATION', 'RECYCLING']);

function parseDateFilter(query = {}, dateField = 'createdAt') {
  const range = {};
  if (query.from) {
    const d = new Date(query.from);
    if (!Number.isNaN(d.getTime())) range.$gte = d;
  }
  if (query.to) {
    const d = new Date(query.to);
    if (!Number.isNaN(d.getTime())) range.$lte = d;
  }
  return Object.keys(range).length > 0 ? { [dateField]: range } : {};
}

/**
 * Returns IDs of seller returns that qualify as VERIFIED PREVENTED RETURNS:
 * 1. Return has resolutionType === 'PREVENTED_BY_INTERVENTION'
 * 2. Has a COMPLETED, successful === true Intervention (TROUBLESHOOTING or EXCHANGE)
 * 3. Has NO reverse-logistics RecoveryRecord (RESALE, REPAIR, DONATION, RECYCLING)
 * 4. No subsequent return was created on the same orderItemId after this return
 */
async function computeVerifiedPreventedReturnIds(returns) {
  if (returns.length === 0) return new Set();

  const candidateReturns = returns.filter(
    (r) => r.resolutionType === 'PREVENTED_BY_INTERVENTION'
  );
  if (candidateReturns.length === 0) return new Set();

  const candidateIds = candidateReturns.map((r) => r._id);
  const candidateOrderItemIds = candidateReturns.map((r) => r.orderItemId);

  const [successfulInterventions, reverseRecords, relatedReturns] = await Promise.all([
    Intervention.find({
      returnId: { $in: candidateIds },
      type: { $in: ['TROUBLESHOOTING', 'EXCHANGE'] },
      status: ROUTE_STATUSES.COMPLETED,
      successful: true,
    })
      .select('returnId')
      .lean(),
    RecoveryRecord.find({
      returnId: { $in: candidateIds },
      route: { $in: Array.from(REVERSE_LOGISTICS_ROUTES) },
    })
      .select('returnId')
      .lean(),
    Return.find({
      orderItemId: { $in: candidateOrderItemIds },
    })
      .select('_id orderItemId createdAt')
      .lean(),
  ]);

  const hasVerifiedSuccess = new Set(successfulInterventions.map((i) => String(i.returnId)));
  const hasReverseLogistics = new Set(reverseRecords.map((r) => String(r.returnId)));

  const verifiedIds = new Set();
  for (const ret of candidateReturns) {
    const idStr = String(ret._id);
    if (!hasVerifiedSuccess.has(idStr)) continue;
    if (hasReverseLogistics.has(idStr)) continue;

    // Exclude if ANY return followed later on the same orderItemId
    const followedByAnotherReturn = relatedReturns.some(
      (other) =>
        String(other.orderItemId) === String(ret.orderItemId) &&
        String(other._id) !== idStr &&
        new Date(other.createdAt).getTime() >= new Date(ret.createdAt).getTime()
    );
    if (followedByAnotherReturn) continue;

    verifiedIds.add(idStr);
  }

  return verifiedIds;
}

export const ANALYTICS_FORMULAS = Object.freeze({
  returnRatePercent:
    '(returnCount for product ÷ total ordered items for product) × 100. Shown as blank when ordered items = 0.',
  preventedReturns:
    'Count of returns where an EXCHANGE or TROUBLESHOOTING intervention reached COMPLETED with successful=true, resolutionType=PREVENTED_BY_INTERVENTION, no reverse-logistics RecoveryRecord exists, and no subsequent return followed on the same orderItemId. SUGGESTED and ACCEPTED items are NEVER counted.',
  avgDecisionTimeHours:
    'Average of (decidedAt − createdAt) in hours across returns with a recorded seller decision. Blank when zero returns have been decided.',
  estimatedNetSavingsPaise:
    'sum(recoveredValuePaise) − sum(estimatedCostPaise) across COMPLETED recovery records only. Seller-entered estimates; blank when zero recovery records are completed.',
});

export async function getAnalyticsOverview(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const returns = await Return.find({ sellerId, ...dateFilter }).lean();
  const returnIds = returns.map((r) => r._id);

  const [preventedSet, completedRecoveryRecords, hasDemoOrders] = await Promise.all([
    computeVerifiedPreventedReturnIds(returns),
    RecoveryRecord.find({
      sellerId,
      recoveryStatus: ROUTE_STATUSES.COMPLETED,
      ...(returnIds.length > 0 ? { returnId: { $in: returnIds } } : {}),
    }).lean(),
    Order.exists({ sellerId, isDemo: true }),
  ]);

  const containsDemoData = returns.some((r) => r.isDemo) || Boolean(hasDemoOrders);

  const totalReturns = returns.length;
  const pendingReview = returns.filter((r) => r.status === 'UNDER_REVIEW').length;
  const exceptionReview = returns.filter((r) => r.status === 'EXCEPTION_REVIEW').length;
  const approvedReturns = returns.filter((r) => r.status === 'APPROVED').length;
  const rejectedReturns = returns.filter((r) => r.status === 'REJECTED').length;
  const preventedReturns = preventedSet.size;

  const decidedReturns = returns.filter((r) => Boolean(r.decidedAt));
  const avgDecisionTimeHours =
    decidedReturns.length > 0
      ? Number(
          (
            decidedReturns.reduce(
              (acc, r) =>
                acc +
                Math.max(0, new Date(r.decidedAt).getTime() - new Date(r.createdAt).getTime()) /
                  (1000 * 60 * 60),
              0
            ) / decidedReturns.length
          ).toFixed(2)
        )
      : null;

  const hasCompletedRecovery = completedRecoveryRecords.length > 0;
  const estimatedRecoveredPaise = hasCompletedRecovery
    ? completedRecoveryRecords.reduce((sum, rec) => sum + (rec.recoveredValuePaise || 0), 0)
    : null;
  const estimatedCostPaise = hasCompletedRecovery
    ? completedRecoveryRecords.reduce((sum, rec) => sum + (rec.estimatedCostPaise || 0), 0)
    : null;
  const estimatedNetSavingsPaise = hasCompletedRecovery
    ? estimatedRecoveredPaise - estimatedCostPaise
    : null;

  return {
    totalReturns,
    pendingReview,
    exceptionReview,
    approvedReturns,
    rejectedReturns,
    preventedReturns,
    avgDecisionTimeHours,
    decidedReturnsCount: decidedReturns.length,
    completedRecoveryCount: completedRecoveryRecords.length,
    estimatedRecoveredPaise,
    estimatedCostPaise,
    estimatedNetSavingsPaise,
    labels: {
      containsDemoData,
      includesEstimates: hasCompletedRecovery,
    },
    formulas: ANALYTICS_FORMULAS,
  };
}

export async function getAnalyticsReasons(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const returns = await Return.find({ sellerId, ...dateFilter }).select('reason isDemo').lean();
  const total = returns.length;
  const counts = new Map();

  for (const r of returns) {
    counts.set(r.reason, (counts.get(r.reason) || 0) + 1);
  }

  const items = Array.from(counts.entries())
    .map(([reason, count]) => ({
      reason,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : null,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalReturns: total,
    items,
    labels: {
      containsDemoData: returns.some((r) => r.isDemo),
      includesEstimates: false,
    },
  };
}

export async function getAnalyticsProducts(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const [products, orders, returns] = await Promise.all([
    Product.find({ sellerId }).select('name category isDemo').lean(),
    Order.find({ sellerId, status: { $ne: 'CANCELLED' } }).select('items isDemo').lean(),
    Return.find({ sellerId, ...dateFilter }).select('productId isDemo').lean(),
  ]);

  const orderItemCounts = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const key = String(item.productId);
      orderItemCounts.set(key, (orderItemCounts.get(key) || 0) + 1);
    }
  }

  const returnCounts = new Map();
  for (const ret of returns) {
    const key = String(ret.productId);
    returnCounts.set(key, (returnCounts.get(key) || 0) + 1);
  }

  const items = products
    .map((p) => {
      const key = String(p._id);
      const orderItemCount = orderItemCounts.get(key) || 0;
      const returnCount = returnCounts.get(key) || 0;
      const returnRatePercent =
        orderItemCount > 0 ? Number(((returnCount / orderItemCount) * 100).toFixed(1)) : null;

      return {
        productId: key,
        name: p.name,
        category: p.category,
        orderItemCount,
        returnCount,
        returnRatePercent,
      };
    })
    .sort((a, b) => b.returnCount - a.returnCount || a.name.localeCompare(b.name));

  return {
    items,
    labels: {
      containsDemoData:
        orders.some((o) => o.isDemo) || returns.some((r) => r.isDemo),
      includesEstimates: false,
    },
    formula: ANALYTICS_FORMULAS.returnRatePercent,
  };
}

export async function getAnalyticsRecovery(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const records = await RecoveryRecord.find({ sellerId, ...dateFilter }).lean();

  const routeDistribution = Object.fromEntries(
    Object.values(RECOVERY_ROUTES).map((route) => [route, 0])
  );
  const completedCounts = Object.fromEntries(
    Object.values(RECOVERY_ROUTES).map((route) => [route, 0])
  );

  let failedCount = 0;
  let completedTotal = 0;
  let recoveredSum = 0;
  let costSum = 0;

  for (const rec of records) {
    routeDistribution[rec.route] = (routeDistribution[rec.route] || 0) + 1;
    if (rec.recoveryStatus === ROUTE_STATUSES.COMPLETED) {
      completedCounts[rec.route] = (completedCounts[rec.route] || 0) + 1;
      completedTotal += 1;
      recoveredSum += rec.recoveredValuePaise || 0;
      costSum += rec.estimatedCostPaise || 0;
    } else if (rec.recoveryStatus === ROUTE_STATUSES.FAILED) {
      failedCount += 1;
    }
  }

  const hasDemoReturns = Boolean(await Return.exists({ sellerId, isDemo: true }));

  return {
    totalRecords: records.length,
    routeDistribution,
    completedCounts,
    failedCount,
    completedTotal,
    estimatedRecoveredPaise: completedTotal > 0 ? recoveredSum : null,
    estimatedCostPaise: completedTotal > 0 ? costSum : null,
    estimatedNetPaise: completedTotal > 0 ? recoveredSum - costSum : null,
    labels: {
      containsDemoData: hasDemoReturns,
      includesEstimates: completedTotal > 0,
    },
    formula: ANALYTICS_FORMULAS.estimatedNetSavingsPaise,
  };
}

export async function getAnalyticsInterventions(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const returns = await Return.find({ sellerId, ...dateFilter }).lean();
  const returnIds = returns.map((r) => r._id);

  const [interventions, preventedSet] = await Promise.all([
    returnIds.length > 0
      ? Intervention.find({ returnId: { $in: returnIds } }).lean()
      : [],
    computeVerifiedPreventedReturnIds(returns),
  ]);

  return {
    suggestedCount: interventions.filter((i) => i.status === ROUTE_STATUSES.SUGGESTED).length,
    acceptedCount: interventions.filter((i) => i.buyerResponse === 'ACCEPTED').length,
    declinedCount: interventions.filter((i) => i.buyerResponse === 'DECLINED').length,
    completedSuccessfulCount: interventions.filter(
      (i) => i.status === ROUTE_STATUSES.COMPLETED && i.successful === true
    ).length,
    completedFailedCount: interventions.filter((i) => i.status === ROUTE_STATUSES.FAILED).length,
    preventedReturnsCount: preventedSet.size,
    labels: {
      containsDemoData: returns.some((r) => r.isDemo),
      includesEstimates: false,
    },
    note: ANALYTICS_FORMULAS.preventedReturns,
  };
}

/**
 * Computes flow counts for the "River of Returns" diagram.
 * Every return enters once and flows into its current outcome bucket (counts sum to totalReturns).
 */
export async function getAnalyticsRiver(sellerId, query = {}) {
  const dateFilter = parseDateFilter(query, 'createdAt');
  const returns = await Return.find({ sellerId, ...dateFilter }).lean();
  const returnIds = returns.map((r) => r._id);

  const [preventedSet, recoveryRecords] = await Promise.all([
    computeVerifiedPreventedReturnIds(returns),
    returnIds.length > 0
      ? RecoveryRecord.find({ returnId: { $in: returnIds } })
          .sort({ createdAt: -1 })
          .lean()
      : [],
  ]);

  // Prefer COMPLETED recovery record per return; otherwise latest active record
  const primaryRouteByReturn = new Map();
  for (const rec of recoveryRecords) {
    const key = String(rec.returnId);
    const existing = primaryRouteByReturn.get(key);
    if (!existing) {
      primaryRouteByReturn.set(key, rec);
    } else if (
      existing.recoveryStatus !== ROUTE_STATUSES.COMPLETED &&
      rec.recoveryStatus === ROUTE_STATUSES.COMPLETED
    ) {
      primaryRouteByReturn.set(key, rec);
    }
  }

  const routeFlows = {
    EXCHANGE: 0,
    TROUBLESHOOTING: 0,
    RESALE: 0,
    REPAIR: 0,
    DONATION: 0,
    RECYCLING: 0,
  };
  let pendingOrReview = 0;
  let rejectedOrCancelled = 0;

  for (const ret of returns) {
    const idStr = String(ret._id);
    if (preventedSet.has(idStr)) {
      if (ret.decision?.ruleId === 'R04_WRONG_SIZE_EXCHANGE') {
        routeFlows.EXCHANGE += 1;
      } else {
        routeFlows.TROUBLESHOOTING += 1;
      }
      continue;
    }

    const rec = primaryRouteByReturn.get(idStr);
    if (rec && Object.prototype.hasOwnProperty.call(routeFlows, rec.route)) {
      routeFlows[rec.route] += 1;
      continue;
    }

    if (ret.status === 'REJECTED' || ret.status === 'CANCELLED') {
      rejectedOrCancelled += 1;
    } else {
      pendingOrReview += 1;
    }
  }

  return {
    totalReturns: returns.length,
    routes: routeFlows,
    pendingOrReview,
    rejectedOrCancelled,
    preventedCount: preventedSet.size,
    labels: {
      containsDemoData: returns.some((r) => r.isDemo),
      includesEstimates: false,
    },
  };
}
