import axios from 'axios';

export const ADMIN_TOKEN_KEY = 'garba_admin_token';
export const LEGACY_TOKEN_KEY = 'garba_token';
export const ADMIN_CACHE_KEY = 'garba_admin';

export function getAdminToken() {
  try {
    return (
      localStorage.getItem(ADMIN_TOKEN_KEY) ||
      localStorage.getItem(LEGACY_TOKEN_KEY)
    );
  } catch {
    return null;
  }
}

export function setAdminToken(token) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
      localStorage.setItem(LEGACY_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getCachedAdmin() {
  try {
    const raw = localStorage.getItem(ADMIN_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedAdmin(admin) {
  try {
    if (admin) {
      localStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(admin));
    } else {
      localStorage.removeItem(ADMIN_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAdminToken() {
  setAdminToken(null);
  setCachedAdmin(null);
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAdminToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isNetworkErr =
      error?.code === 'ERR_NETWORK' ||
      error?.message === 'Network Error' ||
      (!error?.response && typeof navigator !== 'undefined' && !navigator.onLine);

    if (
      isNetworkErr &&
      error?.code !== 'ERR_CANCELED' &&
      !url.includes('/api/health') &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new CustomEvent('garba:network-error'));
    }

    if (
      status === 401 &&
      url.includes('/api/admin/') &&
      !url.includes('/api/admin/login')
    ) {
      clearAdminToken();
      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/admin/login'
      ) {
        window.location.replace('/admin/login');
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
