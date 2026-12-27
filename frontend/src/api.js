export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Cannot reach the API. Make sure the backend is running.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : 'Please check the fields and try again.';
    throw new Error(detail);
  }
  return data;
}
export const save = (path, data, method = 'POST') => request(path, { method, body: JSON.stringify(data) });
export const remove = path => request(path, { method: 'DELETE' });
