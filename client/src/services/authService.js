import { apiClient } from './apiClient';

export async function registerRequest({ name, email, password, role }) {
  const response = await apiClient.post('/auth/register', { name, email, password, role });
  return response.data.data.user;
}

export async function loginRequest({ email, password }) {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data.data.user;
}

export async function getMeRequest() {
  const response = await apiClient.get('/auth/me');
  return response.data.data.user;
}

export async function updateMeRequest({ name }) {
  const response = await apiClient.patch('/auth/me', { name });
  return response.data.data.user;
}

export async function logoutRequest() {
  const response = await apiClient.post('/auth/logout');
  return response.data.data;
}
