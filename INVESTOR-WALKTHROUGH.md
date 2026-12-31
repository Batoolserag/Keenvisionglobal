# Investor walkthrough

Use the live site with demo settings. Say "demo" or "sandbox" wherever a record is created, because that is what it is.

1. **Home** (`/`): the homepage search. Choose Flights, pick a route and date, and press Search. It opens the flights booking page.
2. **Flights** (`/flights/`): search a route. Results come from Duffel's test environment and are labelled sandbox fares. Filter and sort. Select a fare, enter travellers and confirm the demo booking. Note the `KVD-` reference.
3. **Packages** (`/packages/`): filter the packages. Open one and book it. Sample packages are labelled illustrative, and bookings are saved to the database.
4. **Hotels** (`/hotels/`): search a demonstration destination, choose a room, enter guests and confirm. Every hotel is labelled as demonstration inventory.
5. **Visas** (`/visas/`): submit a visa enquiry. Explain that it is a request for an adviser, not an application.
6. **Admin** (`/admin/`): sign in with the admin password. Show the Overview statistics, then the Bookings tab. The new flight, package and hotel demo bookings appear with a DEMO label. Change a status and show it saved. Open Enquiries and set a visa enquiry to "In review". Open Packages and edit one; show that the packages page updates.

Talking points:
- Live supplier inventory and real payments are not connected yet. Adding them means implementing one provider file and turning on the payment step. The structure does not need rebuilding.
- Every record is saved to the database, and every statistic is calculated from saved rows.
- Demo value is kept separate from live revenue, so the dashboard never overstates income.
