// Flight search and demo booking flow.
// All supplier data comes from /api/flights/* and is rendered exactly as returned.
import { loadAirports, searchAirports, countryName } from './airports.js';
import { money, clock, dayLabel, durationLabel, escapeHtml } from './format.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const LOCALE = 'en-GB';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+[1-9]\d{6,14}$/;
const NAME = /^[\p{L}][\p{L}\s'\-]{0,59}$/u;
const TITLES = [['mr', 'Mr'], ['ms', 'Ms'], ['mrs', 'Mrs'], ['miss', 'Miss'], ['dr', 'Dr']];
const CABIN_LABEL = { economy: 'Economy', premium_economy: 'Premium economy', business: 'Business', first: 'First' };
const ERROR_TEXT = {
  not_configured: 'Flight search is not connected yet. The site owner needs to add a Duffel API key.',
  live_booking_disabled: 'Live flight booking is not available yet. Please contact us before making travel plans.',
  provider_error: 'The flight provider did not respond. Please try again in a moment.',
  too_many_requests: 'Too many searches in a short time. Please wait a few minutes and try again.',
  offer_expired: 'This fare has expired. Please search again to see current prices.',
  passenger_mismatch: 'The traveller count does not match this fare. Please go back and check the travellers.',
  airline_gender_required: 'Airlines need Male or Female, as shown on the passport or ID. Please change the traveller gender to continue.',
  offer_not_found: 'That fare is no longer available. Please search again.',
  invalid_search: 'Please check the highlighted search fields.',
  invalid_booking: 'Please check the highlighted traveller details.',
  network: 'Could not reach the server. Check your connection and try again.',
};

const state = {
  trip: 'oneway',
  from: null,
  to: null,
  depart: '',
  ret: '',
  adults: 1,
  children: 0,
  infants: 0,
  cabin: 'economy',
  environment: null,
  offers: [],
  filters: { stops: 'any', airline: 'all', sort: 'price' },
  selected: null,
  booking: null,
};

let airports = [];

/* ---------- helpers ---------- */

function setStep(name) {
  $$('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== name; });
  $$('[data-step-label]').forEach((el) => {
    el.toggleAttribute('aria-current', el.dataset.stepLabel === name);
    if (el.dataset.stepLabel === name) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showError(id, message) {
  const el = $(`#${id}`);
  el.textContent = message;
  el.hidden = !message;
}

function setFieldError(key, message) {
  const el = $(`[data-error-for="${key}"]`);
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
  const field = el.closest('.field');
  if (field) field.classList.toggle('invalid', Boolean(message));
}

function clearFieldErrors(root = document) {
  $$('[data-error-for]', root).forEach((el) => setFieldError(el.dataset.errorFor, ''));
}

function toLocalIso(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function todayIso() {
  return toLocalIso(new Date());
}

class ApiError extends Error {
  constructor(code, status, fields) {
    super(code);
    this.code = code;
    this.status = status;
    this.fields = fields || [];
  }
}

async function postJson(url, payload) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError('network', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'provider_error', res.status, data.fields);
  return data;
}

/* ---------- airport fields ---------- */

function bindAirportField(which) {
  const input = $(`#in${which}`);
  const list = $(`#list${which}`);
  let active = -1;
  let items = [];

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };

  const render = () => {
    items = searchAirports(airports, input.value);
    if (!items.length) {
      list.innerHTML = '<li><button type="button" disabled>No matching airports</button></li>';
    } else {
      list.innerHTML = items.map((a, i) => `
        <li role="option" aria-selected="${i === active}">
          <button type="button" data-index="${i}" aria-selected="${i === active}">
            <span><strong>${escapeHtml(a.city)}</strong> · ${escapeHtml(a.name)}</span>
            <small>${escapeHtml(a.code)} · ${escapeHtml(countryName(a.country))}</small>
          </button>
        </li>`).join('');
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  const choose = (a) => {
    state[which === 'From' ? 'from' : 'to'] = a;
    input.value = `${a.city} (${a.code})`;
    close();
    setFieldError(which === 'From' ? 'from' : 'to', '');
  };

  input.addEventListener('focus', async () => {
    try {
      if (!airports.length) airports = await loadAirports();
      render();
    } catch {
      showError('searchError', 'The airport list could not be loaded. Please refresh the page.');
    }
  });
  input.addEventListener('input', () => {
    state[which === 'From' ? 'from' : 'to'] = null;
    if (airports.length) render();
  });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      render();
    } else if (e.key === 'Enter' && active >= 0 && items[active]) {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  list.addEventListener('mousedown', (e) => {
    const btn = e.target.closest('button[data-index]');
    if (!btn) return;
    e.preventDefault();
    choose(items[Number(btn.dataset.index)]);
  });
  input.addEventListener('blur', () => setTimeout(close, 150));
}

/* ---------- search form ---------- */

function syncPassengerDisplay() {
  $('#outAdults').textContent = state.adults;
  $('#outChildren').textContent = state.children;
  $('#outInfants').textContent = state.infants;
  $$('[data-pax]').forEach((btn) => {
    const key = btn.dataset.pax;
    const dir = Number(btn.dataset.dir);
    const value = state[key] + dir;
    const total = state.adults + state.children;
    let disabled = false;
    if (key === 'adults') disabled = value < 1 || value + state.children > 9;
    if (key === 'children') disabled = value < 0 || value > 8 || state.adults + value > 9;
    if (key === 'infants') disabled = value < 0 || value > 4 || value > state.adults;
    if (dir > 0 && total >= 9 && key !== 'infants') disabled = true;
    btn.disabled = disabled;
  });
}

function bindPassengerSteppers() {
  $$('[data-pax]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.pax;
    state[key] = Math.max(key === 'adults' ? 1 : 0, state[key] + Number(btn.dataset.dir));
    syncPassengerDisplay();
  }));
  syncPassengerDisplay();
}

function bindTripType() {
  $$('input[name="trip"]').forEach((radio) => radio.addEventListener('change', () => {
    state.trip = radio.value;
    $('#fieldReturn').hidden = state.trip !== 'return';
    if (state.trip === 'oneway') state.ret = '';
  }));
}

function readSearchForm() {
  state.depart = $('#depart').value;
  state.ret = state.trip === 'return' ? $('#returnDate').value : '';
  state.cabin = $('#cabin').value;
}

function validateSearch() {
  clearFieldErrors($('#searchForm'));
  let ok = true;
  readSearchForm();
  if (!state.from) { setFieldError('from', 'Choose a departure city or airport from the list.'); ok = false; }
  if (!state.to) { setFieldError('to', 'Choose a destination from the list.'); ok = false; }
  if (state.from && state.to && state.from.code === state.to.code) {
    setFieldError('to', 'Destination must be different from departure.'); ok = false;
  }
  if (!state.depart || state.depart < todayIso()) { setFieldError('depart', 'Choose a departure date from today onwards.'); ok = false; }
  if (state.trip === 'return' && (!state.ret || state.ret <= state.depart)) {
    setFieldError('return', 'Choose a return date after the departure date.'); ok = false;
  }
  if (state.adults + state.children > 9) { setFieldError('passengers', 'A search can include up to 9 passengers.'); ok = false; }
  if (state.infants > state.adults) { setFieldError('infants', 'Each infant needs an adult. Add an adult or reduce infants.'); ok = false; }
  return ok;
}

async function runSearch() {
  showError('searchError', '');
  if (!validateSearch()) return;
  const btn = $('#searchBtn');
  btn.disabled = true;
  btn.textContent = 'Searching…';
  setStep('results');
  renderSkeleton();
  try {
    const data = await postJson('/api/flights/search', {
      trip: state.trip,
      from: state.from.code,
      to: state.to.code,
      depart: state.depart,
      return: state.ret,
      adults: state.adults,
      children: state.children,
      infants: state.infants,
      cabin: state.cabin,
    });
    state.environment = data.environment;
    state.offers = data.offers;
    state.filters = { stops: 'any', airline: 'all', sort: 'price' };
    $('#fStops').value = 'any';
    $('#fSort').value = 'price';
    populateAirlines();
    renderEnvironment();
    renderOffers();
  } catch (err) {
    setStep('search');
    const message = ERROR_TEXT[err.code] || ERROR_TEXT.provider_error;
    showError('searchError', message);
    if (err.code === 'invalid_search' && err.fields) {
      err.fields.forEach((f) => setFieldError(f === 'depart' ? 'depart' : f, 'Please check this field.'));
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Search flights';
  }
}

/* ---------- results ---------- */

function renderEnvironment() {
  const banner = $('#envBanner');
  const text = $('#envText');
  if (state.environment === 'test') {
    banner.hidden = false;
    text.innerHTML = '<strong>Sandbox results.</strong> These fares come from the supplier’s test environment. They are not live prices, cannot be ticketed, and are shown for demonstration only.';
  } else if (state.environment === 'live') {
    banner.hidden = false;
    text.innerHTML = '<strong>Live supplier results.</strong> Prices and availability are returned by the airline distribution system at the time of search.';
  } else {
    banner.hidden = true;
  }
}

function populateAirlines() {
  const names = [...new Set(state.offers.map((o) => o.airline.name))].sort();
  $('#fAirline').innerHTML = '<option value="all">All airlines</option>' +
    names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  $('#fAirline').value = 'all';
}

function maxStops(offer) {
  return Math.max(...offer.slices.map((s) => s.stops));
}

function journeyMinutes(offer) {
  return offer.slices.reduce((sum, s) => sum + s.durationMinutes, 0);
}

function departureKey(offer) {
  const s = offer.slices[0];
  return `${s.departs.date}T${s.departs.time}`;
}

function visibleOffers() {
  const { stops, airline, sort } = state.filters;
  let list = state.offers.filter((o) => {
    if (stops === '0' && maxStops(o) !== 0) return false;
    if (stops === '1' && maxStops(o) > 1) return false;
    if (airline !== 'all' && o.airline.name !== airline) return false;
    return true;
  });
  if (sort === 'price') list = list.sort((a, b) => Number(a.total.amount) - Number(b.total.amount));
  if (sort === 'duration') list = list.sort((a, b) => journeyMinutes(a) - journeyMinutes(b));
  if (sort === 'departure') list = list.sort((a, b) => departureKey(a).localeCompare(departureKey(b)));
  return list;
}

function renderSkeleton() {
  $('#resultCount').textContent = 'Searching the supplier…';
  $('#resultsBody').innerHTML = '<div class="skeleton" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div>';
}

function baggageText(bag) {
  if (!bag) return 'Baggage not stated';
  const parts = [];
  if (bag.carryOn !== null) parts.push(bag.carryOn ? `${bag.carryOn} carry-on` : 'No carry-on');
  if (bag.checked !== null) parts.push(bag.checked ? `${bag.checked} checked` : 'No checked bag');
  return parts.length ? parts.join(' · ') : 'Baggage not stated';
}

function conditionsHtml(c) {
  const refund = c.refundable
    ? `<li>Refundable${c.refundPenalty ? ` (fee ${money(c.refundPenalty.amount, c.refundPenalty.currency)})` : ''}</li>`
    : '<li class="no">Non-refundable</li>';
  const change = c.changeable
    ? `<li>Changeable${c.changePenalty ? ` (fee ${money(c.changePenalty.amount, c.changePenalty.currency)})` : ''}</li>`
    : '<li class="no">No changes</li>';
  return `${refund}${change}`;
}

function airlineHtml(airline) {
  const initials = escapeHtml(airline.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  const logo = airline.logo
    ? `<img src="${escapeHtml(airline.logo)}" alt="" loading="lazy">`
    : `<span class="initials" aria-hidden="true">${initials}</span>`;
  return `<div class="airline">${logo}<span>${escapeHtml(airline.name)}</span></div>`;
}

function sliceHtml(slice, index, total) {
  const label = total === 1 ? 'Flight' : index === 0 ? 'Outbound' : 'Return';
  const flights = slice.segments.map((s) => s.flightNumber).join(', ');
  const stopText = slice.stops === 0 ? 'Direct' : `${slice.stops} stop${slice.stops > 1 ? 's' : ''}`;
  return `
    <div class="slice">
      <span class="label">${label} · ${escapeHtml(dayLabel(slice.departs, LOCALE))}</span>
      <div class="times">
        <div><b>${clock(slice.departs)}</b><br><small>${escapeHtml(slice.origin)}</small></div>
        <div class="mid">${durationLabel(slice.durationMinutes)} · ${stopText}</div>
        <div style="text-align:end"><b>${clock(slice.arrives)}</b><br><small>${escapeHtml(slice.destination)}</small></div>
      </div>
      <div class="meta">
        <span>${escapeHtml(flights)}</span>
        ${slice.cabin ? `<span>${escapeHtml(slice.cabin)}</span>` : ''}
        <span>${escapeHtml(baggageText(slice.baggage))}</span>
      </div>
    </div>`;
}

function offerHtml(offer) {
  const total = offer.slices.length;
  return `
    <article class="offer" data-offer="${escapeHtml(offer.id)}">
      <div class="offer-head">
        ${airlineHtml(offer.airline)}
        <div class="price"><b>${money(offer.total.amount, offer.total.currency)}</b><small>total for all travellers</small></div>
      </div>
      ${offer.slices.map((s, i) => sliceHtml(s, i, total)).join('')}
      <div class="offer-foot">
        <ul class="conds">${conditionsHtml(offer.conditions)}</ul>
        <button class="btn primary small" type="button" data-select="${escapeHtml(offer.id)}">Select this flight</button>
      </div>
    </article>`;
}

function renderOffers() {
  const list = visibleOffers();
  $('#resultCount').textContent = `${list.length} of ${state.offers.length} options`;
  if (!state.offers.length) {
    $('#resultsBody').innerHTML = `<div class="notice empty"><strong>No flights found</strong><br>Try nearby dates, another airport or a different cabin.</div>`;
    return;
  }
  if (!list.length) {
    $('#resultsBody').innerHTML = `<div class="notice empty"><strong>No flights match these filters</strong><br>Change the stops or airline filter to see more options.</div>`;
    return;
  }
  $('#resultsBody').innerHTML = list.map(offerHtml).join('');
}

/* ---------- review ---------- */

function renderReview() {
  const offer = state.selected;
  const cabin = CABIN_LABEL[state.cabin] || state.cabin;
  $('#reviewBody').innerHTML = `
    <article class="offer" style="box-shadow:none">
      <div class="offer-head">
        ${airlineHtml(offer.airline)}
        <div class="price"><b>${money(offer.total.amount, offer.total.currency)}</b><small>${escapeHtml(cabin)}</small></div>
      </div>
      ${offer.slices.map((s, i) => `
        ${sliceHtml(s, i, offer.slices.length)}
        <div class="meta" style="margin-bottom:.4rem">${s.segments.map((seg) => `
          <span>${escapeHtml(seg.flightNumber)} · ${escapeHtml(seg.origin)} ${clock(seg.departs)} → ${escapeHtml(seg.destination)} ${clock(seg.arrives)}${seg.aircraft ? ` · ${escapeHtml(seg.aircraft)}` : ''}</span>`).join('')}
        </div>`).join('')}
      <div class="offer-foot">
        <ul class="conds">${conditionsHtml(offer.conditions)}</ul>
        ${offer.expiresAt ? `<small class="legal">Fare held until ${escapeHtml(new Date(offer.expiresAt).toLocaleString(LOCALE))}</small>` : ''}
      </div>
    </article>`;
}

/* ---------- travellers ---------- */

function renderPassengerFields() {
  const types = state.selected.passengers.map((p) => p.type);
  const counters = { adult: 0, child: 0, infant_without_seat: 0 };
  $('#passengerFields').innerHTML = types.map((type, i) => {
    counters[type] = (counters[type] || 0) + 1;
    const label = type === 'adult' ? 'Adult' : type === 'child' ? 'Child' : 'Infant';
    const n = counters[type];
    const p = `p${i}`;
    return `
      <fieldset class="card" style="padding:1rem;margin:0;border:1px solid var(--line)" data-pax-index="${i}">
        <legend style="font-weight:600;padding:0 .4rem">${label} ${n}</legend>
        <div class="grid-2">
          <div class="field">
            <label class="lbl" for="${p}title">Title</label>
            <select id="${p}title">${TITLES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label class="lbl" for="${p}gender">Gender</label>
            <select id="${p}gender"><option value="m">Male</option><option value="f">Female</option><option value="x">Prefer not to say</option></select>
          </div>
          <div class="field">
            <label class="lbl" for="${p}given">First name(s)</label>
            <input id="${p}given" autocomplete="given-name" data-field="given_name">
            <span class="error" data-error-for="passengers.${i}.given_name" hidden></span>
          </div>
          <div class="field">
            <label class="lbl" for="${p}family">Surname</label>
            <input id="${p}family" autocomplete="family-name" data-field="family_name">
            <span class="error" data-error-for="passengers.${i}.family_name" hidden></span>
          </div>
          <div class="field">
            <label class="lbl" for="${p}dob">Date of birth</label>
            <input id="${p}dob" type="date" max="${todayIso()}" data-field="born_on">
            <span class="error" data-error-for="passengers.${i}.born_on" hidden></span>
          </div>
        </div>
      </fieldset>`;
  }).join('');
}

function readPassengers() {
  return state.selected.passengers.map((_, i) => {
    const p = `p${i}`;
    return {
      title: $(`#${p}title`).value,
      given_name: $(`#${p}given`).value.trim(),
      family_name: $(`#${p}family`).value.trim(),
      born_on: $(`#${p}dob`).value,
      gender: $(`#${p}gender`).value,
    };
  });
}

function validateTravellers() {
  clearFieldErrors($('#passengerForm'));
  let ok = true;
  const people = readPassengers();
  people.forEach((p, i) => {
    if (!NAME.test(p.given_name)) { setFieldError(`passengers.${i}.given_name`, 'Enter first name(s) as on the passport.'); ok = false; }
    if (!NAME.test(p.family_name)) { setFieldError(`passengers.${i}.family_name`, 'Enter surname as on the passport.'); ok = false; }
    if (!p.born_on || p.born_on >= todayIso()) { setFieldError(`passengers.${i}.born_on`, 'Enter a date of birth in the past.'); ok = false; }
  });
  const email = $('#contactEmail').value.trim();
  const phone = $('#contactPhone').value.trim().replace(/\s+/g, '');
  if (!EMAIL.test(email)) { setFieldError('contact.email', 'Enter a valid email address.'); ok = false; }
  if (!PHONE.test(phone)) { setFieldError('contact.phone', 'Use international format, for example +966500000000.'); ok = false; }
  return ok ? { passengers: people, contact: { email, phone } } : null;
}

/* ---------- checkout and confirmation ---------- */

function renderCheckout(details) {
  const offer = state.selected;
  const cabin = CABIN_LABEL[state.cabin] || state.cabin;
  $('#checkoutSummary').innerHTML = `
    <dl>
      <dt>Airline</dt><dd>${escapeHtml(offer.airline.name)}</dd>
      <dt>Route</dt><dd>${offer.slices.map((s) => `${escapeHtml(s.origin)} → ${escapeHtml(s.destination)}`).join(' · ')}</dd>
      <dt>Cabin</dt><dd>${escapeHtml(cabin)}</dd>
      <dt>Travellers</dt><dd>${details.passengers.map((p) => `${escapeHtml(p.given_name)} ${escapeHtml(p.family_name)}`).join(', ')}</dd>
      <dt>Contact</dt><dd>${escapeHtml(details.contact.email)} · ${escapeHtml(details.contact.phone)}</dd>
      <dt>Total</dt><dd class="total">${money(offer.total.amount, offer.total.currency)}</dd>
    </dl>`;
  $('#confirmBtn').dataset.details = JSON.stringify(details);
}

async function confirmBooking() {
  const btn = $('#confirmBtn');
  showError('checkoutError', '');
  const details = JSON.parse(btn.dataset.details || 'null');
  if (!details) return;
  btn.disabled = true;
  btn.textContent = 'Creating demo booking…';
  try {
    const booking = await postJson('/api/flights/order', {
      offerId: state.selected.id,
      passengers: details.passengers,
      contact: details.contact,
    });
    state.booking = booking;
    renderConfirmation(booking);
    setStep('confirm');
  } catch (err) {
    const message = ERROR_TEXT[err.code] || ERROR_TEXT.provider_error;
    showError('checkoutError', message);
    if (err.code === 'offer_expired' || err.code === 'offer_not_found') {
      setTimeout(() => setStep('search'), 1200);
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm booking';
  }
}

function renderConfirmation(b) {
  $('#confirmSummary').innerHTML = `
    <dl>
      <dt>Demo reference</dt><dd><strong style="font-family:var(--serif);font-size:1.3rem">${escapeHtml(b.reference)}</strong></dd>
      <dt>Supplier test reference</dt><dd>${escapeHtml(b.supplierReference || 'Not returned')}</dd>
      <dt>Airline</dt><dd>${escapeHtml(b.airline || '')}</dd>
      <dt>Route</dt><dd>${(b.route || []).map(escapeHtml).join(' · ')}</dd>
      <dt>Travellers</dt><dd>${(b.passengers || []).map(escapeHtml).join(', ')}</dd>
      <dt>Total</dt><dd class="total">${money(b.total.amount, b.total.currency)}</dd>
      <dt>Environment</dt><dd>${b.environment === 'test' ? 'Supplier sandbox' : 'Live supplier'}</dd>
    </dl>`;
  const notice = $('#storageNotice');
  notice.hidden = Boolean(b.stored);
  notice.textContent = 'Your demo booking was created with the supplier, but it could not be saved to the admin database. Please keep this reference.';
}

/* ---------- wiring ---------- */

function bindNavigation() {
  $$('[data-go]').forEach((btn) => btn.addEventListener('click', () => setStep(btn.dataset.go)));
  $('#resultsBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-select]');
    if (!btn) return;
    const offer = state.offers.find((o) => o.id === btn.dataset.select);
    if (!offer) return;
    state.selected = offer;
    renderReview();
    renderPassengerFields();
    setStep('passengers');
  });
  $('#passengerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const details = validateTravellers();
    if (!details) return;
    renderCheckout(details);
    setStep('checkout');
  });
  $('#confirmBtn').addEventListener('click', confirmBooking);
}

function bindFilters() {
  $('#fStops').addEventListener('change', (e) => { state.filters.stops = e.target.value; renderOffers(); });
  $('#fAirline').addEventListener('change', (e) => { state.filters.airline = e.target.value; renderOffers(); });
  $('#fSort').addEventListener('change', (e) => { state.filters.sort = e.target.value; renderOffers(); });
}

function prefillFromUrl() {
  const q = new URLSearchParams(window.location.search);
  if (!q.get('from') || !q.get('to') || !q.get('depart')) return false;
  const pick = (code) => airports.find((a) => a.code === code) || null;
  state.from = pick(q.get('from'));
  state.to = pick(q.get('to'));
  if (state.from) $('#inFrom').value = `${state.from.city} (${state.from.code})`;
  if (state.to) $('#inTo').value = `${state.to.city} (${state.to.code})`;
  $('#depart').value = q.get('depart');
  if (q.get('trip') === 'return' && q.get('return')) {
    $(`input[name="trip"][value="return"]`).checked = true;
    state.trip = 'return';
    $('#fieldReturn').hidden = false;
    $('#returnDate').value = q.get('return');
  }
  state.adults = Math.max(1, Number(q.get('adults')) || 1);
  state.children = Number(q.get('children')) || 0;
  state.infants = Number(q.get('infants')) || 0;
  syncPassengerDisplay();
  return Boolean(state.from && state.to);
}

async function init() {
  $('#depart').min = todayIso();
  $('#returnDate').min = todayIso();
  bindTripType();
  bindPassengerSteppers();
  bindAirportField('From');
  bindAirportField('To');
  bindFilters();
  bindNavigation();
  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); runSearch(); });

  try {
    airports = await loadAirports();
  } catch {
    showError('searchError', 'The airport list could not be loaded. Please refresh the page.');
  }
  if (prefillFromUrl()) runSearch();
}

init();
