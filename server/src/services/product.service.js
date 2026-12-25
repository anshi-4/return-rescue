import { PRODUCT_CATEGORIES } from '../config/constants.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.util.js';

export async function listProducts(query = {}, viewer = null) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.category && PRODUCT_CATEGORIES.includes(query.category)) {
    filter.category = query.category;
  }

  const wantsMine = query.mine === 'true' && viewer?.role === 'SELLER';
  const wantsArchived = query.includeArchived === 'true';

  if (wantsMine) {
    filter.sellerId = viewer._id;
    if (!wantsArchived) {
      filter.isActive = true;
    }
  } else {
    // Public catalog shows active products only (archived products are hidden)
    filter.isActive = true;
    if (query.sellerId && /^[a-f\d]{24}$/i.test(query.sellerId)) {
      filter.sellerId = query.sellerId;
    }
  }

  if (typeof query.search === 'string' && query.search.trim()) {
    filter.$text = { $search: query.search.trim().slice(0, 100) };
  }

  const [items, totalItems] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, totalItems }),
  };
}

export async function getProductById(productId, viewer = null) {
  const product = await Product.findById(productId).lean();
  if (!product) {
    throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  }

  if (!product.isActive) {
    const isOwningSeller =
      viewer?.role === 'SELLER' && String(product.sellerId) === String(viewer._id);
    if (!isOwningSeller) {
      throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
    }
  }

  return product;
}

export async function createProduct(sellerId, payload) {
  const product = await Product.create({
    ...payload,
    sellerId,
    currency: 'INR',
    isActive: true,
    archivedAt: null,
  });

  return product.toObject();
}

export async function updateProduct(productId, sellerId, updates) {
  const product = await Product.findById(productId);
  if (!product) {
    throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  }
  if (!product.sellerId.equals(sellerId)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only edit your own products.');
  }

  Object.assign(product, updates);
  await product.save();
  return product.toObject();
}

export async function setProductArchiveState(productId, sellerId, isActive) {
  const product = await Product.findById(productId);
  if (!product) {
    throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  }
  if (!product.sellerId.equals(sellerId)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only archive or restore your own products.');
  }

  product.isActive = isActive;
  product.archivedAt = isActive ? null : new Date();
  await product.save();
  return product.toObject();
}
