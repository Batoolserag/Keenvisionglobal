// Hotel search, room choice, guest details and demonstration booking.
import { $, $$, EMAIL, PHONE, NAME, todayIso, isoOffset, apiPost, escapeHtml, setError, clearErrors, showNotice, setStep, ERRORS } from './common.js';

const DESTINATIONS = ['Istanbul', 'Maldives', 'AlUla', 'Lisbon', 'Riyadh'];
const state = { rooms: 1, adults: 2, children: 0, search: null, hotels: [], pick: null, guests: [], booking: null };
const money = (n, c) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(n);
const CANCEL = {
  free_until_1_day: 'Free cancellation until 1 day before check-in',
  free_until_3_days: 'Free cancellation until 3 days before check-in',
  free_until_7_days: 'Free cancellation until 7 days before check-in',
  free_until_14_days: 'Free cancellation until 14 days before check-in',
  non_refundable: 'Non-refundable',
};
const BOARD = { 'Breakfast included': 'Breakfast included', 'Half board': 'Half board', 'Room only': 'Room only' };

function counters() {
  $('#oRooms').textContent = state.rooms;
  $('#oAdults').textContent = state.adults;
  $('#oChildren').textContent = state.children;
  $$('[data-h]').forEach((btn) => {
    const key = btn.dataset.h;
    const next = state[key] + Number(btn.dataset.dir);
    const limit = { rooms: [1, 5], adults: [1, 9], children: [0, 8] }[key];
    let disabled = next < limit[0] || next > limit[1];
    if (key !== 'rooms' && (state.adults + state.children) >= state.rooms * 4 && Number(btn.dataset.dir) > 0) disabled = true;
    btn.disabled = disabled;
  });
}

function readSearch() {
  return {
    destination: $('#hDest').value,
    checkIn: $('#hIn').value,
    checkOut: $('#hOut').value,
    rooms: state.rooms,
    adults: state.adults,
    children: state.children,
  };
}

function validate(s) {
  clearErrors($('#hotelSearch'));
  let ok = true;
  if (!s.destination) { setError('destination', 'Choose a destination.'); ok = false; }
  if (!s.checkIn || s.checkIn < todayIso()) { setError('checkIn', 'Choose a check-in date from today onwards.'); ok = false; }
  if (!s.checkOut || (s.checkIn && s.checkOut <= s.checkIn)) { setError('checkOut', 'Check-out must be after check-in.'); ok = false; }
  if (s.adults + s.children > s.rooms * 4) { setError('guests', 'Add another room, or reduce the number of guests.'); ok = false; }
  return ok;
}

async function search() {
  showNotice('hotelError', '');
  const s = readSearch();
  if (!validate(s)) return;
  const nights = Math.round((new Date(s.checkOut) - new Date(s.checkIn)) / 864e5);
  $('#hSearchBtn').disabled = true;
  try {
    const data = await apiPost('/api/hotels/search', s);
    state.search = { ...s, nights };
    state.hotels = data.hotels;
    renderResults(data, nights);
    setStep('results');
  } catch (err) {
    showNotice('hotelError', ERRORS[err.code] || ERRORS.provider_error);
  } finally {
    $('#hSearchBtn').disabled = false;
  }
}

const PROVIDER_LABEL = { demo: 'Demonstration inventory' };

function providerSummary(providers) {
  return providers.map((p) => {
    const label = PROVIDER_LABEL[p.name] || p.name;
    if (p.status === 'ready') return `${label}: results shown`;
    if (p.status === 'error') return `${label}: temporarily unavailable`;
    return `${label}: not connected`;
  }).join(' · ');
}

function renderResults(data, nights) {
  const count = data.hotels.length;
  $('#hotelCount').textContent = count
    ? `${count} hotel${count === 1 ? '' : 's'} · ${nights} night${nights === 1 ? '' : 's'} · cheapest first`
    : '';
  $('#providerLine').textContent = data.providers && data.providers.length ? providerSummary(data.providers) : '';
  if (!data.hotels.length) {
    $('#hotelList').innerHTML = '<div class="notice empty"><strong>No hotels match these dates and guests</strong><br>Add another room, change the dates or choose another destination.</div>';
    return;
  }
  $('#hotelList').innerHTML = data.hotels.map((h) => `
    <article class="offer">
      <div class="offer-head">
        <div><h3>${escapeHtml(h.name)}</h3><div class="pkg-meta"><span>${escapeHtml(h.location)}</span></div></div>
        <div style="display:flex;gap:.4rem;flex-wrap:wrap;justify-content:flex-end">${h.bestPrice ? '<span class="tag">Best price</span>' : ''}<span class="tag gold">${escapeHtml(PROVIDER_LABEL[h.provider] || h.provider)}</span></div>
      </div>
      <ul class="conds">${h.amenities.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
      ${h.rooms.map((r) => `
        <div class="slice" style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:center">
          <div>
            <b>${escapeHtml(r.name)}</b>
            <div class="meta"><span>${escapeHtml(r.beds)}</span><span>Up to ${r.max_guests} guests</span><span>${escapeHtml(BOARD[r.board] || r.board)}</span><span>${escapeHtml(CANCEL[r.cancellation] || r.cancellation)}</span><span>${r.available} left</span></div>
          </div>
          <div class="price" style="text-align:end">
            <b>${money(r.price_per_night, r.currency)}</b><small>per night</small>
            <div><small>Total ${money(r.total, r.currency)}</small></div>
            <button class="btn primary small" type="button" data-room="${escapeHtml(h.id)}|${escapeHtml(r.id)}" style="margin-top:.4rem">Choose room</button>
          </div>
        </div>`).join('')}
    </article>`).join('');
}

function chooseRoom(hotelId, roomId) {
  const hotel = state.hotels.find((h) => h.id === hotelId);
  const room = hotel && hotel.rooms.find((r) => r.id === roomId);
  if (!room) return;
  state.pick = { hotel, room };
  const guests = state.adults + state.children;
  state.guests = Array.from({ length: guests }, () => null);
  $('#roomSummary').innerHTML = `
    <dl>
      <dt>Hotel</dt><dd>${escapeHtml(hotel.name)}, ${escapeHtml(hotel.location)}</dd>
      <dt>Room</dt><dd>${escapeHtml(room.name)} · ${escapeHtml(room.beds)}</dd>
      <dt>Dates</dt><dd>${escapeHtml(state.search.checkIn)} to ${escapeHtml(state.search.checkOut)} · ${state.search.nights} nights</dd>
      <dt>Rooms and guests</dt><dd>${state.rooms} room${state.rooms > 1 ? 's' : ''} · ${guests} guest${guests > 1 ? 's' : ''}</dd>
      <dt>Cancellation</dt><dd>${escapeHtml(CANCEL[room.cancellation] || room.cancellation)}</dd>
      <dt>Total</dt><dd class="total">${money(room.total, room.currency)}</dd>
    </dl>`;
  $('#guestFields').innerHTML = Array.from({ length: guests }, (_, i) => `
    <fieldset class="card" style="padding:1rem;margin:0;border:1px solid var(--line)">
      <legend style="font-weight:600;padding:0 .4rem">Guest ${i + 1}</legend>
      <div class="grid-2">
        <div class="field"><label class="lbl" for="g${i}title">Title</label><select id="g${i}title"><option value="mr">Mr</option><option value="ms">Ms</option><option value="mrs">Mrs</option><option value="miss">Miss</option><option value="dr">Dr</option></select></div>
        <div class="field"><label class="lbl" for="g${i}gender">Gender</label><select id="g${i}gender"><option value="m">Male</option><option value="f">Female</option><option value="x">Prefer not to say</option></select></div>
        <div class="field"><label class="lbl" for="g${i}given">First name(s)</label><input id="g${i}given"><span class="error" data-error-for="passengers.${i}.given_name" hidden></span></div>
        <div class="field"><label class="lbl" for="g${i}family">Surname</label><input id="g${i}family"><span class="error" data-error-for="passengers.${i}.family_name" hidden></span></div>
        <div class="field"><label class="lbl" for="g${i}dob">Date of birth</label><input id="g${i}dob" type="date" max="${todayIso()}"><span class="error" data-error-for="passengers.${i}.born_on" hidden></span></div>
      </div>
    </fieldset>`).join('');
  setStep('guests');
}

function readGuests() {
  clearErrors($('#guestForm'));
  let ok = true;
  const people = state.guests.map((_, i) => {
    const given = $(`#g${i}given`).value.trim();
    const family = $(`#g${i}family`).value.trim();
    const born = $(`#g${i}dob`).value;
    if (!NAME.test(given)) { setError(`passengers.${i}.given_name`, 'Enter first name(s) as on the ID.'); ok = false; }
    if (!NAME.test(family)) { setError(`passengers.${i}.family_name`, 'Enter surname as on the ID.'); ok = false; }
    if (!born || born >= todayIso()) { setError(`passengers.${i}.born_on`, 'Enter a date of birth in the past.'); ok = false; }
    return { title: $(`#g${i}title`).value, given_name: given, family_name: family, born_on: born, gender: $(`#g${i}gender`).value };
  });
  const email = $('#gEmail').value.trim();
  const phone = $('#gPhone').value.trim().replace(/\s+/g, '');
  if (!EMAIL.test(email)) { setError('contact.email', 'Enter a valid email address.'); ok = false; }
  if (!PHONE.test(phone)) { setError('contact.phone', 'Use international format, for example +966500000000.'); ok = false; }
  return ok ? { passengers: people, contact: { email, phone } } : null;
}

function showCheckout(details) {
  const { hotel, room } = state.pick;
  $('#hotelCheckout').innerHTML = `
    <dl>
      <dt>Hotel</dt><dd>${escapeHtml(hotel.name)}</dd>
      <dt>Room</dt><dd>${escapeHtml(room.name)}</dd>
      <dt>Dates</dt><dd>${escapeHtml(state.search.checkIn)} to ${escapeHtml(state.search.checkOut)}</dd>
      <dt>Guests</dt><dd>${details.passengers.map((p) => `${escapeHtml(p.given_name)} ${escapeHtml(p.family_name)}`).join(', ')}</dd>
      <dt>Contact</dt><dd>${escapeHtml(details.contact.email)} · ${escapeHtml(details.contact.phone)}</dd>
      <dt>Total</dt><dd class="total">${money(room.total, room.currency)}</dd>
    </dl>`;
  $('#hConfirm').dataset.details = JSON.stringify(details);
  setStep('checkout');
}

async function confirmBooking() {
  showNotice('checkoutError', '');
  const details = JSON.parse($('#hConfirm').dataset.details || 'null');
  if (!details) return;
  const btn = $('#hConfirm');
  btn.disabled = true;
  btn.textContent = 'Saving booking…';
  try {
    const data = await apiPost('/api/hotels/book', {
      search: { destination: state.search.destination, checkIn: state.search.checkIn, checkOut: state.search.checkOut, rooms: state.rooms, adults: state.adults, children: state.children },
      hotelId: state.pick.hotel.id,
      roomId: state.pick.room.id,
      provider: state.pick.hotel.provider,
      contact: details.contact,
      passengers: details.passengers,
    });
    $('#hotelConfirm').innerHTML = `
      <dl>
        <dt>Demo reference</dt><dd><strong style="font-family:var(--serif);font-size:1.3rem">${escapeHtml(data.reference)}</strong></dd>
        <dt>Hotel</dt><dd>${escapeHtml(data.hotel.name)}</dd>
        <dt>Room</dt><dd>${escapeHtml(data.room.name)}</dd>
        <dt>Dates</dt><dd>${escapeHtml(data.checkIn)} to ${escapeHtml(data.checkOut)}</dd>
        <dt>Guests</dt><dd>${data.travellers.map(escapeHtml).join(', ')}</dd>
        <dt>Total</dt><dd class="total">${money(data.total.amount, data.total.currency)}</dd>
      </dl>`;
    setStep('confirm');
  } catch (err) {
    showNotice('checkoutError', ERRORS[err.code] || ERRORS.database_error);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm booking';
  }
}

function applyUrlParams() {
  const q = new URLSearchParams(window.location.search);
  const sel = $('#hDest');
  const dest = q.get('destination');
  if (dest) {
    if (![...sel.options].some((o) => o.value === dest)) sel.insertAdjacentHTML('beforeend', `<option>${escapeHtml(dest)}</option>`);
    sel.value = dest;
  }
  if (q.get('checkIn')) $('#hIn').value = q.get('checkIn');
  if (q.get('checkOut')) $('#hOut').value = q.get('checkOut');
  const adults = Math.min(9, Math.max(1, Number(q.get('adults')) || 2));
  const children = Math.min(8, Math.max(0, Number(q.get('children')) || 0));
  state.adults = adults;
  state.children = children;
  state.rooms = Math.min(5, Math.max(1, Math.ceil((adults + children) / 4)));
}

function init() {
  const sel = $('#hDest');
  sel.innerHTML = '<option value="">Choose…</option>' + DESTINATIONS.map((d) => `<option>${d}</option>`).join('');
  $('#hIn').min = todayIso();
  $('#hOut').min = isoOffset(1);
  applyUrlParams();
  counters();
  $$('[data-h]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.h;
    state[key] += Number(btn.dataset.dir);
    if (state.adults < state.rooms) state.adults = state.rooms;
    counters();
  }));
  $('#hotelSearch').addEventListener('submit', (e) => { e.preventDefault(); search(); });
  $('#hotelList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-room]');
    if (!btn) return;
    const [hotelId, roomId] = btn.dataset.room.split('|');
    chooseRoom(hotelId, roomId);
  });
  $('#guestForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const details = readGuests();
    if (details) showCheckout(details);
  });
  $('#hConfirm').addEventListener('click', confirmBooking);
  $$('[data-go]').forEach((btn) => btn.addEventListener('click', () => setStep(btn.dataset.go)));
}

init();
