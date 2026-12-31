// Comparison page: opens the chosen search on booking sites, with the customer's details already filled in.
// The links are standard public search addresses. Each site controls its own prices.
// Booking.com is the only site with a verified affiliate ID setting below. Add others when you join those programmes.
const BOOKING_AID = '';
const IS_AR = document.documentElement.lang === 'ar';
const TEXT = IS_AR ? {
  missing: 'بعض تفاصيل البحث غير مكتملة. ارجع وأعد البحث.',
  flightTitle: 'مقارنة أسعار الطيران', flightList: 'مواقع البحث عن الرحلات',
  hotelTitle: 'مقارنة أسعار الفنادق', hotelList: 'مواقع حجز الفنادق',
  route: 'المسار', depart: 'المغادرة', return: 'العودة', trip: 'الرحلة', oneWay: 'ذهاب فقط',
  travellers: 'المسافرون', destination: 'الوجهة', checkIn: 'تسجيل الوصول', checkOut: 'تسجيل المغادرة', guests: 'الضيوف',
  open: 'فتح موقع',
  googleFlights: 'ابحث عن الرحلات وقارن الأسعار', skyscanner: 'رحلات مع خيارات تواريخ مرنة', kayak: 'رحلات من شركات طيران ووكالات متعددة',
  booking: 'فنادق وشقق وفلل', expedia: 'فنادق وباقات طيران وإقامة', hotelsCom: 'فنادق مع برنامج مكافآت',
} : {
  missing: 'Some search details are missing. Please go back and search again.',
  flightTitle: 'Compare flight prices', flightList: 'Flight search sites',
  hotelTitle: 'Compare hotel prices', hotelList: 'Hotel booking sites',
  route: 'Route', depart: 'Depart', return: 'Return', trip: 'Trip', oneWay: 'One way',
  travellers: 'Travellers', destination: 'Destination', checkIn: 'Check-in', checkOut: 'Check-out', guests: 'Guests',
  open: 'Open on',
  googleFlights: 'Search flights and compare fares', skyscanner: 'Flights, with flexible date options', kayak: 'Flights from many airlines and agencies',
  booking: 'Hotels, apartments and villas', expedia: 'Hotels and flight-plus-hotel deals', hotelsCom: 'Hotels with a rewards programme',
};

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const q = new URLSearchParams(window.location.search);

function yymmdd(iso) {
  return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
}

function nextDay(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function travellersText(adults, children) {
  if (!IS_AR) return `${adults} adult${adults > 1 ? 's' : ''}${children ? `, ${children} child${children > 1 ? 'ren' : ''}` : ''}`;
  const adultLabel = adults === 1 ? 'بالغ' : (adults === 2 ? 'بالغان' : 'بالغون');
  const childLabel = children === 1 ? 'طفل' : (children === 2 ? 'طفلان' : 'أطفال');
  return `${adults} ${adultLabel}${children ? `، ${children} ${childLabel}` : ''}`;
}

const FLIGHT_SITES = (p) => {
  const from = p.from;
  const to = p.to;
  const dep = p.depart;
  const ret = p.return;
  const adults = p.adults;
  const children = p.children;
  const trip = ret ? `${dep} returning ${ret}` : dep;
  return [
    {
      name: 'Google Flights',
      note: TEXT.googleFlights,
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${from} to ${to} on ${trip} for ${adults} adult${adults > 1 ? 's' : ''}${children ? ` and ${children} child${children > 1 ? 'ren' : ''}` : ''}`)}`,
    },
    {
      name: 'Skyscanner',
      note: TEXT.skyscanner,
      url: `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${yymmdd(dep)}/${ret ? `${yymmdd(ret)}/` : ''}?adultsv2=${adults}&childrenv2=${children}&cabinclass=economy&rtn=${ret ? 1 : 0}`,
    },
    {
      name: 'Kayak',
      note: TEXT.kayak,
      url: `https://www.kayak.com/flights/${from}-${to}/${dep}${ret ? `/${ret}` : ''}/${adults}adults`,
    },
  ];
};

const HOTEL_SITES = (p) => {
  const dest = p.destination;
  const checkIn = p.depart;
  const checkOut = p.return;
  const adults = p.adults;
  const children = p.children;
  const bookingParams = new URLSearchParams({
    ss: dest,
    checkin: checkIn,
    checkout: checkOut,
    group_adults: adults,
    group_children: children,
    no_rooms: 1,
  });
  if (BOOKING_AID) bookingParams.set('aid', BOOKING_AID);
  return [
    { name: 'Booking.com', note: TEXT.booking, url: `https://www.booking.com/searchresults.html?${bookingParams}` },
    {
      name: 'Expedia',
      note: TEXT.expedia,
      url: `https://www.expedia.com/Hotel-Search?${new URLSearchParams({ destination: dest, startDate: checkIn, endDate: checkOut, adults, rooms: 1 })}`,
    },
    {
      name: 'Hotels.com',
      note: TEXT.hotelsCom,
      url: `https://www.hotels.com/Hotel-Search?${new URLSearchParams({ destination: dest, checkIn, checkOut, adults, rooms: 1 })}`,
    },
  ];
};

function init() {
  const langLink = $('#langLink');
  if (langLink) langLink.href = `${IS_AR ? '/compare/' : '/ar/compare/'}${window.location.search}`;
  const p = {
    type: q.get('type') === 'hotel' ? 'hotel' : 'flight',
    from: (q.get('from') || '').toUpperCase(),
    to: (q.get('to') || '').toUpperCase(),
    destination: q.get('destination') || '',
    depart: q.get('depart') || '',
    return: q.get('return') || '',
    adults: Math.min(9, Math.max(1, Number(q.get('adults')) || 1)),
    children: Math.min(8, Math.max(0, Number(q.get('children')) || 0)),
  };

  if (!p.depart || (p.type === 'flight' && (!p.from || !p.to)) || (p.type === 'hotel' && !p.destination)) {
    $('#problem').textContent = TEXT.missing;
    $('#problem').hidden = false;
    return;
  }

  if (p.type === 'hotel' && !p.return) p.return = nextDay(p.depart);

  if (p.type === 'flight') {
    $('#title').textContent = TEXT.flightTitle;
    $('#listTitle').textContent = TEXT.flightList;
    $('#details').innerHTML = `
      <dt>${TEXT.route}</dt><dd>${esc(p.from)} ${IS_AR ? '←' : '→'} ${esc(p.to)}</dd>
      <dt>${TEXT.depart}</dt><dd>${esc(p.depart)}</dd>
      ${p.return ? `<dt>${TEXT.return}</dt><dd>${esc(p.return)}</dd>` : `<dt>${TEXT.trip}</dt><dd>${TEXT.oneWay}</dd>`}
      <dt>${TEXT.travellers}</dt><dd>${travellersText(p.adults, p.children)}</dd>`;
    render(FLIGHT_SITES(p));
  } else {
    $('#title').textContent = TEXT.hotelTitle;
    $('#listTitle').textContent = TEXT.hotelList;
    $('#details').innerHTML = `
      <dt>${TEXT.destination}</dt><dd>${esc(p.destination)}</dd>
      <dt>${TEXT.checkIn}</dt><dd>${esc(p.depart)}</dd>
      <dt>${TEXT.checkOut}</dt><dd>${esc(p.return)}</dd>
      <dt>${TEXT.guests}</dt><dd>${travellersText(p.adults, p.children)}</dd>`;
    render(HOTEL_SITES(p));
  }
}

function render(sites) {
  $('#sites').innerHTML = sites.map((s) => `
    <div class="site-row">
      <div><b>${esc(s.name)}</b><small>${esc(s.note)}</small></div>
      <a href="${esc(s.url)}" rel="noopener">${TEXT.open} ${esc(s.name)}${IS_AR ? '' : ' →'}</a>
    </div>`).join('');
}

init();
