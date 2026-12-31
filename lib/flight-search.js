// Searches every enabled flight provider and returns the offers together, cheapest first.
// One provider failing does not hide the others. Each offer id is prefixed with its provider.
const { enabledNames, getFlightProvider } = require('./flight-providers');

async function searchAllFlights(search) {
  const names = enabledNames();
  const outcomes = await Promise.all(names.map(async (name) => {
    try {
      const { search: run } = getFlightProvider(name);
      const result = await run(search);
      return {
        name,
        status: 'ready',
        environment: result.environment,
        offers: result.offers.map((o) => ({ ...o, id: `${name}:${o.id}`, provider: name })),
      };
    } catch (err) {
      console.error(`Flight provider ${name} failed:`, err.code || err.message);
      const notConnected = err.code === 'flight_provider_not_connected' || err.code === 'duffel_not_configured';
      return { name, status: notConnected ? 'not_connected' : 'error', environment: null, offers: [] };
    }
  }));

  const offers = outcomes.flatMap((o) => o.offers)
    .sort((a, b) => Number(a.total.amount) - Number(b.total.amount));
  const ready = outcomes.find((o) => o.status === 'ready');

  return {
    environment: ready ? ready.environment : null,
    providers: outcomes.map(({ name, status, environment }) => ({ name, status, environment })),
    search,
    offers,
  };
}

module.exports = { searchAllFlights };
