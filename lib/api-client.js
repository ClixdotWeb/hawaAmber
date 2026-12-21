// Browser fetch helper for our JSON API. Throws an Error with `.status` and `.data` on failure.
export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const init = { method, signal, credentials: 'same-origin', headers: {} };
  if (form) init.body = form;
  else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, init);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    const e = new Error('Network error — please check your connection and try again.');
    e.status = 0;
    throw e;
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok || !json || json.success === false) {
    const e = new Error(json?.message || `Request failed (${res.status})`);
    e.status = res.status;
    e.data = json;
    throw e;
  }
  return json.data;
}

export const newIdempotencyKey = () => {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
};
