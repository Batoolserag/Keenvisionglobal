// POST /api/visa/enquiry
const { databaseError, allowMethod, readJson, clientIp, withinRateLimit, sendError } = require('../http');
const { parseVisaEnquiry, saveVisaEnquiry } = require('../visas');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'POST')) return;
  if (!withinRateLimit(clientIp(req), 'visa-enquiry', 10, 10 * 60 * 1000)) {
    return sendError(res, 429, 'too_many_requests');
  }
  const body = readJson(req) || {};
  const { errors, value } = parseVisaEnquiry(body);
  if (errors.length) return sendError(res, 400, 'invalid_enquiry', { fields: errors });
  if (body.website) return res.status(200).json({ ok: true }); // honeypot: bots fill hidden fields
  try {
    const reference = await saveVisaEnquiry(value);
    return res.status(201).json({
      reference,
      status: 'new',
      message: 'Your visa enquiry has been received. An adviser will confirm the requirements for your nationality and destination. This does not submit an application.',
    });
  } catch (err) {
    console.error('Visa enquiry save failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
