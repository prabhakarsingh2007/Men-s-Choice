/**
 * MEN'S CHOICE — Base API Service Helper
 */

// Use relative /api endpoint so requests route through Vite proxy on same-origin,
// guaranteeing session cookies are preserved and sent across browsers.
export const API_BASE = '/api';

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
  
  const headers = {
    ...(options.headers || {})
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  return response;
}
