// Homepage: airport search, currency and language, and routing of each search to its own page.
import { loadAirports, searchAirports, countryName } from './airports.js';
import { escapeHtml } from './format.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const IS_AR = document.documentElement.lang === 'ar';
const LOCALE = IS_AR ? 'ar-SA' : 'en-GB';
const PREF_KEY = 'kv_currency';
const PRIORITY = ['SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR', 'USD', 'EUR', 'GBP', 'EGP', 'JOD', 'INR', 'PKR', 'TRY', 'MAD'];

const STRINGS = {
  en: {
    navFlights: 'Flights', navStays: 'Stays', navPackages: 'Holidays', navVisas: 'Visas', navContact: 'Contact',
    planTrip: 'Plan a trip', kicker: 'Travel from Saudi Arabia',
    h1: 'Plan the whole trip', h1b: 'in one place.',
    sub: 'Flights, stays, holiday packages and visas. Prices in riyals, and an adviser you can message when you need one.',
    tFlights: 'Flights', tStays: 'Stays', tPackages: 'Holidays', tVisas: 'Visas',
    oneWay: 'One way', roundTrip: 'Return', from: 'From', to: 'To', destination: 'Destination', depart: 'Depart', ret: 'Return',
    checkin: 'Check-in', checkout: 'Check-out', travelDate: 'Travel date', adults: 'Adults', children: 'Children', search: 'Search',
    loading: 'Loading airports…', unavailable: 'Airports unavailable. Refresh the page.',
    pickFrom: 'Choose a departure city or airport from the list.', pickTo: 'Choose a destination from the list.',
    pickDest: 'Choose a destination.', pickDate: 'Choose a date.', pickReturn: 'Choose a return date after departure.',
    heroNote: 'Hero photograph goes here',
    picksEyebrow: 'Our picks this week', picksTitle: "Places we'd book ourselves",
    picksNote: 'Hand-picked by our advisers. Not based on search volume or live bookings.',
    pickGo: 'See packages →', pIst: 'Bazaars, ferries and the Bosphorus', pAla: 'Desert heritage a short flight away',
    pLis: 'Tiled streets, seafood and coast day trips', pMal: 'Overwater villas and quiet lagoons',
    pkgEyebrow: 'Holidays and tours', pkgTitle: 'Packages at every budget', pkgAll: 'All holidays and tours',
    howEyebrow: 'How it works', howTitle: 'Four simple steps',
    h1t: 'Search', h1d: 'Choose a route, dates and travellers.', h2t: 'Compare', h2d: 'See live fares or hotel rooms side by side.',
    h3t: 'Book', h3d: 'Choose your option and confirm your details at checkout.', h4t: 'Travel with support', h4d: 'Message us on WhatsApp for changes or questions.',
    cEyebrow: 'Contact', cTitle: 'Questions? Message an adviser.', waLink: 'WhatsApp an adviser',
    footer: '© 2026 KeenVision Global · Terms · Privacy', from2: 'From', perPerson: 'per person',
    nights: 'nights', noPackages: 'No packages to show yet.', pkgSample: 'Illustrative offer',
  },
  ar: {
    navFlights: 'الطيران', navStays: 'الإقامة', navPackages: 'العطلات', navVisas: 'التأشيرات', navContact: 'تواصل معنا',
    planTrip: 'خطط لرحلتك', kicker: 'السفر من المملكة العربية السعودية',
    h1: 'خطط لرحلتك كاملة', h1b: 'في مكان واحد.',
    sub: 'طيران وإقامة وعطلات وتأشيرات. الأسعار بالريال، ومستشار تراسله متى احتجت.',
    tFlights: 'طيران', tStays: 'إقامة', tPackages: 'عطلات', tVisas: 'تأشيرات',
    oneWay: 'ذهاب فقط', roundTrip: 'ذهاب وعودة', from: 'من', to: 'إلى', destination: 'الوجهة', depart: 'المغادرة', ret: 'العودة',
    checkin: 'تسجيل الوصول', checkout: 'تسجيل المغادرة', travelDate: 'تاريخ السفر', adults: 'البالغون', children: 'الأطفال', search: 'بحث',
    loading: 'جارٍ تحميل المطارات…', unavailable: 'المطارات غير متاحة. أعد تحميل الصفحة.',
    pickFrom: 'اختر مدينة أو مطار المغادرة من القائمة.', pickTo: 'اختر الوجهة من القائمة.',
    pickDest: 'اختر الوجهة.', pickDate: 'اختر التاريخ.', pickReturn: 'اختر تاريخ عودة بعد المغادرة.',
    heroNote: 'مكان الصورة الرئيسية',
    picksEyebrow: 'اختياراتنا هذا الأسبوع', picksTitle: 'وجهات نحجزها بأنفسنا',
    picksNote: 'اختيار مستشارينا. ليست مبنية على عدد عمليات البحث أو الحجوزات الحية.',
    pickGo: 'عرض العطلات ←', pIst: 'الأسواق والعبّارات والبوسفور', pAla: 'تراث صحراوي على بعد رحلة قصيرة',
    pLis: 'شوارع من البلاط والمأكولات البحرية ورحلات الساحل', pMal: 'فلل فوق الماء وبحيرات هادئة',
    pkgEyebrow: 'العطلات والجولات', pkgTitle: 'باقات تناسب كل ميزانية', pkgAll: 'كل العطلات والجولات',
    howEyebrow: 'كيف نعمل', howTitle: 'أربع خطوات بسيطة',
    h1t: 'ابحث', h1d: 'اختر المسار والتواريخ وعدد المسافرين.', h2t: 'قارن', h2d: 'شاهد الأسعار الحية أو غرف الفنادق جنباً إلى جنب.',
    h3t: 'احجز', h3d: 'اختر ما يناسبك وأكد بياناتك عند الدفع.', h4t: 'سافر بدعم', h4d: 'راسلنا على واتساب للتعديلات والأسئلة.',
    cEyebrow: 'تواصل', cTitle: 'لديك سؤال؟ راسل مستشاراً.', waLink: 'راسل مستشاراً على واتساب',
    footer: '© ٢٠٢٦ كين فيجن جلوبال · الشروط · الخصوصية', from2: 'ابتداءً من', perPerson: 'للشخص',
    nights: 'ليلة', noPackages: 'لا توجد عطلات لعرضها بعد.', pkgSample: 'عرض توضيحي', holidaysHead: 'عطلات', toursHead: 'جولات ورحلات يوم واحد',
  },
};
const T = STRINGS[IS_AR ? 'ar' : 'en'];

/* ---------- translations ---------- */
function applyStrings() {
  $$('[data-i]').forEach((el) => {
    const v = T[el.dataset.i];
    if (typeof v === 'string') el.textContent = v;
  });
  $('#langLink').textContent = IS_AR ? 'English' : 'العربية';
  $('#langLink').href = IS_AR ? '/' : '/ar/';
  $('#langLink').setAttribute('hreflang', IS_AR ? 'en' : 'ar');
}

/* ---------- currency ---------- */
let FX = null;
const currencyNames = new Intl.DisplayNames([LOCALE], { type: 'currency' });

async function loadFx() {
  const res = await fetch('/data/fx.json');
  FX = await res.json();
}

function currencyList() {
  const all = Intl.supportedValuesOf('currency');
  const rest = all.filter((c) => !PRIORITY.includes(c)).sort();
  return [...PRIORITY.filter((c) => all.includes(c) || c === 'SAR'), ...rest];
}

function fillCurrency() {
  const current = localStorage.getItem(PREF_KEY) || 'SAR';
  $('#currency').innerHTML = currencyList().map((c) => {
    let name = c;
    try { name = currencyNames.of(c) || c; } catch { /* keep code */ }
    return `<option value="${c}" ${c === current ? 'selected' : ''}>${c} · ${escapeHtml(name)}</option>`;
  }).join('');
}

/** Converts an amount in SAR into the chosen currency. Returns null when no indicative rate is available. */
export function convertFromSar(sar, currency) {
  if (currency === 'SAR') return sar;
  const perUnit = FX && FX.unitsOfSarPer1[currency];
  return perUnit ? sar / perUnit : null;
}

export function formatPrice(sar) {
  const pref = localStorage.getItem(PREF_KEY) || 'SAR';
  const converted = convertFromSar(sar, pref);
  if (converted === null) {
    return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'SAR', maximumFractionDigits: 0 }).format(sar);
  }
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: pref, maximumFractionDigits: 0 }).format(converted);
}

/* ---------- airports ---------- */
let airports = null;
const picked = { from: null, to: null };

function setAirportsReady(ready) {
  for (const id of ['from', 'to']) {
    const el = document.getElementById(id);
    el.disabled = !ready;
    el.placeholder = ready ? '' : T.loading;
  }
}

function airportLine(a) {
  return `${a.city} (${a.code})`;
}

function renderSuggestions(which, query) {
  const ul = $(`#sug${which === 'from' ? 'From' : 'To'}`);
  const input = $(`#${which}`);
  if (!airports) { ul.hidden = true; return; }
  const matches = searchAirports(airports, query, 8);
  if (!matches.length) { ul.hidden = true; return; }
  ul.innerHTML = matches.map((a) => `
    <li><button type="button" data-code="${escapeHtml(a.code)}" data-which="${which}">
      <strong>${escapeHtml(airportLine(a))}</strong>
      <small>${escapeHtml(a.name)} · ${escapeHtml(countryName(a.country))}</small>
    </button></li>`).join('');
  ul.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function bindAirport(which) {
  const input = $(`#${which}`);
  input.addEventListener('input', () => {
    picked[which] = null;
    renderSuggestions(which, input.value);
  });
  input.addEventListener('focus', () => renderSuggestions(which, input.value));
  input.addEventListener('blur', () => setTimeout(() => { $(`#sug${which === 'from' ? 'From' : 'To'}`).hidden = true; }, 150));
  $(`#sug${which === 'from' ? 'From' : 'To'}`).addEventListener('mousedown', (e) => {
    const btn = e.target.closest('button[data-code]');
    if (!btn) return;
    e.preventDefault();
    const a = airports.find((x) => x.code === btn.dataset.code);
    picked[which] = a;
    input.value = airportLine(a);
    $(`#sug${which === 'from' ? 'From' : 'To'}`).hidden = true;
  });
}

/* ---------- tabs and fields ---------- */
let tab = 'flights';

function setTab(name) {
  tab = name;
  $$('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  const flights = name === 'flights';
  const stays = name === 'stays';
  const packages = name === 'packages';
  const visas = name === 'visas';
  $('#tripSeg').hidden = !flights;
  $('#fFrom').hidden = !flights;
  $('#fRet').hidden = !(flights ? isReturn() : stays);
  $('#rowPlaces').hidden = visas;
  $('#rowDates').hidden = visas;
  $('#goBtn').textContent = visas ? (IS_AR ? 'اطلب استشارة التأشيرة' : 'Start a visa enquiry') : T.search;
  $('#to').placeholder = IS_AR ? '' : '';
  $('#lTo').textContent = flights ? T.to : T.destination;
  $('#lDep').textContent = stays ? T.checkin : (packages ? T.travelDate : T.depart);
  $('#lRet').textContent = stays ? T.checkout : T.ret;
  if (airports) {
    $('#from').placeholder = flights ? (IS_AR ? 'مدينة أو مطار' : 'City or airport') : '';
    $('#to').placeholder = flights ? (IS_AR ? 'مدينة أو مطار' : 'City or airport') : (IS_AR ? 'الوجهة' : 'Destination');
  }
  $('#formMsg').hidden = true;
}

function isReturn() {
  return document.querySelector('input[name="trip"]:checked').value === 'return';
}

function fieldError(msg) {
  const el = $('#formMsg');
  el.textContent = msg;
  el.hidden = false;
}

/* ---------- routing: each search opens its own page ---------- */
function isoLocal(value) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
}

function destinationText() {
  return $('#to').value.trim();
}

function route(e) {
  e.preventDefault();
  $('#formMsg').hidden = true;
  const params = new URLSearchParams();

  if (tab === 'visas') {
    window.location.href = '/visas/';
    return;
  }

  if (tab === 'flights') {
    if (!airports) return fieldError(T.unavailable);
    if (!picked.from) return fieldError(T.pickFrom);
    if (!picked.to) return fieldError(T.pickTo);
    const depart = isoLocal($('#depart').value);
    if (!depart) return fieldError(T.pickDate);
    const ret = isReturn() ? isoLocal($('#ret').value) : '';
    if (isReturn() && (!ret || ret <= depart)) return fieldError(T.pickReturn);
    params.set('from', picked.from.code);
    params.set('to', picked.to.code);
    params.set('depart', depart);
    if (isReturn()) { params.set('trip', 'return'); params.set('return', ret); }
    params.set('adults', $('#adults').value);
    params.set('children', $('#children').value);
    window.location.href = `/flights/?${params}`;
    return;
  }

  if (tab === 'stays') {
    const dest = destinationText();
    if (!dest) return fieldError(T.pickDest);
    const checkIn = isoLocal($('#depart').value);
    const checkOut = isoLocal($('#ret').value);
    if (!checkIn) return fieldError(T.pickDate);
    if (!checkOut || checkOut <= checkIn) return fieldError(T.pickReturn);
    params.set('destination', picked.to ? picked.to.city : dest);
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
    params.set('adults', $('#adults').value);
    params.set('children', $('#children').value);
    window.location.href = `/hotels/?${params}`;
    return;
  }

  // packages
  const dest = destinationText();
  if (!dest) return fieldError(T.pickDest);
  params.set('destination', picked.to ? picked.to.city : dest);
  const date = isoLocal($('#depart').value);
  if (date) params.set('date', date);
  window.location.href = `/packages/?${params}`;
}

/* ---------- holiday and tour teasers ---------- */
function pickSpread(list, n) {
  if (list.length <= n) return list;
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(list[Math.round((i * (list.length - 1)) / (n - 1))]);
  return out;
}

function teaserCard(p, source) {
  return `
    <a class="pick" href="/packages/?id=${encodeURIComponent(p.id)}">
      <small>${escapeHtml(p.destination)} · ${escapeHtml(p.duration_label || `${p.duration_nights} ${T.nights}`)}</small>
      <b>${escapeHtml(p.title)}</b>
      <small>${escapeHtml(p.description.slice(0, 110))}${p.description.length > 110 ? '…' : ''}</small>
      <span class="note">${T.from2} ${formatPrice(Number(p.price_per_person))} ${T.perPerson}</span>
      ${source === 'sample' ? `<span class="note">${T.pkgSample}</span>` : ''}
    </a>`;
}

async function loadTeasers() {
  let data;
  try {
    const res = await fetch('/api/packages?sort=price_asc');
    data = await res.json();
    if (!res.ok) throw new Error('unavailable');
  } catch {
    $('#pkgTeaser').innerHTML = `<p style="color:var(--muted)">${escapeHtml(T.noPackages)}</p>`;
    $('#tourTeaser').innerHTML = '';
    return;
  }
  const available = data.packages.filter((p) => p.status === 'available');
  const holidays = available.filter((p) => (p.category || 'package') === 'package');
  const tours = available.filter((p) => p.category === 'tour');
  $('#pkgTeaser').innerHTML = holidays.length
    ? pickSpread(holidays, 3).map((p) => teaserCard(p, data.source)).join('')
    : `<p style="color:var(--muted)">${escapeHtml(T.noPackages)}</p>`;
  $('#tourTeaser').innerHTML = tours.length
    ? pickSpread(tours, 4).map((p) => teaserCard(p, data.source)).join('')
    : `<p style="color:var(--muted)">${escapeHtml(T.noPackages)}</p>`;
}

/* ---------- start ---------- */
async function init() {
  applyStrings();
  await loadFx().catch(() => { FX = null; });
  fillCurrency();
  $('#currency').addEventListener('change', (e) => {
    localStorage.setItem(PREF_KEY, e.target.value);
    loadTeasers();
  });
  $$('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $$('input[name="trip"]').forEach((r) => r.addEventListener('change', () => setTab(tab)));
  $('#search').addEventListener('submit', route);
  $('#planBtn').addEventListener('click', () => {
    $('#search').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => $('#from').focus({ preventScroll: true }), 400);
  });
  bindAirport('from');
  bindAirport('to');
  setTab('flights');
  loadAirports().then((rows) => {
    airports = rows;
    setAirportsReady(true);
    setTab(tab);
  }).catch(() => {
    setAirportsReady(false);
    $('#from').placeholder = T.unavailable;
    $('#to').placeholder = T.unavailable;
  });
  loadTeasers();
}

init();
