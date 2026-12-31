// Single Vercel function that routes to several handlers. Vercel rewrites (vercel.json) set ?action= or ?resource=.
// The handlers live in lib/handlers/. Keeping them behind one function keeps the deployment within the Hobby plan limit.

const login = require('../../lib/handlers/admin-login.js');
const logout = require('../../lib/handlers/admin-logout.js');
const session = require('../../lib/handlers/admin-session.js');

const ROUTES = {
  'login': login,
  'logout': logout,
  'session': session,
};

module.exports = async function handler(req, res) {
  const name = (req.query || {}).action;
  const route = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, name) ? ROUTES[name] : null;
  if (!route) return res.status(404).json({ error: 'not_found' });
  return route(req, res);
};
