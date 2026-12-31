/**
 * Sito pubblico: per dominio/sottodominio e, sempre, su /s/<slug>.
 * Include immagini pubbliche e invio del modulo contatti.
 * Legge solo gli snapshot pubblicati.
 */

const crypto = require('crypto');
const express = require('express');
const { createWebsitesRepository } = require('../repositories/websites.repository');
const { createDomainsRepository } = require('../repositories/domains.repository');
const { createFormsRepository } = require('../repositories/forms.repository');
const { createPublishingService } = require('../services/publishing.service');
const { createMediaService } = require('../services/media.service');
const { sitemapXml } = require('../services/domains.service');
const { rateLimit } = require('../utils/rate-limit');
const { getAppUrl } = require('../config/env');

const PLATFORM_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

function isPlatformHost(host) {
  return !host || PLATFORM_HOSTS.has(host) || host.endsWith('.railway.app') ||
    /^(www\.)?gestionesemplificata\.com$/.test(host);
}

function notFound(res) {
  res.set('X-Robots-Tag', 'noindex');
  return res.status(404).type('html').send(
    '<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pagina non trovata</title><body style="font-family:system-ui;text-align:center;padding:4rem 1rem"><h1>Pagina non trovata</h1><p>L’indirizzo richiesto non esiste o non è pubblicato.</p></body></html>'
  );
}

function createPublicRenderer(db) {
  const websites = createWebsitesRepository(db);
  const domains = createDomainsRepository(db);
  const forms = createFormsRepository(db);
  const publishing = createPublishingService(db, websites);
  const media = createMediaService(db);
  const rootDomain = () => (process.env.SITES_ROOT_DOMAIN || 'sites.gestionesemplificata.com').toLowerCase();

  const router = express.Router();

  const isLive = (website) => website && !website.deleted_at && website.status === 'published';

  router.get('/media/:mediaId', (req, res) => {
    const row = media.repo.findById(req.params.mediaId);
    if (!row) return res.status(404).end();
    const user = req.session && req.session.user;
    const owner = user && user.id === row.tenant_id;
    // Il visitatore vede solo immagini presenti nel sito pubblicato.
    const published = !owner && publishing.isMediaPublished(row.tenant_id, row.id);
    if (!owner && !published) return res.status(404).end();
    try {
      const file = media.filePath(row.tenant_id, row.id);
      res.setHeader('Content-Type', row.mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', published ? 'public, max-age=86400' : 'private, max-age=300');
      return res.sendFile(file.dest);
    } catch (_) {
      return res.status(404).end();
    }
  });

  const formLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: 'Hai inviato troppi messaggi. Riprova tra qualche minuto.' });
  router.post('/forms/:websiteId', formLimit, (req, res) => {
    const website = websites.findById(req.params.websiteId);
    if (!isLive(website)) return res.status(404).json({ error: 'Modulo non disponibile' });
    const body = req.body || {};
    const clean = (v, max) => String(v || '').trim().slice(0, max);
    if (body.company_url) return res.json({ success: true }); // honeypot anti-spam
    const payload = {
      name: clean(body.name, 120),
      email: clean(body.email, 160),
      phone: clean(body.phone, 40),
      message: clean(body.message, 3000)
    };
    if (!payload.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) || !payload.message) {
      return res.status(400).json({ error: 'Compila nome, email valida e messaggio.' });
    }
    if (body.consent !== 'yes') return res.status(400).json({ error: 'Serve il consenso al trattamento dei dati.' });
    const ipHash = crypto.createHash('sha256').update(String(req.ip || '')).digest('hex').slice(0, 16);
    forms.addSubmission(website, payload, ipHash);
    return res.status(201).json({ success: true });
  });

  function serveSite(req, res, website, { basePath, pagePath, baseUrl }) {
    if (!isLive(website)) return notFound(res);
    if (pagePath === '/sitemap.xml') {
      return res.type('application/xml').send(sitemapXml(website, publishing.publishedPages(website), baseUrl));
    }
    if (pagePath === '/robots.txt') {
      return res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
    }
    const html = publishing.renderPublished(website, pagePath, { basePath, baseUrl });
    if (!html) return notFound(res);
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  }

  router.get(['/s/:slug', '/s/:slug/*'], (req, res) => {
    const website = websites.findBySlug(req.params.slug);
    const rest = req.params[0] ? `/${req.params[0].replace(/\/+$/, '')}` : '/';
    const basePath = `/s/${req.params.slug}`;
    serveSite(req, res, website, {
      basePath,
      pagePath: rest,
      baseUrl: isPlatformHost(String(req.hostname || '').toLowerCase()) ? `${getAppUrl()}${basePath}` : `https://${req.hostname}${basePath}`
    });
  });

  router.use((req, res, next) => {
    const host = String(req.hostname || req.headers.host || '').split(':')[0].toLowerCase();
    if (isPlatformHost(host)) return next();

    let website = null;
    const domain = domains.findByHost(host);
    if (domain && (domain.status === 'verified' || domain.type === 'subdomain')) {
      website = websites.findById(domain.website_id);
    }
    const root = rootDomain();
    if (!website && host.endsWith(`.${root}`)) {
      website = websites.findBySlug(host.slice(0, -(root.length + 1)));
    }
    if (!website || website.deleted_at) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).end();
    return serveSite(req, res, website, { basePath: '', pagePath: req.path || '/', baseUrl: `https://${host}` });
  });

  return router;
}

module.exports = { createPublicRenderer };
