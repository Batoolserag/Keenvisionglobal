// POST /api/packages/book
const { databaseError, allowMethod, readJson, clientIp, withinRateLimit, sendError } = require('../http');
const P = require('../packages');

const STATUS = {
  database_required: [503, 'database_required'],
  package_not_found: [404, 'package_not_found'],
  sold_out: [409, 'sold_out'],
  date_unavailable: [409, 'date_unavailable'],
};

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  if (!withinRateLimit(clientIp(req), 'package-book', 10, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }

  const { errors, value } = P.parseBookingRequest(readJson(req));
  if (errors.length) return sendError(res, 400, 'invalid_booking', { fields: errors });

  try {
    const booking = await P.bookPackage(value);
    return res.status(201).json(booking);
  } catch (err) {
    if (STATUS[err.code]) {
      const [status, code] = STATUS[err.code];
      return sendError(res, status, code);
    }
    console.error('Package booking failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
