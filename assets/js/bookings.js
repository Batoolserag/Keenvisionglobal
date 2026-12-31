// Find my booking: reference plus email. Shows only what the customer needs.
import { IS_AR } from './common.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const M = IS_AR ? {
  kind: { flight: 'طيران', hotel: 'إقامة في فندق', package: 'عطلة أو جولة', visa: 'طلب تأشيرة' },
  status: { pending: 'قيد الانتظار', confirmed: 'مؤكد', cancelled: 'ملغى', completed: 'مكتمل', new: 'تم الاستلام', in_review: 'قيد المراجعة', awaiting_documents: 'بانتظار المستندات', submitted_by_applicant: 'قدمته أنت', closed: 'مغلق' },
  ref: 'المرجع', type: 'النوع', state: 'الحالة', journey: 'الرحلة', visaType: 'نوع التأشيرة', travel: 'تاريخ السفر',
  applicants: 'عدد المتقدمين', visaNote: 'هذا طلب تأشيرة، وليس طلباً مقدماً. سيؤكد المستشار المتطلبات.',
  booking: 'الحجز', hotel: 'الفندق', dates: 'التواريخ', route: 'المسار', total: 'الإجمالي',
  record: 'السجل', testBadge: 'حجز تجريبي', testNote: 'هذا سجل توضيحي. لم يتم أي حجز حقيقي.',
  badRef: 'تحقق من المرجع. يبدو هكذا: KVD-XXXXXX أو KVH-XXXXXX أو VIS-XXXXXX.', badEmail: 'أدخل البريد الإلكتروني الذي حجزت به.',
  notFound: 'لا يوجد حجز يطابق هذا المرجع والبريد الإلكتروني. تحقق منهما وحاول مرة أخرى.', rate: 'محاولات كثيرة. يرجى الانتظار بضع دقائق.',
  off: 'البحث عن الحجوزات غير متاح الآن. راسلنا على واتساب من فضلك.', generic: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  network: 'تعذر الاتصال بالخادم. تحقق من اتصالك.', searching: 'جارٍ البحث…', find: 'ابحث عن الحجز',
} : {
  kind: { flight: 'Flight', hotel: 'Hotel stay', package: 'Holiday or tour', visa: 'Visa enquiry' },
  status: { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed', new: 'Received', in_review: 'In review', awaiting_documents: 'Awaiting documents', submitted_by_applicant: 'Submitted by you', closed: 'Closed' },
  ref: 'Reference', type: 'Type', state: 'Status', journey: 'Journey', visaType: 'Visa type', travel: 'Travel date',
  applicants: 'Applicants', visaNote: 'This is a visa enquiry. It is not an application, and an adviser will confirm requirements.',
  booking: 'Booking', hotel: 'Hotel', dates: 'Dates', route: 'Route', total: 'Total',
  record: 'Record', testBadge: 'Test booking', testNote: 'This is a demonstration record. No real reservation was made.',
  badRef: 'Check the reference. It looks like KVD-XXXXXX, KVH-XXXXXX or VIS-XXXXXX.', badEmail: 'Enter the email address you booked with.',
  notFound: 'No booking matches that reference and email. Check both and try again.', rate: 'Too many attempts. Please wait a few minutes.',
  off: 'Booking lookup is not connected yet. Please message us on WhatsApp.', generic: 'Something went wrong. Please try again.',
  network: 'Could not reach the server. Check your connection and try again.', searching: 'Searching…', find: 'Find booking',
};

const money = (n, c) => new Intl.NumberFormat(IS_AR ? 'ar-SA' : 'en-GB', { style: 'currency', currency: c || 'SAR', maximumFractionDigits: 0 }).format(Number(n || 0));

function showError(message) {
  const el = $('#lookupError');
  el.textContent = message;
  el.hidden = !message;
}

function render(r) {
  const rows = [[M.ref, `<strong style="font-size:1.2rem">${esc(r.reference)}</strong>`], [M.type, esc(M.kind[r.kind] || r.kind)], [M.state, esc(M.status[r.status] || r.status)]];
  if (r.kind === 'visa') {
    rows.push([M.journey, `${esc(r.nationality)} → ${esc(r.destination)}`], [M.visaType, esc(r.visaType)], [M.travel, esc(r.travelDate)], [M.applicants, esc(r.applicants)]);
    rows.push([M.record, M.visaNote]);
  } else {
    const d = r.details || {};
    if (d.title) rows.push([M.booking, esc(d.title)]);
    if (d.hotel) rows.push([M.hotel, esc(d.hotel.name)]);
    if (d.checkIn) rows.push([M.dates, `${esc(d.checkIn)} → ${esc(d.checkOut)}`]);
    if (d.travelDate) rows.push([M.travel, esc(d.travelDate)]);
    if (d.route) rows.push([M.route, esc(d.route.join(', '))]);
    if (r.total) rows.push([M.total, `<span class="total">${esc(money(r.total.amount, r.total.currency))}</span>`]);
    if (r.isDemo) rows.push([M.record, `<span class="badge">${M.testBadge}</span> ${M.testNote}`]);
  }
  $('#result').innerHTML = `<dl class="summary">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  $('#result').hidden = false;
}

$('#lookupBtn').textContent = M.find;
$('#lookupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  $('#result').hidden = true;
  const ref = $('#ref').value.trim().toUpperCase();
  const email = $('#em').value.trim();
  if (!/^(KVD|KVH|VIS)-[A-Z2-9]{6}$/.test(ref)) return showError(M.badRef);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[%_]/.test(email)) return showError(M.badEmail);
  const btn = $('#lookupBtn');
  btn.disabled = true;
  btn.textContent = M.searching;
  try {
    const res = await fetch(`/api/bookings?reference=${encodeURIComponent(ref)}&email=${encodeURIComponent(email)}`);
    const data = await res.json().catch(() => ({}));
    if (res.status === 404) return showError(M.notFound);
    if (res.status === 429) return showError(M.rate);
    if (res.status === 503) return showError(M.off);
    if (!res.ok) return showError(M.generic);
    render(data.record);
  } catch {
    showError(M.network);
  } finally {
    btn.disabled = false;
    btn.textContent = M.find;
  }
});
