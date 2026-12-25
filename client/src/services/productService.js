import { apiClient } from './apiClient';

export async function listProductsRequest(params = {}) {
  const response = await apiClient.get('/products', { params });
  return response.data.data;
}

export async function createProductRequest(payload) {
  const response = await apiClient.post('/products', payload);
  return response.data.data.product;
}

export async function updateProductRequest(id, payload) {
  const response = await apiClient.patch(`/products/${id}`, payload);
  return response.data.data.product;
}

export async function archiveProductRequest(id, isActive) {
  const response = await apiClient.patch(`/products/${id}/archive`, { isActive });
  return response.data.data.product;
}
