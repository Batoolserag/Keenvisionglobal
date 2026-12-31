// POST /api/hotels/book
const { databaseError, allowMethod, readJson, clientIp, withinRateLimit, sendError } = require('../http');
const { parseBooking, bookHotel } = require('../hotels/bookings');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  if (!withinRateLimit(clientIp(req), 'hotel-book', 10, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }
  const { errors, value } = parseBooking(readJson(req));
  if (errors.length) return sendError(res, 400, 'invalid_booking', { fields: errors });
  try {
    return res.status(201).json(await bookHotel(value));
  } catch (err) {
    if (err.code === 'room_unavailable') return sendError(res, 409, 'room_unavailable');
    if (err.code === 'hotel_provider_not_connected') return sendError(res, 503, 'hotel_provider_not_connected');
    if (err.code === 'room_unavailable') return sendError(res, 409, 'room_unavailable');
    console.error('Hotel booking failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
