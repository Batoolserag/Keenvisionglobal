// Admin reads and writes. Every figure on the dashboard is computed from saved rows.
const { selectRows, updateRows, upsertRow } = require('./supabase');
const { isRealIsoDate } = require('./validate');

const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];
const ENQUIRY_STATUSES = ['new', 'contacted', 'closed'];
const KINDS = ['flight', 'hotel', 'package'];

function isoAgo(days) {
  return new Date(Date.now() - days * 864e5).toISOString();
}

/** Counts destinations from saved bookings and visa enquiries. */
function popularDestinations(bookings, visas) {
  const counts = new Map();
  const add = (name) => { if (name) counts.set(name, (counts.get(name) || 0) + 1); };
  for (const b of bookings) {
    const d = b.details || {};
    add(d.destination || (Array.isArray(d.route) ? d.route[d.route.length - 1] : null));
  }
  for (const v of visas) add(v.destination);
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);
}

/** Dashboard statistics. Demo and live value are always reported separately. */
async function summary() {
  const [bookings, enquiries, visas] = await Promise.all([
    selectRows('bookings', 'select=id,kind,status,is_demo,total_amount,currency,details&order=created_at.desc&limit=5000'),
    selectRows('enquiries', 'select=id,status&limit=5000'),
    selectRows('visa_enquiries', 'select=id,status,destination&limit=5000'),
  ]);

  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const sum = (rows) => rows.reduce((s, b) => s + Number(b.total_amount || 0), 0);
  const demoConfirmed = confirmed.filter((b) => b.is_demo);
  const liveConfirmed = confirmed.filter((b) => !b.is_demo);
  const currency = (bookings[0] && bookings[0].currency) || 'SAR';

  return {
    bookings: {
      total: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      confirmedDemo: demoConfirmed.length,
      confirmedLive: liveConfirmed.length,
      byKind: Object.fromEntries(KINDS.map((k) => [k, bookings.filter((b) => b.kind === k).length])),
    },
    enquiries: {
      total: enquiries.length + visas.length,
      general: enquiries.length,
      visa: visas.length,
      new: enquiries.filter((e) => e.status === 'new').length + visas.filter((v) => v.status === 'new').length,
    },
    value: {
      currency,
      demoEstimated: sum(demoConfirmed),
      liveRevenue: sum(liveConfirmed),
      note: 'Demo value is simulated and is not revenue. Live revenue counts only non-demo confirmed bookings.',
    },
    popularDestinations: popularDestinations(bookings, visas),
    generatedAt: new Date().toISOString(),
  };
}

/** Lists bookings, newest first. Optional filters: kind, status, demo ('true'|'false'). */
function listBookings(filters) {
  const parts = ['select=*', 'order=created_at.desc', 'limit=500'];
  if (KINDS.includes(filters.kind)) parts.push(`kind=eq.${filters.kind}`);
  if (BOOKING_STATUSES.includes(filters.status)) parts.push(`status=eq.${filters.status}`);
  if (filters.demo === 'true' || filters.demo === 'false') parts.push(`is_demo=eq.${filters.demo}`);
  return selectRows('bookings', parts.join('&'));
}

/** Changes a booking's status. Returns the updated row or null if it does not exist. */
async function setBookingStatus(id, status) {
  if (!BOOKING_STATUSES.includes(status)) throw Object.assign(new Error('invalid_status'), { code: 'invalid_status' });
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Object.assign(new Error('invalid_id'), { code: 'invalid_id' });
  const rows = await updateRows('bookings', `id=eq.${id}`, { status });
  return rows[0] || null;
}

/** Lists general and visa enquiries together, newest first. */
async function listEnquiries() {
  const [general, visas] = await Promise.all([
    selectRows('enquiries', 'select=*&order=created_at.desc&limit=500'),
    selectRows('visa_enquiries', 'select=*&order=created_at.desc&limit=500'),
  ]);
  return {
    general: general.map((e) => ({ ...e, kind: 'general' })),
    visa: visas.map((v) => ({ ...v, kind: 'visa' })),
  };
}

/** Changes an enquiry's status. `kind` is 'general' or 'visa'. */
async function setEnquiryStatus(kind, id, status) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Object.assign(new Error('invalid_id'), { code: 'invalid_id' });
  if (kind === 'visa') {
    const { STATUSES } = require('./visas');
    if (!STATUSES.includes(status)) throw Object.assign(new Error('invalid_status'), { code: 'invalid_status' });
    const rows = await updateRows('visa_enquiries', `id=eq.${id}`, { status });
    return rows[0] || null;
  }
  if (!ENQUIRY_STATUSES.includes(status)) throw Object.assign(new Error('invalid_status'), { code: 'invalid_status' });
  const rows = await updateRows('enquiries', `id=eq.${id}`, { status });
  return rows[0] || null;
}

/** Validates a package for create or update. Returns { errors, value }. */
function parsePackage(body) {
  const b = body || {};
  const errors = [];
  const id = String(b.id || '').trim().toLowerCase();
  const str = (v, max) => String(v || '').trim().slice(0, max);
  const list = (v) => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).slice(0, 30) : []);
  const value = {
    id,
    title: str(b.title, 120),
    destination: str(b.destination, 60),
    country: str(b.country, 60),
    description: str(b.description, 2000),
    duration_nights: parseInt(b.duration_nights, 10),
    hotel_stars: parseInt(b.hotel_stars, 10),
    departure_city: str(b.departure_city, 60),
    price_per_person: Number(b.price_per_person),
    currency: String(b.currency || 'SAR').toUpperCase(),
    date_mode: b.date_mode === 'fixed' ? 'fixed' : 'flexible',
    available_from: String(b.available_from || ''),
    available_to: String(b.available_to || ''),
    status: ['available', 'sold_out', 'hidden'].includes(b.status) ? b.status : 'available',
    included: list(b.included),
    excluded: list(b.excluded),
    is_illustrative: Boolean(b.is_illustrative),
    category: b.category === 'tour' ? 'tour' : 'package',
    duration_label: str(b.duration_label, 40) || null,
    cancellation_policy: str(b.cancellation_policy, 600) || null,
  };
  if (!/^[a-z0-9-]{3,64}$/.test(id)) errors.push('id');
  if (!value.title) errors.push('title');
  if (!value.destination) errors.push('destination');
  if (!value.country) errors.push('country');
  if (!value.description) errors.push('description');
  if (!(value.duration_nights >= 1 && value.duration_nights <= 60)) errors.push('duration_nights');
  const starsOk = value.category === 'tour' ? value.hotel_stars >= 0 && value.hotel_stars <= 5 : value.hotel_stars >= 1 && value.hotel_stars <= 5;
  if (!starsOk) errors.push('hotel_stars');
  if (!value.departure_city) errors.push('departure_city');
  if (!(value.price_per_person >= 0 && value.price_per_person < 1e7)) errors.push('price_per_person');
  if (!/^[A-Z]{3}$/.test(value.currency)) errors.push('currency');
  if (!isRealIsoDate(value.available_from)) errors.push('available_from');
  if (!isRealIsoDate(value.available_to) || value.available_to < value.available_from) errors.push('available_to');
  return { errors, value };
}

async function savePackage(value) {
  return upsertRow('packages', value);
}

async function deletePackage(id) {
  if (!/^[a-z0-9-]{3,64}$/.test(id)) throw Object.assign(new Error('invalid_id'), { code: 'invalid_id' });
  const { deleteRows } = require('./supabase');
  const rows = await deleteRows('packages', `id=eq.${id}`);
  return rows.length > 0;
}

async function listPackages() {
  return selectRows('packages', 'select=*&order=destination.asc,title.asc');
}

module.exports = {
  summary, listBookings, setBookingStatus, listEnquiries, setEnquiryStatus,
  parsePackage, savePackage, deletePackage, listPackages,
  BOOKING_STATUSES, ENQUIRY_STATUSES, KINDS,
};
