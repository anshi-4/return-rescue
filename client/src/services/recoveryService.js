import { apiClient } from './apiClient';

export async function listRecoveryRecordsRequest(params = {}) {
  const response = await apiClient.get('/recovery', { params });
  return response.data.data;
}

export async function getRecoverySummaryRequest() {
  const response = await apiClient.get('/recovery/summary');
  return response.data.data;
}

export async function createRecoveryRecordRequest(payload) {
  const response = await apiClient.post('/recovery', payload);
  return response.data.data.recoveryRecord;
}

export async function updateRecoveryStatusRequest(id, payload) {
  const response = await apiClient.patch(`/recovery/${id}/status`, payload);
  return response.data.data;
}
