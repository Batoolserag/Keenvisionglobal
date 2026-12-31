// Reviews and ratings. A review is only accepted from a customer who has a holiday booking under the same email.
// Reviews are shown only after an admin approves them.
const { selectRows } = require('./supabase');

const enc = encodeURIComponent;

/** Average rating and count for each package id, from approved reviews only. */
async function ratingSummaries(ids) {
  const wanted = new Set(ids);
  if (!wanted.size) return new Map();
  const rows = await selectRows('reviews', 'status=eq.approved&select=package_id,rating');
  const totals = new Map();
  for (const r of rows) {
    if (!wanted.has(r.package_id)) continue;
    const t = totals.get(r.package_id) || { sum: 0, count: 0 };
    t.sum += Number(r.rating);
    t.count += 1;
    totals.set(r.package_id, t);
  }
  const out = new Map();
  for (const [id, t] of totals) {
    out.set(id, { average: Math.round((t.sum / t.count) * 10) / 10, count: t.count });
  }
  return out;
}

/** Approved reviews for one holiday, newest first. */
function approvedReviews(packageId) {
  return selectRows('reviews', `package_id=eq.${enc(packageId)}&status=eq.approved&select=rating,title,body,created_at,customers(name)&order=created_at.desc&limit=20`);
}

/** The customer's holiday booking for this package, or null. Matches on the email used to book. */
async function bookingFor(email, packageId) {
  const rows = await selectRows('bookings', `customer_email=ilike.${enc(email)}&kind=eq.package&is_demo=eq.false&status=in.(confirmed,completed)&details->>packageId=eq.${enc(packageId)}&select=reference,is_demo,created_at&order=created_at.desc&limit=1`);
  return rows[0] || null;
}

module.exports = { ratingSummaries, approvedReviews, bookingFor };
