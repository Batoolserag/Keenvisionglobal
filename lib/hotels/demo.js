// Demonstration hotel provider. Uses data/hotels.demo.json, which is invented.
// Every result is labelled source "demo", and every booking is stored as a demo booking.
const fs = require('fs');
const path = require('path');
const { makeReference } = require('../refs');

const FILE = path.join(__dirname, '..', '..', 'data', 'hotels.demo.json');

function load() {
  return require('../../data/hotels.demo.json');
}

/** Returns rooms that can hold the party, with totals for the stay. */
function roomsFor(hotel, criteria) {
  const perRoomGuests = Math.ceil((criteria.adults + criteria.children) / criteria.rooms);
  return hotel.rooms
    .filter((r) => r.max_guests >= perRoomGuests && r.available >= criteria.rooms)
    .map((r) => ({
      ...r,
      total: r.price_per_night * criteria.nights * criteria.rooms,
      rooms: criteria.rooms,
    }));
}

async function search(criteria) {
  const data = load();
  const dest = criteria.destination.toLowerCase();
  const hotels = data.hotels
    .filter((h) => h.destination.toLowerCase() === dest)
    .map((h) => ({ ...h, source: 'demo', rooms: roomsFor(h, criteria) }))
    .filter((h) => h.rooms.length > 0)
    .sort((a, b) => a.rooms[0].total - b.rooms[0].total);
  return { source: 'demo', notice: data.notice, hotels };
}

/** Records a demo booking. Availability is fixed in the demonstration data, so it is not reduced here. */
async function book(request, hotel, room) {
  return {
    reference: makeReference('KVH'),
    supplierReference: null,
    status: 'confirmed',
    environment: 'test',
    provider: 'demo',
    hotel: { id: hotel.id, name: hotel.name, destination: hotel.destination, location: hotel.location },
    room: { id: room.id, name: room.name, cancellation: room.cancellation, board: room.board },
  };
}

function findHotel(id) {
  return load().hotels.find((h) => h.id === id) || null;
}

module.exports = { search, book, findHotel };
