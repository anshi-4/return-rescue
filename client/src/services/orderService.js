import { apiClient } from './apiClient';

export async function listMyOrdersRequest(params = {}) {
  const response = await apiClient.get('/orders/my', { params });
  return response.data.data;
}

export async function getOrderRequest(id) {
  const response = await apiClient.get(`/orders/${id}`);
  return response.data.data.order;
}

export async function createDemoOrderRequest(payload) {
  const response = await apiClient.post('/orders/demo', payload);
  return response.data.data.order;
}

export async function demoDeliverOrderRequest(id, deliveredAt) {
  const response = await apiClient.patch(`/orders/${id}/demo-deliver`, {
    deliveredAt,
  });
  return response.data.data.order;
}
