
// Small fetch wrapper: adds the JWT, sends JSON or FormData, throws readable errors

const API_BASE_URL = 'https://smartfix-backend-wlbj.onrender.com';

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = localStorage.getItem('sf_token');

  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';

  const r = await fetch(API_BASE_URL + '/api' + path, {
    method,
    headers,
    body: form || (body ? JSON.stringify(body) : undefined)
  });

  const data = await r.json().catch(() => ({}));

  if (r.status === 401 && token) {
    localStorage.removeItem('sf_token');
    localStorage.removeItem('sf_user');
    location.href = '/login';
  }

  if (!r.ok) throw new Error(data.error || 'Request failed');

  return data;
}
