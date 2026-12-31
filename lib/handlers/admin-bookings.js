// GET  /api/admin/bookings?kind=&status=&demo=true|false
// POST /api/admin/bookings  { id, status }
const { databaseError, allowMethod, readJson, sendError } = require('../http');
const { requireAdmin } = require('../admin-auth');
const data = require('../admin-data');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === 'GET') {
      return res.status(200).json({ bookings: await data.listBookings(req.query || {}) });
    }
    if (!allowMethod(req, res, 'POST')) return;
    const body = readJson(req) || {};
    const row = await data.setBookingStatus(String(body.id || ''), String(body.status || ''));
    if (!row) return sendError(res, 404, 'not_found');
    return res.status(200).json({ booking: row });
  } catch (err) {
    if (err.code === 'invalid_status' || err.code === 'invalid_id') return sendError(res, 400, err.code);
    console.error('Bookings admin failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
