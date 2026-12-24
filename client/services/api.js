// Every call to Express goes through here. Paths are relative to /api/v1.
async function request(path, { method = 'GET', data, signal } = {}) {
  const response = await fetch(`/api/v1${path}`, {
    method,
    signal,
    credentials: 'include',
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, body };
}

export const apiGet = (path, options) => request(path, options);
export const apiPost = (path, data) => request(path, { method: 'POST', data });
