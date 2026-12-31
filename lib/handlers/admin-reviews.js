// GET  /api/admin/reviews             -> all reviews, newest first
// POST /api/admin/reviews  { id, status: pending|approved|rejected }
const { databaseError, allowMethod, readJson, sendError } = require('../http');
const { requireAdmin } = require('../admin-auth');
const { selectRows, updateRows } = require('../supabase');

const STATUSES = ['pending', 'approved', 'rejected'];

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === 'GET') {
      const rows = await selectRows('reviews', 'select=id,rating,title,body,status,booking_reference,created_at,package_id,customers(name,email),packages(title)&order=created_at.desc&limit=200');
      return res.status(200).json({ reviews: rows });
    }
    if (!allowMethod(req, res, 'POST')) return;
    const body = readJson(req) || {};
    const id = String(body.id || '');
    const status = String(body.status || '');
    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status)) return sendError(res, 400, 'invalid_review');
    const rows = await updateRows('reviews', `id=eq.${id}`, { status });
    if (!rows[0]) return sendError(res, 404, 'not_found');
    return res.status(200).json({ review: rows[0] });
  } catch (err) {
    console.error('Reviews admin failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
