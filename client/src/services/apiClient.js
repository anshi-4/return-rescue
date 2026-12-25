import axios from 'axios';

// Default relative /api/v1 works with Vite dev proxy (local) and Vercel rewrites (prod)
// so httpOnly cookies stay first-party same-origin.
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const STATE_CHANGING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export const apiClient = axios.create({
  baseURL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toLowerCase();
  if (STATE_CHANGING_METHODS.has(method)) {
    const csrfToken = readCookie('rr_csrf');
    if (csrfToken) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

export function extractApiError(error) {
  if (error?.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error?.message) {
    return error.message;
  }
  return 'Could not reach the server.';
}
