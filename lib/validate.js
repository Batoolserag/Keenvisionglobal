// Input validation for flight search and booking requests.
// Every rule here is also enforced on the server, so the browser checks are only for convenience.

const IATA = /^[A-Z]{3}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+[1-9]\d{6,14}$/;
const NAME = /^[\p{L}][\p{L}\s'\-]{0,59}$/u;
const TITLES = ['mr', 'ms', 'mrs', 'miss', 'dr'];
const CABINS = ['economy', 'premium_economy', 'business', 'first'];

/** True only for a real calendar date in YYYY-MM-DD form. Rejects 2099-02-31, which JavaScript would roll over. */
function isRealIsoDate(s) {
  if (typeof s !== 'string' || !ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function toUtcDate(s) {
  return isRealIsoDate(s) ? new Date(`${s}T00:00:00Z`) : null;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function clampInt(value, fallback, min, max) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Validates a flight search. Returns { errors: [field names], value: normalised search }. */
function parseFlightSearch(body) {
  const b = body || {};
  const errors = [];
  const trip = b.trip === 'return' ? 'return' : 'oneway';
  const from = String(b.from || '').toUpperCase();
  const to = String(b.to || '').toUpperCase();
  const depart = String(b.depart || '');
  let ret = trip === 'return' ? String(b.return || '') : '';

  if (!IATA.test(from)) errors.push('from');
  if (!IATA.test(to) || to === from) errors.push('to');
  if (!toUtcDate(depart) || depart < todayIso()) errors.push('depart');
  if (trip === 'return' && (!toUtcDate(ret) || ret <= depart)) errors.push('return');
  if (trip === 'oneway') ret = '';

  const adults = clampInt(b.adults, 1, 1, 9);
  const children = clampInt(b.children, 0, 0, 8);
  const infants = clampInt(b.infants, 0, 0, 4);
  if (adults + children > 9) errors.push('passengers');
  if (infants > adults) errors.push('infants');

  const cabin = CABINS.includes(b.cabin) ? b.cabin : 'economy';

  return {
    errors,
    value: { trip, from, to, depart, return: ret || null, adults, children, infants, cabin },
  };
}

/** Validates the contact block: a reachable email and an international phone number. */
function parseContact(contact) {
  const c = contact || {};
  const errors = [];
  const email = String(c.email || '').trim();
  const phone = String(c.phone || '').replace(/\s+/g, '');
  if (!EMAIL.test(email)) errors.push('contact.email');
  if (!PHONE.test(phone)) errors.push('contact.phone');
  return { errors, value: { email, phone } };
}

/** Validates a list of travellers, one entry per seat requested. */
function parseTravellers(list, expectedCount) {
  const items = Array.isArray(list) ? list : [];
  const errors = [];
  if (items.length !== expectedCount) errors.push('passengers');
  const passengers = items.map((p, i) => {
    const row = {
      title: String(p.title || '').toLowerCase(),
      given_name: String(p.given_name || '').trim(),
      family_name: String(p.family_name || '').trim(),
      born_on: String(p.born_on || ''),
      gender: String(p.gender || '').toLowerCase(),
    };
    if (!TITLES.includes(row.title)) errors.push(`passengers.${i}.title`);
    if (!NAME.test(row.given_name)) errors.push(`passengers.${i}.given_name`);
    if (!NAME.test(row.family_name)) errors.push(`passengers.${i}.family_name`);
    const dob = toUtcDate(row.born_on);
    if (!dob || row.born_on >= todayIso()) errors.push(`passengers.${i}.born_on`);
    if (!['m', 'f', 'x'].includes(row.gender)) errors.push(`passengers.${i}.gender`);
    return row;
  });
  return { errors, value: passengers };
}

/** Validates a flight booking request. */
function parseBookingRequest(body, expectedPassengers) {
  const b = body || {};
  const contact = parseContact(b.contact);
  const travellers = parseTravellers(b.passengers, expectedPassengers);
  const errors = [...contact.errors, ...travellers.errors];
  if (!isValidOfferId(b.offerId)) errors.push('offerId');
  return {
    errors,
    value: { offerId: String(b.offerId || ''), contact: contact.value, passengers: travellers.value },
  };
}

/** Offer ids are opaque supplier ids: letters, digits and a few separators only. */
function isValidOfferId(id) {
  return /^[A-Za-z0-9_\-:.]{4,200}$/.test(String(id || ''));
}

module.exports = { parseFlightSearch, parseBookingRequest, parseContact, parseTravellers, isValidOfferId, isRealIsoDate, todayIso, EMAIL };
