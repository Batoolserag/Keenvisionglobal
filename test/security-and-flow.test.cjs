const assert = require('node:assert/strict');
const test = require('node:test');

const { createBooking } = require('../lib/flights');
const accountHandler = require('../api/account');
const customers = require('../lib/customers');
const reviews = require('../lib/reviews');
const { persistentRateLimit } = require('../lib/rate-limit');
const adminAuth = require('../lib/admin-auth');
const adminReviewsHandler = require('../lib/handlers/admin-reviews');
const adminPackagesHandler = require('../lib/handlers/admin-packages');

function response(status, body = '') {
  return { ok: status >= 200 && status < 300, status, text: async () => body };
}

function mockResponse() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    setHeader(name, value) { this.headers[name] = value; },
  };
}

function withEnv(values, action) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  return Promise.resolve()
    .then(action)
    .finally(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });
}

test('live Duffel credentials are rejected before any supplier request', async () => {
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async () => { calls += 1; throw new Error('network should not be reached'); };
  try {
    await withEnv({ DUFFEL_API_KEY: 'unit-test-live-placeholder' }, async () => {
      await assert.rejects(createBooking({ offerId: 'offer_test_1234' }), { code: 'live_booking_disabled' });
    });
    assert.equal(calls, 0);
  } finally {
    global.fetch = originalFetch;
  }
});

test('customer password hashes match the exact scrypt format required by the draft constraint', () => {
  const hash = customers.hashPassword('unit-test-password-123');
  assert.match(hash, /^scrypt\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$/);
  assert.equal(customers.verifyPassword('unit-test-password-123', hash), true);
});

test('signup, login, and account lookup use the expected records and do not return password hashes', async () => {
  const originalFetch = global.fetch;
  const id = '00000000-0000-4000-8000-000000000003';
  const password = 'unit-test-password-123';
  const passwordHash = customers.hashPassword(password);
  let rows = [];
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const table = url.pathname.split('/').pop();
    if (table === 'rate_limit_events' && options.method === 'GET') return response(200, '[]');
    if (table === 'rate_limit_events' && options.method === 'POST') return response(201, '[]');
    if (table === 'customers' && options.method === 'GET') {
      const selected = url.searchParams.get('select');
      const out = selected === 'id' ? rows.map(({ id: customerId }) => ({ id: customerId })) : rows;
      return response(200, JSON.stringify(out));
    }
    if (table === 'customers' && options.method === 'POST') {
      const record = { ...JSON.parse(options.body), id };
      rows = [record];
      return response(201, JSON.stringify([record]));
    }
    if (table === 'bookings' && options.method === 'GET') {
      return response(200, JSON.stringify([{ reference: 'KVD-ABC234', status: 'confirmed', is_demo: true, total_amount: 10, currency: 'SAR', created_at: '2026-01-01T00:00:00Z', details: { packageId: 'test-package', title: 'Demo package', travelDate: '2027-01-01' } }]));
    }
    if (table === 'reviews' && options.method === 'GET') return response(200, '[]');
    throw new Error(`Unexpected mocked database request: ${table} ${options.method}`);
  };
  try {
    await withEnv({ CUSTOMER_SESSION_SECRET: 'unit-test-customer-session-secret-32-bytes-minimum', SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      const signup = mockResponse();
      await accountHandler({ method: 'POST', query: { action: 'signup' }, headers: { 'x-forwarded-for': '203.0.113.20' }, body: { name: 'Test User', email: 'TEST@example.com', password } }, signup);
      assert.equal(signup.statusCode, 201);
      assert.deepEqual(signup.body.customer, { name: 'Test User', email: 'test@example.com' });
      assert.equal(JSON.stringify(signup.body).includes('password_hash'), false);
      assert.match(signup.headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Lax/);

      const login = mockResponse();
      await accountHandler({ method: 'POST', query: { action: 'login' }, headers: { 'x-forwarded-for': '203.0.113.21' }, body: { email: 'test@example.com', password } }, login);
      assert.equal(login.statusCode, 200);

      const badLogin = mockResponse();
      await accountHandler({ method: 'POST', query: { action: 'login' }, headers: { 'x-forwarded-for': '203.0.113.22' }, body: { email: 'test@example.com', password: 'incorrect-password' } }, badLogin);
      assert.equal(badLogin.statusCode, 401);

      const me = mockResponse();
      await accountHandler({ method: 'GET', query: { action: 'me' }, headers: { cookie: login.headers['Set-Cookie'].split(';')[0] } }, me);
      assert.equal(me.statusCode, 200);
      assert.equal(me.body.signedIn, true);
      assert.equal(me.body.bookings.length, 1);
      assert.equal(JSON.stringify(me.body).includes('password_hash'), false);
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('review submissions are rate limited on the server', async () => {
  const originalFetch = global.fetch;
  const originalSecret = process.env.CUSTOMER_SESSION_SECRET;
  let reviewAttempts = 0;
  let reviewEvents = 0;
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const table = url.pathname.split('/').pop();
    if (table === 'rate_limit_events' && options.method === 'GET') {
      const isReview = url.searchParams.get('route') === 'eq.account-review';
      return response(200, JSON.stringify(isReview ? Array.from({ length: reviewEvents }, (_, i) => ({ id: i + 1 })) : []));
    }
    if (table === 'rate_limit_events' && options.method === 'POST') {
      if (JSON.parse(options.body).route === 'account-review') reviewEvents += 1;
      return response(201, '[]');
    }
    if (table === 'bookings' && options.method === 'GET') return response(200, '[]');
    throw new Error(`Unexpected mocked database request: ${table} ${options.method}`);
  };
  try {
    await withEnv({
      CUSTOMER_SESSION_SECRET: 'unit-test-customer-session-secret-32-bytes-minimum',
      SUPABASE_URL: 'https://supabase.invalid',
      SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder',
    }, async () => {
      const cookie = customers.sessionCookie({ id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com', name: 'Test User' }).split(';')[0];
      for (let i = 0; i < 5; i += 1) {
        const res = mockResponse();
        await accountHandler({
          method: 'POST', query: { action: 'review' },
          headers: { cookie, 'x-forwarded-for': '203.0.113.10' },
          body: { packageId: 'test-package', rating: 5, body: 'A valid review body.' },
        }, res);
        assert.equal(res.statusCode, 403); // no matching booking; request still counts toward the limit
      }
      const limited = mockResponse();
      await accountHandler({
        method: 'POST', query: { action: 'review' },
        headers: { cookie, 'x-forwarded-for': '203.0.113.10' },
        body: { packageId: 'test-package', rating: 5, body: 'A valid review body.' },
      }, limited);
      assert.equal(limited.statusCode, 429);
      assert.equal(limited.body.error, 'too_many_requests');
      reviewAttempts = reviewEvents;
    });
    assert.equal(reviewAttempts, 5);
  } finally {
    global.fetch = originalFetch;
    if (originalSecret === undefined) delete process.env.CUSTOMER_SESSION_SECRET;
    else process.env.CUSTOMER_SESSION_SECRET = originalSecret;
  }
});

test('persistent limiter insert, lookup, and expired-event deletion use the proposed table columns', async () => {
  const originalFetch = global.fetch;
  const originalRandom = Math.random;
  const methods = [];
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(url.pathname.endsWith('/rate_limit_events'), true);
    methods.push(options.method);
    if (options.method === 'GET') {
      assert.ok(url.searchParams.has('route'));
      assert.ok(url.searchParams.has('client'));
      assert.ok(url.searchParams.has('at'));
      return response(200, '[]');
    }
    if (options.method === 'POST') {
      assert.deepEqual(Object.keys(JSON.parse(options.body)).sort(), ['client', 'route']);
      return response(201, '[]');
    }
    if (options.method === 'DELETE') {
      assert.match(url.searchParams.get('at'), /^lt\./);
      return response(200, '[]');
    }
    throw new Error(`Unexpected limiter method: ${options.method}`);
  };
  Math.random = () => 0;
  try {
    await withEnv({ ADMIN_SESSION_SECRET: 'unit-test-admin-session-secret-32-bytes-minimum', SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      assert.equal(await persistentRateLimit({ ip: '203.0.113.40', route: 'account-review', max: 5, windowMs: 60_000 }), true);
    });
    assert.deepEqual(methods, ['GET', 'POST', 'DELETE']);
  } finally {
    global.fetch = originalFetch;
    Math.random = originalRandom;
  }
});

test('limiter does not write an unkeyed client identifier when no session secret is configured', async () => {
  const originalFetch = global.fetch;
  const oldAdminSecret = process.env.ADMIN_SESSION_SECRET;
  const oldCustomerSecret = process.env.CUSTOMER_SESSION_SECRET;
  let calls = 0;
  global.fetch = async () => { calls += 1; throw new Error('database must not be called without a key'); };
  delete process.env.ADMIN_SESSION_SECRET;
  delete process.env.CUSTOMER_SESSION_SECRET;
  try {
    await withEnv({ SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      assert.equal(await persistentRateLimit({ ip: '203.0.113.41', route: 'test-no-key', max: 2, windowMs: 60_000 }), true);
    });
    assert.equal(calls, 0);
  } finally {
    global.fetch = originalFetch;
    if (oldAdminSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = oldAdminSecret;
    if (oldCustomerSecret === undefined) delete process.env.CUSTOMER_SESSION_SECRET;
    else process.env.CUSTOMER_SESSION_SECRET = oldCustomerSecret;
  }
});

test('review eligibility lookup only accepts confirmed non-demo package bookings', async () => {
  const originalFetch = global.fetch;
  let requestUrl;
  global.fetch = async (input) => {
    requestUrl = new URL(input);
    return response(200, '[]');
  };
  try {
    await withEnv({ SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      assert.equal(await reviews.bookingFor('test@example.com', 'test-package'), null);
    });
    assert.equal(requestUrl.searchParams.get('is_demo'), 'eq.false');
    assert.equal(requestUrl.searchParams.get('status'), 'in.(confirmed,completed)');
    assert.equal(requestUrl.searchParams.get('kind'), 'eq.package');
  } finally {
    global.fetch = originalFetch;
  }
});

test('review insert, duplicate handling, and database eligibility rejection preserve API responses', async () => {
  const originalFetch = global.fetch;
  let stored = [];
  let rejectByTrigger = false;
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const table = url.pathname.split('/').pop();
    if (table === 'rate_limit_events' && options.method === 'GET') return response(200, '[]');
    if (table === 'rate_limit_events' && options.method === 'POST') return response(201, '[]');
    if (table === 'bookings' && options.method === 'GET') return response(200, JSON.stringify([{ reference: 'KVD-ABC234' }]));
    if (table === 'reviews' && options.method === 'GET') return response(200, JSON.stringify(stored));
    if (table === 'reviews' && options.method === 'POST') {
      if (rejectByTrigger) return response(409, JSON.stringify({ code: '23514' }));
      const review = { ...JSON.parse(options.body), id: '00000000-0000-4000-8000-000000000004' };
      stored = [review];
      return response(201, JSON.stringify([review]));
    }
    throw new Error(`Unexpected mocked database request: ${table} ${options.method}`);
  };
  try {
    await withEnv({ CUSTOMER_SESSION_SECRET: 'unit-test-customer-session-secret-32-bytes-minimum', SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      const cookie = customers.sessionCookie({ id: '00000000-0000-4000-8000-000000000005', email: 'test@example.com', name: 'Test User' }).split(';')[0];
      const request = { method: 'POST', query: { action: 'review' }, headers: { cookie, 'x-forwarded-for': '203.0.113.30' }, body: { packageId: 'test-package', rating: 5, body: 'A valid review body.' } };
      const created = mockResponse();
      await accountHandler(request, created);
      assert.equal(created.statusCode, 201);
      assert.equal(created.body.status, 'pending');

      const duplicate = mockResponse();
      await accountHandler(request, duplicate);
      assert.equal(duplicate.statusCode, 409);
      assert.equal(duplicate.body.error, 'already_reviewed');

      stored = [];
      rejectByTrigger = true;
      const ineligible = mockResponse();
      await accountHandler(request, ineligible);
      assert.equal(ineligible.statusCode, 403);
      assert.equal(ineligible.body.error, 'booking_required');
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('admin review moderation rejects anonymous requests and permits an authenticated status update', async () => {
  const originalFetch = global.fetch;
  let writes = 0;
  global.fetch = async (input, options = {}) => {
    writes += 1;
    const url = new URL(input);
    assert.equal(url.pathname.endsWith('/reviews'), true);
    assert.equal(options.method, 'PATCH');
    assert.equal(JSON.parse(options.body).status, 'approved');
    return response(200, JSON.stringify([{ id: '00000000-0000-4000-8000-000000000006', status: 'approved' }]));
  };
  try {
    await withEnv({ ADMIN_PASSWORD: 'unit-test-admin-password-long', ADMIN_SESSION_SECRET: 'unit-test-admin-session-secret-32-bytes-minimum', SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      const anonymous = mockResponse();
      await adminReviewsHandler({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { id: '00000000-0000-4000-8000-000000000006', status: 'approved' } }, anonymous);
      assert.equal(anonymous.statusCode, 401);
      assert.equal(writes, 0);

      const token = adminAuth.createSession('unit-test-admin-password-long');
      const cookie = adminAuth.sessionCookie(token).split(';')[0];
      const authorized = mockResponse();
      await adminReviewsHandler({ method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: { id: '00000000-0000-4000-8000-000000000006', status: 'approved' } }, authorized);
      assert.equal(authorized.statusCode, 200);
      assert.equal(authorized.body.review.status, 'approved');
      assert.equal(writes, 1);
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('package deletion reports a review foreign-key conflict without deleting its reviews', async () => {
  const originalFetch = global.fetch;
  global.fetch = async (_input, options = {}) => {
    assert.equal(options.method, 'DELETE');
    return response(409, JSON.stringify({ code: '23503' }));
  };
  try {
    await withEnv({ ADMIN_PASSWORD: 'unit-test-admin-password-long', ADMIN_SESSION_SECRET: 'unit-test-admin-session-secret-32-bytes-minimum', SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder' }, async () => {
      const token = adminAuth.createSession('unit-test-admin-password-long');
      const cookie = adminAuth.sessionCookie(token).split(';')[0];
      const res = mockResponse();
      await adminPackagesHandler({ method: 'DELETE', query: { id: 'test-package' }, headers: { cookie } }, res);
      assert.equal(res.statusCode, 409);
      assert.equal(res.body.error, 'package_has_reviews');
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('a database uniqueness conflict on signup maps to the existing email_taken API contract', async () => {
  const originalFetch = global.fetch;
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const table = url.pathname.split('/').pop();
    if (table === 'rate_limit_events' && options.method === 'GET') return response(200, '[]');
    if (table === 'rate_limit_events' && options.method === 'POST') return response(201, '[]');
    if (table === 'customers' && options.method === 'GET') return response(200, '[]');
    if (table === 'customers' && options.method === 'POST') return response(409, JSON.stringify({ code: '23505' }));
    if (table === 'bookings' && options.method === 'GET') return response(200, JSON.stringify([{ reference: 'KVD-ABC234' }]));
    if (table === 'reviews' && options.method === 'GET') return response(200, '[]');
    if (table === 'reviews' && options.method === 'POST') return response(409, JSON.stringify({ code: '23505' }));
    throw new Error(`Unexpected mocked database request: ${table} ${options.method}`);
  };
  try {
    await withEnv({
      CUSTOMER_SESSION_SECRET: 'unit-test-customer-session-secret-32-bytes-minimum',
      ADMIN_SESSION_SECRET: 'unit-test-admin-session-secret-32-bytes-minimum',
      SUPABASE_URL: 'https://supabase.invalid',
      SUPABASE_SERVICE_ROLE_KEY: 'unit-test-placeholder',
    }, async () => {
      const res = mockResponse();
      await accountHandler({
        method: 'POST', query: { action: 'signup' },
        headers: { 'x-forwarded-for': '203.0.113.11' },
        body: { name: 'Test User', email: 'test@example.com', password: 'correct-horse-battery' },
      }, res);
      assert.equal(res.statusCode, 409);
      assert.equal(res.body.error, 'email_taken');

      const cookie = customers.sessionCookie({ id: '00000000-0000-4000-8000-000000000002', email: 'test@example.com', name: 'Test User' }).split(';')[0];
      const reviewRes = mockResponse();
      await accountHandler({
        method: 'POST', query: { action: 'review' },
        headers: { cookie, 'x-forwarded-for': '203.0.113.12' },
        body: { packageId: 'test-package', rating: 5, body: 'A valid review body.' },
      }, reviewRes);
      assert.equal(reviewRes.statusCode, 409);
      assert.equal(reviewRes.body.error, 'already_reviewed');
    });
  } finally {
    global.fetch = originalFetch;
  }
});
