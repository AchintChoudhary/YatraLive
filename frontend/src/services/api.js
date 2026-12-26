import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let accessToken = null;
let refreshPromise = null;
let lastRefreshData = null;
let lastRefreshAt = 0;
let onSessionExpiredCallback = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setOnSessionExpired(cb) {
  onSessionExpiredCallback = cb;
}

export function clearRefreshCache() {
  lastRefreshData = null;
  lastRefreshAt = 0;
}

/**
 * Single-flight session refresh shared between AuthContext startup and 401 interceptor
 * so rotated refresh tokens are never sent twice concurrently (e.g. under React StrictMode).
 */
export async function refreshAuthSession() {
  if (lastRefreshData && Date.now() - lastRefreshAt < 1500) {
    setAccessToken(lastRefreshData.accessToken || null);
    return lastRefreshData;
  }

  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
      .then((res) => {
        const data = res.data?.data || {};
        setAccessToken(data.accessToken || null);
        lastRefreshData = data;
        lastRefreshAt = Date.now();
        return data;
      })
      .catch((err) => {
        clearRefreshCache();
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;

    const isRefreshEndpoint = originalRequest?.url?.includes('/auth/refresh');
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register');

    if (
      status === 401 &&
      !originalRequest?._retry &&
      !isRefreshEndpoint &&
      !isAuthEndpoint &&
      (code === 'TOKEN_EXPIRED' || code === 'UNAUTHORIZED' || code === 'INVALID_TOKEN')
    ) {
      originalRequest._retry = true;
      try {
        // Force a fresh token if the current token is already expired
        clearRefreshCache();
        const data = await refreshAuthSession();
        if (data?.accessToken) {
          if (typeof originalRequest.headers?.set === 'function') {
            originalRequest.headers.set('Authorization', `Bearer ${data.accessToken}`);
          } else {
            originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          }
          return api(originalRequest);
        }
      } catch {
        setAccessToken(null);
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/driver')) {
          if (onSessionExpiredCallback) {
            onSessionExpiredCallback();
          }
          if (!window.location.pathname.startsWith('/driver/login')) {
            window.location.assign('/login?role=driver');
          }
        }
      }
    }

    return Promise.reject(error);
  },
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  if (!err.response) {
    return 'Unable to reach the server. Check your internet connection.';
  }
  return err.response?.data?.message || fallback;
}

export default api;
