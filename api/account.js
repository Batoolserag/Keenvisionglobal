// Customer accounts and reviews. Actions: ?action=signup|login|logout|me|review
const { allowMethod, readJson, clientIp, sendError, databaseError } = require('../lib/http');
const { persistentRateLimit } = require('../lib/rate-limit');
const { selectRows, insertRow } = require('../lib/supabase');
const C = require('../lib/customers');
const R = require('../lib/reviews');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME = /^[\p{L}][\p{L}\s'\-]{1,59}$/u;
const PACKAGE_ID = /^[a-z0-9-]{3,80}$/;
const enc = encodeURIComponent;

function accountsConfigured() {
  try { C.secret(); return true; } catch { return false; }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = (req.query || {}).action;

  if (action === 'me') {
    if (!allowMethod(req, res, 'GET')) return;
    let customer = null;
    try {
      customer = C.currentCustomer(req);
    } catch {
      return res.status(200).json({ signedIn: false, accountsConfigured: false });
    }
    if (!customer) return res.status(200).json({ signedIn: false, accountsConfigured: true });
    try {
      const bookings = await selectRows('bookings', `customer_email=ilike.${enc(customer.email)}&kind=eq.package&select=reference,status,is_demo,total_amount,currency,created_at,details&order=created_at.desc`);
      const reviews = await selectRows('reviews', `customer_id=eq.${customer.id}&select=package_id,status,rating,title,body,created_at`);
      return res.status(200).json({
        signedIn: true,
        customer: { name: customer.name, email: customer.email },
        bookings: bookings.map((b) => ({ reference: b.reference, status: b.status, isDemo: b.is_demo, total: { amount: b.total_amount, currency: b.currency }, createdAt: b.created_at, packageId: b.details && b.details.packageId, title: b.details && b.details.title, travelDate: b.details && b.details.travelDate })),
        reviews,
      });
    } catch (err) {
      console.error('Account lookup failed:', err.code || err.message);
      return databaseError(res, err);
    }
  }

  if (!accountsConfigured()) return sendError(res, 503, 'accounts_not_configured');

  try {
    if (action === 'signup') {
      if (!allowMethod(req, res, 'POST')) return;
      if (!(await persistentRateLimit({ ip: clientIp(req), route: 'account-signup', max: 10, windowMs: 60 * 60 * 1000 }))) return sendError(res, 429, 'too_many_requests');
      const b = readJson(req) || {};
      const name = String(b.name || '').trim();
      const email = String(b.email || '').trim().toLowerCase();
      const password = String(b.password || '');
      const errors = [];
      if (!NAME.test(name)) errors.push('name');
      if (!EMAIL.test(email) || /[%_]/.test(email)) errors.push('email');
      if (password.length < 8 || password.length > 128) errors.push('password');
      if (errors.length) return sendError(res, 400, 'invalid_account', { fields: errors });
      const existing = await selectRows('customers', `email=eq.${enc(email)}&select=id`);
      if (existing.length) return sendError(res, 409, 'email_taken');
      await insertRow('customers', { email, name, password_hash: C.hashPassword(password) });
      const [row] = await selectRows('customers', `email=eq.${enc(email)}&select=id,email,name`);
      res.setHeader('Set-Cookie', C.sessionCookie(row));
      return res.status(201).json({ signedIn: true, customer: { name: row.name, email: row.email } });
    }

    if (action === 'login') {
      if (!allowMethod(req, res, 'POST')) return;
      if (!(await persistentRateLimit({ ip: clientIp(req), route: 'account-login', max: 10, windowMs: 15 * 60 * 1000 }))) return sendError(res, 429, 'too_many_requests');
      const b = readJson(req) || {};
      const email = String(b.email || '').trim().toLowerCase();
      const password = String(b.password || '');
      const [row] = EMAIL.test(email) ? await selectRows('customers', `email=eq.${enc(email)}&select=id,email,name,password_hash`) : [];
      if (!row || !C.verifyPassword(password, row.password_hash)) return sendError(res, 401, 'invalid_login');
      res.setHeader('Set-Cookie', C.sessionCookie(row));
      return res.status(200).json({ signedIn: true, customer: { name: row.name, email: row.email } });
    }

    if (action === 'logout') {
      if (!allowMethod(req, res, 'POST')) return;
      res.setHeader('Set-Cookie', C.clearCookie());
      return res.status(200).json({ signedIn: false });
    }

    if (action === 'review') {
      if (!allowMethod(req, res, 'POST')) return;
      const customer = C.currentCustomer(req);
      if (!customer) return sendError(res, 401, 'sign_in_required');
      if (!(await persistentRateLimit({ ip: clientIp(req), route: 'account-review', max: 5, windowMs: 60 * 60 * 1000 }))) {
        return sendError(res, 429, 'too_many_requests');
      }
      const b = readJson(req) || {};
      const packageId = String(b.packageId || '');
      const rating = Number(b.rating);
      const title = String(b.title || '').trim().slice(0, 80);
      const text = String(b.body || '').trim();
      const errors = [];
      if (!PACKAGE_ID.test(packageId)) errors.push('packageId');
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push('rating');
      if (text.length < 10 || text.length > 1000) errors.push('body');
      if (errors.length) return sendError(res, 400, 'invalid_review', { fields: errors });
      const booking = await R.bookingFor(customer.email, packageId);
      if (!booking) return sendError(res, 403, 'booking_required');
      const existing = await selectRows('reviews', `customer_id=eq.${customer.id}&package_id=eq.${enc(packageId)}&select=id`);
      if (existing.length) return sendError(res, 409, 'already_reviewed');
      await insertRow('reviews', { package_id: packageId, customer_id: customer.id, booking_reference: booking.reference, rating, title: title || null, body: text, status: 'pending' });
      return res.status(201).json({ ok: true, status: 'pending' });
    }

    return sendError(res, 404, 'not_found');
  } catch (err) {
    if (err.code === 'accounts_not_configured') return sendError(res, 503, 'accounts_not_configured');
    if (err.dbCode === '23505' && action === 'signup') return sendError(res, 409, 'email_taken');
    if (err.dbCode === '23505' && action === 'review') return sendError(res, 409, 'already_reviewed');
    if (err.dbCode === '23514' && action === 'review') return sendError(res, 403, 'booking_required');
    console.error('Account request failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
