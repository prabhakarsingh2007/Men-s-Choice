/**
 * MEN'S CHOICE — Base API Service Helper
 */

// Use relative /api endpoint so requests route through Vite proxy on same-origin,
// guaranteeing session cookies are preserved and sent across browsers.
export const API_BASE = '/api';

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
  let url;
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    url = endpoint;
  } else if (endpoint.startsWith('/api/')) {
    url = endpoint;
  } else if (endpoint.startsWith('/')) {
    url = `${API_BASE}${endpoint}`;
  } else {
    url = `${API_BASE}/${endpoint}`;
  }
  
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
