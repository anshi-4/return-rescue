import { apiClient } from './apiClient';

export async function getAnalyticsOverviewRequest(params = {}) {
  const response = await apiClient.get('/analytics/overview', { params });
  return response.data.data;
}

export async function getAnalyticsReasonsRequest(params = {}) {
  const response = await apiClient.get('/analytics/reasons', { params });
  return response.data.data;
}

export async function getAnalyticsProductsRequest(params = {}) {
  const response = await apiClient.get('/analytics/products', { params });
  return response.data.data;
}

export async function getAnalyticsRecoveryRequest(params = {}) {
  const response = await apiClient.get('/analytics/recovery', { params });
  return response.data.data;
}

export async function getAnalyticsInterventionsRequest(params = {}) {
  const response = await apiClient.get('/analytics/interventions', { params });
  return response.data.data;
}

export async function getAnalyticsRiverRequest(params = {}) {
  const response = await apiClient.get('/analytics/river', { params });
  return response.data.data;
}
