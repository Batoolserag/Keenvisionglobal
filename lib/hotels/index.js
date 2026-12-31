// Hotel provider registry.
//
// HOTEL_PROVIDERS is a comma-separated list of providers to query, for example "demo" or "demo,ratehawk".
// Each name must be registered below. Unknown or unregistered names are reported as not connected.
// Search asks every enabled provider and returns all results together, so customers can compare.
const demo = require('./demo');
const { notConnected } = require('./provider');

let PROVIDERS = { demo };

/** Used only by tests, to inject fake providers without touching the network. */
function setProvidersForTests(map) {
  PROVIDERS = map;
}

function enabledNames() {
  const raw = process.env.HOTEL_PROVIDERS || process.env.HOTEL_PROVIDER || 'demo';
  return [...new Set(raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

/** Returns { name, status: 'ready' | 'not_connected', provider? } for every enabled name. */
function enabledProviders() {
  return enabledNames().map((name) => (PROVIDERS[name]
    ? { name, status: 'ready', provider: PROVIDERS[name] }
    : { name, status: 'not_connected', provider: null }));
}

/** Returns one provider by name, or throws if it is not enabled and registered. */
function getProvider(name) {
  if (!enabledNames().includes(name) || !PROVIDERS[name]) throw notConnected(name);
  return { name, ...PROVIDERS[name] };
}

module.exports = { enabledProviders, getProvider, enabledNames, setProvidersForTests };
