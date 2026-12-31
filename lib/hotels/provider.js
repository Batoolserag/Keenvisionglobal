// Hotel provider contract.
//
// Every provider exposes the same three operations, so the site and admin code never depend on one supplier:
//
//   search(criteria) -> { source, notice, hotels: [Hotel] }
//   book(request)    -> { reference, supplierReference, status, environment }
//
// A Hotel has demo inventory fields only; do not attach unsupported ratings or review counts.
// A Room has: id, name, beds, max_guests, price_per_night, currency, available, cancellation, board.
//
// Providers must return only real supplier data, or clearly labelled demonstration data.
// Prices and availability must never be invented for a provider that is not connected.
//
// To connect a supplier later, create lib/hotels/<name>.js that implements search() and book(),
// then register it in lib/hotels/index.js. Credentials are read from environment variables only.

/** Throws a coded error. Used by providers that are not connected yet. */
function notConnected(name) {
  return Object.assign(new Error('hotel_provider_not_connected'), { code: 'hotel_provider_not_connected', provider: name });
}

module.exports = { notConnected };
