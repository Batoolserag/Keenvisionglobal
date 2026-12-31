// Customer accounts: email and password sign-in with a signed session cookie.
// Passwords are stored as scrypt hashes, never in plain text. The cookie is signed with CUSTOMER_SESSION_SECRET
// (at least 32 characters, set in Vercel). Sessions last 30 days.
const crypto = require('crypto');

const COOKIE = 'kv_customer';
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

function secret() {
  const s = process.env.CUSTOMER_SESSION_SECRET || '';
  if (s.length < 32) throw Object.assign(new Error('accounts_not_configured'), { code: 'accounts_not_configured' });
  return s;
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const key = crypto.scryptSync(password, salt, 64).toString('base64url');
  return `scrypt$${salt}$${key}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2], 'base64url');
  const actual = crypto.scryptSync(password, parts[1], expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function sessionCookie(customer) {
  const payload = Buffer.from(JSON.stringify({ id: customer.id, email: customer.email, name: customer.name, exp: Date.now() + LIFETIME_MS })).toString('base64url');
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${LIFETIME_MS / 1000}`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function readCookie(req) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return null;
}

/** The signed-in customer, or null. Throws accounts_not_configured if the secret is missing. */
function currentCustomer(req) {
  const token = readCookie(req);
  if (!token || !token.includes('.')) return null;
  const [payload, mac] = token.split('.');
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString());
  } catch {
    return null;
  }
  if (!data.exp || Date.now() > data.exp) return null;
  if (!/^[0-9a-f-]{36}$/i.test(String(data.id || ''))) return null;
  return { id: data.id, email: data.email, name: data.name };
}

module.exports = { hashPassword, verifyPassword, sessionCookie, clearCookie, currentCustomer, secret };
