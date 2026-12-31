// Admin sign-in for the single agency administrator.
// ADMIN_PASSWORD: at least 12 characters. ADMIN_SESSION_SECRET: at least 32 characters, different from the password.
// Sessions are HMAC-SHA256 signed cookies that last 8 hours. There is no server-side session store, so logout clears
// the cookie in the browser; a copied cookie stays valid until it expires (see SECURITY.md).
const crypto = require('crypto');

const COOKIE = 'kv_admin';
const LIFETIME_MS = 8 * 60 * 60 * 1000;
const MAX_COOKIE_LENGTH = 512;
const MAX_HEADER_LENGTH = 4096;
const MIN_PASSWORD_LENGTH = 12;
const MIN_SECRET_LENGTH = 32;
const MAX_PASSWORD_INPUT = 200;
const DUPLICATE = Symbol('duplicate-cookie');
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function config() {
  const password = process.env.ADMIN_PASSWORD || '';
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH || secret === password) {
    throw Object.assign(new Error('admin_not_configured'), { code: 'admin_not_configured' });
  }
  return { password, secret };
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function passwordMatches(candidate, expected) {
  // Compare fixed-length digests so neither the content nor the length of the password leaks through timing.
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Returns a cookie value for a valid password, or null. Throws if admin is not configured. */
function createSession(password) {
  const { password: expected, secret } = config();
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_INPUT) return null;
  if (!passwordMatches(password, expected)) return null;
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + LIFETIME_MS })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

/** The cookie value, or null if absent. DUPLICATE if the same cookie name is sent twice (refused). */
function readCookie(req, name) {
  const header = String(req.headers.cookie || '');
  if (header.length > MAX_HEADER_LENGTH) return null;
  let found = null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    if (found !== null) return DUPLICATE;
    found = part.slice(idx + 1).trim();
  }
  return found;
}

/** True only for a well-formed, correctly signed, unexpired session cookie. */
function isAuthenticated(req) {
  let secret;
  try { ({ secret } = config()); } catch { return false; }
  const token = readCookie(req, COOKIE);
  if (!token || token === DUPLICATE || token.length > MAX_COOKIE_LENGTH) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, mac] = parts;
  if (!BASE64URL.test(payload) || !BASE64URL.test(mac)) return false;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString());
  } catch {
    return false;
  }
  const now = Date.now();
  return Boolean(data) && typeof data.exp === 'number' && Number.isFinite(data.exp)
    && data.exp > now && data.exp <= now + LIFETIME_MS + 60 * 1000;
}

function sessionCookie(value) {
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${LIFETIME_MS / 1000}`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

/**
 * Guard for admin API routes. Returns true when the request may continue.
 * Otherwise it has already sent 503 (not configured), 401 (not signed in) or 415 (POST without a JSON body type).
 * Every admin response carries Cache-Control: no-store.
 */
function requireAdmin(req, res) {
  if (typeof res.setHeader === 'function') res.setHeader('Cache-Control', 'no-store');
  try {
    config();
  } catch {
    res.status(503).json({ error: 'admin_not_configured' });
    return false;
  }
  if (!isAuthenticated(req)) {
    res.status(401).json({ error: 'not_signed_in' });
    return false;
  }
  if (req.method === 'POST' && !/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) {
    res.status(415).json({ error: 'unsupported_media_type' });
    return false;
  }
  return true;
}

module.exports = { createSession, isAuthenticated, sessionCookie, clearCookie, config, requireAdmin };
