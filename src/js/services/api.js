/**
 * MEN'S CHOICE — Base API Service Helper
 */

export const API_BASE = 'http://127.0.0.1:8000/api';

export async function fetchWithAuth(endpoint, options = {}) {
  let url;
  if (endpoint.startsWith('http')) {
    url = endpoint;
  } else if (endpoint.startsWith('/api/')) {
    url = `${API_BASE}${endpoint.slice(4)}`;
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
