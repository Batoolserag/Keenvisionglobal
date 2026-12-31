// Reference codes for Keen Vision Global records, e.g. KVD-7K3QWM (demo bookings) or VIS-7K3QWM (visa enquiries).
// The alphabet drops characters that are easy to confuse (0/O, 1/I/L).
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function makeReference(prefix) {
  const bytes = crypto.randomBytes(6);
  let out = `${prefix}-`;
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

const demoReference = () => makeReference('KVD');
const visaReference = () => makeReference('VIS');

module.exports = { makeReference, demoReference, visaReference };
