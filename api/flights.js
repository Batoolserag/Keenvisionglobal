// Single Vercel function that routes to several handlers. Vercel rewrites (vercel.json) set ?action= or ?resource=.
// The handlers live in lib/handlers/. Keeping them behind one function keeps the deployment within the Hobby plan limit.

const search = require('../lib/handlers/flights-search.js');
const order = require('../lib/handlers/flights-order.js');

const ROUTES = {
  'search': search,
  'order': order,
};

module.exports = async function handler(req, res) {
  const name = (req.query || {}).action;
  const route = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, name) ? ROUTES[name] : null;
  if (!route) return res.status(404).json({ error: 'not_found' });
  return route(req, res);
};
