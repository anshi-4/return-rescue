import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Return } from '../models/Return.js';
import { checkVariantStock, evaluateDecision } from '../services/decisionEngine.service.js';
import { ApiError } from '../utils/ApiError.js';
import { evaluateReturnEligibility } from '../utils/eligibility.util.js';
import { detectSafetyHazards } from '../utils/hazard.util.js';
import { sendSuccess } from '../utils/response.js';

export async function handleEvaluateDecision(req, res, next) {
  try {
    const { returnId } = req.body || {};

    if (returnId) {
      if (!mongoose.Types.ObjectId.isValid(returnId)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid returnId.');
      }

      const ret = await Return.findById(returnId).lean();
      if (!ret) {
        throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
      }

      const isBuyerOwner = String(ret.buyerId) === String(req.user._id);
      const isSellerOwner = String(ret.sellerId) === String(req.user._id);
      if (!isBuyerOwner && !isSellerOwner) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this return request.');
      }

      const product = await Product.findById(ret.productId).lean();
      const exchangeAvailable =
        ret.reason === 'WRONG_SIZE_OR_VARIANT'
          ? checkVariantStock(product, ret.answers?.requestedSize, ret.answers?.requestedVariant)
          : false;

      const decision = evaluateDecision({
        stage: ret.verifiedCondition && ret.verifiedCondition !== 'NOT_INSPECTED' ? 'INSPECTION' : 'INITIAL',
        eligibilityStatus: ret.eligibility?.status || 'ELIGIBLE',
        hasSafetyHazard: ret.hasSafetyHazard,
        safetyFlags: ret.safetyFlags || [],
        reason: ret.reason,
        category: product?.category || 'OTHER',
        answers: ret.answers || {},
        reportedCondition: ret.reportedCondition,
        verifiedCondition: ret.verifiedCondition,
        allowsExchange: product?.returnPolicy?.allowsExchange !== false,
        allowsTroubleshooting: product?.returnPolicy?.allowsTroubleshooting !== false,
        exchangeAvailable,
      });

      return sendSuccess(
        res,
        {
          eligibility: ret.eligibility,
          hasSafetyHazard: ret.hasSafetyHazard,
          decision,
          explanation: decision.explanation,
        },
        200
      );
    }

    // Preview mode for an order item owned by the buyer
    const { orderItemId, reason, answers = {}, safetyFlags = [], reportedCondition = 'UNKNOWN', description = '' } =
      req.body || {};

    if (!orderItemId || !mongoose.Types.ObjectId.isValid(orderItemId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide either returnId or a valid orderItemId.');
    }

    const order = await Order.findOne({ 'items._id': orderItemId }).lean();
    if (!order) {
      throw new ApiError(404, 'NOT_FOUND', 'Order item not found.');
    }

    const isBuyerOwner = String(order.buyerId) === String(req.user._id);
    const isSellerOwner = String(order.sellerId) === String(req.user._id);
    if (!isBuyerOwner && !isSellerOwner) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this order item.');
    }

    const item = order.items.find((i) => String(i._id) === String(orderItemId));
    const product = await Product.findById(item.productId).lean();
    const windowDays = Math.max(
      env.defaultReturnWindowDays,
      product?.returnPolicy?.windowDays || env.defaultReturnWindowDays
    );

    const eligibility = evaluateReturnEligibility({
      deliveredAt: order.deliveredAt,
      windowDays,
    });
    const hazard = detectSafetyHazards({ safetyFlags, description, answers });
    const exchangeAvailable =
      reason === 'WRONG_SIZE_OR_VARIANT'
        ? checkVariantStock(product, answers?.requestedSize, answers?.requestedVariant)
        : false;

    const decision = evaluateDecision({
      stage: 'INITIAL',
      eligibilityStatus: eligibility.status,
      hasSafetyHazard: hazard.hasSafetyHazard,
      safetyFlags: hazard.safetyFlags,
      reason: reason || 'OTHER',
      category: product?.category || 'OTHER',
      answers,
      reportedCondition,
      allowsExchange: product?.returnPolicy?.allowsExchange !== false,
      allowsTroubleshooting: product?.returnPolicy?.allowsTroubleshooting !== false,
      exchangeAvailable,
    });

    return sendSuccess(
      res,
      {
        eligibility,
        hasSafetyHazard: hazard.hasSafetyHazard,
        decision,
        explanation: decision.explanation,
      },
      200
    );
  } catch (err) {
    return next(err);
  }
}
