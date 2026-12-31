// POST /api/flights/order
const { allowMethod, readJson, clientIp, withinRateLimit, sendError } = require('../http');
const { parseBookingRequest, isValidOfferId } = require('../validate');
const { getFlightProvider, splitOfferKey } = require('../flight-providers');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  if (!withinRateLimit(clientIp(req), 'flight-order', 10, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }

  const body = readJson(req) || {};
  const key = splitOfferKey(body.offerId);
  if (!key || !isValidOfferId(key.offerId)) return sendError(res, 400, 'invalid_booking', { fields: ['offerId'] });

  let provider;
  try {
    provider = getFlightProvider(key.provider);
  } catch {
    return sendError(res, 503, 'flight_provider_not_connected');
  }

  // The expected traveller count comes from the supplier, so the client cannot choose it.
  let expected;
  try {
    expected = await provider.passengerCount(key.offerId);
  } catch (err) {
    if (err.code === 'duffel_not_configured') return sendError(res, 503, 'not_configured');
    if (err.status === 404) return sendError(res, 404, 'offer_not_found');
    console.error('Offer lookup failed:', err.code || err.message, err.detail || '');
    return sendError(res, 502, 'provider_error');
  }

  const { errors, value } = parseBookingRequest({ ...body, offerId: key.offerId }, expected);
  if (errors.length) return sendError(res, 400, 'invalid_booking', { fields: errors });

  try {
    const booking = await provider.book(value);
    return res.status(201).json(booking);
  } catch (err) {
    console.error('Flight booking failed:', err.code || err.message, err.detail || '');
    if (err.code === 'live_booking_disabled') return sendError(res, 503, 'live_booking_disabled');
    if (err.code === 'offer_expired') return sendError(res, 409, 'offer_expired');
    if (err.code === 'passenger_mismatch') return sendError(res, 400, 'passenger_mismatch');
    if (err.code === 'airline_gender_required') return sendError(res, 400, 'airline_gender_required');
    if (err.code === 'duffel_not_configured') return sendError(res, 503, 'not_configured');
    if (err.status === 404) return sendError(res, 404, 'offer_not_found');
    return sendError(res, 502, 'provider_error');
  }
};
