import { t, translateMessage } from '@/lib/i18n';

// Every call to Express goes through here. Paths are relative to /api/v1.
const BASE = '/api/v1';
const OFFLINE = 'The archive is not responding. Try again shortly.';

async function request(path, { method = 'GET', data, form, signal } = {}) {
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      signal,
      credentials: 'include',
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: form ?? (data ? JSON.stringify(data) : undefined),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return { ok: false, status: 0, body: null, message: t(OFFLINE) };
  }
  const body = await response.json().catch(() => null);

  // An expired session sends the visitor back to sign in.
  if (response.status === 401 && !['/login', '/register'].includes(window.location.pathname)) {
    // A full reload on purpose: it drops everything held from the old session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  }
  const details = body?.error?.details?.map((detail) => translateMessage(detail.message)).join('. ');
  const message =
    response.ok ? '' : response.status < 500 ? details || translateMessage(body?.error?.message || OFFLINE) : t(OFFLINE);
  return { ok: response.ok, status: response.status, body, message };
}

export const apiGet = (path, options) => request(path, options);
export const apiPost = (path, data) => request(path, { method: 'POST', data });
export const apiPatch = (path, data) => request(path, { method: 'PATCH', data });
export const apiDelete = (path) => request(path, { method: 'DELETE' });

export function apiUpload(path, { file, role }) {
  const form = new FormData();
  if (role) form.append('role', role);
  form.append('file', file);
  return request(path, { method: 'POST', form });
}

// Images are private: the browser sends the session cookie with a plain <img>.
export const imageUrl = (id, size = 'card') => `${BASE}/images/${id}/file?size=${size}`;
// `version` changes with the photo, so a new one is not hidden by the cache.
export const avatarUrl = (version, size = 'thumb') => `${BASE}/account/avatar/file?size=${size}&v=${version}`;
