// Shared HTTP helpers for the serverless functions.

const buckets = new Map();
const MAX_BUCKETS = 5000;

/** Returns false (and responds 405) when the request method is not allowed. */
function allowMethod(req, res, method) {
  if (req.method === method) return true;
  res.setHeader('Allow', method);
  res.status(405).json({ error: 'method_not_allowed' });
  return false;
}

/**
 * Parses a JSON body whether the platform already parsed it or sent a string.
 * Returns an object, or null for anything that is not a JSON object (arrays, numbers, invalid JSON).
 */
function readJson(req) {
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (req.body === undefined || req.body === null) return {};
  if (isObject(req.body)) return req.body;
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return isObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Client address for rate limiting. Vercel appends the real client address to x-forwarded-for,
 * so the LAST entry is the one to trust. The first entry is supplied by the visitor and can be faked.
 */
function clientIp(req) {
  const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length) return parts[parts.length - 1].slice(0, 64);
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

/** Drops buckets whose attempts have all expired. Never drops a bucket that is still inside its window. */
function pruneBuckets(now) {
  for (const [key, entry] of buckets) {
    const last = entry.times[entry.times.length - 1];
    if (last === undefined || now - last >= entry.windowMs) buckets.delete(key);
  }
}

/**
 * Best-effort in-memory rate limit per IP and route. Each serverless instance keeps its own counts,
 * so this is a fallback only. Admin sign-in uses the database-backed limiter in lib/rate-limit.js.
 */
function withinRateLimit(ip, route, max, windowMs) {
  const key = `${route}:${ip}`;
  const now = Date.now();
  const entry = buckets.get(key) || { times: [], windowMs };
  entry.times = entry.times.filter((t) => now - t < windowMs);
  entry.times.push(now);
  entry.windowMs = windowMs;
  buckets.set(key, entry);
  if (buckets.size > MAX_BUCKETS) pruneBuckets(now);
  return entry.times.length <= max;
}

/** Sends a JSON error with a stable machine-readable code. */
function sendError(res, status, code, extra) {
  return res.status(status).json({ error: code, ...(extra || {}) });
}

/** Database failures: 503 when Supabase is not configured at all, otherwise a generic 502. */
function databaseError(res, err) {
  if (err && err.code === 'supabase_not_configured') return sendError(res, 503, 'database_not_configured');
  return sendError(res, 502, 'database_error');
}

module.exports = { allowMethod, readJson, clientIp, withinRateLimit, sendError, databaseError, _buckets: buckets };
