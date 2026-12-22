/**
 * MEN'S CHOICE — Base API Service Helper
 */

// Use VITE_API_BASE_URL in production (e.g., https://menschoice-api.onrender.com/api),
// and fallback to relative /api in local Vite dev proxy so same-origin cookies work.
function resolveApiBase(rawValue) {
  const cleaned = String(rawValue || '/api').trim().replace(/\/+$/, '');
  if (!cleaned) return '/api';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const parsed = new URL(cleaned);
      if (parsed.pathname === '' || parsed.pathname === '/') {
        return `${parsed.origin}/api`;
      }
    } catch (_) {
      // Fallback to cleaned string
    }
  }
  return cleaned;
}

export const API_BASE = resolveApiBase(import.meta.env.VITE_API_BASE_URL);
export const API_ORIGIN =
  API_BASE.startsWith('http://') || API_BASE.startsWith('https://')
    ? new URL(API_BASE).origin
    : '';

/**
 * Resolve any endpoint ('/api/...', '/products/...', or full URL) against API_BASE.
 */
export function buildApiUrl(endpoint) {
  if (!endpoint) return API_BASE;
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }
  if (endpoint.startsWith('/api/')) {
    return `${API_BASE}${endpoint.slice(4)}`;
  }
  if (endpoint === '/api') {
    return API_BASE;
  }
  if (endpoint.startsWith('/')) {
    return `${API_BASE}${endpoint}`;
  }
  return `${API_BASE}/${endpoint}`;
}

/**
 * Resolve backend-hosted /media/... paths to API_ORIGIN in cross-origin deployments
 * while normalizing legacy /src/assets/products/ paths to /products/.
 */
export function resolveMediaUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (trimmed.startsWith('/src/assets/products/')) {
    return trimmed.replace('/src/assets/products/', '/products/');
  }
  if (trimmed.startsWith('/media/') && API_ORIGIN) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return trimmed;
}

/**
 * Retrieve CSRF token from document cookies.
 */
export function getCsrfToken() {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

let cachedCsrfToken = null;

/**
 * Ensure CSRF cookie is initialized from backend.
 */
export async function ensureCsrfToken() {
  let token = getCsrfToken();
  if (token) {
    cachedCsrfToken = token;
    return token;
  }
  try {
    const res = await fetch(`${API_BASE}/auth/csrf/`, { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      token = data.csrfToken || getCsrfToken();
      if (token) cachedCsrfToken = token;
      return token;
    }
  } catch (err) {
    console.warn('Failed to fetch CSRF token:', err);
  }
  return cachedCsrfToken;
}

export async function fetchWithAuth(endpoint, options = {}) {
  const url = buildApiUrl(endpoint);
  
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    ...(options.headers || {})
  };

  // For state-changing methods (POST, PUT, PATCH, DELETE), attach X-CSRFToken
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    let token = getCsrfToken() || cachedCsrfToken;
    if (!token && !endpoint.includes('/auth/csrf/')) {
      token = await ensureCsrfToken();
    }
    if (token) {
      headers['X-CSRFToken'] = token;
    }
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  return response;
}
