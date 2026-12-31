const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('English and Arabic customer pages load the shared redesign stylesheet', () => {
  const pages = [
    'index.html', 'ar/index.html', 'help/index.html', 'ar/help/index.html',
    'privacy/index.html', 'ar/privacy/index.html', 'terms/index.html', 'ar/terms/index.html',
    'packages/index.html', 'ar/packages/index.html', 'flights/index.html', 'hotels/index.html',
    'compare/index.html', 'ar/compare/index.html', 'account/index.html', 'ar/account/index.html',
    'bookings/index.html', 'ar/bookings/index.html', 'visas/index.html', 'ar/visas/index.html',
  ];
  for (const page of pages) assert.match(read(page), /assets\/css\/site-redesign\.css/);
});

test('homepage keeps search IDs and has no empty hero or missing local image request', () => {
  for (const page of ['index.html', 'ar/index.html']) {
    const html = read(page);
    assert.match(html, /class="search" id="search"/);
    assert.match(html, /id="from"/);
    assert.match(html, /id="to"/);
    assert.doesNotMatch(html, /hero-media|HERO PHOTO|\/assets\/img\//);
    assert.doesNotMatch(html, /flagcdn\.com|curFlag/);
    assert.match(html, /class="wrap hero-layout"/);
  }
});

test('Arabic help centre uses RTL categories with matching in-page navigation targets', () => {
  const html = read('ar/help/index.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  for (const id of ['search-booking', 'prices-changes', 'visa-support']) {
    assert.match(html, new RegExp(`href="#${id}"`));
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /\u0643\u064a\u0646/);
});

test('shared redesign provides small-screen layouts and reduced-motion support', () => {
  const css = read('assets/css/site-redesign.css');
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /\.faq-layout/);
  assert.match(css, /\.package-page/);
  assert.match(css, /\.journey-page/);
});

test('holiday booking UI uses the shared custom date control and marks progress in both locales', () => {
  const script = read('assets/js/packages.js');
  for (const page of ['packages/index.html', 'ar/packages/index.html']) {
    const html = read(page);
    assert.match(html, /id="travelDateButton"/);
    assert.match(html, /id="travelCalendar"/);
    assert.doesNotMatch(html, /id="travelDate" type="date"/);
    assert.doesNotMatch(html, /id="fStars"/);
    assert.match(html, /data-step-label="confirm"/);
  }
  assert.match(script, /aria-current', 'step'/);
  assert.match(script, /data-error-for="passengers\.\$\{i\}\.gender"/);
  assert.match(script, /selected disabled>\$\{M\.chooseGender\}/);
  assert.doesNotMatch(script, /ratingText|starText|hotel_stars/);
  assert.match(read('ar/packages/index.html'), /href="\/ar\/packages\/\?category=tour"/);
  assert.match(read('assets/css/site-redesign.css'), /\.package-page \.steps span\.is-active/);
});

test('homepage search stays contained and its single destination field is full width and left aligned', () => {
  const css = read('assets/css/site-redesign.css');
  assert.match(css, /\.search \.tabs \{ display: flex; justify-content: center/);
  assert.match(css, /#rowPlaces:has\(#fFrom\[hidden\]\) #fTo \{ grid-column: 1 \/ -1; \}/);
  assert.match(css, /\.search \.fld \{ min-height: 76px; align-content: center; text-align: start;/);
});

test('homepage keeps a two-column laptop hero with a half-width background photo hook and centered stacked layout below', () => {
  const css = read('assets/css/site-redesign.css');
  for (const page of ['index.html', 'ar/index.html']) assert.match(read(page), /class="wrap hero-layout"/);
  assert.match(css, /\.hero-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(460px, \.96fr\)/);
  assert.match(css, /@media \(max-width: 1100px\) \{\s*\.hero-layout \{ grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /--hero-photo: none/);
  assert.match(css, /\.hero::before .*width: 50%; background: var\(--hero-photo\).*opacity: \.42/);
  assert.match(css, /\.search \.tabs \{ display: flex; justify-content: center; flex-wrap: wrap; overflow: visible/);
});

test('holiday calendar uses the homepage grid styling and customer package results never use samples', () => {
  const css = read('assets/css/site-redesign.css');
  const script = read('assets/js/packages.js');
  const packageApi = read('lib/packages.js');
  assert.match(css, /\.package-page \.date-pop \.cal \{ display: grid; grid-template-columns: repeat\(7, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.package-page \.date-pop \.day\.sel \{ background: var\(--plum\)/);
  assert.match(script, /const canBook = !p\.is_sample/);
  assert.match(packageApi, /return \{ source: 'unavailable', packages: \[\] \}/);
  assert.match(packageApi, /is_illustrative=eq\.false/);
  assert.match(packageApi, /!String\(row\.id\)\.startsWith\('sample-'\)/);
  assert.match(packageApi, /String\(id\)\.startsWith\('sample-'\)/);
  assert.doesNotMatch(packageApi, /packages\.sample\.json/);
});
