// Database-backed rate limit. Serverless instances do not share memory, so an in-memory limit can be
// bypassed by reaching a different instance. Attempts are stored in rate_limit_events, keyed by a keyed hash of the
// client address (the raw address is not stored). If the database is unavailable, the in-memory limit is used instead.
const crypto = require('crypto');
const { selectRows, insertRow, deleteRows } = require('./supabase');
const { withinRateLimit } = require('./http');

function clientKey(ip, route) {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.CUSTOMER_SESSION_SECRET || '';
  if (secret.length < 32) throw new Error('rate_limit_secret_missing');
  return crypto.createHmac('sha256', secret).update(`${route}|${ip}`).digest('hex');
}

/** Returns true when the attempt may continue. Counts the attempt when it is allowed. */
async function persistentRateLimit({ ip, route, max, windowMs }) {
  try {
    const key = clientKey(ip, route);
    const since = new Date(Date.now() - windowMs).toISOString();
    const recent = await selectRows(
      'rate_limit_events',
      `route=eq.${encodeURIComponent(route)}&client=eq.${key}&at=gte.${encodeURIComponent(since)}&select=id&limit=${max + 1}`,
    );
    if (recent.length >= max) return false;
    await insertRow('rate_limit_events', { route, client: key });
    if (Math.random() < 0.05) {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      await deleteRows('rate_limit_events', `at=lt.${encodeURIComponent(cutoff)}`).catch(() => {});
    }
    return true;
  } catch (err) {
    // Database unavailable: keep protecting the route with the per-instance limit.
    return withinRateLimit(ip, route, max, windowMs);
  }
}

module.exports = { persistentRateLimit };
