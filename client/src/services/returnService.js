import { apiClient } from './apiClient';

export async function uploadReturnImageRequest(file) {
  const formData = new FormData();
  formData.append('image', file);
  const response = await apiClient.post('/uploads/return-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data;
}

export async function createReturnRequest(payload) {
  const response = await apiClient.post('/returns', payload);
  return response.data.data;
}

export async function listMyReturnsRequest(params = {}) {
  const response = await apiClient.get('/returns/my', { params });
  return response.data.data;
}

export async function getReturnDetailsRequest(id) {
  const response = await apiClient.get(`/returns/${id}`);
  return response.data.data;
}

export async function cancelReturnRequest(id, note = '') {
  const response = await apiClient.post(`/returns/${id}/cancel`, { note });
  return response.data.data.return;
}
