import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

const SESSION_KEY = 'mseready_auth_tokens';

export function getStoredTokens() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  if (!tokens) {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  const serialized = JSON.stringify(tokens);
  localStorage.setItem(SESSION_KEY, serialized);
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const tokens = getStoredTokens();
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/register')
    ) {
      const tokens = getStoredTokens();
      if (tokens?.refreshToken) {
        originalRequest._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, {
                refreshToken: tokens.refreshToken,
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const res = await refreshPromise;
          const nextTokens = {
            accessToken: res.data.data.accessToken,
            refreshToken: res.data.data.refreshToken,
          };
          setStoredTokens(nextTokens);
          originalRequest.headers.Authorization = `Bearer ${nextTokens.accessToken}`;
          return api(originalRequest);
        } catch {
          setStoredTokens(null);
          window.dispatchEvent(new Event('mseready:session-expired'));
        }
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong.') {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}
