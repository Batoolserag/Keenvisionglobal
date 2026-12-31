// Shared helpers for the booking and admin pages. Browser only: no secrets live here.
export const IS_AR = document.documentElement.lang === 'ar';
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE = /^\+[1-9]\d{6,14}$/;
export const NAME = /^[\p{L}][\p{L}\s'\-]{0,59}$/u;

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function apiPost(url, payload) {
  return apiCall(url, { method: 'POST', body: payload });
}

export async function apiGet(url) {
  return apiCall(url, { method: 'GET' });
}

async function apiCall(url, { method, body }) {
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || 'request_failed'), { code: data.error || 'request_failed', fields: data.fields || [], status: res.status });
  }
  return data;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function setError(key, message, root = document) {
  const el = $(`[data-error-for="${key}"]`, root);
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
}

export function clearErrors(root = document) {
  $$('[data-error-for]', root).forEach((el) => { el.textContent = ''; el.hidden = true; });
}

export function showNotice(id, message, kind = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `notice ${kind}`;
  el.textContent = message;
  el.hidden = !message;
}

export function setStep(name) {
  $$('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== name; });
  $$('[data-step-label]').forEach((el) => {
    if (el.dataset.stepLabel === name) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const ERRORS_EN = {
  network: 'Could not reach the server. Check your connection and try again.',
  invalid_enquiry: 'Please check the highlighted fields.',
  invalid_search: 'Please check the highlighted search fields.',
  invalid_booking: 'Please check the highlighted details.',
  too_many_requests: 'Too many attempts. Please wait a few minutes and try again.',
  hotel_provider_not_connected: 'Hotel booking is not connected yet.',
  room_unavailable: 'That room is no longer available for these dates. Please search again.',
  database_error: 'The booking could not be saved. Please try again. Nothing has been booked.',
  database_not_configured: 'Saving is not available right now. Please message us on WhatsApp.',
  provider_error: 'The provider did not respond. Please try again in a moment.',
  request_failed: 'Something went wrong. Please try again.',
};
const ERRORS_AR = {
  network: 'تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.',
  invalid_enquiry: 'يرجى مراجعة الحقول المظللة.',
  invalid_search: 'يرجى مراجعة حقول البحث المظللة.',
  invalid_booking: 'يرجى مراجعة التفاصيل المظللة.',
  too_many_requests: 'محاولات كثيرة. يرجى الانتظار بضع دقائق ثم المحاولة مرة أخرى.',
  hotel_provider_not_connected: 'حجز الفنادق غير متصل بعد.',
  room_unavailable: 'هذه الغرفة لم تعد متاحة لهذه التواريخ. يرجى البحث من جديد.',
  database_error: 'تعذر حفظ الحجز. يرجى المحاولة مرة أخرى. لم يتم أي حجز.',
  database_not_configured: 'الحفظ غير متاح الآن. راسلنا على واتساب من فضلك.',
  provider_error: 'لم يستجب المزوّد. حاول مرة أخرى بعد قليل.',
  request_failed: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
};
export const ERRORS = IS_AR ? ERRORS_AR : ERRORS_EN;
