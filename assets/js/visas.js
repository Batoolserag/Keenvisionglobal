// Visa enquiry form. Submits to /api/visa/enquiry, which saves the enquiry to the database.
import { IS_AR, $, EMAIL, PHONE, NAME, todayIso, apiGet, apiPost, escapeHtml, setError, clearErrors, showNotice, setStep, ERRORS } from './common.js';

const M = IS_AR ? {
  applicant: 'المتقدم', first: 'الأسماء الأولى', last: 'اسم العائلة', dob: 'تاريخ الميلاد',
  choose: 'اختر…', nationality: 'اختر جنسيتك.', destination: 'اختر وجهتك.',
  sameCountry: 'يجب أن تختلف الوجهة عن جنسيتك.', date: 'اختر تاريخ سفر من اليوم فصاعداً.',
  givenErr: 'أدخل الأسماء الأولى كما في جواز السفر.', familyErr: 'أدخل اسم العائلة كما في جواز السفر.',
  dobErr: 'أدخل تاريخ ميلاد في الماضي.', emailErr: 'أدخل بريداً إلكترونياً صحيحاً.',
  phoneErr: 'استخدم الصيغة الدولية، مثل ‎+966500000000.', sending: 'جارٍ الإرسال…',
  send: 'أرسل الطلب إلى مستشار', countriesErr: 'تعذر تحميل قائمة الدول. أعد تحميل الصفحة.',
} : {
  applicant: 'Applicant', first: 'First name(s)', last: 'Surname', dob: 'Date of birth',
  choose: 'Choose…', nationality: 'Choose your nationality.', destination: 'Choose your destination.',
  sameCountry: 'Destination must be a different country from your nationality.', date: 'Choose a travel date from today onwards.',
  givenErr: 'Enter first name(s) as on the passport.', familyErr: 'Enter surname as on the passport.',
  dobErr: 'Enter a date of birth in the past.', emailErr: 'Enter a valid email address.',
  phoneErr: 'Use international format, for example +966500000000.', sending: 'Sending…',
  send: 'Send enquiry to an adviser', countriesErr: 'The country list could not be loaded. Please refresh the page.',
};

const state = { count: 1 };

async function loadCountries() {
  const countries = await apiGet('/data/countries.json').catch(async () => (await fetch('/data/countries.json')).json());
  const options = countries.map((c) => `<option value="${c.code}">${escapeHtml(c.name)}</option>`).join('');
  $('#nationality').insertAdjacentHTML('beforeend', options);
  $('#destination').insertAdjacentHTML('beforeend', options);
}

function renderApplicants() {
  $('#count').textContent = state.count;
  $('#fewer').disabled = state.count <= 1;
  $('#more').disabled = state.count >= 9;
  $('#applicantFields').innerHTML = Array.from({ length: state.count }, (_, i) => `
    <fieldset class="card" style="padding:1rem;margin:0;border:1px solid var(--line)">
      <legend style="font-weight:600;padding:0 .4rem">${M.applicant} ${i + 1}</legend>
      <div class="grid-2">
        <div class="field"><label class="lbl" for="a${i}given">${M.first}</label><input id="a${i}given" autocomplete="off"><span class="error" data-error-for="applicants.${i}.given_name" hidden></span></div>
        <div class="field"><label class="lbl" for="a${i}family">${M.last}</label><input id="a${i}family" autocomplete="off"><span class="error" data-error-for="applicants.${i}.family_name" hidden></span></div>
        <div class="field"><label class="lbl" for="a${i}dob">${M.dob}</label><input id="a${i}dob" type="date" max="${todayIso()}"><span class="error" data-error-for="applicants.${i}.born_on" hidden></span></div>
      </div>
    </fieldset>`).join('');
}

function validate() {
  clearErrors($('#visaForm'));
  let ok = true;
  const nationality = $('#nationality').value;
  const destination = $('#destination').value;
  const travelDate = $('#travelDate').value;
  if (!nationality) { setError('nationality', M.nationality); ok = false; }
  if (!destination) { setError('destination', M.destination); ok = false; }
  if (nationality && nationality === destination) { setError('destination', M.sameCountry); ok = false; }
  if (!travelDate || travelDate < todayIso()) { setError('travelDate', M.date); ok = false; }
  const applicants = [];
  for (let i = 0; i < state.count; i += 1) {
    const given = $(`#a${i}given`).value.trim();
    const family = $(`#a${i}family`).value.trim();
    const born = $(`#a${i}dob`).value;
    if (!NAME.test(given)) { setError(`applicants.${i}.given_name`, M.givenErr); ok = false; }
    if (!NAME.test(family)) { setError(`applicants.${i}.family_name`, M.familyErr); ok = false; }
    if (!born || born >= todayIso()) { setError(`applicants.${i}.born_on`, M.dobErr); ok = false; }
    applicants.push({ given_name: given, family_name: family, born_on: born });
  }
  const email = $('#email').value.trim();
  const phone = $('#phone').value.trim().replace(/\s+/g, '');
  if (!EMAIL.test(email)) { setError('contact.email', M.emailErr); ok = false; }
  if (!PHONE.test(phone)) { setError('contact.phone', M.phoneErr); ok = false; }
  if (!ok) return null;
  return {
    nationality, destination, visaType: $('#visaType').value, travelDate,
    applicantCount: state.count, applicants, notes: $('#notes').value.trim(),
    contact: { email, phone }, website: $('#website').value,
  };
}

async function submit(e) {
  e.preventDefault();
  showNotice('formError', '');
  const payload = validate();
  if (!payload) return;
  const btn = $('#submitBtn');
  btn.disabled = true;
  btn.textContent = M.sending;
  try {
    const data = await apiPost('/api/visa/enquiry', payload);
    $('#visaRef').textContent = data.reference;
    setStep('done');
  } catch (err) {
    showNotice('formError', ERRORS[err.code] || ERRORS.database_error);
  } finally {
    btn.disabled = false;
    btn.textContent = M.send;
  }
}

function init() {
  $('#submitBtn').textContent = M.send;
  $('#travelDate').min = todayIso();
  $('#more').addEventListener('click', () => { state.count = Math.min(9, state.count + 1); renderApplicants(); });
  $('#fewer').addEventListener('click', () => { state.count = Math.max(1, state.count - 1); renderApplicants(); });
  $('#visaForm').addEventListener('submit', submit);
  renderApplicants();
  loadCountries().catch(() => showNotice('formError', M.countriesErr));
}

init();
