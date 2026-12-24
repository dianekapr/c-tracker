// Every call to Express goes through here. Paths are relative to /api/v1.
export async function apiGet(path, { signal } = {}) {
  const response = await fetch(`/api/v1${path}`, { signal, credentials: 'include' });
  const body = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, body };
}
