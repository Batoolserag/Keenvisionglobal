# Keen Vision Global: setup guide

This covers the flight booking system (phase 1). Hotels, holiday packages, visas and the admin dashboard follow in later phases.

## What is built and what is not

| Area | Status |
|---|---|
| Flight search (one-way, return, passengers, cabin) | Built. Uses Duffel. Sandbox results until you switch to a live key. |
| Filters and sorting | Built (stops, airline, price, duration, departure time) |
| Traveller details and validation | Built |
| Demo checkout (no card data collected) | Built. Creates a Duffel test order, labelled as a demo. |
| Booking records in Supabase | Built. Table `bookings`, flagged `is_demo`. |
| Holiday packages (browse, filter, detail, demo booking) | Built. Sample packages are illustrative. |
| Visa enquiries (saved to the database, never submitted to any government system) | Built |
| Hotels (provider structure plus a clearly labelled demonstration) | Built. No real supplier is connected. |
| Admin dashboard (sign-in, bookings, enquiries, packages, statistics) | Built. Single administrator password. |

## 1. Duffel test environment (flights)

1. Sign up at https://duffel.com and open the dashboard.
2. Create a **test** access token. Test tokens start with `duffel_test_`. Test mode costs nothing and returns sandbox inventory, which is not live.
3. Keep the token private. Never put it in the website files.
4. In Vercel: Project → Settings → Environment Variables, add `DUFFEL_API_KEY` with the test token. Tick Production and Preview.

Live fares need a live token (`duffel_live_`). Duffel requires business verification before issuing one. Until then, the site only shows sandbox results and labels them as such.

## 2. Supabase (bookings)

1. Create a project at https://supabase.com (free tier).
2. Open SQL Editor, paste `keenvision-setup/schema.sql`, and run it.
3. Project Settings → API: copy the Project URL and the `service_role` (or `sb_secret_`) key.
4. In Vercel, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Production). This key is server-only.

Row Level Security is enabled, so the public key cannot read bookings.

## 3. Environment variables

| Variable | Where it is used | Secret? |
|---|---|---|
| `DUFFEL_API_KEY` | `/api/flights/*` | Yes |
| `SUPABASE_URL` | `/api/enquiry`, `/api/flights/order` | No |
| `SUPABASE_SERVICE_ROLE_KEY` | `/api/enquiry`, `/api/flights/order` | Yes |
| `RESEND_API_KEY`, `ENQUIRY_TO_EMAIL` | `/api/enquiry` (optional email alert) | Yes |

No secret appears in any file under `assets/` or in the HTML. The browser only ever calls `/api/...` on your own site.

## 4. Admin access

Add two more server variables in Vercel (Production):

| Variable | Purpose |
|---|---|
| `ADMIN_PASSWORD` | The password for the admin dashboard at `/admin/`. Choose a long one. |
| `ADMIN_SESSION_SECRET` | A random string of at least 32 characters, used to sign admin sessions. Generate one with `openssl rand -hex 32`. |

Sessions last 8 hours and are stored in an HTTP-only cookie. Changing `ADMIN_PASSWORD` signs out nothing automatically, so change `ADMIN_SESSION_SECRET` too if you need to revoke sessions. Supabase Auth can replace this later.

## 4a. Hotels

`HOTEL_PROVIDERS` is a comma-separated list of providers to compare, for example `demo,ratehawk`. It defaults to `demo`. Search asks every listed provider, shows all results together, cheapest first, and marks the best price. One provider failing does not hide the others. The demo provider uses invented hotels from `data/hotels.demo.json`, and every page and record says so. To connect a real supplier later, implement `lib/hotels/<name>.js` against the contract in `lib/hotels/provider.js`, register it in `lib/hotels/index.js`, and add its name to `HOTEL_PROVIDERS`. A name with no implementation is reported as not connected, never substituted.

## 4b. Packages and visas in the database

Run in order in the Supabase SQL Editor: `schema.sql`, then `packages-seed.sql`. The seed rows are illustrative. Edit or remove them from the admin dashboard's Packages tab.

## 5. Deploy

```
cd keenvision-site
vercel --prod
```

Then open `/flights/` on the live site. Search a route, select a fare, enter travellers and confirm the demo booking. The confirmation shows a `KVD-` reference and the sandbox label.

## 6. Tests

From `keenvision-dev`: `npm test` (57 tests covering flights, packages, visas, hotels, admin sign-in, statistics and date validation). They use recorded example responses and fakes, and make no network calls.

## Hotel suppliers (decision pending)

- **Booking.com Demand API** is available only to approved partners. Access is by application, and approval is not guaranteed.
- **Duffel Stays**, **RateHawk** and **Hotelbeds** have test environments, but each needs a sign-up or supplier agreement. Check their current terms before relying on any of them.

Until then, the hotel pages use the clearly labelled demonstration provider.

## Honest limits to know before the investor demo

- Sandbox fares are not real prices or real seats. The page says so on every result.
- Demo bookings are sandbox reservations, not tickets, and no money moves.
- The rate limits are in-memory per server instance. Use a shared store (for example Upstash) before real traffic.
- The pages were not tested in a live browser in this build. Please run through each journey once on the deployed site and report anything that looks wrong.
- Visa enquiries are requests for guidance. They are never submitted to any government or embassy system and never claim approval.

## 4c. Tours and holidays

`packages` has a `category` column: `package` (holidays) or `tour`. Tours can have 0 hotel stars and a display length such as "3 hours". The packages page has All, Holidays and Tours tabs. Set the type in the admin Packages tab.

## 4d. Currency

Prices are stored in riyals. The homepage converts them for display using `data/fx.json`. Those rates are indicative only and must be replaced from a live rate provider before launch. Flight fares display in the currency the airline returns.
