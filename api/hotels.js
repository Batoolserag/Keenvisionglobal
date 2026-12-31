// Single Vercel function that routes to several handlers. Vercel rewrites (vercel.json) set ?action= or ?resource=.
// The handlers live in lib/handlers/. Keeping them behind one function keeps the deployment within the Hobby plan limit.

const search = require('../lib/handlers/hotels-search.js');
const book = require('../lib/handlers/hotels-book.js');

const ROUTES = {
  'search': search,
  'book': book,
};

module.exports = async function handler(req, res) {
  const name = (req.query || {}).action;
  const route = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, name) ? ROUTES[name] : null;
  if (!route) return res.status(404).json({ error: 'not_found' });
  return route(req, res);
};
