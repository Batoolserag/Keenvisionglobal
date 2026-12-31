// GET /api/bookings?reference=KVD-XXXXXX&email=you@example.com
const { allowMethod, clientIp, withinRateLimit, sendError, databaseError } = require('../lib/http');
const { parseLookup, lookup } = require('../lib/lookup');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'GET')) return;
  if (!withinRateLimit(clientIp(req), 'booking-lookup', 10, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }
  const { errors, value } = parseLookup(req.query || {});
  if (errors.length) return sendError(res, 400, 'invalid_lookup', { fields: errors });
  try {
    const found = await lookup(value);
    if (!found) return sendError(res, 404, 'not_found');
    return res.status(200).json({ record: found });
  } catch (err) {
    console.error('Lookup failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
