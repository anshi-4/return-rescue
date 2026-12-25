import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertRecoveryTransition,
  assertReturnTransition,
  checkVariantStock,
  evaluateBuyerDeclineDecision,
  evaluateDecision,
} from '../../src/services/decisionEngine.service.js';

describe('Phase 4 Pure Decision Engine & State Transitions', () => {
  it('blocks troubleshooting completely when a safety hazard is present (P0)', () => {
    const res = evaluateDecision({
      stage: 'INITIAL',
      eligibilityStatus: 'ELIGIBLE',
      hasSafetyHazard: true,
      safetyFlags: ['OVERHEATING', 'SMOKE'],
      reason: 'NOT_WORKING',
      answers: { turnsOn: false, troubleshootingAttempted: false },
    });

    assert.equal(res.ruleId, 'R00_SAFETY_HAZARD');
    assert.equal(res.suggestedRoute, 'SELLER_REVIEW');
    assert.equal(res.initialStatus, 'UNDER_REVIEW');
    assert.equal(res.interventionPlan, null);
    assert.match(res.explanation, /not suggested troubleshooting/i);
  });

  it('offers EXCHANGE only when requested variant is in stock', () => {
    const product = {
      variants: [
        { sku: 'S', size: 'S', stock: 0 },
        { sku: 'L', size: 'L', stock: 4 },
      ],
    };

    assert.equal(checkVariantStock(product, 'L'), true);
    assert.equal(checkVariantStock(product, 'S'), false);
    assert.equal(checkVariantStock(product, 'XL'), false);
    assert.equal(checkVariantStock({ variants: [] }, 'L'), false);

    const available = evaluateDecision({
      reason: 'WRONG_SIZE_OR_VARIANT',
      answers: { receivedSize: 'M', requestedSize: 'L' },
      exchangeAvailable: true,
    });
    assert.equal(available.suggestedRoute, 'EXCHANGE');
    assert.equal(available.isProposal, true);
    assert.equal(available.initialStatus, 'REQUESTED');
    assert.equal(available.interventionPlan.type, 'EXCHANGE');

    const unavailable = evaluateDecision({
      reason: 'WRONG_SIZE_OR_VARIANT',
      answers: { receivedSize: 'M', requestedSize: 'S' },
      exchangeAvailable: false,
    });
    assert.equal(unavailable.ruleId, 'R05_WRONG_SIZE_NO_STOCK');
    assert.equal(unavailable.suggestedRoute, 'STANDARD_RETURN');
    assert.equal(unavailable.exchangeAvailable, false);
    assert.equal(unavailable.initialStatus, 'UNDER_REVIEW');
    assert.equal(unavailable.interventionPlan, null);
  });

  it('proposes safe TROUBLESHOOTING first and escalates when already attempted or declined', () => {
    const firstTry = evaluateDecision({
      reason: 'NOT_WORKING',
      category: 'ELECTRONICS',
      answers: { turnsOn: false, troubleshootingAttempted: false },
    });
    assert.equal(firstTry.suggestedRoute, 'TROUBLESHOOTING');
    assert.equal(firstTry.isProposal, true);
    assert.ok(firstTry.interventionPlan.steps.length >= 3);

    const failedTry = evaluateDecision({
      reason: 'NOT_WORKING',
      answers: { turnsOn: false, troubleshootingAttempted: true },
    });
    assert.equal(failedTry.ruleId, 'R07_NOT_WORKING_AFTER_TRY');
    assert.equal(failedTry.suggestedRoute, 'STANDARD_RETURN');
    assert.equal(failedTry.initialStatus, 'UNDER_REVIEW');

    const declined = evaluateBuyerDeclineDecision();
    assert.equal(declined.ruleId, 'R12_BUYER_DECLINED_ALT');
    assert.equal(declined.initialStatus, 'UNDER_REVIEW');
    assert.match(declined.explanation, /return rights intact/i);
  });

  it('marks routes before inspection as proposals only', () => {
    const resale = evaluateDecision({
      stage: 'INITIAL',
      reason: 'NO_LONGER_NEEDED',
      reportedCondition: 'UNOPENED',
    });
    assert.equal(resale.suggestedRoute, 'RESALE');
    assert.equal(resale.isProposal, true);

    const repair = evaluateDecision({
      stage: 'INITIAL',
      reason: 'DAMAGED',
      reportedCondition: 'DAMAGED_FIXABLE',
      answers: { damageSeverity: 'MINOR' },
    });
    assert.equal(repair.suggestedRoute, 'REPAIR');
    assert.equal(repair.isProposal, true);

    const donation = evaluateDecision({
      stage: 'INITIAL',
      reason: 'NOT_AS_DESCRIBED',
      reportedCondition: 'LIGHTLY_USED',
    });
    assert.equal(donation.suggestedRoute, 'DONATION');
    assert.equal(donation.isProposal, true);

    const recycling = evaluateDecision({
      stage: 'INITIAL',
      reason: 'DAMAGED',
      reportedCondition: 'DAMAGED_UNUSABLE',
    });
    assert.equal(recycling.suggestedRoute, 'RECYCLING');
    assert.equal(recycling.isProposal, true);
  });

  it('routes authoritatively after inspection: resale, repair, donation, recycling', () => {
    const rResale = evaluateDecision({ stage: 'INSPECTION', verifiedCondition: 'UNOPENED' });
    assert.equal(rResale.suggestedRoute, 'RESALE');
    assert.equal(rResale.isProposal, false);
    assert.equal(rResale.initialStatus, 'INSPECTED');

    const rRepair = evaluateDecision({ stage: 'INSPECTION', verifiedCondition: 'DAMAGED_FIXABLE' });
    assert.equal(rRepair.suggestedRoute, 'REPAIR');
    assert.equal(rRepair.isProposal, false);

    const rDonation = evaluateDecision({ stage: 'INSPECTION', verifiedCondition: 'LIGHTLY_USED' });
    assert.equal(rDonation.suggestedRoute, 'DONATION');
    assert.equal(rDonation.isProposal, false);

    const rRecycling = evaluateDecision({ stage: 'INSPECTION', verifiedCondition: 'DAMAGED_UNUSABLE' });
    assert.equal(rRecycling.suggestedRoute, 'RECYCLING');
    assert.equal(rRecycling.isProposal, false);
  });

  it('blocks invalid return and recovery status transitions', () => {
    assert.doesNotThrow(() => assertReturnTransition('UNDER_REVIEW', 'APPROVED'));
    assert.doesNotThrow(() => assertReturnTransition('APPROVED', 'ITEM_RECEIVED'));
    assert.doesNotThrow(() => assertReturnTransition('ITEM_RECEIVED', 'INSPECTED'));
    assert.doesNotThrow(() => assertReturnTransition('INSPECTED', 'CLOSED'));

    assert.throws(
      () => assertReturnTransition('REQUESTED', 'INSPECTED'),
      (err) => err.code === 'INVALID_TRANSITION' && err.statusCode === 400
    );
    assert.throws(
      () => assertReturnTransition('REJECTED', 'APPROVED'),
      (err) => err.code === 'INVALID_TRANSITION'
    );

    assert.doesNotThrow(() => assertRecoveryTransition('SUGGESTED', 'ACCEPTED'));
    assert.doesNotThrow(() => assertRecoveryTransition('ACCEPTED', 'IN_PROGRESS'));
    assert.doesNotThrow(() => assertRecoveryTransition('IN_PROGRESS', 'FAILED'));

    assert.throws(
      () => assertRecoveryTransition('SUGGESTED', 'COMPLETED'),
      (err) => err.code === 'INVALID_TRANSITION' && err.statusCode === 400
    );
    assert.throws(
      () => assertRecoveryTransition('FAILED', 'IN_PROGRESS'),
      (err) => err.code === 'INVALID_TRANSITION'
    );
  });
});
