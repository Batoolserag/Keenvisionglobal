// Flight provider registry, mirroring hotel providers.
// FLIGHT_PROVIDERS is a comma-separated list of enabled providers. It defaults to "duffel".
// Offer keys carry their provider, for example "duffel:off_000..." so a booking always reaches the provider the customer chose.
const duffel = require('./flights');

const PROVIDERS = {
  duffel: {
    search: duffel.searchOffers,
    book: duffel.createBooking,
    passengerCount: duffel.offerPassengerCount,
  },
};

let registry = PROVIDERS;

/** Used only by tests, to inject fake flight providers. */
function setFlightProvidersForTests(map) {
  registry = map;
}

function enabledNames() {
  const raw = process.env.FLIGHT_PROVIDERS || 'duffel';
  return [...new Set(raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

/** Returns { name, provider } for a registered and enabled provider, or throws. */
function getFlightProvider(name) {
  if (!enabledNames().includes(name) || !registry[name]) {
    throw Object.assign(new Error('flight_provider_not_connected'), { code: 'flight_provider_not_connected', provider: name });
  }
  return { name, ...registry[name] };
}

/** Splits "provider:offerId". Returns null when the key has no provider part. */
function splitOfferKey(key) {
  const s = String(key || '');
  const i = s.indexOf(':');
  if (i <= 0) return null;
  return { provider: s.slice(0, i), offerId: s.slice(i + 1) };
}

module.exports = { getFlightProvider, enabledNames, splitOfferKey, setFlightProvidersForTests };
