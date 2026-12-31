// Loads the airport list once and provides fast, forgiving search by city, airport name or code.
// Data comes from data/airports.json, generated from an open airport database (IATA codes).

let cache = null;
let pending = null;

export function loadAirports() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch('/data/airports.json')
      .then((r) => {
        if (!r.ok) throw new Error(`airports_${r.status}`);
        return r.json();
      })
      .then((rows) => {
        cache = rows.map((row) => ({
          code: row.i,
          city: row.c.split(',')[0].trim(),
          name: row.n,
          country: row.k,
        }));
        return cache;
      })
      .catch((err) => {
        pending = null;
        throw err;
      });
  }
  return pending;
}

const countryNames = new Intl.DisplayNames(['en-GB'], { type: 'region' });

export function countryName(code) {
  try {
    return countryNames.of(code) || code;
  } catch {
    return code;
  }
}

/** Ranks matches: exact code first, then city prefix, then anything containing the query. */
export function searchAirports(rows, query, limit = 8) {
  const q = query.trim().toLowerCase();
  if (!q) return rows.slice(0, limit);
  const scored = [];
  for (const a of rows) {
    const code = a.code.toLowerCase();
    const city = a.city.toLowerCase();
    let score = 0;
    if (code === q) score = 100;
    else if (city.startsWith(q)) score = 80;
    else if (code.startsWith(q)) score = 60;
    else if (city.includes(q)) score = 40;
    else if (a.name.toLowerCase().includes(q)) score = 20;
    if (score) scored.push({ a, score });
  }
  scored.sort((x, y) => y.score - x.score || x.a.city.localeCompare(y.a.city));
  return scored.slice(0, limit).map((s) => s.a);
}
