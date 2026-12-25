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

export async function listSellerReturnsRequest(params = {}) {
  const response = await apiClient.get('/returns/seller', { params });
  return response.data.data;
}

export async function respondToInterventionRequest(returnId, interventionId, { response, note = '' }) {
  const res = await apiClient.post(`/returns/${returnId}/interventions/${interventionId}/respond`, {
    response,
    note,
  });
  return res.data.data;
}

export async function recordInterventionOutcomeRequest(returnId, interventionId, { successful, note = '' }) {
  const res = await apiClient.post(`/returns/${returnId}/interventions/${interventionId}/outcome`, {
    successful,
    note,
  });
  return res.data.data;
}

export async function assessReturnRequest(returnId, { verifiedCondition, note = '' }) {
  const res = await apiClient.post(`/returns/${returnId}/assess`, {
    verifiedCondition,
    note,
  });
  return res.data.data;
}

export async function recordSellerDecisionRequest(returnId, { action, suggestedRoute, reason }) {
  const res = await apiClient.post(`/returns/${returnId}/decision`, {
    action,
    suggestedRoute: suggestedRoute || undefined,
    reason,
  });
  return res.data.data;
}

export async function updateReturnStatusRequest(returnId, { newStatus, note, refundStatus }) {
  const res = await apiClient.patch(`/returns/${returnId}/status`, {
    newStatus,
    note,
    refundStatus: refundStatus || undefined,
  });
  return res.data.data.return;
}
