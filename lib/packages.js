// Holiday packages: listing, detail and demo booking. Customer-visible offers come from the database only.
const { selectRows, insertRow } = require('./supabase');
const { parseContact, parseTravellers, todayIso, isRealIsoDate } = require('./validate');
const { demoReference } = require('./refs');

const SORTS = {
  price_asc: { key: 'price_per_person', dir: 1 },
  price_desc: { key: 'price_per_person', dir: -1 },
  duration_asc: { key: 'duration_nights', dir: 1 },
  duration_desc: { key: 'duration_nights', dir: -1 },
};
const DESTINATION = /^[\p{L}\s'\-]{1,60}$/u;
const ID = /^[a-z0-9\-]{3,64}$/;

function number(value) {
  if (value === undefined || value === '' || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/** Validates list filters from the query string. Returns { errors, value }. */
function parseFilters(q) {
  const errors = [];
  const destination = q.destination ? String(q.destination).trim() : '';
  if (destination && !DESTINATION.test(destination)) errors.push('destination');
  const category = ['package', 'tour'].includes(q.category) ? q.category : null;
  const value = {
    category,
    minStars: number(q.minStars),
    destination: destination || null,
    minPrice: number(q.minPrice),
    maxPrice: number(q.maxPrice),
    minNights: number(q.minNights),
    maxNights: number(q.maxNights),
    sort: SORTS[q.sort] ? q.sort : 'price_asc',
  };
  for (const k of ['minPrice', 'maxPrice', 'minNights', 'maxNights', 'minStars']) {
    if (Number.isNaN(value[k])) errors.push(k);
  }
  if (value.minPrice !== null && value.maxPrice !== null && value.minPrice > value.maxPrice) errors.push('price');
  return { errors, value };
}

function isNotConfigured(err) {
  return err && err.code === 'supabase_not_configured';
}

/** Lists real database packages. If Supabase is unavailable, return an empty result without sample offers. */
async function listPackages(filters) {
  try {
    const parts = ['status=in.(available,sold_out)', 'is_illustrative=eq.false'];
    if (filters.destination) parts.push(`destination=eq.${encodeURIComponent(filters.destination)}`);
    if (filters.category) parts.push(`category=eq.${filters.category}`);
    if (filters.minStars !== null) parts.push(`hotel_stars=gte.${filters.minStars}`);
    if (filters.minPrice !== null) parts.push(`price_per_person=gte.${filters.minPrice}`);
    if (filters.maxPrice !== null) parts.push(`price_per_person=lte.${filters.maxPrice}`);
    if (filters.minNights !== null) parts.push(`duration_nights=gte.${filters.minNights}`);
    if (filters.maxNights !== null) parts.push(`duration_nights=lte.${filters.maxNights}`);
    const s = SORTS[filters.sort];
    parts.push(`order=${s.key}.${s.dir > 0 ? 'asc' : 'desc'}`);
    const rows = await selectRows('packages', parts.join('&'));
    return { source: 'database', packages: rows.filter((row) => !String(row.id).startsWith('sample-')) };
  } catch (err) {
    if (!isNotConfigured(err)) throw err;
    return { source: 'unavailable', packages: [] };
  }
}

/** Finds one package. Returns null if it does not exist. */
async function getPackage(id) {
  if (!ID.test(String(id || '')) || String(id).startsWith('sample-')) return null;
  try {
    const rows = await selectRows('packages', `id=eq.${encodeURIComponent(id)}&status=in.(available,sold_out)&is_illustrative=eq.false`);
    return rows[0] || null;
  } catch (err) {
    if (!isNotConfigured(err)) throw err;
    return null;
  }
}

/** Validates a package booking request against the package's rules. Returns { errors, value }. */
function parseBookingRequest(body) {
  const b = body || {};
  const errors = [];
  const adults = Math.min(9, Math.max(1, parseInt(b.adults, 10) || 0));
  const children = Math.min(8, Math.max(0, parseInt(b.children, 10) || 0));
  if (!parseInt(b.adults, 10)) errors.push('adults');
  if (adults + children > 9) errors.push('passengers');
  if (!ID.test(String(b.packageId || ''))) errors.push('packageId');
  if (!isRealIsoDate(String(b.travelDate || ''))) errors.push('travelDate');
  const contact = parseContact(b.contact);
  const travellers = parseTravellers(b.passengers, adults + children);
  return {
    errors: [...errors, ...contact.errors, ...travellers.errors],
    value: {
      packageId: String(b.packageId || ''),
      travelDate: String(b.travelDate || ''),
      adults,
      children,
      contact: contact.value,
      passengers: travellers.value,
    },
  };
}

/** Checks whether a package can be booked for a date. Returns an error code, or null when valid. */
function bookingBlocker(pkg, travelDate) {
  if (pkg.status !== 'available') return 'sold_out';
  if (pkg.date_mode === 'fixed' && travelDate !== pkg.available_from) return 'date_unavailable';
  if (pkg.date_mode !== 'fixed') {
    if (travelDate < todayIso()) return 'date_unavailable';
    if (travelDate < pkg.available_from || travelDate > pkg.available_to) return 'date_unavailable';
  }
  return null;
}

/** Creates a demo booking for a package. Requires the database, because bookings must persist. */
async function bookPackage(request) {
  // Bookings read the database only. The sample fallback is for browsing, never for booking.
  let rows;
  try {
    rows = await selectRows('packages', `id=eq.${encodeURIComponent(request.packageId)}&status=in.(available,sold_out)`);
  } catch (err) {
    if (isNotConfigured(err)) throw Object.assign(new Error('database_required'), { code: 'database_required' });
    throw err;
  }
  const pkg = rows[0];
  if (!pkg) throw Object.assign(new Error('package_not_found'), { code: 'package_not_found' });

  const blocker = bookingBlocker(pkg, request.travelDate);
  if (blocker) throw Object.assign(new Error(blocker), { code: blocker });

  const travellers = request.adults + request.children;
  const total = Number(pkg.price_per_person) * travellers;
  const reference = demoReference();

  await insertRow('bookings', {
    reference,
    kind: 'package',
    status: 'confirmed',
    is_demo: true,
    environment: 'test',
    customer_email: request.contact.email,
    customer_phone: request.contact.phone,
    total_amount: total,
    currency: pkg.currency,
    supplier: null,
    supplier_order_id: null,
    supplier_reference: null,
    details: {
      packageId: pkg.id,
      title: pkg.title,
      destination: pkg.destination,
      durationNights: pkg.duration_nights,
      travelDate: request.travelDate,
      adults: request.adults,
      children: request.children,
      pricePerPerson: Number(pkg.price_per_person),
      travellers: request.passengers.map((p) => `${p.given_name} ${p.family_name}`),
    },
  });

  return {
    reference,
    isDemo: true,
    total: { amount: total, currency: pkg.currency },
    package: { title: pkg.title, destination: pkg.destination, durationNights: pkg.duration_nights },
    travelDate: request.travelDate,
    travellers: request.passengers.map((p) => `${p.given_name} ${p.family_name}`),
  };
}


/** Returns the package in the requested language. Arabic fields are used when they exist, otherwise English. */
function localize(pkg, lang) {
  if (!pkg || lang !== 'ar') return pkg;
  const pick = (ar, en) => (ar && (Array.isArray(ar) ? ar.length : String(ar).trim()) ? ar : en);
  return {
    ...pkg,
    title_en: pkg.title,
    title: pick(pkg.title_ar, pkg.title),
    destination: pick(pkg.destination_ar, pkg.destination),
    country: pick(pkg.country_ar, pkg.country),
    description: pick(pkg.description_ar, pkg.description),
    duration_label: pick(pkg.duration_label_ar, pkg.duration_label),
    included: pick(pkg.included_ar, pkg.included),
    excluded: pick(pkg.excluded_ar, pkg.excluded),
  };
}

module.exports = { localize, parseFilters, listPackages, getPackage, parseBookingRequest, bookingBlocker, bookPackage };
