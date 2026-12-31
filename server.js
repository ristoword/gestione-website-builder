/**
 * Runtime satellite Website Builder.
 * Avvio standalone (account locale) oppure SSO da Gestione Semplificata.
 */

require('dotenv').config();
process.env.WEBSITE_BUILDER_ENABLED = process.env.WEBSITE_BUILDER_ENABLED || 'true';

const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');

const { mount, getAppUrl } = require('./src/modules/website-builder');
const { requireCustomerAuth } = require('./src/middlewares/auth.middleware');
const { getDb } = require('./src/modules/website-builder/db/sqlite');
const { createLocalUsers } = require('./src/auth/local-users');
const { verifyLaunch } = require('./src/auth/sso');
const { SqliteSessionStore } = require('./src/auth/sqlite-session-store');
const { rateLimit } = require('./src/modules/website-builder/utils/rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = require('./src/utils/env').isProduction();
const PUBLIC_DIR = path.join(__dirname, 'public');
const GS_BASE = (process.env.GESTIONE_SEMPLIFICATA_BASE_URL || '').replace(/\/$/, '');

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: false }));

let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  if (isProduction) {
    console.warn('[website-builder] SESSION_SECRET mancante: uso un segreto casuale, i login decadono a ogni riavvio.');
    sessionSecret = require('crypto').randomBytes(32).toString('hex');
  } else {
    sessionSecret = 'dev-website-builder-non-usare-in-produzione';
  }
}
let sessionStore;
try {
  sessionStore = new SqliteSessionStore(getDb());
} catch (err) {
  console.error('[website-builder] sessioni in memoria:', err && err.message);
}
app.use(
  session({
    name: 'wb.sid',
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: 14 * 24 * 60 * 60 * 1000
    }
  })
);

if (process.env.WEBSITE_BUILDER_DEV_TENANT_ID && !isProduction) {
  app.use((req, _res, next) => {
    if (!req.session.user) {
      req.session.user = {
        id: process.env.WEBSITE_BUILDER_DEV_TENANT_ID,
        email: process.env.WEBSITE_BUILDER_DEV_EMAIL || 'dev@local.test',
        type: 'customer',
        role: 'customer',
        products: String(process.env.WEBSITE_BUILDER_DEV_PRODUCTS || 'sitoweb_pro')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      };
    }
    next();
  });
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'gestione-website-builder' });
});

let mountError = null;
try {
  mount(app);
} catch (err) {
  mountError = err;
  console.error('[website-builder] mount fallito:', err && err.stack ? err.stack : err);
  app.get('/api/website-builder/health', (_req, res) => {
    res.status(503).json({ ok: false, error: String(err && err.message || err) });
  });
}

const db = (() => {
  try {
    return getDb();
  } catch (err) {
    console.error('[website-builder] sqlite:', err && err.message);
    return null;
  }
})();
const localUsers = db ? createLocalUsers(db) : null;

app.use(express.static(PUBLIC_DIR, { index: false, maxAge: isProduction ? '1h' : 0 }));

app.get('/api/public-config', (_req, res) => {
  res.json({
    appUrl: getAppUrl(),
    standalone: true,
    gsBaseUrl: GS_BASE || null,
    gsLoginUrl: GS_BASE ? `${GS_BASE}/login?redirect=%2Fwebsite` : null
  });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session || !req.session.user) return res.status(401).json({ user: null });
  res.json({ user: req.session.user });
});

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Troppi tentativi. Riprova tra qualche minuto.' });

/** Nuovo identificativo di sessione al login (anti session fixation). */
function signIn(req, res, user, status) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ success: false, error: 'Errore di sessione' });
    req.session.user = user;
    res.status(status).json({ success: true, user });
  });
}

app.post('/api/auth/register', authLimit, (req, res) => {
  if (!localUsers) return res.status(503).json({ success: false, error: 'Database non disponibile' });
  try {
    const user = localUsers.create({
      email: req.body && req.body.email,
      password: req.body && req.body.password,
      name: req.body && req.body.name
    });
    signIn(req, res, user, 201);
  } catch (err) {
    res.status(err.status || 500).json({ success: false, error: err.message || 'Errore' });
  }
});

app.post('/api/auth/login', authLimit, (req, res) => {
  if (!localUsers) return res.status(503).json({ success: false, error: 'Database non disponibile' });
  const user = localUsers.authenticate(req.body && req.body.email, req.body && req.body.password);
  if (!user) return res.status(401).json({ success: false, error: 'Email o password non corretti' });
  signIn(req, res, user, 200);
});

app.get('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/website');
  });
});
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get('/auth/gs', (req, res) => {
  const user = verifyLaunch(req.query.p, req.query.s);
  if (!user) return res.redirect('/login?redirect=%2Fwebsite');
  req.session.user = {
    id: user.id,
    email: user.email,
    type: user.type || 'customer',
    role: user.role || 'customer',
    products: Array.isArray(user.products) && user.products.length ? user.products : ['sitoweb_pro']
  };
  const next = String(req.query.next || '/website');
  const safe = next.charAt(0) === '/' && next.charAt(1) !== '/' ? next : '/website';
  res.redirect(safe);
});

function sendPublic(file) {
  return (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.sendFile(path.join(PUBLIC_DIR, file));
  };
}

app.get('/', (_req, res) => res.redirect('/website'));
app.get('/website', sendPublic('website.html'));
app.get('/login', sendPublic('login.html'));
app.get('/register', sendPublic('register.html'));

const BUILDER_DIST = path.join(__dirname, 'website-builder-ui', 'dist');
app.use('/builder/assets', express.static(path.join(BUILDER_DIST, 'assets'), { maxAge: '1y' }));
function sendBuilder(_req, res) {
  res.set('Cache-Control', 'no-store');
  const index = path.join(BUILDER_DIST, 'index.html');
  if (!fs.existsSync(index)) {
    return res.status(503).type('text/plain').send('Editor non compilato. Esegui: npm run build:ui');
  }
  res.sendFile(index);
}
app.get('/builder', requireCustomerAuth, sendBuilder);
app.get('/builder/*', requireCustomerAuth, sendBuilder);

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Gestione Website Builder http://0.0.0.0:${PORT}/website`);
  console.log(`Editor  http://0.0.0.0:${PORT}/builder`);
  console.log(`Health  http://0.0.0.0:${PORT}/health`);
  console.log(`API     http://0.0.0.0:${PORT}/api/website-builder/health`);
  console.log(`Standalone: sì (account locale). SSO GS: ${GS_BASE || 'non configurato'}`);
  if (mountError) console.error('[website-builder] avviato con mount parziale');
});
server.on('error', (err) => {
  console.error('[website-builder] listen error:', err);
  process.exit(1);
});
