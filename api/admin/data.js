// Single Vercel function that routes to several handlers. Vercel rewrites (vercel.json) set ?action= or ?resource=.
// The handlers live in lib/handlers/. Keeping them behind one function keeps the deployment within the Hobby plan limit.

const summary = require('../../lib/handlers/admin-summary.js');
const bookings = require('../../lib/handlers/admin-bookings.js');
const enquiries = require('../../lib/handlers/admin-enquiries.js');
const packages = require('../../lib/handlers/admin-packages.js');
const reviews = require('../../lib/handlers/admin-reviews.js');

const ROUTES = {
  'summary': summary,
  'bookings': bookings,
  'enquiries': enquiries,
  'packages': packages,
  'reviews': reviews,
};

module.exports = async function handler(req, res) {
  const name = (req.query || {}).resource;
  const route = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, name) ? ROUTES[name] : null;
  if (!route) return res.status(404).json({ error: 'not_found' });
  return route(req, res);
};
