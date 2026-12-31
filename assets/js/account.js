// Customer account: sign up, sign in, see your holidays, and review a holiday you have booked.
import { IS_AR, $, $$, EMAIL, escapeHtml } from './common.js';

const M = IS_AR ? {
  loginErr: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', emailTaken: 'يوجد حساب بهذا البريد الإلكتروني بالفعل. سجّل الدخول بدلاً من ذلك.',
  invalid: 'يرجى مراجعة الحقول المظللة.', tooMany: 'محاولات كثيرة. يرجى الانتظار بضع دقائق.', notReady: 'الحسابات غير متاحة الآن. راسلنا على واتساب.',
  network: 'تعذر الاتصال بالخادم. تحقق من اتصالك.', generic: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  bookingReq: 'يمكنك تقييم العطلة فقط بعد حجزها بنفس البريد الإلكتروني.', already: 'لقد قيّمت هذه العطلة بالفعل.',
  signInFirst: 'سجّل الدخول لكتابة تقييم.', thanks: 'شكراً لك. سيظهر تقييمك بعد مراجعته.',
  hello: n => `مرحباً ${n}`, trips: 'عطلاتك وجولاتك', none: 'لا توجد حجوزات بعد. عندما تحجز عطلة أو جولة ستظهر هنا.',
  review: 'اكتب تقييماً', reviewed: 'تم إرسال تقييمك', published: 'منشور', pending: 'بانتظار المراجعة', rejectedTxt: 'لم يُنشر',
  ref: 'المرجع', test: 'حجز تجريبي', rating: 'التقييم', titleLbl: 'عنوان التقييم (اختياري)', bodyLbl: 'تقييمك', send: 'أرسل التقييم',
  cancel: 'إلغاء', writeFor: n => `تقييم: ${n}`, stars: ['١ نجمة', '٢ نجوم', '٣ نجوم', '٤ نجوم', '٥ نجوم'],
} : {
  loginErr: 'Email or password is not right.', emailTaken: 'An account with this email already exists. Sign in instead.',
  invalid: 'Please check the highlighted fields.', tooMany: 'Too many attempts. Please wait a few minutes.', notReady: 'Accounts are not available right now. Please message us on WhatsApp.',
  network: 'Could not reach the server. Check your connection.', generic: 'Something went wrong. Please try again.',
  bookingReq: 'You can review a holiday only after booking it with this email.', already: 'You have already reviewed this holiday.',
  signInFirst: 'Sign in to write a review.', thanks: 'Thank you. Your review will show once it has been checked.',
  hello: n => `Hello, ${n}`, trips: 'Your holidays and tours', none: 'No bookings yet. Holidays and tours you book will appear here.',
  review: 'Write a review', reviewed: 'Review sent', published: 'Published', pending: 'Awaiting review', rejectedTxt: 'Not published',
  ref: 'Reference', test: 'Test booking', rating: 'Rating', titleLbl: 'Review title (optional)', bodyLbl: 'Your review', send: 'Send review',
  cancel: 'Cancel', writeFor: n => `Review: ${n}`, stars: ['1 star', '2 stars', '3 stars', '4 stars', '5 stars'],
};

const LOCALE = IS_AR ? 'ar-SA' : 'en-GB';
const fmt = (iso) => (iso ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00`)) : '');
const ERR = { invalid_login: M.loginErr, email_taken: M.emailTaken, invalid_account: M.invalid, invalid_review: M.invalid, too_many_requests: M.tooMany, accounts_not_configured: M.notReady, booking_required: M.bookingReq, already_reviewed: M.already, sign_in_required: M.signInFirst };

async function api(action, method = 'GET', body) {
  let res;
  try {
    res = await fetch(`/api/account?action=${action}`, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'request_failed'), { code: data.error || 'request_failed' });
  return data;
}

const show = (id, msg, kind = 'error') => { const el = $(`#${id}`); el.textContent = msg || ''; el.className = `notice ${kind}`; el.hidden = !msg; };

const submitting = new WeakSet();
function beginSubmit(form) {
  if (submitting.has(form)) return null;
  const button = form.querySelector('button[type="submit"]');
  submitting.add(form);
  form.setAttribute('aria-busy', 'true');
  if (button) button.disabled = true;
  return () => {
    submitting.delete(form);
    form.removeAttribute('aria-busy');
    if (button) button.disabled = false;
  };
}

function setTab(which) {
  const signing = which === 'in';
  $('#tabIn').setAttribute('aria-selected', String(signing));
  $('#tabUp').setAttribute('aria-selected', String(!signing));
  $('#signInForm').hidden = !signing;
  $('#signUpForm').hidden = signing;
  show('guestError', '');
}

function tripStatus(reviews, packageId) {
  return reviews.find((r) => r.package_id === packageId) || null;
}

function renderMember(data) {
  $('#guest').hidden = true;
  $('#member').hidden = false;
  $('#hello').textContent = M.hello(data.customer.name);
  const reviews = data.reviews || [];
  const trips = data.bookings || [];
  $('#trips').innerHTML = trips.length ? trips.map((b) => {
    const r = tripStatus(reviews, b.packageId);
    const reviewState = r
      ? `<span class="badge">${r.status === 'approved' ? M.published : r.status === 'rejected' ? M.rejectedTxt : M.pending}</span>`
      : (b.packageId && !b.isDemo ? `<button class="btn secondary small" type="button" data-review="${escapeHtml(b.packageId)}" data-title="${escapeHtml(b.title || '')}">${M.review}</button>` : '');
    return `<article class="trip">
      <div><strong>${escapeHtml(b.title || '')}</strong>
      <small>${M.ref} ${escapeHtml(b.reference)} · ${fmt(b.travelDate)}${b.isDemo ? ` · <span class="badge">${M.test}</span>` : ''}</small></div>
      <div class="trip-action">${reviewState}</div>
    </article>`;
  }).join('') : `<p style="color:var(--muted)">${M.none}</p>`;
}

async function refresh() {
  const data = await api('me').catch(() => ({ signedIn: false }));
  if (data.signedIn) renderMember(data);
  else {
    $('#guest').hidden = false;
    $('#member').hidden = true;
  }
  if (data.accountsConfigured === false) show('guestError', M.notReady);
}

function openReview(packageId, title) {
  $('#reviewFor').value = packageId;
  $('#reviewHeading').textContent = M.writeFor(title);
  $('#reviewBox').hidden = false;
  $('#reviewBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
  show('reviewNotice', '');
}

function init() {
  $('#rating').innerHTML = M.stars.map((label, i) => `<option value="${i + 1}">${'★'.repeat(i + 1)}  ${label}</option>`).join('');
  $('#reviewTitleLbl').textContent = M.titleLbl;
  $('#reviewBodyLbl').textContent = M.bodyLbl;
  $('#reviewRatingLbl').textContent = M.rating;
  $('#reviewSubmit').textContent = M.send;
  $('#reviewCancel').textContent = M.cancel;
  $('#tabIn').addEventListener('click', () => setTab('in'));
  $('#tabUp').addEventListener('click', () => setTab('up'));

  $('#signInForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    show('guestError', '');
    const email = $('#inEmail').value.trim();
    if (!EMAIL.test(email)) return show('guestError', M.invalid);
    const unlock = beginSubmit(e.currentTarget);
    if (!unlock) return;
    try {
      const data = await api('login', 'POST', { email, password: $('#inPassword').value });
      await refresh();
      if (data.signedIn) $('#inPassword').value = '';
    } catch (err) { show('guestError', ERR[err.code] || M.generic); }
    finally { unlock(); }
  });

  $('#signUpForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    show('guestError', '');
    const name = $('#upName').value.trim();
    const email = $('#upEmail').value.trim();
    const password = $('#upPassword').value;
    if (!name) return show('guestError', M.invalid);
    if (!EMAIL.test(email)) return show('guestError', M.invalid);
    if (password.length < 8) return show('guestError', M.invalid);
    const unlock = beginSubmit(e.currentTarget);
    if (!unlock) return;
    try {
      await api('signup', 'POST', { name, email, password });
      await refresh();
    } catch (err) { show('guestError', ERR[err.code] || M.generic); }
    finally { unlock(); }
  });

  $('#signOut').addEventListener('click', async () => {
    await api('logout', 'POST', {}).catch(() => {});
    $('#reviewBox').hidden = true;
    await refresh();
  });

  $('#trips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-review]');
    if (b) openReview(b.dataset.review, b.dataset.title);
  });

  $('#reviewCancel').addEventListener('click', () => { $('#reviewBox').hidden = true; });
  $('#reviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    show('reviewNotice', '');
    const body = $('#reviewBody').value.trim();
    if (body.length < 10) return show('reviewNotice', M.invalid);
    const unlock = beginSubmit(e.currentTarget);
    if (!unlock) return;
    try {
      await api('review', 'POST', { packageId: $('#reviewFor').value, rating: Number($('#rating').value), title: $('#reviewTitle').value.trim(), body });
      $('#reviewForm').reset();
      $('#reviewBox').hidden = true;
      show('trackNotice', M.thanks, 'info');
      await refresh();
    } catch (err) { show('reviewNotice', ERR[err.code] || M.generic); }
    finally { unlock(); }
  });

  setTab('in');
  refresh();
}

init();
