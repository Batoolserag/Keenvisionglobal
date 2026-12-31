// GET /api/admin/summary
const { databaseError, allowMethod, sendError } = require('../http');
const { requireAdmin } = require('../admin-auth');
const { summary } = require('../admin-data');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!requireAdmin(req, res)) return;
  if (!allowMethod(req, res, 'GET')) return;
  try {
    return res.status(200).json(await summary());
  } catch (err) {
    console.error('Summary failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
