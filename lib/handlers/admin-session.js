// GET /api/admin/session  -> { signedIn: boolean }. Reveals nothing else.
const { allowMethod } = require('../http');
const { isAuthenticated } = require('../admin-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'GET')) return;
  return res.status(200).json({ signedIn: isAuthenticated(req) });
};
