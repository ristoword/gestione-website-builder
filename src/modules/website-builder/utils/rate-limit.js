/** Limite in memoria per indirizzo IP: sufficiente per un singolo processo. */
function rateLimit({ windowMs, max, message }) {
  const hits = new Map();
  return function rateLimitMw(req, res, next) {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    }
    const key = req.ip || 'unknown';
    let entry = hits.get(key);
    if (!entry || entry.reset < now) entry = { n: 0, reset: now + windowMs };
    entry.n += 1;
    hits.set(key, entry);
    if (entry.n > max) {
      return res.status(429).json({ success: false, error: message || 'Troppe richieste. Riprova più tardi.' });
    }
    next();
  };
}

module.exports = { rateLimit };
