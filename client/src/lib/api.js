export class ApiError extends Error {
  constructor(message, { status = 0, errors = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

const configuredBase = import.meta.env?.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredBase || 'http://localhost:5000/api/v1').replace(/\/+$/, '');

export const apiUrl = (path) => `${API_BASE_URL}/${String(path).replace(/^\/+/, '')}`;

// The server uses this to work out the user's own calendar date for 'today'.
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

let csrfToken = null;

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function responseError(response, payload) {
  const message = payload?.message || `Request failed with status ${response.status}.`;
  return new ApiError(message, { status: response.status, errors: payload?.errors ?? [] });
}

export async function refreshCsrfToken() {
  let response;
  try {
    response = await fetch(apiUrl('/auth/csrf-token'), {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch {
    csrfToken = null;
    throw new ApiError('Could not reach the ADIRA server. Check your connection and try again.');
  }

  const payload = await readJson(response);
  if (!response.ok || typeof payload?.data?.csrfToken !== 'string') {
    csrfToken = null;
    throw responseError(response, payload);
  }
  csrfToken = payload.data.csrfToken;
  return csrfToken;
}

export function clearCsrfToken() {
  csrfToken = null;
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const verb = method.toUpperCase();
  const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(verb);
  let token = null;

  if (isWrite) token = await refreshCsrfToken();

  const requestHeaders = {
    Accept: 'application/json',
    ...(timeZone ? { 'X-Timezone': timeZone } : {}),
    ...headers,
  };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  if (token) requestHeaders['X-CSRF-Token'] = token;

  let response;
  try {
    response = await fetch(apiUrl(path), {
      method: verb,
      credentials: 'include',
      headers: requestHeaders,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Could not reach the ADIRA server. Check your connection and try again.');
  }

  const payload = await readJson(response);
  if (!response.ok) throw responseError(response, payload);
  return payload;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};

