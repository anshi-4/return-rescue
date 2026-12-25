import {
  createDemoOrder,
  demoDeliverOrder,
  getOrderById,
  listBuyerOrders,
  listSellerOrders,
} from '../services/order.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleListMyOrders(req, res, next) {
  try {
    const data = await listBuyerOrders(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleListSellerOrders(req, res, next) {
  try {
    const data = await listSellerOrders(req.user._id, req.query);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetOrder(req, res, next) {
  try {
    const order = await getOrderById(req.params.id, req.user);
    return sendSuccess(res, { order }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateDemoOrder(req, res, next) {
  try {
    const order = await createDemoOrder(req.user._id, req.validatedBody);
    return sendSuccess(res, { order }, 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleDemoDeliverOrder(req, res, next) {
  try {
    const order = await demoDeliverOrder(
      req.params.id,
      req.user,
      req.validatedBody.deliveredAt
    );
    return sendSuccess(res, { order }, 200);
  } catch (err) {
    return next(err);
  }
}
