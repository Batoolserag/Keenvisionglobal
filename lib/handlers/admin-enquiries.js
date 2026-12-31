// GET  /api/admin/enquiries                 -> general and visa enquiries
// POST /api/admin/enquiries  { kind, id, status }
const { databaseError, allowMethod, readJson, sendError } = require('../http');
const { requireAdmin } = require('../admin-auth');
const data = require('../admin-data');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json(await data.listEnquiries());
    if (!allowMethod(req, res, 'POST')) return;
    const body = readJson(req) || {};
    if (!['general', 'visa'].includes(body.kind)) return sendError(res, 400, 'invalid_kind');
    const row = await data.setEnquiryStatus(body.kind, String(body.id || ''), String(body.status || ''));
    if (!row) return sendError(res, 404, 'not_found');
    return res.status(200).json({ enquiry: row });
  } catch (err) {
    if (err.code === 'invalid_status' || err.code === 'invalid_id') return sendError(res, 400, err.code);
    console.error('Enquiries admin failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
