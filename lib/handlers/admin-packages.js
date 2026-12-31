// GET    /api/admin/packages               -> all packages, including hidden and sold out
// POST   /api/admin/packages  { ...pkg }   -> create or update
// DELETE /api/admin/packages?id=<id>       -> remove
const { databaseError, allowMethod, readJson, sendError } = require('../http');
const { requireAdmin } = require('../admin-auth');
const data = require('../admin-data');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json({ packages: await data.listPackages() });
    if (req.method === 'POST') {
      const { errors, value } = data.parsePackage(readJson(req));
      if (errors.length) return sendError(res, 400, 'invalid_package', { fields: errors });
      return res.status(200).json({ package: await data.savePackage(value) });
    }
    if (req.method === 'DELETE') {
      const removed = await data.deletePackage(String((req.query || {}).id || ''));
      return removed ? res.status(200).json({ ok: true }) : sendError(res, 404, 'not_found');
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return sendError(res, 405, 'method_not_allowed');
  } catch (err) {
    if (err.code === 'invalid_id') return sendError(res, 400, 'invalid_id');
    if (req.method === 'DELETE' && err.dbCode === '23503') return sendError(res, 409, 'package_has_reviews');
    console.error('Packages admin failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
