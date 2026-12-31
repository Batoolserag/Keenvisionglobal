// POST /api/admin/login  { password }
const { allowMethod, readJson, clientIp, sendError } = require('../http');
const { createSession, sessionCookie } = require('../admin-auth');
const { persistentRateLimit } = require('../rate-limit');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  const allowed = await persistentRateLimit({ ip: clientIp(req), route: 'admin-login', max: 5, windowMs: 15 * 60 * 1000 });
  if (!allowed) return sendError(res, 429, 'too_many_requests');
  let token;
  try {
    token = createSession((readJson(req) || {}).password);
  } catch {
    return sendError(res, 503, 'admin_not_configured');
  }
  if (!token) return sendError(res, 401, 'invalid_credentials');
  res.setHeader('Set-Cookie', sessionCookie(token));
  return res.status(200).json({ ok: true });
};
