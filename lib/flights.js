// Flight search and booking logic built on the Duffel API.
const { duffel, environment } = require('./duffel');
const { insertRow } = require('./supabase');
const { demoReference } = require('./refs');

/** Converts an ISO 8601 duration such as "PT2H30M" into minutes. */
function durationMinutes(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(iso || '');
  return m ? (Number(m[1]) || 0) * 60 + (Number(m[2]) || 0) : 0;
}

/** Local airport time as Duffel returns it, e.g. "2027-01-10T08:30:00". Kept as text to avoid timezone shifts. */
function localParts(stamp) {
  return { date: stamp.slice(0, 10), time: stamp.slice(11, 16) };
}

function baggageSummary(segment) {
  const pax = (segment.passengers || [])[0] || {};
  const bags = pax.baggages || [];
  const carry = bags.find((b) => b.type === 'carry_on');
  const checked = bags.find((b) => b.type === 'checked');
  return {
    carryOn: carry ? carry.quantity : null,
    checked: checked ? checked.quantity : null,
  };
}

function normalizeSlice(slice) {
  const segments = slice.segments || [];
  const first = segments[0];
  const last = segments[segments.length - 1];
  return {
    origin: slice.origin.iata_code,
    originName: slice.origin.city_name || slice.origin.name,
    destination: slice.destination.iata_code,
    destinationName: slice.destination.city_name || slice.destination.name,
    durationMinutes: durationMinutes(slice.duration),
    departs: localParts(first.departing_at),
    arrives: localParts(last.arriving_at),
    stops: Math.max(0, segments.length - 1),
    cabin: (first.passengers && first.passengers[0] && first.passengers[0].cabin_class_marketing_name) || null,
    baggage: baggageSummary(first),
    segments: segments.map((seg) => ({
      flightNumber: `${seg.marketing_carrier.iata_code} ${seg.marketing_carrier_flight_number}`,
      carrier: seg.marketing_carrier.name,
      aircraft: seg.aircraft ? seg.aircraft.name : null,
      origin: seg.origin.iata_code,
      destination: seg.destination.iata_code,
      departs: localParts(seg.departing_at),
      arrives: localParts(seg.arriving_at),
      durationMinutes: durationMinutes(seg.duration),
    })),
  };
}

function normalizeOffer(offer) {
  const conditions = offer.conditions || {};
  const refund = conditions.refund_before_departure || {};
  const change = conditions.change_before_departure || {};
  return {
    id: offer.id,
    airline: {
      name: offer.owner ? offer.owner.name : 'Airline',
      logo: offer.owner ? offer.owner.logo_symbol_url || null : null,
    },
    total: { amount: offer.total_amount, currency: offer.total_currency },
    cabin: offer.slices[0] && offer.slices[0].segments[0] && offer.slices[0].segments[0].passengers
      ? (offer.slices[0].segments[0].passengers[0] || {}).cabin_class_marketing_name || null
      : null,
    conditions: {
      refundable: Boolean(refund.allowed),
      refundPenalty: refund.penalty_amount ? { amount: refund.penalty_amount, currency: offer.total_currency } : null,
      changeable: Boolean(change.allowed),
      changePenalty: change.penalty_amount ? { amount: change.penalty_amount, currency: offer.total_currency } : null,
    },
    expiresAt: offer.expires_at,
    passengers: (offer.passengers || []).map((p) => ({ id: p.id, type: p.type })),
    slices: offer.slices.map(normalizeSlice),
  };
}

/** Builds the Duffel passenger list. Ages are fixed search parameters, not pricing data. */
function passengerRequest(search) {
  return [
    ...Array.from({ length: search.adults }, () => ({ type: 'adult' })),
    ...Array.from({ length: search.children }, () => ({ type: 'child', age: 10 })),
    ...Array.from({ length: search.infants }, () => ({ type: 'infant_without_seat', age: 1 })),
  ];
}

/** Runs a live search against Duffel (sandbox or production, depending on the key). */
async function searchOffers(search) {
  const slices = [{ origin: search.from, destination: search.to, departure_date: search.depart }];
  if (search.return) slices.push({ origin: search.to, destination: search.from, departure_date: search.return });

  const request = await duffel('/air/offer_requests?return_offers=true', {
    method: 'POST',
    body: { data: { slices, passengers: passengerRequest(search), cabin_class: search.cabin } },
  });

  const offers = (request.offers || [])
    .map(normalizeOffer)
    .sort((a, b) => Number(a.total.amount) - Number(b.total.amount));

  return {
    environment: environment(),
    searchId: request.id,
    search,
    offers,
  };
}

/** Creates a booking for the chosen offer. Re-fetches the offer first so the price is current. */
async function createBooking(request) {
  // The customer checkout currently has no approved payment or booking policy.
  // Never call Duffel's instant-order endpoint with a live key from this flow.
  if (environment() !== 'test') {
    throw Object.assign(new Error('live_booking_disabled'), { code: 'live_booking_disabled' });
  }

  const offer = await duffel(`/air/offers/${encodeURIComponent(request.offerId)}`);
  if (!offer) throw Object.assign(new Error('offer_not_found'), { code: 'offer_not_found' });
  if (offer.expires_at && new Date(offer.expires_at) <= new Date()) {
    throw Object.assign(new Error('offer_expired'), { code: 'offer_expired' });
  }
  if ((offer.passengers || []).length !== request.passengers.length) {
    throw Object.assign(new Error('passenger_mismatch'), { code: 'passenger_mismatch' });
  }

  // Airlines need male or female, as on the ticket. "Prefer not to say" cannot be sent.
  if (request.passengers.some((p) => p.gender === 'x')) {
    throw Object.assign(new Error('airline_gender_required'), { code: 'airline_gender_required' });
  }

  const order = await duffel('/air/orders', {
    method: 'POST',
    body: {
      data: {
        type: 'instant',
        selected_offers: [offer.id],
        payments: [{ type: 'balance', currency: offer.total_currency, amount: offer.total_amount }],
        passengers: request.passengers.map((p, i) => ({
          id: offer.passengers[i].id,
          title: p.title,
          given_name: p.given_name,
          family_name: p.family_name,
          born_on: p.born_on,
          gender: p.gender,
          email: request.contact.email,
          phone_number: request.contact.phone,
        })),
      },
    },
  });

  const reference = demoReference();
  const last = offer.slices[offer.slices.length - 1];
  const summary = {
    destination: last.destination.city_name || last.destination.name,
    route: offer.slices.map((s) => `${s.origin.iata_code}-${s.destination.iata_code}`),
    airline: offer.owner ? offer.owner.name : null,
    passengers: request.passengers.map((p) => `${p.given_name} ${p.family_name}`),
  };

  let stored = true;
  try {
    await insertRow('bookings', {
      reference,
      kind: 'flight',
      status: 'confirmed',
      is_demo: true,
      environment: environment(),
      customer_email: request.contact.email,
      customer_phone: request.contact.phone,
      total_amount: Number(offer.total_amount),
      currency: offer.total_currency,
      supplier: 'duffel',
      supplier_order_id: order.id,
      supplier_reference: order.booking_reference || null,
      details: summary,
    });
  } catch (err) {
    stored = false;
    console.error('Booking saved to supplier but not to database:', err.code || err.message);
  }

  return {
    reference,
    isDemo: true,
    environment: environment(),
    stored,
    total: { amount: offer.total_amount, currency: offer.total_currency },
    supplierReference: order.booking_reference || null,
    passengers: summary.passengers,
    route: summary.route,
    airline: summary.airline,
  };
}

module.exports = { searchOffers, createBooking, normalizeOffer };

/** Passenger count for an offer, read from the supplier. Used to validate traveller details before booking. */
async function offerPassengerCount(offerId) {
  const offer = await duffel(`/air/offers/${encodeURIComponent(offerId)}`);
  return (offer.passengers || []).length;
}

module.exports.offerPassengerCount = offerPassengerCount;
