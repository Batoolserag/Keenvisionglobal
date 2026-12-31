// Duffel API client. Server-side only.
// Docs: https://duffel.com/docs/api  (test mode keys start with "duffel_test_").

const BASE_URL = 'https://api.duffel.com';
const API_VERSION = 'v2';

function apiKey() {
  const key = process.env.DUFFEL_API_KEY;
  if (!key) throw Object.assign(new Error('duffel_not_configured'), { code: 'duffel_not_configured' });
  return key;
}

/** "test" for sandbox keys, "live" for production keys. Shown in the UI so sandbox data is never mistaken for live. */
function environment() {
  return apiKey().startsWith('duffel_test_') ? 'test' : 'live';
}

/** Calls Duffel and returns the "data" field. Throws with the upstream status and error list on failure. */
async function duffel(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      'Duffel-Version': API_VERSION,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error('duffel_error');
    err.code = 'duffel_error';
    err.status = res.status;
    err.detail = (json.errors || []).map((e) => e.message || e.title).join('; ');
    throw err;
  }
  return json.data;
}

module.exports = { duffel, environment };
