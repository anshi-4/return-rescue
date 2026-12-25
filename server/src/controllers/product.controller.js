import {
  createProduct,
  getProductById,
  listProducts,
  setProductArchiveState,
  updateProduct,
} from '../services/product.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleListProducts(req, res, next) {
  try {
    const data = await listProducts(req.query, req.user || null);
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleGetProduct(req, res, next) {
  try {
    const product = await getProductById(req.params.id, req.user || null);
    return sendSuccess(res, { product }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleCreateProduct(req, res, next) {
  try {
    const product = await createProduct(req.user._id, req.validatedBody);
    return sendSuccess(res, { product }, 201);
  } catch (err) {
    return next(err);
  }
}

export async function handleUpdateProduct(req, res, next) {
  try {
    const product = await updateProduct(req.params.id, req.user._id, req.validatedBody);
    return sendSuccess(res, { product }, 200);
  } catch (err) {
    return next(err);
  }
}

export async function handleArchiveProduct(req, res, next) {
  try {
    const product = await setProductArchiveState(
      req.params.id,
      req.user._id,
      req.validatedBody.isActive
    );
    return sendSuccess(res, { product }, 200);
  } catch (err) {
    return next(err);
  }
}
