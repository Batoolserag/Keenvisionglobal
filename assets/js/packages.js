// Holidays and tours: browse, filter, detail, traveller details and booking. Works in English and Arabic.
import { IS_AR, $, $$, EMAIL, PHONE, NAME, todayIso, escapeHtml } from './common.js';

const LANG = IS_AR ? 'ar' : 'en';
const LOCALE = IS_AR ? 'ar-SA' : 'en-GB';
const TITLES = [['mr', IS_AR ? 'السيد' : 'Mr'], ['ms', IS_AR ? 'الآنسة/السيدة' : 'Ms'], ['mrs', IS_AR ? 'السيدة' : 'Mrs'], ['miss', IS_AR ? 'الآنسة' : 'Miss'], ['dr', IS_AR ? 'د.' : 'Dr']];

const M = IS_AR ? {
  title: 'العطلات والجولات', all: 'الكل', holiday: 'عطلات', tour: 'جولات',
  destination: 'الوجهة', allDest: 'كل الوجهات', price: 'السعر للشخص', anyPrice: 'أي سعر',
  upTo: 'حتى ٢٬٥٠٠ ريال', mid: '٢٬٥٠٠ – ٤٬٠٠٠ ريال', over: '٤٬٠٠٠ ريال فأكثر',
  length: 'المدة', anyLength: 'أي مدة', n13: '١ إلى ٣ ليالٍ', n45: '٤ إلى ٥ ليالٍ', n6: '٦ ليالٍ أو أكثر',
  stars: 'نجوم الفندق', anyStars: 'أي عدد', s3: '٣ نجوم فأكثر', s4: '٤ نجوم فأكثر', s5: '٥ نجوم فقط',
  sort: 'ترتيب حسب', sortUp: 'الأقل سعراً', sortDown: 'الأعلى سعراً', sortShort: 'الأقصر', sortLong: 'الأطول',
  step1: '١ التصفح', step2: '٢ العطلة', step3: '٣ المسافرون', step4: '٤ الدفع والتأكيد', step5: '٥ التأكيد',
  from: 'ابتداءً من', perPerson: 'للشخص', nights: 'ليلة', nightsPl: 'ليالٍ', soldOut: 'مكتملة', view: 'عرض العطلة',
  found: n => `${n} ${n === 1 ? 'عرض' : 'عروض'}`, noMatch: 'لا توجد عطلات تطابق هذه الفلاتر', noMatchSub: 'جرّب وجهة أو سعراً أو مدة مختلفة.',
  sample: 'عروض توضيحية حتى يؤكدها مستشار. لا يمكن حجزها حتى تتصل قاعدة البيانات.',
  loadErr: 'تعذر تحميل العطلات. حاول مرة أخرى.', included: 'المشمول', notIncluded: 'غير مشمول', cancel: 'الإلغاء',
  cancelDefault: 'تعتمد شروط الإلغاء والاسترداد على المنظم. الشروط الكاملة متاحة في صفحة الشروط والاسترداد قبل الدفع.',
  demo: 'عرض توضيحي', adults: 'البالغون', adultsSub: '١٢ سنة فأكثر', children: 'الأطفال', childrenSub: 'من ٢ إلى ١١ سنة',
  date: 'تاريخ السفر', fixedDate: 'تاريخ مغادرة ثابت', total: 'الإجمالي', forN: n => `لـ ${n} ${n === 1 ? 'مسافر' : 'مسافرين'}`,
  bookingNote: 'اختر عدد المسافرين والتاريخ. الأسعار للشخص الواحد وبالريال.', chooseDate: '\u0627\u062e\u062a\u0631 \u062a\u0627\u0631\u064a\u062e\u0627\u064b', chooseGender: '\u0627\u062e\u062a\u0631 \u0627\u0644\u062c\u0646\u0633', genderErr: '\u0627\u062e\u062a\u0631 \u062e\u064a\u0627\u0631\u0627\u064b \u0644\u0644\u062c\u0646\u0633 \u0644\u0644\u0645\u062a\u0627\u0628\u0639\u0629.', dateNotConfigured: '\u0644\u0645 \u064a\u062a\u0645 \u062a\u062d\u062f\u064a\u062f \u0645\u0648\u0627\u0639\u064a\u062f \u0627\u0644\u0633\u0641\u0631 \u0644\u0647\u0630\u0627 \u0627\u0644\u0639\u0631\u0636 \u0628\u0639\u062f.', sampleNote: 'هذه عطلة توضيحية. الحجز يحتاج إلى قاعدة البيانات.',
  pickDate: 'اختر تاريخ السفر.', dateRange: 'التاريخ خارج المواعيد المتاحة.',
  travellersTitle: 'المسافرون', namesNote: 'أدخل الأسماء كما تظهر في جوازات السفر.',
  firstName: 'الأسماء الأولى', surname: 'اسم العائلة', dob: 'تاريخ الميلاد', traveller: 'المسافر', adult: 'بالغ', child: 'طفل',
  email: 'البريد الإلكتروني للتواصل', phone: 'رقم الجوال (بالصيغة الدولية)', back: 'رجوع', back2: 'رجوع', review: 'راجع الحجز',
  givenErr: 'أدخل الأسماء الأولى كما في جواز السفر.', familyErr: 'أدخل اسم العائلة كما في جواز السفر.', dobErr: 'أدخل تاريخاً في الماضي.',
  emailErr: 'أدخل بريداً إلكترونياً صحيحاً.', phoneErr: 'استخدم الصيغة الدولية، مثل +966500000000.',
  checkout: 'الدفع والتأكيد', noPay: 'لا تُجمع بيانات البطاقة ولا يتم أي دفع. يتم حفظ سجل حجز فقط.',
  summaryPkg: 'العطلة', summaryDest: 'الوجهة', summaryDate: 'تاريخ السفر', summaryTrav: 'المسافرون', summaryContact: 'التواصل',
  editTrav: 'تعديل المسافرين', confirmBtn: 'أكّد الحجز', saving: 'جارٍ حفظ الحجز…', confirmed: 'تم تسجيل الحجز',
  testBadge: 'حجز تجريبي', testNote: 'هذا سجل توضيحي، وليس تأكيداً حقيقياً مع أي فندق أو منظم.',
  ref: 'رقم المرجع', moreBtn: 'تصفح المزيد',
  err: { database_required: 'الحجز يحتاج إلى قاعدة البيانات، وهي غير متصلة بعد. يمكن تصفح العطلات التوضيحية فقط.', package_not_found: 'هذه العطلة لم تعد متاحة.', sold_out: 'هذه العطلة مكتملة.', date_unavailable: 'هذا التاريخ غير متاح لهذه العطلة. اختر تاريخاً آخر.', invalid_booking: 'يرجى مراجعة بيانات المسافرين المظللة.', too_many_requests: 'محاولات كثيرة. انتظر بضع دقائق.', network: 'تعذر الاتصال بالخادم.' },
  generic: 'حدث خطأ ما. حاول مرة أخرى.',
} : {
  title: 'Holidays and tours', all: 'All', holiday: 'Holidays', tour: 'Tours',
  destination: 'Destination', allDest: 'All destinations', price: 'Price per person', anyPrice: 'Any price',
  upTo: 'Up to SAR 2,500', mid: 'SAR 2,500 – 4,000', over: 'SAR 4,000 and above',
  length: 'Length', anyLength: 'Any length', n13: '1 to 3 nights', n45: '4 to 5 nights', n6: '6 nights or more',
  stars: 'Hotel stars', anyStars: 'Any', s3: '3 stars and up', s4: '4 stars and up', s5: '5 stars only',
  sort: 'Sort by', sortUp: 'Lowest price', sortDown: 'Highest price', sortShort: 'Shortest', sortLong: 'Longest',
  step1: '1 Browse', step2: '2 Holiday', step3: '3 Travellers', step4: '4 Checkout', step5: '5 Confirmation',
  from: 'From', perPerson: 'per person', nights: 'nights', nightsPl: 'nights', soldOut: 'Sold out', view: 'View holiday',
  found: n => `${n} ${n === 1 ? 'result' : 'results'}`, noMatch: 'No holidays match these filters', noMatchSub: 'Try a different destination, price or length.',
  sample: 'Illustrative offers until confirmed by an adviser. They cannot be booked until the database is connected.',
  loadErr: 'Holidays could not be loaded. Please try again.', included: 'Included', notIncluded: 'Not included', cancel: 'Cancellation',
  cancelDefault: 'Cancellation and refund terms depend on the operator. Full terms are on the Terms and refunds page before you pay.',
  demo: 'Illustrative', adults: 'Adults', adultsSub: 'Age 12 and over', children: 'Children', childrenSub: 'Age 2 to 11',
  date: 'Travel date', chooseDate: 'Choose a date', chooseGender: 'Choose gender', genderErr: 'Choose a gender option to continue.', fixedDate: 'Fixed departure date', total: 'Total', forN: n => `for ${n} traveller${n === 1 ? '' : 's'}`,
  bookingNote: 'Choose the number of travellers and a date. Prices are per person and in riyals.', dateNotConfigured: 'Travel dates for this offer have not been configured yet.', sampleNote: 'This is an illustrative holiday. Booking needs the database.',
  pickDate: 'Choose a travel date.', dateRange: 'That date is outside the available dates.',
  travellersTitle: 'Travellers', namesNote: 'Enter names exactly as they appear on passports.',
  firstName: 'First name(s)', surname: 'Surname', dob: 'Date of birth', traveller: 'Traveller', adult: 'Adult', child: 'Child',
  email: 'Contact email', phone: 'Contact phone (international format)', back: 'Back', back2: 'Back', review: 'Review booking',
  givenErr: 'Enter first name(s) as on the passport.', familyErr: 'Enter surname as on the passport.', dobErr: 'Enter a date of birth in the past.',
  emailErr: 'Enter a valid email address.', phoneErr: 'Use international format, for example +966500000000.',
  checkout: 'Checkout', noPay: 'No card details are collected and no payment is taken. This saves a booking record.',
  summaryPkg: 'Holiday', summaryDest: 'Destination', summaryDate: 'Travel date', summaryTrav: 'Travellers', summaryContact: 'Contact',
  editTrav: 'Edit travellers', confirmBtn: 'Confirm booking', saving: 'Saving booking…', confirmed: 'Booking recorded',
  testBadge: 'Test booking', testNote: 'This is a demonstration record. It is not a confirmed reservation with any hotel or operator.',
  ref: 'Reference', moreBtn: 'Browse more',
  err: { database_required: 'Bookings need the package database, which is not connected on this site yet. Sample holidays can be browsed but not booked.', package_not_found: 'This holiday is no longer available.', sold_out: 'This holiday is sold out.', date_unavailable: 'That date is not available for this holiday. Please choose another date.', invalid_booking: 'Please check the highlighted traveller details.', too_many_requests: 'Too many attempts. Please wait a few minutes and try again.', network: 'Could not reach the server. Check your connection and try again.' },
  generic: 'Something went wrong. Please try again.',
};

const URL_PARAMS = new URLSearchParams(window.location.search);
let pendingDestination = URL_PARAMS.get('destination');
let pendingPackageId = URL_PARAMS.get('id');
let pendingCategory = URL_PARAMS.get('category');

const state = { category: '', packages: [], source: null, selected: null, adults: 1, children: 0, travelDate: '', booking: null, calendarMonth: null };

const RATES = { SAR:1, AED:0.9793, QAR:0.9707, KWD:0.082, BHD:0.1003, OMR:0.1026, USD:0.2667, EUR:0.2451, GBP:0.2113 };
const AR_SYM = { SAR:'ر.س', AED:'د.إ', QAR:'ر.ق', KWD:'د.ك', BHD:'د.ب', OMR:'ر.ع', USD:'$', EUR:'€', GBP:'£' };
let CUR = (() => { try { return localStorage.getItem('kv_currency') || 'SAR'; } catch (e) { return 'SAR'; } })();
if (!RATES[CUR]) CUR = 'SAR';
const money = (sar) => {
  const amount = Number(sar) * RATES[CUR];
  if (IS_AR) return `${new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 0 }).format(amount)} ${AR_SYM[CUR] || CUR}`;
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CUR, maximumFractionDigits: 0 }).format(amount);
};
const fmtDate = (iso) => (iso ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00`)) : '');
const nightsText = (n) => `${n} ${n === 1 ? (IS_AR ? 'ليلة' : 'night') : M.nights}`;
const lengthText = (p) => p.duration_label || nightsText(p.duration_nights);

function applyStatic() {
  document.documentElement.lang = LANG;
  document.documentElement.dir = IS_AR ? 'rtl' : 'ltr';
  document.title = `${M.title} · KeenVision Global`;
  const map = {
    pgTitle: M.title, catAll: M.all, catHoliday: M.holiday, catTour: M.tour, lDest: M.destination, optAllDest: M.allDest,
    lPrice: M.price, optAnyPrice: M.anyPrice, optUpTo2500: M.upTo, optMid: M.mid, optOver4000: M.over,
    lLength: M.length, optAnyLength: M.anyLength, opt1to3: M.n13, opt4to5: M.n45, opt6plus: M.n6,
    lStars: M.stars, optAnyStars: M.anyStars, optStars3: M.s3, optStars4: M.s4, optStars5: M.s5,
    lSort: M.sort, sortPriceUp: M.sortUp, sortPriceDown: M.sortDown, sortShort: M.sortShort, sortLong: M.sortLong,
    stepList: M.step1, stepDetail: M.step2, stepTravellers: M.step3, stepCheckout: M.step4, stepConfirm: M.step5,
    lAdults: M.adults, lChildren: M.children, lDate: M.date, lTotal: M.total, btnBack: M.back, btnContinue: M.checkout === 'Checkout' ? 'Continue to travellers' : 'متابعة إلى المسافرين',
    hTravellers: M.travellersTitle, noteNames: M.namesNote, lEmail: M.email, lPhone: M.phone, btnBack2: M.back2, btnReview: M.review,
    hCheckout: M.checkout, hConfirmBooking: M.checkout === 'Checkout' ? 'Confirm your booking' : 'أكّد حجزك', noteNoPay: M.noPay,
    btnEditTrav: M.editTrav, btnConfirm: M.confirmBtn, hTest: M.testBadge, hConfirmed: M.confirmed, noteTest: M.testNote, btnMore: M.moreBtn,
  };
  $$('[data-i]').forEach((el) => { const v = map[el.dataset.i]; if (typeof v === 'string') el.textContent = v; });
  $('#toTravellers').textContent = IS_AR ? 'متابعة إلى المسافرين' : 'Continue to travellers';
  $('#travelDate').setAttribute('aria-label', M.date);
  $('#travelDateButton').textContent = M.chooseDate;
  $('#travelDateButton').setAttribute('aria-label', M.chooseDate);
  $$('.tabs .tab').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.cat === state.category)); });
}

function setStep(name, shouldScroll = true) {
  const order = ['list', 'detail', 'travellers', 'checkout', 'confirm'];
  const active = order.indexOf(name);
  $$('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== name; });
  $$('[data-step-label]').forEach((el) => {
    const index = order.indexOf(el.dataset.stepLabel);
    el.classList.toggle('is-active', index === active);
    el.classList.toggle('is-complete', index >= 0 && index < active);
    if (index === active) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  if (shouldScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showBanner(id, message) {
  const el = $(`#${id}`);
  el.textContent = message;
  el.hidden = !message;
}

async function getJson(url) {
  let res;
  try { res = await fetch(url); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'database_error'), { code: data.error || 'database_error' });
  return data;
}

async function postJson(url, payload) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'database_error'), { code: data.error || 'database_error', fields: data.fields || [] });
  return data;
}

/* ---------- browse ---------- */

function filterQuery() {
  const params = new URLSearchParams();
  params.set('lang', LANG);
  const dest = $('#fDest').value;
  if (dest) params.set('destination', dest);
  if (state.category) params.set('category', state.category);
  const [minP, maxP] = $('#fPrice').value.split('-');
  if (minP) params.set('minPrice', minP);
  if (maxP) params.set('maxPrice', maxP);
  const [minN, maxN] = $('#fNights').value.split('-');
  if (minN) params.set('minNights', minN);
  if (maxN) params.set('maxNights', maxN);
  params.set('sort', $('#fSort').value);
  return params.toString();
}

function populateDestinations(list) {
  const current = $('#fDest').value;
  const names = [...new Set(list.map((p) => p.destination))].sort((a, b) => a.localeCompare(b, LOCALE));
  $('#fDest').innerHTML = `<option value="">${M.allDest}</option>` + names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  if (names.includes(current)) $('#fDest').value = current;
}

function cardHtml(p) {
  const soldOut = p.status === 'sold_out';
  const media = `<span>${escapeHtml(p.destination)}</span>`;
  return `
    <article class="pkg-card">
      <div class="pkg-media">${media}</div>
      <div class="pkg-body">
        <div style="display:flex;justify-content:space-between;gap:.5rem;align-items:start">
          <h3>${escapeHtml(p.title)}</h3>
          ${soldOut ? `<span class="tag sold">${M.soldOut}</span>` : ''}
        </div>
        <div class="pkg-meta">
          <span>${escapeHtml(p.destination)}, ${escapeHtml(p.country)}</span>
          <span>${escapeHtml(lengthText(p))}</span>
        </div>
        <p>${escapeHtml(p.description)}</p>
        <div class="pkg-foot">
          <div class="pkg-price"><small>${M.from}</small><b>${money(p.price_per_person, p.currency)}</b><small>${M.perPerson}</small></div>
          <button class="btn primary small" type="button" data-view="${escapeHtml(p.id)}" ${soldOut ? 'disabled' : ''}>${M.view}</button>
        </div>
      </div>
    </article>`;
}

async function loadPackages() {
  showBanner('listError', '');
  $('#pkgGrid').innerHTML = '<div class="skeleton" aria-hidden="true"></div>';
  try {
    const data = await getJson(`/api/packages?${filterQuery()}`);
    state.packages = data.packages;
    state.source = data.source;
    if (data.source === 'sample') {
      $('#sourceText').textContent = M.sample;
      $('#sourceBanner').hidden = false;
    } else {
      $('#sourceBanner').hidden = true;
    }
    if (!$('#fDest').dataset.loaded) {
      populateDestinations(data.packages);
      $('#fDest').dataset.loaded = '1';
      if (pendingDestination && [...$('#fDest').options].some((o) => o.value === pendingDestination)) {
        $('#fDest').value = pendingDestination;
        pendingDestination = null;
        return loadPackages();
      }
    }
    $('#resultCount').textContent = M.found(state.packages.length);
    if (!state.packages.length) {
      $('#pkgGrid').innerHTML = `<div class="notice empty" style="grid-column:1/-1"><strong>${M.noMatch}</strong><br>${M.noMatchSub}</div>`;
    } else {
      $('#pkgGrid').innerHTML = state.packages.map(cardHtml).join('');
    }
    // An id link identifies a result but does not skip the browse step. Customers can
    // see the list and choose the holiday card deliberately.
    if (pendingPackageId && state.packages.some((p) => p.id === pendingPackageId)) {
      const card = document.querySelector(`[data-view="${CSS.escape(pendingPackageId)}"]`);
      if (card) card.closest('.pkg-card')?.classList.add('is-target');
      pendingPackageId = null;
    }
  } catch (err) {
    $('#pkgGrid').innerHTML = '';
    showBanner('listError', M.err[err.code] || M.loadErr);
  }
}

/* ---------- detail ---------- */

async function showReviews(id) {
  const box = $('#detailReviews');
  if (!box) return;
  try {
    const data = await getJson(`/api/packages?id=${encodeURIComponent(id)}&lang=${LANG}`);
    const list = data.reviews || [];
    const head = '';
    const items = list.map((x) => `<article class="review">
        <div><span class="stars">${'★'.repeat(x.rating)}</span> ${x.title ? `<strong>${escapeHtml(x.title)}</strong>` : ''}</div>
        <p>${escapeHtml(x.body)}</p>
        <small>${escapeHtml(x.customers && x.customers.name ? x.customers.name : '')} · ${escapeHtml(fmtDate(String(x.created_at).slice(0, 10)))}</small>
      </article>`).join('');
    box.innerHTML = items;
  } catch (e) {
    box.innerHTML = '';
  }
}

function openDetail(id) {
  const p = state.packages.find((x) => x.id === id);
  if (!p) return;
  state.selected = p;
  state.adults = 1;
  state.children = 0;
  state.travelDate = '';
  renderDetail();
  showReviews(id);
  setStep('detail');
}

function dateRange(p) {
  if (p.date_mode === 'fixed') return { min: p.available_from, max: p.available_from, fixed: true };
  const min = p.available_from > todayIso() ? p.available_from : todayIso();
  return { min, max: p.available_to, fixed: false };
}

function renderDetail() {
  const p = state.selected;
  const range = dateRange(p);
  $('#detailBody').innerHTML = `
    <div class="photo-lg"><span>${escapeHtml(p.destination)}</span></div>
    <h2 style="margin:.7rem 0 .4rem">${escapeHtml(p.title)}</h2>
    <div class="pkg-meta"><span>${escapeHtml(p.destination)}, ${escapeHtml(p.country)}</span><span>${escapeHtml(lengthText(p))}</span></div>
    <p style="margin-top:.8rem">${escapeHtml(p.description)}</p>
    <div id="detailReviews" class="reviews"></div>
    <div class="notice info" style="margin-top:1rem"><strong>${M.cancel}:</strong> ${escapeHtml(p.cancellation_policy || M.cancelDefault)}</div>
    <div class="list-two" style="margin-top:1.2rem">
      <div><h3>${M.included}</h3><ul>${p.included.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>
      <div><h3>${M.notIncluded}</h3><ul>${p.excluded.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>
    </div>`;
  const dateInput = $('#travelDate');
  dateInput.min = range.min;
  dateInput.max = range.max;
  dateInput.value = range.fixed ? range.min : '';
  $('#travelDateButton').textContent = M.chooseDate;
  $('#travelDateButton').setAttribute('aria-label', M.chooseDate);
  $('[data-error-for="travelDate"]').hidden = true;
  const canBook = !p.is_sample;
  $('#fieldDate').hidden = range.fixed || !canBook;
  $('#fixedDate').hidden = !range.fixed || !canBook;
  closeCalendar();
  $('#fixedVal').textContent = fmtDate(range.min);
  $('#fixedLbl').textContent = M.fixedDate;
  $('#lDate').textContent = M.date;
  state.travelDate = dateInput.value;
  $('#toTravellers').disabled = !canBook;
  $('#bookingNote').textContent = canBook ? M.bookingNote : M.sampleNote;
  updateTotal();
}

function updateTotal() {
  $('#cAdults').textContent = state.adults;
  $('#cChildren').textContent = state.children;
  const travellers = state.adults + state.children;
  const total = state.selected.price_per_person * travellers;
  $('#totalPrice').textContent = `${money(total, state.selected.currency)} ${M.forN(travellers)}`;
  $$('[data-count]').forEach((btn) => {
    const key = btn.dataset.count;
    const next = state[key] + Number(btn.dataset.dir);
    let disabled = next < (key === 'adults' ? 1 : 0) || next > (key === 'adults' ? 9 : 8);
    if (state.adults + state.children > 9 && Number(btn.dataset.dir) > 0) disabled = true;
    btn.disabled = disabled;
  });
}

function validateDetail() {
  const date = $('#travelDate').value;
  const err = $('[data-error-for="travelDate"]');
  const range = dateRange(state.selected);
  let message = '';
  if (!date) message = M.pickDate;
  else if (date < range.min || date > range.max) message = M.dateRange;
  err.textContent = message;
  err.hidden = !message;
  state.travelDate = date;
  return !message;
}

function closeCalendar() {
  const pop = $('#travelCalendar');
  if (!pop) return;
  pop.hidden = true;
  $('#travelDateButton').setAttribute('aria-expanded', 'false');
}

function openCalendar() {
  const pop = $('#travelCalendar');
  if (!pop.hidden) { closeCalendar(); return; }
  const selected = $('#travelDate').value;
  const base = selected ? new Date(`${selected}T12:00:00`) : new Date(`${$('#travelDate').min}T12:00:00`);
  state.calendarMonth = new Date(base.getFullYear(), base.getMonth(), 1);
  drawTravelCalendar();
  pop.hidden = false;
  $('#travelDateButton').setAttribute('aria-expanded', 'true');
  const rect = $('#travelDateButton').getBoundingClientRect();
  const width = pop.offsetWidth || 336;
  const height = pop.offsetHeight || 360;
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
  const below = rect.bottom + 10;
  pop.style.left = `${left}px`;
  pop.style.top = `${below + height > window.innerHeight ? Math.max(12, rect.top - height - 10) : below}px`;
}

function drawTravelCalendar() {
  const pop = $('#travelCalendar');
  const month = state.calendarMonth;
  const y = month.getFullYear(), m = month.getMonth();
  const min = new Date(`${$('#travelDate').min}T12:00:00`);
  const maxValue = $('#travelDate').max;
  const max = maxValue ? new Date(`${maxValue}T12:00:00`) : null;
  const title = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(month);
  const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
  let head = '';
  for (let i = 0; i < 7; i += 1) head += `<div class="wd">${weekday.format(new Date(2024, 0, 7 + i))}</div>`;
  const offset = new Date(y, m, 1).getDay();
  const count = new Date(y, m + 1, 0).getDate();
  let cells = '<span></span>'.repeat(offset);
  const selected = $('#travelDate').value;
  for (let day = 1; day <= count; day += 1) {
    const date = new Date(y, m, day);
    const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const disabled = date < min || (max && date > max);
    const cls = `day${iso === selected ? ' sel' : ''}${iso === todayIso() ? ' today' : ''}`;
    cells += `<button type="button" class="${cls}" data-date="${iso}" ${disabled ? 'disabled' : ''} aria-pressed="${iso === selected}">${new Intl.NumberFormat(LOCALE).format(day)}</button>`;
  }
  const previousDisabled = y < min.getFullYear() || (y === min.getFullYear() && m <= min.getMonth());
  const nextDisabled = max && (y > max.getFullYear() || (y === max.getFullYear() && m >= max.getMonth()));
  pop.innerHTML = `<div class="cal-head"><button type="button" class="iconbtn" data-month="-1" aria-label="${IS_AR ? '\u0627\\u0644\\u0634\\u0647\\u0631 \u0627\\u0644\\u0633\u0627\u0628\\u0642' : 'Previous month'}" ${previousDisabled ? 'disabled' : ''}>&lsaquo;</button><b>${title}</b><button type="button" class="iconbtn" data-month="1" aria-label="${IS_AR ? '\u0627\\u0644\\u0634\\u0647\\u0631 \u0627\\u0644\u062a\u0627\\u0644\\u064a' : 'Next month'}" ${nextDisabled ? 'disabled' : ''}>&rsaquo;</button></div><div class="cal">${head}${cells}</div>`;
}

function onCalendarClick(e) {
  const nav = e.target.closest('[data-month]');
  if (nav) {
    state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + Number(nav.dataset.month), 1);
    drawTravelCalendar();
    $('#travelCalendar').scrollTop = 0;
    return;
  }
  const day = e.target.closest('[data-date]');
  if (!day || day.disabled) return;
  $('#travelDate').value = day.dataset.date;
  $('#travelDateButton').textContent = fmtDate(day.dataset.date);
  $('#travelDateButton').setAttribute('aria-label', `${M.date}: ${fmtDate(day.dataset.date)}`);
  validateDetail();
  closeCalendar();
}

/* ---------- travellers ---------- */

function renderTravellerFields() {
  const rows = [];
  for (let i = 0; i < state.adults + state.children; i += 1) {
    const isAdult = i < state.adults;
    const n = isAdult ? i + 1 : i - state.adults + 1;
    const kind = isAdult ? M.adult : M.child;
    rows.push(`
      <fieldset class="card" style="padding:1rem;margin:0;border:1px solid var(--line)">
        <legend style="font-weight:600;padding:0 .4rem">${M.traveller} ${n} · ${kind}</legend>
        <div class="grid-2">
          <div class="field"><label class="lbl" for="t${i}title">${IS_AR ? 'اللقب' : 'Title'}</label>
            <select id="t${i}title">${TITLES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
          <div class="field"><label class="lbl" for="t${i}gender">${IS_AR ? '\u0627\u0644\u062c\u0646\u0633' : 'Gender'}</label>
            <select id="t${i}gender" required><option value="" selected disabled>${M.chooseGender}</option><option value="m">${IS_AR ? '\u0630\u0643\u0631' : 'Male'}</option><option value="f">${IS_AR ? '\u0623\u0646\u062b\u0649' : 'Female'}</option><option value="x">${IS_AR ? '\u0623\u0641\u0636\u0644 \u0639\u062f\u0645 \u0627\u0644\u0625\u062c\u0627\u0628\u0629' : 'Prefer not to say'}</option></select><span class="error" data-error-for="passengers.${i}.gender" hidden></span></div>
          <div class="field"><label class="lbl" for="t${i}given">${M.firstName}</label>
            <input id="t${i}given" autocomplete="given-name"><span class="error" data-error-for="passengers.${i}.given_name" hidden></span></div>
          <div class="field"><label class="lbl" for="t${i}family">${M.surname}</label>
            <input id="t${i}family" autocomplete="family-name"><span class="error" data-error-for="passengers.${i}.family_name" hidden></span></div>
          <div class="field"><label class="lbl" for="t${i}dob">${M.dob}</label>
            <input id="t${i}dob" type="date" max="${todayIso()}"><span class="error" data-error-for="passengers.${i}.born_on" hidden></span></div>
        </div>
      </fieldset>`);
  }
  $('#travellerFields').innerHTML = rows.join('');
}

function clearErrors() {
  $$('[data-error-for]').forEach((el) => { el.textContent = ''; el.hidden = true; });
}

function setError(key, message) {
  const el = $(`[data-error-for="${key}"]`);
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

function validateTravellers() {
  clearErrors();
  let ok = true;
  const people = [];
  for (let i = 0; i < state.adults + state.children; i += 1) {
    const given = $(`#t${i}given`).value.trim();
    const family = $(`#t${i}family`).value.trim();
    const born = $(`#t${i}dob`).value;
    const gender = $(`#t${i}gender`).value;
    if (!gender) { setError(`passengers.${i}.gender`, M.genderErr); ok = false; }
    if (!NAME.test(given)) { setError(`passengers.${i}.given_name`, M.givenErr); ok = false; }
    if (!NAME.test(family)) { setError(`passengers.${i}.family_name`, M.familyErr); ok = false; }
    if (!born || born >= todayIso()) { setError(`passengers.${i}.born_on`, M.dobErr); ok = false; }
    people.push({ title: $(`#t${i}title`).value, given_name: given, family_name: family, born_on: born, gender });
  }
  const email = $('#pEmail').value.trim();
  const phone = $('#pPhone').value.trim().replace(/\s+/g, '');
  if (!EMAIL.test(email)) { setError('contact.email', M.emailErr); ok = false; }
  if (!PHONE.test(phone)) { setError('contact.phone', M.phoneErr); ok = false; }
  return ok ? { passengers: people, contact: { email, phone } } : null;
}

/* ---------- checkout and confirmation ---------- */

function renderCheckout(details) {
  const p = state.selected;
  const travellers = state.adults + state.children;
  $('#checkoutSummary').innerHTML = `
    <dl>
      <dt>${M.summaryPkg}</dt><dd>${escapeHtml(p.title)}</dd>
      <dt>${M.summaryDest}</dt><dd>${escapeHtml(p.destination)}, ${escapeHtml(p.country)}</dd>
      <dt>${M.summaryDate}</dt><dd>${fmtDate(state.travelDate)}</dd>
      <dt>${M.summaryTrav}</dt><dd>${details.passengers.map((x) => `${escapeHtml(x.given_name)} ${escapeHtml(x.family_name)}`).join(', ')}</dd>
      <dt>${M.summaryContact}</dt><dd>${escapeHtml(details.contact.email)} · ${escapeHtml(details.contact.phone)}</dd>
      <dt>${M.total}</dt><dd class="total">${money(p.price_per_person * travellers, p.currency)}</dd>
    </dl>`;
  $('#confirmBtn').dataset.details = JSON.stringify(details);
}

async function confirmBooking() {
  showBanner('checkoutError', '');
  const details = JSON.parse($('#confirmBtn').dataset.details || 'null');
  if (!details) return;
  const btn = $('#confirmBtn');
  btn.disabled = true;
  btn.textContent = M.saving;
  try {
    const booking = await postJson('/api/packages/book', {
      packageId: state.selected.id,
      travelDate: state.travelDate,
      adults: state.adults,
      children: state.children,
      contact: details.contact,
      passengers: details.passengers,
    });
    renderConfirmation(booking);
    setStep('confirm');
  } catch (err) {
    showBanner('checkoutError', M.err[err.code] || M.generic);
  } finally {
    btn.disabled = false;
    btn.textContent = M.confirmBtn;
  }
}

function renderConfirmation(b) {
  $('#confirmSummary').innerHTML = `
    <dl>
      <dt>${M.ref}</dt><dd><strong>${escapeHtml(b.reference)}</strong></dd>
      <dt>${M.summaryPkg}</dt><dd>${escapeHtml(b.package.title)} · ${escapeHtml(b.package.durationNights ? nightsText(b.package.durationNights) : '')}</dd>
      <dt>${M.summaryDest}</dt><dd>${escapeHtml(b.package.destination)}</dd>
      <dt>${M.summaryDate}</dt><dd>${fmtDate(b.travelDate)}</dd>
      <dt>${M.summaryTrav}</dt><dd>${b.travellers.map(escapeHtml).join(', ')}</dd>
      <dt>${M.total}</dt><dd class="total">${money(b.total.amount, b.total.currency)}</dd>
    </dl>`;
}

/* ---------- wiring ---------- */

function bind() {
  let timer;
  $('#fCur').value = CUR;
  $('#fCur').addEventListener('change', (e) => {
    CUR = e.target.value;
    try { localStorage.setItem('kv_currency', CUR); } catch (err) { /* storage blocked */ }
    loadPackages();
    if (!$('[data-step="detail"]').hidden) renderDetail();
  });
  ['#fDest', '#fPrice', '#fNights', '#fSort'].forEach((sel) => {
    $(sel).addEventListener('change', () => { clearTimeout(timer); timer = setTimeout(loadPackages, 50); });
  });
  $$('.tabs .tab').forEach((btn) => btn.addEventListener('click', () => {
    state.category = btn.dataset.cat;
    $$('.tabs .tab').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
    loadPackages();
  }));
  $('#pkgGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (btn) openDetail(btn.dataset.view);
  });
  $$('[data-count]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.count;
    state[key] += Number(btn.dataset.dir);
    updateTotal();
  }));
  $('#travelDateButton').addEventListener('click', () => openCalendar());
  $('#travelCalendar').addEventListener('click', (e) => {
    // Month changes replace the clicked button before the document outside-click listener runs.
    e.stopPropagation();
    onCalendarClick(e);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#fieldDate')) closeCalendar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCalendar(); });
  window.addEventListener('resize', closeCalendar);
  $('#toTravellers').addEventListener('click', () => {
    if (!validateDetail()) return;
    renderTravellerFields();
    setStep('travellers');
  });
  $('#travellerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const details = validateTravellers();
    if (!details) return;
    renderCheckout(details);
    setStep('checkout');
  });
  $('#confirmBtn').addEventListener('click', confirmBooking);
  $$('[data-go]').forEach((btn) => btn.addEventListener('click', () => setStep(btn.dataset.go)));
}

applyStatic();
setStep('list', false);
if (pendingCategory === 'tour' || pendingCategory === 'package') {
  state.category = pendingCategory;
  $$('.tabs .tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === state.category)));
}
bind();
loadPackages();
