// Minimal Supabase REST client for server-side reads and writes.
// Uses the service role key, which must only exist in server environment variables.

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Object.assign(new Error('supabase_not_configured'), { code: 'supabase_not_configured' });
  return { url, key };
}

function authHeaders(key) {
  // Legacy service_role keys are JWTs and need a Bearer header. New sb_secret_ keys use apikey only.
  return key.startsWith('eyJ')
    ? { apikey: key, Authorization: `Bearer ${key}` }
    : { apikey: key };
}

async function request(table, query, options) {
  const { url, key } = config();
  const res = await fetch(`${url}/rest/v1/${table}${query ? `?${query}` : ''}`, {
    ...options,
    headers: { ...authHeaders(key), Accept: 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const responseText = await res.text().catch(() => '');
    let dbCode;
    try { dbCode = JSON.parse(responseText).code; } catch { /* Supabase may return non-JSON errors. */ }
    const err = new Error(`supabase_${res.status}`);
    err.code = `supabase_${res.status}`;
    if (typeof dbCode === 'string') err.dbCode = dbCode;
    throw err;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : [];
}

/** Inserts one row and returns it. */
async function insertRow(table, row) {
  const rows = await request(table, '', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(row),
  });
  return rows[0];
}

/** Inserts or updates a row by primary key. */
async function upsertRow(table, row) {
  const rows = await request(table, 'on_conflict=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(row),
  });
  return rows[0];
}

/** Reads rows. `query` is a PostgREST query string built only from validated values. */
function selectRows(table, query = '') {
  return request(table, query, { method: 'GET' });
}

/** Updates rows matching `query` and returns the updated rows. */
async function updateRows(table, query, patch) {
  return request(table, query, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  });
}

/** Deletes rows matching `query`. */
function deleteRows(table, query) {
  return request(table, query, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
}

module.exports = { insertRow, upsertRow, selectRows, updateRows, deleteRows };
