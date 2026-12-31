// Admin dashboard. Every number and row comes from the admin API, which reads the database.
import { $, $$, apiGet, apiPost, escapeHtml, showNotice, ERRORS } from './common.js';

const LABELS = {
  flight: 'Flight', hotel: 'Hotel', package: 'Package',
  pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed',
  new: 'New', in_review: 'In review', awaiting_documents: 'Awaiting documents',
  submitted_by_applicant: 'Submitted by applicant', closed: 'Closed', contacted: 'Contacted',
};
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];
const ENQUIRY_STATUSES = ['new', 'contacted', 'closed'];
const VISA_STATUSES = ['new', 'in_review', 'awaiting_documents', 'submitted_by_applicant', 'closed'];
const money = (n, c) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: c || 'SAR', maximumFractionDigits: 0 }).format(Number(n || 0));
const when = (s) => new Date(s).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const select = (options, value, attrs) => `<select class="status" ${attrs}>${options.map((o) => `<option value="${o}" ${o === value ? 'selected' : ''}>${LABELS[o] || o}</option>`).join('')}</select>`;
const recordChip = (isDemo) => (isDemo ? '<span class="chip-demo">DEMO</span>' : '<span class="chip-live">LIVE</span>');

function showView(name) {
  $('#loginView').hidden = name !== 'login';
  $('#dashView').hidden = name !== 'dash';
  $('#logout').hidden = name !== 'dash';
}

/* ---------- overview ---------- */

async function loadOverview() {
  const s = await apiGet('/api/admin/summary');
  const cards = [
    ['Total bookings', s.bookings.total, `${s.bookings.byKind.flight} flight · ${s.bookings.byKind.hotel} hotel · ${s.bookings.byKind.package} package`],
    ['Pending bookings', s.bookings.pending, 'Awaiting confirmation'],
    ['Confirmed (demo)', s.bookings.confirmedDemo, 'Demonstration records'],
    ['Confirmed (live)', s.bookings.confirmedLive, 'Real reservations'],
    ['Total enquiries', s.enquiries.total, `${s.enquiries.general} general · ${s.enquiries.visa} visa`],
    ['New enquiries', s.enquiries.new, 'Not yet actioned'],
    ['Demo value (estimated)', money(s.value.demoEstimated, s.value.currency), 'Simulated, not revenue'],
    ['Live revenue', money(s.value.liveRevenue, s.value.currency), 'Non-demo confirmed bookings'],
  ];
  $('#stats').innerHTML = cards.map(([label, value, note]) => `
    <div class="stat"><small>${escapeHtml(label)}</small><b>${escapeHtml(String(value))}</b><em>${escapeHtml(note)}</em></div>`).join('');
  $('#popular').innerHTML = s.popularDestinations.length
    ? s.popularDestinations.map((d) => `<li>${escapeHtml(d.name)} <small>(${d.count})</small></li>`).join('')
    : '<li class="legal">No bookings or visa enquiries yet.</li>';
  $('#valueNote').textContent = s.value.note;
  $('#generatedAt').textContent = `Generated ${when(s.generatedAt)}`;
}

/* ---------- bookings ---------- */

async function loadBookings() {
  const params = new URLSearchParams();
  if ($('#bKind').value) params.set('kind', $('#bKind').value);
  if ($('#bStatus').value) params.set('status', $('#bStatus').value);
  if ($('#bDemo').value) params.set('demo', $('#bDemo').value);
  const { bookings } = await apiGet(`/api/admin/bookings?${params}`);
  const tbody = $('#bookingsTable tbody');
  if (!bookings.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="8">No bookings match these filters.</td></tr>';
    return;
  }
  tbody.innerHTML = bookings.map((b) => {
    const d = b.details || {};
    const detail = b.kind === 'flight'
      ? `${escapeHtml((d.route || []).join(', '))}<small>${escapeHtml((d.passengers || []).join(', '))}</small>`
      : b.kind === 'hotel'
        ? `${escapeHtml(d.hotel ? d.hotel.name : '')}<small>${escapeHtml(d.checkIn || '')} → ${escapeHtml(d.checkOut || '')}</small>`
        : `${escapeHtml(d.title || '')}<small>${escapeHtml(d.travelDate || '')} · ${d.adults || 0} adult${d.adults === 1 ? '' : 's'}${d.children ? `, ${d.children} child` : ''}</small>`;
    return `<tr>
      <td><strong>${escapeHtml(b.reference)}</strong>${b.supplier_reference ? `<small>Supplier: ${escapeHtml(b.supplier_reference)}</small>` : ''}</td>
      <td>${LABELS[b.kind] || b.kind}</td>
      <td>${escapeHtml(when(b.created_at))}</td>
      <td>${escapeHtml(b.customer_email)}<small>${escapeHtml(b.customer_phone || '')}</small></td>
      <td>${detail}</td>
      <td>${money(b.total_amount, b.currency)}</td>
      <td>${recordChip(b.is_demo)}</td>
      <td>${select(BOOKING_STATUSES, b.status, `data-booking="${escapeHtml(b.id)}" aria-label="Status for ${escapeHtml(b.reference)}"`)}</td>
    </tr>`;
  }).join('');
}

/* ---------- enquiries ---------- */

async function loadEnquiries() {
  const { general, visa } = await apiGet('/api/admin/enquiries');
  $('#visaTable tbody').innerHTML = visa.length ? visa.map((v) => `<tr>
      <td><strong>${escapeHtml(v.reference)}</strong></td>
      <td>${escapeHtml(when(v.created_at))}</td>
      <td>${escapeHtml(v.nationality)} → ${escapeHtml(v.destination)}<small>${escapeHtml(LABELS[v.visa_type] || v.visa_type)} · travel ${escapeHtml(v.travel_date)}</small></td>
      <td>${v.applicant_count}<small>${(v.applicants || []).map((a) => escapeHtml(`${a.given_name} ${a.family_name}`)).join(', ')}</small></td>
      <td>${escapeHtml(v.contact_email)}<small>${escapeHtml(v.contact_phone)}</small>${v.notes ? `<small>Note: ${escapeHtml(v.notes)}</small>` : ''}</td>
      <td>${select(VISA_STATUSES, v.status, `data-enquiry="visa|${escapeHtml(v.id)}" aria-label="Status for ${escapeHtml(v.reference)}"`)}</td>
    </tr>`).join('') : '<tr class="empty-row"><td colspan="6">No visa enquiries yet.</td></tr>';
  $('#enquiryTable tbody').innerHTML = general.length ? general.map((e) => `<tr>
      <td>${escapeHtml(when(e.created_at))}</td>
      <td>${escapeHtml(e.name)}</td>
      <td>${escapeHtml(e.contact)}</td>
      <td>${escapeHtml(e.message || '')}</td>
      <td>${escapeHtml((e.language || '').toUpperCase())}</td>
      <td>${select(ENQUIRY_STATUSES, e.status, `data-enquiry="general|${escapeHtml(e.id)}" aria-label="Status for enquiry from ${escapeHtml(e.name)}"`)}</td>
    </tr>`).join('') : '<tr class="empty-row"><td colspan="6">No general enquiries yet.</td></tr>';
}

async function changeStatus(target, value) {
  try {
    if (target.dataset.review) {
      await apiPost('/api/admin/reviews', { id: target.dataset.review, status: value });
    } else if (target.dataset.booking) {
      await apiPost('/api/admin/bookings', { id: target.dataset.booking, status: value });
    } else {
      const [kind, id] = target.dataset.enquiry.split('|');
      await apiPost('/api/admin/enquiries', { kind, id, status: value });
    }
  } catch (err) {
    alert(ERRORS[err.code] || 'The status could not be saved. Please try again.');
    await refreshCurrent();
  }
}

/* ---------- packages ---------- */

let packages = [];

async function loadPackages() {
  const data = await apiGet('/api/admin/packages');
  packages = data.packages;
  $('#pkgTable tbody').innerHTML = packages.length ? packages.map((p) => `<tr>
      <td><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.id)}${p.is_illustrative ? ' · illustrative' : ''}</small></td>
      <td>${escapeHtml(p.destination)}<small>${p.duration_nights} nights</small></td>
      <td>${money(p.price_per_person, p.currency)}</td>
      <td>${escapeHtml(LABELS[p.status] || p.status)}</td>
      <td><button class="btn secondary small" data-edit="${escapeHtml(p.id)}" type="button">Edit</button> <button class="btn secondary small" data-delete="${escapeHtml(p.id)}" type="button">Delete</button></td>
    </tr>`).join('') : '<tr class="empty-row"><td colspan="5">No packages yet.</td></tr>';
}

function fillPackageForm(p) {
  $('#pkgFormTitle').textContent = p ? `Edit: ${p.title}` : 'Add a package';
  $('#pId').value = p ? p.id : '';
  $('#pId').readOnly = Boolean(p);
  $('#pTitle').value = p ? p.title : '';
  $('#pDest').value = p ? p.destination : '';
  $('#pCountry').value = p ? p.country : '';
  $('#pNights').value = p ? p.duration_nights : '';
  $('#pStars').value = p ? p.hotel_stars : '';
  $('#pFrom').value = p ? p.departure_city : '';
  $('#pPrice').value = p ? p.price_per_person : '';
  $('#pCur').value = p ? p.currency : 'SAR';
  $('#pMode').value = p ? p.date_mode : 'flexible';
  $('#pAvFrom').value = p ? p.available_from : '';
  $('#pAvTo').value = p ? p.available_to : '';
  $('#pStatus').value = p ? p.status : 'available';
  $('#pIllus').value = p ? String(Boolean(p.is_illustrative)) : 'false';
  $('#pCat').value = p && p.category === 'tour' ? 'tour' : 'package';
  $('#pLabel').value = p && p.duration_label ? p.duration_label : '';
  $('#pDesc').value = p ? p.description : '';
  $('#pInc').value = p ? (p.included || []).join('\n') : '';
  $('#pExc').value = p ? (p.excluded || []).join('\n') : '';
  showNotice('pkgError', '');
  showNotice('pkgOk', '');
}

async function savePackage(e) {
  e.preventDefault();
  const lines = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean);
  const body = {
    id: $('#pId').value.trim(), title: $('#pTitle').value.trim(), destination: $('#pDest').value.trim(),
    country: $('#pCountry').value.trim(), duration_nights: $('#pNights').value, hotel_stars: $('#pStars').value,
    departure_city: $('#pFrom').value.trim(), price_per_person: $('#pPrice').value, currency: $('#pCur').value.trim(),
    date_mode: $('#pMode').value, available_from: $('#pAvFrom').value, available_to: $('#pAvTo').value,
    status: $('#pStatus').value, is_illustrative: $('#pIllus').value === 'true', description: $('#pDesc').value.trim(),
    category: $('#pCat').value, duration_label: $('#pLabel').value.trim() || null,
    included: lines($('#pInc').value), excluded: lines($('#pExc').value),
  };
  showNotice('pkgOk', '');
  try {
    await apiPost('/api/admin/packages', body);
    showNotice('pkgOk', 'Package saved. It is now live on the packages page.', 'info');
    await loadPackages();
    fillPackageForm(null);
    $('#pkgOk').hidden = false;
  } catch (err) {
    const fields = (err.fields || []).join(', ');
    showNotice('pkgError', fields ? `Please check: ${fields}` : (ERRORS[err.code] || 'The package could not be saved.'));
  }
}

async function deletePackage(id) {
  if (!window.confirm('Delete this package? This cannot be undone.')) return;
  let res;
  try {
    res = await fetch(`/api/admin/packages?id=${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'same-origin' });
  } catch {
    alert(ERRORS.network);
    return;
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error === 'package_has_reviews'
      ? 'This package has customer reviews and cannot be deleted. Hide it from the packages page instead.'
      : 'The package could not be deleted. It may already have been removed.');
  }
  await loadPackages();
}

/* ---------- navigation and session ---------- */

const MESSAGES = {
  database_not_configured: 'The database is not connected yet. Ask the site administrator to finish the database set-up, then reload.',
  database_error: 'The database could not be read. Please try again.',
  not_signed_in: 'Your session has expired. Please sign in again.',
};

async function refreshCurrent() {
  const active = $('.tab[aria-selected="true"]').dataset.tab;
  const notice = document.getElementById('adminNotice');
  if (notice) notice.hidden = true;
  try {
    if (active === 'overview') await loadOverview();
    if (active === 'bookings') await loadBookings();
    if (active === 'enquiries') await loadEnquiries();
    if (active === 'reviews') await loadReviews();
    if (active === 'packages') await loadPackages();
  } catch (err) {
    if (err.code === 'not_signed_in') { showView('login'); return; }
    const box = document.getElementById('adminNotice');
    if (box) {
      box.textContent = MESSAGES[err.code] || 'Something went wrong while loading this section.';
      box.hidden = false;
    }
  }
}

const REVIEW_STATUSES = ['pending', 'approved', 'rejected'];
async function loadReviews() {
  const { reviews } = await apiGet('/api/admin/reviews');
  $('#reviewTable tbody').innerHTML = reviews.length ? reviews.map((r) => `<tr>
      <td>${escapeHtml(when(r.created_at))}</td>
      <td>${escapeHtml(r.packages ? r.packages.title : r.package_id)}</td>
      <td>${escapeHtml(r.customers ? r.customers.name : '')}<small>${escapeHtml(r.customers ? r.customers.email : '')}</small><small>Booking ${escapeHtml(r.booking_reference)}</small></td>
      <td>${'★'.repeat(r.rating)}<small>${r.rating} of 5</small></td>
      <td>${r.title ? `<strong>${escapeHtml(r.title)}</strong>` : ''}<small>${escapeHtml(r.body)}</small></td>
      <td>${select(REVIEW_STATUSES, r.status, `data-review="${escapeHtml(r.id)}" aria-label="Status for review"`)}</td>
    </tr>`).join('') : '<tr><td colspan="6">No reviews yet.</td></tr>';
}

function selectTab(name) {
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name));
  $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== name; });
  refreshCurrent();
}

async function enterDashboard() {
  showView('dash');
  selectTab('overview');
}

async function init() {
  const session = await apiGet('/api/admin/session').catch(() => ({ signedIn: false }));
  showView(session.signedIn ? 'dash' : 'login');
  if (session.signedIn) enterDashboard();

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    showNotice('loginError', '');
    $('#loginBtn').disabled = true;
    try {
      await apiPost('/api/admin/login', { password: $('#pw').value });
      $('#pw').value = '';
      enterDashboard();
    } catch (err) {
      const message = err.code === 'invalid_credentials' ? 'That password is not correct.'
        : err.code === 'too_many_requests' ? 'Too many attempts. Please wait 15 minutes.'
          : err.code === 'admin_not_configured' ? 'Admin is not configured on this site yet.'
            : ERRORS[err.code] || 'Sign-in failed. Please try again.';
      showNotice('loginError', message);
    } finally {
      $('#loginBtn').disabled = false;
    }
  });
  $('#logout').addEventListener('click', async () => {
    await apiPost('/api/admin/logout', {}).catch(() => {});
    showView('login');
  });
  $$('.tab').forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));
  ['#bKind', '#bStatus', '#bDemo', '#bRefresh'].forEach((sel) => {
    $(sel).addEventListener(sel === '#bRefresh' ? 'click' : 'change', loadBookings);
  });
  $('#bookingsTable').addEventListener('change', (e) => {
    if (e.target.matches('select[data-booking]')) changeStatus(e.target, e.target.value);
    if (e.target.matches('select[data-review]')) changeStatus(e.target, e.target.value);
  });
  $('#enquiryTable').parentElement.parentElement.addEventListener('change', (e) => {
    if (e.target.matches('select[data-enquiry]')) changeStatus(e.target, e.target.value);
  });
  $('#visaTable').closest('[data-panel]').addEventListener('change', (e) => {
    if (e.target.matches('select[data-enquiry]')) changeStatus(e.target, e.target.value);
  });
  $('#pkgForm').addEventListener('submit', savePackage);
  $('#pReset').addEventListener('click', () => fillPackageForm(null));
  $('#pkgTable').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');
    if (edit) fillPackageForm(packages.find((p) => p.id === edit.dataset.edit));
    if (del) deletePackage(del.dataset.delete);
  });
}

init();
