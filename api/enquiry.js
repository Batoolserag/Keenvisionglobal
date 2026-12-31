// Vercel serverless function: POST /api/enquiry
// Saves the enquiry to Supabase and emails the team via Resend.
// Secrets live in Vercel environment variables, never in the page.

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PER_WINDOW = 5;         // per IP, best effort (resets on cold start)
const hits = new Map();
const { clientIp } = require('../lib/http');

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

function supabaseAuthHeaders(key) {
  // Legacy keys are JWTs (start with "eyJ") and need a Bearer header.
  // New "sb_secret_" keys only go in the apikey header.
  return key.startsWith('eyJ')
    ? { apikey: key, Authorization: `Bearer ${key}` }
    : { apikey: key };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const ip = clientIp(req);
  if (rateLimited(ip)) return res.status(429).json({ error: 'too_many_requests' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body || {};

  // Honeypot: real visitors never fill the hidden "website" field.
  if (body.website) return res.status(200).json({ ok: true });

  const name = clean(body.name, 120);
  const contact = clean(body.contact, 160);
  const message = clean(body.message, 2000);
  const language = body.lang === 'ar' ? 'ar' : 'en';
  if (!name || !contact) return res.status(400).json({ error: 'missing_fields' });

  const {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    RESEND_API_KEY,
    ENQUIRY_TO_EMAIL,
    ENQUIRY_FROM_EMAIL,
  } = process.env;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing Supabase environment variables');
    return res.status(500).json({ error: 'not_configured' });
  }

  // 1. Save the enquiry. If this fails, tell the visitor so they don't assume it was sent.
  try {
    const db = await fetch(`${SUPABASE_URL}/rest/v1/enquiries`, {
      method: 'POST',
      headers: {
        ...supabaseAuthHeaders(SUPABASE_SERVICE_ROLE_KEY),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        name,
        contact,
        message,
        language,
        source: clean(req.headers.referer || '', 300) || null,
      }),
    });
    if (!db.ok) throw new Error(`supabase ${db.status}`);
  } catch (err) {
    console.error('Saving enquiry failed:', err);
    return res.status(500).json({ error: 'save_failed' });
  }

  // 2. Email the team. Best effort: the enquiry is already saved, so a mail failure is only logged.
  if (RESEND_API_KEY && ENQUIRY_TO_EMAIL) {
    const looksLikeEmail = /^\S+@\S+\.\S+$/.test(contact);
    try {
      const mail = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: ENQUIRY_FROM_EMAIL || 'KeenVision Global <onboarding@resend.dev>',
          to: [ENQUIRY_TO_EMAIL],
          ...(looksLikeEmail ? { reply_to: contact } : {}),
          subject: `New enquiry from ${name} (${language === 'ar' ? 'Arabic' : 'English'} site)`,
          text: `Name: ${name}\nContact: ${contact}\nLanguage: ${language}\n\nMessage:\n${message || '(none)'}\n`,
        }),
      });
      if (!mail.ok) console.error('Resend failed:', mail.status, await mail.text());
    } catch (err) {
      console.error('Email alert failed:', err);
    }
  }

  return res.status(200).json({ ok: true });
};
