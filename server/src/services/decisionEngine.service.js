import { RECOVERY_ROUTES, RETURN_STATUSES, ROUTE_STATUSES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Allowed Return status transitions (from docs/decision-rules.md Section 5.1).
 * Terminal states: REJECTED, CLOSED, CANCELLED.
 */
export const RETURN_TRANSITIONS = Object.freeze({
  [RETURN_STATUSES.REQUESTED]: [
    RETURN_STATUSES.UNDER_REVIEW,
    RETURN_STATUSES.CLOSED,
    RETURN_STATUSES.CANCELLED,
  ],
  [RETURN_STATUSES.EXCEPTION_REVIEW]: [
    RETURN_STATUSES.UNDER_REVIEW,
    RETURN_STATUSES.APPROVED,
    RETURN_STATUSES.REJECTED,
    RETURN_STATUSES.CANCELLED,
  ],
  [RETURN_STATUSES.UNDER_REVIEW]: [
    RETURN_STATUSES.APPROVED,
    RETURN_STATUSES.REJECTED,
    RETURN_STATUSES.CANCELLED,
  ],
  [RETURN_STATUSES.APPROVED]: [
    RETURN_STATUSES.ITEM_RECEIVED,
    RETURN_STATUSES.CLOSED,
  ],
  [RETURN_STATUSES.ITEM_RECEIVED]: [
    RETURN_STATUSES.INSPECTED,
  ],
  [RETURN_STATUSES.INSPECTED]: [
    RETURN_STATUSES.CLOSED,
  ],
  [RETURN_STATUSES.REJECTED]: [],
  [RETURN_STATUSES.CLOSED]: [],
  [RETURN_STATUSES.CANCELLED]: [],
});

/**
 * Allowed Recovery route status transitions (from docs/decision-rules.md Section 5.2).
 * Terminal states: COMPLETED, FAILED.
 */
export const RECOVERY_TRANSITIONS = Object.freeze({
  [ROUTE_STATUSES.SUGGESTED]: [ROUTE_STATUSES.ACCEPTED, ROUTE_STATUSES.FAILED],
  [ROUTE_STATUSES.ACCEPTED]: [ROUTE_STATUSES.IN_PROGRESS, ROUTE_STATUSES.FAILED],
  [ROUTE_STATUSES.IN_PROGRESS]: [ROUTE_STATUSES.COMPLETED, ROUTE_STATUSES.FAILED],
  [ROUTE_STATUSES.COMPLETED]: [],
  [ROUTE_STATUSES.FAILED]: [],
});

export function isValidReturnTransition(fromStatus, toStatus) {
  const allowed = RETURN_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function assertReturnTransition(fromStatus, toStatus) {
  if (!isValidReturnTransition(fromStatus, toStatus)) {
    throw new ApiError(
      400,
      'INVALID_TRANSITION',
      `Cannot transition return from "${fromStatus}" to "${toStatus}".`
    );
  }
}

export function isValidRecoveryTransition(fromStatus, toStatus) {
  const allowed = RECOVERY_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function assertRecoveryTransition(fromStatus, toStatus) {
  if (!isValidRecoveryTransition(fromStatus, toStatus)) {
    throw new ApiError(
      400,
      'INVALID_TRANSITION',
      `Cannot transition recovery route from "${fromStatus}" to "${toStatus}".`
    );
  }
}

/**
 * Pure helper: checks whether a requested size/variant is in stock.
 * Offer exchange ONLY when a matching variant exists with stock > 0.
 */
export function checkVariantStock(product, requestedSize = '', requestedVariant = '') {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) {
    return false;
  }

  const targetSize = String(requestedSize || '').trim().toLowerCase();
  const targetVariant = String(requestedVariant || '').trim().toLowerCase();
  if (!targetSize && !targetVariant) {
    return false;
  }

  const match = variants.find((v) => {
    const vSize = String(v?.size || '').trim().toLowerCase();
    const vVar = String(v?.variant || '').trim().toLowerCase();
    const sizeMatches = !targetSize || vSize === targetSize || vVar === targetSize;
    const varMatches = !targetVariant || vVar === targetVariant || vSize === targetVariant;
    return sizeMatches && varMatches;
  });

  return Boolean(match && Number.isInteger(match.stock) && match.stock > 0);
}

/**
 * Safe, category-aware troubleshooting steps.
 * NEVER called when hasSafetyHazard === true.
 */
export function getSafeTroubleshootingSteps(category) {
  const common = [
    'Confirm the outlet or charging source works with another known device.',
    'Wait 30 seconds after switching off, then turn the product back on.',
  ];

  if (category === 'ELECTRONICS') {
    return [
      'Inspect the cable and connector visually (without opening the casing) for loose fit.',
      ...common,
      'If the product becomes warm or makes unusual sounds, stop immediately and decline troubleshooting.',
    ];
  }

  return [
    'Check that all removable parts or latches are seated firmly in place.',
    ...common,
    'If the problem continues, stop and decline troubleshooting to proceed with your return.',
  ];
}

/**
 * Pure decision result for when a buyer declines an alternative intervention.
 */
export function evaluateBuyerDeclineDecision(now = new Date()) {
  return {
    ruleId: 'R12_BUYER_DECLINED_ALT',
    suggestedRoute: 'STANDARD_RETURN',
    isProposal: false,
    reasonCode: 'BUYER_DECLINED_ALTERNATIVE',
    explanation:
      'You declined the suggested option. Your return continues directly to seller review with all return rights intact.',
    initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    exchangeAvailable: null,
    evaluatedBy: 'RULE_ENGINE',
    evaluatedAt: now,
    interventionPlan: null,
  };
}

/**
 * Pure decision engine following docs/decision-rules.md priority order.
 * - No database calls, no network calls, no side effects.
 * - Before inspection (stage = 'INITIAL'), routes are PROPOSALS ONLY.
 * - After inspection (stage = 'INSPECTION'), verifiedCondition is authoritative:
 *     UNOPENED / UNUSED_OPENED -> RESALE
 *     DAMAGED_FIXABLE          -> REPAIR
 *     LIGHTLY_USED             -> DONATION
 *     Otherwise                -> RECYCLING
 */
export function evaluateDecision({
  stage = 'INITIAL',
  eligibilityStatus = 'ELIGIBLE',
  hasSafetyHazard = false,
  safetyFlags = [],
  reason = 'OTHER',
  category = 'OTHER',
  answers = {},
  reportedCondition = 'UNKNOWN',
  verifiedCondition = 'NOT_INSPECTED',
  allowsExchange = true,
  allowsTroubleshooting = true,
  exchangeAvailable = false,
  troubleshootingFailedOrDeclined = false,
  now = new Date(),
}) {
  const evaluatedAt = now instanceof Date ? now : new Date(now);
  const makeDecision = (fields) => ({
    evaluatedBy: 'RULE_ENGINE',
    evaluatedAt,
    exchangeAvailable: fields.exchangeAvailable ?? null,
    interventionPlan: fields.interventionPlan ?? null,
    ...fields,
  });

  // P0: Safety Hazard Gate (HIGHEST authority — blocks ALL troubleshooting!)
  if (hasSafetyHazard || (Array.isArray(safetyFlags) && safetyFlags.length > 0)) {
    const flagText = safetyFlags.length > 0 ? ` (${safetyFlags.join(', ')})` : '';
    return makeDecision({
      ruleId: 'R00_SAFETY_HAZARD',
      suggestedRoute: 'SELLER_REVIEW',
      isProposal: false,
      reasonCode: 'SAFETY_HAZARD_DETECTED',
      explanation: `Safety flag detected${flagText}. For your safety, we have not suggested troubleshooting. Do not use or charge the item; the seller will review this directly.`,
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // Inspection stage: verifiedCondition is authoritative over reportedCondition
  const isInspection =
    stage === 'INSPECTION' ||
    (verifiedCondition && verifiedCondition !== 'NOT_INSPECTED');

  if (isInspection) {
    if (verifiedCondition === 'UNOPENED' || verifiedCondition === 'UNUSED_OPENED') {
      return makeDecision({
        ruleId: 'R08_UNOPENED_RESALE',
        suggestedRoute: RECOVERY_ROUTES.RESALE,
        isProposal: false,
        reasonCode: 'VERIFIED_RESALE_READY',
        explanation:
          'Seller inspection verified the item is unopened or unused, so it is routed to Resale.',
        initialStatus: RETURN_STATUSES.INSPECTED,
      });
    }

    if (verifiedCondition === 'DAMAGED_FIXABLE') {
      return makeDecision({
        ruleId: 'R09_DAMAGED_FIXABLE_REPAIR',
        suggestedRoute: RECOVERY_ROUTES.REPAIR,
        isProposal: false,
        reasonCode: 'VERIFIED_FIXABLE_DAMAGE',
        explanation:
          'Seller inspection verified the damage is fixable, so the item is routed to Repair instead of disposal.',
        initialStatus: RETURN_STATUSES.INSPECTED,
      });
    }

    if (verifiedCondition === 'LIGHTLY_USED') {
      return makeDecision({
        ruleId: 'R10_USABLE_NOT_RESALE_DONATION',
        suggestedRoute: RECOVERY_ROUTES.DONATION,
        isProposal: false,
        reasonCode: 'VERIFIED_DONATION_CANDIDATE',
        explanation:
          'Seller inspection verified the item is still usable but unsuitable for direct resale, so it is routed to Donation.',
        initialStatus: RETURN_STATUSES.INSPECTED,
      });
    }

    return makeDecision({
      ruleId: 'R11_UNUSABLE_RECYCLING',
      suggestedRoute: RECOVERY_ROUTES.RECYCLING,
      isProposal: false,
      reasonCode: 'VERIFIED_UNUSABLE_RECYCLING',
      explanation:
        'Seller inspection determined the item cannot reasonably be reused or repaired, so it is routed to responsible Recycling.',
      initialStatus: RETURN_STATUSES.INSPECTED,
    });
  }

  // P2a: Missing delivery date -> window has not started
  if (eligibilityStatus === 'WINDOW_NOT_STARTED') {
    return makeDecision({
      ruleId: 'R02_WINDOW_NOT_STARTED',
      suggestedRoute: 'SELLER_REVIEW',
      isProposal: true,
      reasonCode: 'NO_DELIVERY_DATE',
      explanation:
        'Your order has no recorded delivery date yet, so the standard 7-day return window has not started. The seller will review your request.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P2b: Expired 7-day window -> EXCEPTION_REVIEW (NEVER automatic rejection!)
  if (eligibilityStatus === 'EXPIRED_EXCEPTION_REVIEW') {
    return makeDecision({
      ruleId: 'R03_WINDOW_EXPIRED',
      suggestedRoute: 'SELLER_REVIEW',
      isProposal: true,
      reasonCode: 'WINDOW_EXPIRED_EXCEPTION',
      explanation:
        'The standard 7-day Asia/Kolkata return window has ended. Your request is not automatically rejected and has been sent for exception review.',
      initialStatus: RETURN_STATUSES.EXCEPTION_REVIEW,
    });
  }

  // P3a / P3b: Wrong size or variant
  if (reason === 'WRONG_SIZE_OR_VARIANT') {
    if (allowsExchange && exchangeAvailable) {
      return makeDecision({
        ruleId: 'R04_WRONG_SIZE_EXCHANGE',
        suggestedRoute: RECOVERY_ROUTES.EXCHANGE,
        isProposal: true,
        reasonCode: 'EXCHANGE_IN_STOCK',
        explanation:
          'Your requested size or variant is in stock. We propose an Exchange first, or you may decline and continue your return.',
        initialStatus: RETURN_STATUSES.REQUESTED,
        exchangeAvailable: true,
        interventionPlan: {
          type: RECOVERY_ROUTES.EXCHANGE,
          description: `Exchange "${answers.receivedSize || 'current'}" for "${answers.requestedSize || 'requested'}" (in stock).`,
          steps: [],
          requestedExchange: {
            size: String(answers.requestedSize || '').trim(),
            variant: String(answers.requestedVariant || '').trim(),
          },
        },
      });
    }

    return makeDecision({
      ruleId: 'R05_WRONG_SIZE_NO_STOCK',
      suggestedRoute: 'STANDARD_RETURN',
      isProposal: true,
      reasonCode: 'EXCHANGE_UNAVAILABLE',
      explanation:
        'The requested size or variant is currently out of stock (or exchange is disabled), so your request is moving directly to seller review.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
      exchangeAvailable: false,
    });
  }

  // P3c / P3d: Not working (safe troubleshooting only — P0 already blocked hazards above)
  if (reason === 'NOT_WORKING') {
    const alreadyTried = answers?.troubleshootingAttempted === true;
    if (allowsTroubleshooting && !alreadyTried && !troubleshootingFailedOrDeclined) {
      return makeDecision({
        ruleId: 'R06_NOT_WORKING_TROUBLESHOOT',
        suggestedRoute: RECOVERY_ROUTES.TROUBLESHOOTING,
        isProposal: true,
        reasonCode: 'SAFE_TROUBLESHOOTING_PROPOSED',
        explanation:
          'Because no safety hazard was reported, we propose quick safe troubleshooting steps first. You can decline these steps anytime and continue the return.',
        initialStatus: RETURN_STATUSES.REQUESTED,
        interventionPlan: {
          type: RECOVERY_ROUTES.TROUBLESHOOTING,
          description: 'Try these quick, non-hazardous checks before shipping the item back.',
          steps: getSafeTroubleshootingSteps(category),
          requestedExchange: null,
        },
      });
    }

    return makeDecision({
      ruleId: 'R07_NOT_WORKING_AFTER_TRY',
      suggestedRoute: 'STANDARD_RETURN',
      isProposal: true,
      reasonCode: 'TROUBLESHOOTING_ALREADY_ATTEMPTED',
      explanation:
        'Since troubleshooting did not resolve the issue (or was already tried/declined), your request is moving directly to seller review and inspection.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P3e: Pre-inspection Resale proposal
  if (reportedCondition === 'UNOPENED' || reportedCondition === 'UNUSED_OPENED') {
    return makeDecision({
      ruleId: 'R08_UNOPENED_RESALE',
      suggestedRoute: RECOVERY_ROUTES.RESALE,
      isProposal: true,
      reasonCode: 'PROPOSED_RESALE_PENDING_INSPECTION',
      explanation:
        'Because you reported the item as unopened or unused, this is a proposal to assess it for Resale after seller inspection.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P3f: Pre-inspection Repair proposal
  if (
    reportedCondition === 'DAMAGED_FIXABLE' ||
    ((reason === 'DAMAGED' || reason === 'MISSING_PARTS') &&
      (answers?.damageSeverity === 'MINOR' || answers?.damageSeverity === 'MODERATE'))
  ) {
    return makeDecision({
      ruleId: 'R09_DAMAGED_FIXABLE_REPAIR',
      suggestedRoute: RECOVERY_ROUTES.REPAIR,
      isProposal: true,
      reasonCode: 'PROPOSED_REPAIR_PENDING_INSPECTION',
      explanation:
        'The reported issue appears potentially fixable. This is a proposal to assess it for Repair after seller inspection.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P3g: Pre-inspection Donation proposal
  if (reportedCondition === 'LIGHTLY_USED') {
    return makeDecision({
      ruleId: 'R10_USABLE_NOT_RESALE_DONATION',
      suggestedRoute: RECOVERY_ROUTES.DONATION,
      isProposal: true,
      reasonCode: 'PROPOSED_DONATION_PENDING_INSPECTION',
      explanation:
        'The item is reported as lightly used. This is a proposal to assess it for Donation after seller inspection if it is unsuitable for direct resale.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P3h: Pre-inspection Recycling proposal
  if (reportedCondition === 'DAMAGED_UNUSABLE' || reportedCondition === 'DEFECTIVE') {
    return makeDecision({
      ruleId: 'R11_UNUSABLE_RECYCLING',
      suggestedRoute: RECOVERY_ROUTES.RECYCLING,
      isProposal: true,
      reasonCode: 'PROPOSED_RECYCLING_PENDING_INSPECTION',
      explanation:
        'The item is reported as unusable or defective. This is a proposal to assess it for responsible Recycling after seller inspection.',
      initialStatus: RETURN_STATUSES.UNDER_REVIEW,
    });
  }

  // P5: Default seller review
  return makeDecision({
    ruleId: 'R13_DEFAULT_SELLER_REVIEW',
    suggestedRoute: 'SELLER_REVIEW',
    isProposal: true,
    reasonCode: 'DEFAULT_MANUAL_REVIEW',
    explanation:
      'Your request needs a closer look. The seller will review the details and follow up with the next step.',
    initialStatus: RETURN_STATUSES.UNDER_REVIEW,
  });
}
