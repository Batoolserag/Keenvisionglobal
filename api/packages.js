// Single Vercel function that routes to several handlers. Vercel rewrites (vercel.json) set ?action= or ?resource=.
// The handlers live in lib/handlers/. Keeping them behind one function keeps the deployment within the Hobby plan limit.

const list = require('../lib/handlers/packages-list.js');
const book = require('../lib/handlers/packages-book.js');

const ROUTES = {
  'list': list,
  'book': book,
};

module.exports = async function handler(req, res) {
  // Default to the list, so /api/packages works even if the rewrite in vercel.json is not applied.
  const name = (req.query || {}).action || 'list';
  const route = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, name) ? ROUTES[name] : null;
  if (!route) return res.status(404).json({ error: 'not_found' });
  return route(req, res);
};
