// GET /api/packages                  -> list, with optional filters, each with its rating
// GET /api/packages?id=<packageId>   -> one package, with its rating and approved reviews
const { databaseError, allowMethod, sendError } = require('../http');
const P = require('../packages');
const R = require('../reviews');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethod(req, res, 'GET')) return;
  const q = req.query || {};
  const lang = q.lang === 'ar' ? 'ar' : 'en';

  if (q.id !== undefined) {
    try {
      const pkg = await P.getPackage(String(q.id));
      if (!pkg) return sendError(res, 404, 'package_not_found');
      const ratings = await R.ratingSummaries([pkg.id]).catch(() => new Map());
      const reviews = pkg.is_sample ? [] : await R.approvedReviews(pkg.id).catch(() => []);
      return res.status(200).json({
        source: pkg.is_sample ? 'sample' : 'database',
        package: { ...P.localize(pkg, lang), rating: ratings.get(pkg.id) || null },
        reviews,
      });
    } catch (err) {
      console.error('Package lookup failed:', err.code || err.message);
      return databaseError(res, err);
    }
  }

  const { errors, value } = P.parseFilters(q);
  if (errors.length) return sendError(res, 400, 'invalid_filters', { fields: errors });

  try {
    const out = await P.listPackages(value);
    const ids = out.packages.filter((p) => !p.is_sample).map((p) => p.id);
    const ratings = await R.ratingSummaries(ids).catch(() => new Map());
    return res.status(200).json({
      ...out,
      packages: out.packages.map((p) => ({ ...P.localize(p, lang), rating: ratings.get(p.id) || null })),
    });
  } catch (err) {
    console.error('Package list failed:', err.code || err.message);
    return databaseError(res, err);
  }
};
