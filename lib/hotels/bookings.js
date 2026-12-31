// Hotel search across all enabled providers, comparison, and booking through the chosen provider.
const { insertRow } = require('../supabase');
const { enabledProviders, getProvider } = require('./index');
const { parseContact, parseTravellers, todayIso, isRealIsoDate } = require('../validate');

function parseSearch(body) {
  const b = body || {};
  const errors = [];
  const destination = String(b.destination || '').trim();
  const checkIn = String(b.checkIn || '');
  const checkOut = String(b.checkOut || '');
  const rooms = b.rooms === undefined || b.rooms === '' ? 1 : parseInt(b.rooms, 10);
  const adults = parseInt(b.adults, 10);
  const children = parseInt(b.children, 10) || 0;
  if (!destination || destination.length > 60) errors.push('destination');
  if (!isRealIsoDate(checkIn) || checkIn < todayIso()) errors.push('checkIn');
  if (!isRealIsoDate(checkOut) || checkOut <= checkIn) errors.push('checkOut');
  if (!(rooms >= 1 && rooms <= 5)) errors.push('rooms');
  if (!(adults >= 1 && adults <= 9)) errors.push('adults');
  if (!(children >= 0 && children <= 8)) errors.push('children');
  if (adults + children > rooms * 4) errors.push('guests');
  const nights = isRealIsoDate(checkIn) && isRealIsoDate(checkOut)
    ? Math.round((new Date(checkOut) - new Date(checkIn)) / 864e5) : 0;
  return { errors, value: { destination, checkIn, checkOut, nights, rooms, adults, children } };
}

/**
 * Asks every enabled provider. One failing provider does not hide the others.
 * Returns the provider statuses and all hotels, sorted by the cheapest room total.
 */
async function searchHotels(criteria) {
  const providers = enabledProviders();
  const outcomes = await Promise.all(providers.map(async (entry) => {
    if (entry.status !== 'ready') return { name: entry.name, status: 'not_connected', hotels: [] };
    try {
      const out = await entry.provider.search(criteria);
      return { name: entry.name, status: 'ready', source: out.source, notice: out.notice, hotels: out.hotels.map((h) => ({ ...h, provider: entry.name })) };
    } catch (err) {
      console.error(`Hotel provider ${entry.name} failed:`, err.code || err.message);
      return { name: entry.name, status: 'error', hotels: [] };
    }
  }));

  const hotels = outcomes.flatMap((o) => o.hotels)
    .sort((a, b) => a.rooms[0].total - b.rooms[0].total);
  if (hotels.length) hotels[0].bestPrice = true;

  return {
    providers: outcomes.map(({ name, status, source, notice }) => ({ name, status, source: source || null, notice: notice || null })),
    notice: outcomes.map((o) => o.notice).filter(Boolean).join(' '),
    hotels,
  };
}

function parseBooking(body) {
  const b = body || {};
  const errors = [];
  const search = parseSearch(b.search);
  errors.push(...search.errors.map((e) => `search.${e}`));
  const guests = search.value.adults + search.value.children;
  const contact = parseContact(b.contact);
  const travellers = parseTravellers(b.passengers, guests);
  errors.push(...contact.errors, ...travellers.errors);
  if (!/^[a-z0-9-]{3,64}$/.test(String(b.hotelId || ''))) errors.push('hotelId');
  if (!/^[a-z0-9-]{3,64}$/.test(String(b.roomId || ''))) errors.push('roomId');
  if (!/^[a-z0-9-]{2,32}$/.test(String(b.provider || ''))) errors.push('provider');
  return {
    errors,
    value: { search: search.value, hotelId: b.hotelId, roomId: b.roomId, provider: String(b.provider || ''), contact: contact.value, passengers: travellers.value },
  };
}

/** Books a room with the provider the customer chose, after re-running the search to confirm the price. */
async function bookHotel(request) {
  const provider = getProvider(request.provider);
  const found = await provider.search(request.search);
  const hotel = found.hotels.find((h) => h.id === request.hotelId);
  const room = hotel && hotel.rooms.find((r) => r.id === request.roomId);
  if (!room) throw Object.assign(new Error('room_unavailable'), { code: 'room_unavailable' });

  const result = await provider.book(request, hotel, room);
  const isDemo = provider.name === 'demo';

  await insertRow('bookings', {
    reference: result.reference,
    kind: 'hotel',
    status: 'confirmed',
    is_demo: isDemo,
    environment: result.environment,
    customer_email: request.contact.email,
    customer_phone: request.contact.phone,
    total_amount: room.total,
    currency: room.currency,
    supplier: provider.name,
    supplier_order_id: null,
    supplier_reference: result.supplierReference,
    details: {
      provider: provider.name,
      destination: hotel.destination,
      hotel: result.hotel,
      room: result.room,
      checkIn: request.search.checkIn,
      checkOut: request.search.checkOut,
      nights: request.search.nights,
      rooms: request.search.rooms,
      guests: request.search.adults + request.search.children,
      travellers: request.passengers.map((p) => `${p.given_name} ${p.family_name}`),
    },
  });

  return {
    reference: result.reference,
    isDemo,
    provider: provider.name,
    hotel: result.hotel,
    room: result.room,
    checkIn: request.search.checkIn,
    checkOut: request.search.checkOut,
    total: { amount: room.total, currency: room.currency },
    travellers: request.passengers.map((p) => `${p.given_name} ${p.family_name}`),
  };
}

module.exports = { parseSearch, searchHotels, parseBooking, bookHotel };
