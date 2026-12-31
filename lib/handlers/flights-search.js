// POST /api/flights/search
const { allowMethod, readJson, clientIp, withinRateLimit, sendError } = require('../http');
const { parseFlightSearch } = require('../validate');
const { searchAllFlights } = require('../flight-search');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  if (!withinRateLimit(clientIp(req), 'flight-search', 30, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }

  const { errors, value } = parseFlightSearch(readJson(req));
  if (errors.length) return sendError(res, 400, 'invalid_search', { fields: errors });

  try {
    const result = await searchAllFlights(value);
    if (result.providers.length && result.providers.every((p) => p.status !== 'ready')) {
      return sendError(res, 503, 'not_configured', { providers: result.providers });
    }
    return res.status(200).json(result);
  } catch (err) {
    console.error('Flight search failed:', err.code || err.message);
    return sendError(res, 502, 'provider_error');
  }
};
