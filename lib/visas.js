// Visa enquiries. This records a customer's request for an adviser to review.
// It does not submit anything to any embassy or government system, and it never claims approval.
const fs = require('fs');
const path = require('path');
const { insertRow } = require('./supabase');
const { visaReference } = require('./refs');
const { parseContact, todayIso, isRealIsoDate } = require('./validate');

const COUNTRIES = require('../data/countries.json');
const COUNTRY_CODES = new Set(COUNTRIES.map((c) => c.code));
const VISA_TYPES = ['tourist', 'business', 'family_visit', 'transit', 'student', 'other'];
const NAME = /^[\p{L}][\p{L}\s'\-]{0,59}$/u;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const STATUSES = ['new', 'in_review', 'awaiting_documents', 'submitted_by_applicant', 'closed'];

/** Validates a visa enquiry. Passport numbers are deliberately not collected. */
function parseVisaEnquiry(body) {
  const b = body || {};
  const errors = [];
  const nationality = String(b.nationality || '').toUpperCase();
  const destination = String(b.destination || '').toUpperCase();
  const visaType = String(b.visaType || '');
  const travelDate = String(b.travelDate || '');
  const count = parseInt(b.applicantCount, 10);
  const notes = String(b.notes || '').trim().slice(0, 500);

  if (!COUNTRY_CODES.has(nationality)) errors.push('nationality');
  if (!COUNTRY_CODES.has(destination)) errors.push('destination');
  if (nationality && nationality === destination) errors.push('destination');
  if (!VISA_TYPES.includes(visaType)) errors.push('visaType');
  if (!isRealIsoDate(travelDate) || travelDate < todayIso()) errors.push('travelDate');
  if (!Number.isInteger(count) || count < 1 || count > 9) errors.push('applicantCount');

  const list = Array.isArray(b.applicants) ? b.applicants : [];
  if (list.length !== count) errors.push('applicants');
  const applicants = list.map((a, i) => {
    const row = {
      given_name: String(a.given_name || '').trim(),
      family_name: String(a.family_name || '').trim(),
      born_on: String(a.born_on || ''),
    };
    if (!NAME.test(row.given_name)) errors.push(`applicants.${i}.given_name`);
    if (!NAME.test(row.family_name)) errors.push(`applicants.${i}.family_name`);
    if (!isRealIsoDate(row.born_on) || row.born_on >= todayIso()) errors.push(`applicants.${i}.born_on`);
    return row;
  });

  const contact = parseContact(b.contact);
  errors.push(...contact.errors);

  return {
    errors,
    value: {
      nationality, destination, visaType, travelDate, applicantCount: count,
      applicants, contact: contact.value, notes,
    },
  };
}

/** Saves an enquiry to the visa_enquiries table and returns its reference. */
async function saveVisaEnquiry(value) {
  const reference = visaReference();
  await insertRow('visa_enquiries', {
    reference,
    nationality: value.nationality,
    destination: value.destination,
    visa_type: value.visaType,
    travel_date: value.travelDate,
    applicant_count: value.applicantCount,
    applicants: value.applicants,
    contact_email: value.contact.email,
    contact_phone: value.contact.phone,
    notes: value.notes || null,
    status: 'new',
  });
  return reference;
}

function countryName(code) {
  const c = COUNTRIES.find((x) => x.code === code);
  return c ? c.name : code;
}

module.exports = { parseVisaEnquiry, saveVisaEnquiry, countryName, VISA_TYPES, STATUSES, COUNTRIES };
