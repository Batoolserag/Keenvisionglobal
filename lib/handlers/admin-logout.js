// POST /api/admin/logout
const { allowMethod } = require('../http');
const { clearCookie } = require('../admin-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  res.setHeader('Set-Cookie', clearCookie());
  return res.status(200).json({ ok: true });
};
