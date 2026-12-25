import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ORDER_STATUSES } from '../config/constants.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Return } from '../models/Return.js';
import { ApiError } from '../utils/ApiError.js';
import { evaluateReturnEligibility } from '../utils/eligibility.util.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.util.js';

function generateOrderNumber() {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RR-${year}-${suffix}`;
}

async function attachReturnMetadata(orders) {
  const itemIds = orders.flatMap((order) => order.items.map((item) => item._id));
  if (itemIds.length === 0) return orders;

  const activeReturns = await Return.find({
    orderItemId: { $in: itemIds },
    isActive: true,
  })
    .select('_id orderItemId status isActive eligibility createdAt')
    .lean();

  const returnByItemId = new Map(
    activeReturns.map((ret) => [String(ret.orderItemId), ret])
  );

  // Lookup return windowDays for referenced products
  const productIds = [...new Set(orders.flatMap((o) => o.items.map((i) => String(i.productId))))];
  const products = await Product.find({ _id: { $in: productIds } })
    .select('_id returnPolicy.windowDays')
    .lean();
  const windowByProductId = new Map(
    products.map((p) => [String(p._id), p.returnPolicy?.windowDays || env.defaultReturnWindowDays])
  );

  const now = new Date();
  return orders.map((order) => ({
    ...order,
    items: order.items.map((item) => {
      const windowDays = Math.max(
        env.defaultReturnWindowDays,
        windowByProductId.get(String(item.productId)) || env.defaultReturnWindowDays
      );
      return {
        ...item,
        activeReturn: returnByItemId.get(String(item._id)) || null,
        eligibilityPreview: evaluateReturnEligibility({
          deliveredAt: order.deliveredAt,
          windowDays,
          now,
        }),
      };
    }),
  }));
}

export async function listBuyerOrders(buyerId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { buyerId };
  if (query.status && ORDER_STATUSES.includes(query.status)) {
    filter.status = query.status;
  }

  const [orders, totalItems] = await Promise.all([
    Order.find(filter).sort({ orderDate: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);

  const enriched = await attachReturnMetadata(orders);
  return {
    items: enriched,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function listSellerOrders(sellerId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { sellerId };
  if (query.status && ORDER_STATUSES.includes(query.status)) {
    filter.status = query.status;
  }

  const [orders, totalItems] = await Promise.all([
    Order.find(filter).sort({ orderDate: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);

  return {
    items: orders,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function getOrderById(orderId, user) {
  const order = await Order.findById(orderId).lean();
  if (!order) {
    throw new ApiError(404, 'NOT_FOUND', 'Order not found.');
  }

  const isBuyerOwner = String(order.buyerId) === String(user._id);
  const isSellerOwner = String(order.sellerId) === String(user._id);
  if (!isBuyerOwner && !isSellerOwner) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this order.');
  }

  const [enriched] = await attachReturnMetadata([order]);
  return enriched;
}

/**
 * Dev/demo-only order creation using a REAL active product created by a seller.
 * Prices and sellerId are ALWAYS copied from MongoDB, never trusted from client.
 */
export async function createDemoOrder(buyerId, { productId, quantity, size, variant, deliveredDaysAgo }) {
  const product = await Product.findOne({ _id: productId, isActive: true }).lean();
  if (!product) {
    throw new ApiError(404, 'NOT_FOUND', 'Active product not found.');
  }

  const unitPricePaise = product.pricePaise;
  const totalPaise = unitPricePaise * quantity;

  const now = new Date();
  let deliveredAt = null;
  let status = 'PLACED';
  if (deliveredDaysAgo !== null) {
    deliveredAt = new Date(now.getTime() - deliveredDaysAgo * 24 * 60 * 60 * 1000);
    status = 'DELIVERED';
  }

  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    buyerId,
    sellerId: product.sellerId,
    items: [
      {
        productId: product._id,
        productNameSnapshot: product.name,
        categorySnapshot: product.category,
        quantity,
        size,
        variant,
        unitPricePaise,
      },
    ],
    totalPaise,
    currency: 'INR',
    orderDate: deliveredAt ? new Date(deliveredAt.getTime() - 2 * 24 * 60 * 60 * 1000) : now,
    deliveredAt,
    status,
    isDemo: true,
  });

  const [enriched] = await attachReturnMetadata([order.toObject()]);
  return enriched;
}

export async function demoDeliverOrder(orderId, user, deliveredAt) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, 'NOT_FOUND', 'Order not found.');
  }

  const isBuyerOwner = order.buyerId.equals(user._id);
  const isSellerOwner = order.sellerId.equals(user._id);
  if (!isBuyerOwner && !isSellerOwner) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this order.');
  }

  order.deliveredAt = deliveredAt;
  order.status = 'DELIVERED';
  await order.save();

  const [enriched] = await attachReturnMetadata([order.toObject()]);
  return enriched;
}
