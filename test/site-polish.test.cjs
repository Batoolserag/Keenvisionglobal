const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('demo hotel inventory contains no customer ratings, review counts, or star scores', () => {
  const inventory = JSON.parse(read('data/hotels.demo.json'));
  for (const hotel of inventory.hotels) {
    assert.equal(Object.hasOwn(hotel, 'rating'), false);
    assert.equal(Object.hasOwn(hotel, 'rating_count'), false);
    assert.equal(Object.hasOwn(hotel, 'stars'), false);
  }
  const hotelsUi = read('assets/js/hotels.js');
  assert.doesNotMatch(hotelsUi, /rating_count|Rated \$\{/);
});

test('date popups keep month navigation open after redrawing their buttons', () => {
  assert.match(read('index.html'), /#pop'\)\.addEventListener\('click', \(e\) => \{\s*\/\/ Popup actions redraw their own contents[\s\S]*?e\.stopPropagation\(\);/);
  assert.match(read('assets/js/packages.js'), /#travelCalendar'\)\.addEventListener\('click', \(e\) => \{[\s\S]*?e\.stopPropagation\(\);\s*onCalendarClick\(e\);/);
});

test('homepage suggestions are not clipped by the hero and holiday links remain on browse', () => {
  assert.match(read('assets/css/site-redesign.css'), /\.hero \{ position: relative; isolation: isolate; overflow: visible;/);
  assert.match(read('index.html'), /\.done\{margin-top:\.6rem;width:100%;background:var\(--plum\)/);
  assert.match(read('assets/js/packages.js'), /does not skip the browse step/);
  assert.doesNotMatch(read('assets/js/packages.js'), /if \(found\) openDetail\(found\.id\)/);
});

test('Arabic homepage searches remain on the Arabic packages and comparison routes', () => {
  const page = read('ar/index.html');
  assert.match(page, /location\.href = `\/ar\/packages\/\?\$\{q\}`/);
  assert.equal((page.match(/location\.href = `\/ar\/compare\/\?\$\{q\}`/g) || []).length, 2);
  assert.doesNotMatch(page, /location\.href = `\/compare\/\?\$\{q\}`/);
});

test('Arabic comparison page declares RTL and its script localizes the dynamic result content', () => {
  const page = read('ar/compare/index.html');
  const script = read('assets/js/compare.js');
  assert.match(page, /<html lang="ar" dir="rtl">/);
  assert.match(page, /assets\/js\/compare\.js/);
  assert.match(script, /document\.documentElement\.lang === 'ar'/);
  assert.match(script, /flightTitle: 'مقارنة أسعار الطيران'/);
  assert.match(script, /hotelTitle: 'مقارنة أسعار الفنادق'/);
  assert.match(page, /id="langLink"/);
  assert.match(read('compare/index.html'), /id="langLink"/);
  assert.match(script, /langLink\.href = `\$\{IS_AR \? '\/compare\/' : '\/ar\/compare\/'\}\$\{window\.location\.search\}`/);
});

test('Arabic legal pages retain a single top-level heading', () => {
  for (const file of ['ar/privacy/index.html', 'ar/terms/index.html']) {
    const html = read(file);
    assert.match(html, /<html lang="ar" dir="rtl">/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, file);
  }
});

test('local HTML links resolve to files or known API/static endpoints', () => {
  const root = path.join(__dirname, '..');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(full);
    }
  };
  walk(root);
  const misses = [];
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    for (const match of html.matchAll(/\bhref=["'](\/[^"']*)["']/g)) {
      const route = match[1].split(/[?#]/, 1)[0];
      if (route.startsWith('/api/') || route.startsWith('/assets/') || route.startsWith('/data/')) continue;
      const base = path.join(root, route.replace(/^\/+/, ''));
      const candidates = route.endsWith('/')
        ? [path.join(base, 'index.html')]
        : [base, `${base}.html`, path.join(base, 'index.html')];
      if (!candidates.some((candidate) => fs.existsSync(candidate))) {
        misses.push(`${path.relative(root, file)} -> ${route}`);
      }
    }
  }
  assert.deepEqual(misses, []);
});

test('inline scripts in customer-facing HTML parse successfully', () => {
  const root = path.join(__dirname, '..');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(full);
    }
  };
  walk(root);
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const attrs = match[1];
      const body = match[2].trim();
      if (!body || /\bsrc=/i.test(attrs) || /application\/ld\+json/i.test(attrs)) continue;
      assert.doesNotThrow(() => new Function(body), path.relative(root, file));
    }
  }
});
