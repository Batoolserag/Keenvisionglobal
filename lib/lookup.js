// Booking lookup for customers: a reference plus the email used to book. No account needed.
// Responses are deliberately generic, so the lookup cannot be used to discover which references exist.
const { selectRows } = require('./supabase');
const { EMAIL } = require('./validate');

const BOOKING_REF = /^(KVD|KVH)-[A-Z2-9]{6}$/;
const VISA_REF = /^VIS-[A-Z2-9]{6}$/;

function parseLookup(query) {
  const reference = String(query.reference || '').trim().toUpperCase();
  const email = String(query.email || '').trim();
  const errors = [];
  if (!BOOKING_REF.test(reference) && !VISA_REF.test(reference)) errors.push('reference');
  if (!EMAIL.test(email) || /[%_\\]/.test(email)) errors.push('email');
  return { errors, value: { reference, email } };
}

/** Returns the customer-safe view of a booking or visa enquiry, or null when nothing matches. */
async function lookup({ reference, email }) {
  const e = encodeURIComponent(email.toLowerCase());
  const r = encodeURIComponent(reference);
  if (VISA_REF.test(reference)) {
    const rows = await selectRows('visa_enquiries', `reference=eq.${r}&contact_email=ilike.${e}&select=reference,status,destination,nationality,visa_type,travel_date,applicant_count,created_at`);
    const v = rows[0];
    if (!v) return null;
    return { kind: 'visa', reference: v.reference, status: v.status, destination: v.destination, nationality: v.nationality, visaType: v.visa_type, travelDate: v.travel_date, applicants: v.applicant_count, createdAt: v.created_at };
  }
  const rows = await selectRows('bookings', `reference=eq.${r}&customer_email=ilike.${e}&select=reference,kind,status,is_demo,total_amount,currency,created_at,details`);
  const b = rows[0];
  if (!b) return null;
  return { kind: b.kind, reference: b.reference, status: b.status, isDemo: b.is_demo, total: { amount: b.total_amount, currency: b.currency }, createdAt: b.created_at, details: b.details };
}

module.exports = { parseLookup, lookup };
