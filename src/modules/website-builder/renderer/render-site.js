/**
 * Canonical JSON → HTML renderer used by the public site and the editor preview.
 * Props are always escaped. No innerHTML of user strings.
 */

const { escapeHtml, t, safeHref, safeEmbed, visibilityClass } = require('./html-escape');
const { siteCss, fontLink, themeTokens, color, length, font, fontStack } = require('./styles');
const { runtimeScript } = require('./client-script');

const MEDIA_ID_RE = /^med_[a-z0-9]+$/i;
const arr = (v) => (Array.isArray(v) ? v : []);

function createContext(opts) {
  const { website, page, sections, locale, interactive } = opts;
  const settings = (website && website.settings) || {};
  const pages = arr(opts.pages);
  const basePath = opts.basePath || '';
  const anchors = new Set();
  for (const s of arr(sections)) anchors.add((s.settings && s.settings.anchorId) || s.type);

  const ctx = {
    website: website || {},
    settings,
    page: page || {},
    pages,
    basePath,
    locale,
    interactive,
    navigation: arr(opts.navigation),
    text: (v) => String(t(v, locale)),
    esc: (v) => escapeHtml(t(v, locale)),
    mediaUrl: (id) => (MEDIA_ID_RE.test(String(id || '')) ? `/media/${id}` : ''),
    href(raw) {
      const h = safeHref(raw);
      // Un'ancora assente nella pagina corrente punta alla stessa ancora della Home.
      if (h.length > 1 && h[0] === '#' && !anchors.has(h.slice(1)) && !ctx.page.is_home) return `${basePath}/${h}`;
      if (h[0] === '/' && h[1] !== '/') return basePath + h;
      return h;
    },
    /** Attributi per la modifica diretta nell'anteprima. */
    edit: (path, raw) => (interactive ? ` data-edit="${escapeHtml(path)}"${raw ? ' data-raw' : ''}` : ''),
    empty: (msg) => (interactive ? `<div class="wb-empty">${escapeHtml(msg)}</div>` : '')
  };
  return ctx;
}

/** Elemento di testo, omesso se vuoto (nell'editor resta solo se compilato). */
function el(ctx, tag, value, path, cls, raw) {
  const text = ctx.text(value);
  if (!text) return '';
  return `<${tag}${cls ? ` class="${cls}"` : ''}${ctx.edit(path, raw)}>${escapeHtml(text)}</${tag}>`;
}

const heading = (ctx, c) => el(ctx, 'h2', c.heading, 'heading');

function img(ctx, id, alt, cls) {
  const url = ctx.mediaUrl(id);
  return url ? `<img src="${url}" alt="${escapeHtml(alt || '')}" loading="lazy"${cls ? ` class="${cls}"` : ''}>` : '';
}

function button(ctx, cta, cls) {
  if (!cta) return '';
  const label = ctx.esc(cta.label);
  if (!label) return '';
  const href = ctx.href(cta.href);
  const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : '';
  return `<a class="wb-btn${cls ? ` ${cls}` : ''}" href="${escapeHtml(href)}"${ext}>${label}</a>`;
}

const actions = (...buttons) => {
  const html = buttons.join('');
  return html ? `<div class="wb-actions">${html}</div>` : '';
};

function grid(section, cards) {
  const cols = Number(section.layout && section.layout.columns) || 1;
  return `<div class="wb-grid${cols > 1 ? ` wb-cols-${Math.min(cols, 4)}` : ''}">${cards.join('')}</div>`;
}

function cardList(ctx, section, items, cardHtml, emptyMsg) {
  const c = section.content || {};
  return heading(ctx, c) + (items.length ? grid(section, items.map(cardHtml)) : ctx.empty(emptyMsg));
}

function navLinks(ctx) {
  const nav = ctx.navigation.find((n) => n.location === 'header');
  let items = arr(nav && nav.items);
  if (!items.length && ctx.pages.length > 1) {
    items = ctx.pages.map((p) => ({ label: p.title, href: p.is_home ? '/' : `/${p.slug}` }));
  }
  const current = ctx.basePath + (ctx.page.path || '/');
  return items
    .filter((i) => i.label)
    .map((i) => {
      const href = ctx.href(i.href);
      const active = href === current || (ctx.page.is_home && href === `${ctx.basePath}/`);
      return `<a href="${escapeHtml(href)}"${active ? ' aria-current="page"' : ''}>${escapeHtml(i.label)}</a>`;
    })
    .join('');
}

function hoursTable(ctx) {
  const rows = arr(ctx.settings.openingHours).filter((r) => r && (r.day || r.hours));
  if (!rows.length) return '';
  return `<table class="wb-hours"><tbody>${rows
    .map((r) => `<tr><td>${escapeHtml(r.day)}</td><td>${escapeHtml(r.hours)}</td></tr>`)
    .join('')}</tbody></table>`;
}

function socialLinks(ctx) {
  const socials = ctx.settings.socials || {};
  const names = { instagram: 'Instagram', facebook: 'Facebook', tripadvisor: 'Tripadvisor', google: 'Google', tiktok: 'TikTok', youtube: 'YouTube' };
  const links = Object.entries(names)
    .filter(([key]) => /^https?:\/\//i.test(socials[key] || ''))
    .map(([key, label]) => `<a href="${escapeHtml(socials[key])}" target="_blank" rel="noopener">${label}</a>`)
    .join('');
  return links ? `<div class="wb-socials">${links}</div>` : '';
}

const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

function contactBody(ctx, section) {
  const c = section.content || {};
  const phone = c.phone || ctx.settings.phone;
  const email = c.email || ctx.settings.email;
  const address = ctx.text(c.address) || ctx.settings.address || '';
  const info = [
    address && `<li>📍 <a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(address)}" target="_blank" rel="noopener">${escapeHtml(address)}</a></li>`,
    phone && `<li>📞 <a href="${escapeHtml(telHref(phone))}">${escapeHtml(phone)}</a></li>`,
    email && `<li>✉️ <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></li>`
  ].filter(Boolean).join('');
  const details = `${info ? `<ul class="wb-info">${info}</ul>` : ''}${hoursTable(ctx)}`;
  if (c.showForm === false) return `${heading(ctx, c)}<div class="wb-narrow">${details || ctx.empty('Inserisci i recapiti in Impostazioni o in questa sezione.')}</div>`;
  const action = `/forms/${escapeHtml(ctx.website.id || '')}`;
  const form = `<form class="wb-form" method="post" action="${action}">
<input name="name" placeholder="Nome e cognome" aria-label="Nome e cognome" required maxlength="120">
<input name="email" type="email" placeholder="Email" aria-label="Email" required maxlength="160">
<input name="phone" type="tel" placeholder="Telefono (facoltativo)" aria-label="Telefono" maxlength="40">
<textarea name="message" rows="4" placeholder="Il tuo messaggio" aria-label="Il tuo messaggio" required maxlength="3000"></textarea>
<input class="wb-hp" name="company_url" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="wb-consent"><input type="checkbox" name="consent" value="yes" required><span>Acconsento al trattamento dei dati per essere ricontattato.</span></label>
<button class="wb-btn" type="submit">Invia messaggio</button>
<p class="wb-form-msg" role="status"></p>
</form>`;
  return `${heading(ctx, c)}<div class="wb-split" style="align-items:start;margin-top:1.5rem"><div>${details || ctx.empty('Inserisci i recapiti in Impostazioni.')}</div>${form}</div>`;
}

const RENDERERS = {
  header(ctx, section) {
    const c = section.content || {};
    const name = ctx.text(c.siteName) || ctx.settings.businessName || ctx.website.name || '';
    const logo = ctx.mediaUrl(c.logoMediaId || ctx.settings.logoMediaId);
    const links = navLinks(ctx);
    const cta = button(ctx, c.cta);
    return `<div class="wb-header"><a class="wb-brand" href="${escapeHtml(ctx.basePath || '')}/">${logo ? `<img src="${logo}" alt="${escapeHtml(name)}">` : `<span${ctx.edit('siteName')}>${escapeHtml(name)}</span>`}</a>${links || cta ? `<button type="button" class="wb-burger" aria-label="Apri il menu" aria-expanded="false">☰</button><nav class="wb-nav">${links}${cta}</nav>` : ''}</div>`;
  },

  hero(ctx, section) {
    const c = section.content || {};
    return `<div class="wb-hero">${el(ctx, 'h1', c.heading, 'heading')}${el(ctx, 'p', c.subheading, 'subheading', 'wb-pre')}${actions(button(ctx, c.cta), button(ctx, c.secondaryCta, 'wb-btn-ghost'))}</div>`;
  },

  about(ctx, section) {
    const c = section.content || {};
    const picture = img(ctx, c.mediaId, ctx.text(c.heading));
    const body = `${heading(ctx, c)}${el(ctx, 'p', c.body, 'body', 'wb-pre')}${actions(button(ctx, c.cta))}`;
    if (!picture) return `<div class="wb-narrow">${body}</div>`;
    const flip = section.layout && section.layout.variant === 'image-left';
    const parts = [`<div>${body}</div>`, `<div>${picture}</div>`];
    return `<div class="wb-split">${(flip ? parts.reverse() : parts).join('')}</div>`;
  },

  services(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.items), (it, i) =>
      `<article class="wb-card">${img(ctx, it.mediaId, ctx.text(it.title))}${it.icon ? `<div class="wb-icon">${escapeHtml(it.icon)}</div>` : ''}${el(ctx, 'h3', it.title, `items.${i}.title`)}${el(ctx, 'p', it.description, `items.${i}.description`, 'wb-pre')}${it.price ? `<p class="wb-price">${escapeHtml(it.price)}</p>` : ''}</article>`,
    'Aggiungi i servizi dal pannello a destra.');
  },

  features(ctx, section) {
    return RENDERERS.services(ctx, section);
  },

  team(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.members), (m, i) =>
      `<article class="wb-card" style="text-align:center">${img(ctx, m.photoMediaId, m.name, 'wb-team-photo')}${el(ctx, 'h3', m.name, `members.${i}.name`, '', true)}${el(ctx, 'p', m.role, `members.${i}.role`, 'wb-muted')}${el(ctx, 'p', m.bio, `members.${i}.bio`, 'wb-pre')}</article>`,
    'Aggiungi le persone del team.');
  },

  testimonials(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.items), (it, i) =>
      `<figure class="wb-card" style="margin:0"><div class="wb-stars" aria-hidden="true">★★★★★</div>${el(ctx, 'blockquote', it.quote, `items.${i}.quote`, 'wb-pre')}<figcaption class="wb-author">${img(ctx, it.avatarMediaId, it.author, 'wb-avatar')}<div>${el(ctx, 'strong', it.author, `items.${i}.author`, '', true)}${it.role ? `<div class="wb-muted">${escapeHtml(it.role)}</div>` : ''}</div></figcaption></figure>`,
    'Aggiungi le recensioni dei tuoi clienti.');
  },

  pricing(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.items), (it, i) =>
      `<article class="wb-card${it.highlighted ? ' wb-featured' : ''}">${el(ctx, 'h3', it.name, `items.${i}.name`)}<p><span class="wb-price">${escapeHtml(it.price || '')}</span> <span class="wb-muted">${escapeHtml(it.period || '')}</span></p><ul>${arr(it.features).filter((f) => ctx.text(f)).map((f) => `<li>${ctx.esc(f)}</li>`).join('')}</ul>${button(ctx, it.cta)}</article>`,
    'Aggiungi i piani o i pacchetti.');
  },

  faq(ctx, section) {
    const c = section.content || {};
    const items = arr(c.items);
    return heading(ctx, c) + (items.length
      ? `<div class="wb-faq">${items.map((it) => `<details><summary>${ctx.esc(it.question || it.title)}</summary><p class="wb-pre">${ctx.esc(it.answer || it.body)}</p></details>`).join('')}</div>`
      : ctx.empty('Aggiungi domande e risposte.'));
  },

  menu(ctx, section) {
    const c = section.content || {};
    const groups = arr(c.groups);
    return heading(ctx, c) + (groups.length
      ? `<div class="wb-menu">${groups.map((g, gi) => `<div class="wb-menu-group">${el(ctx, 'h3', g.name, `groups.${gi}.name`)}${arr(g.items).map((d, di) => `<div class="wb-dish">${el(ctx, 'strong', d.name, `groups.${gi}.items.${di}.name`)}<span class="wb-dots"></span>${el(ctx, 'span', d.price, `groups.${gi}.items.${di}.price`, '', true)}</div>${el(ctx, 'p', d.description, `groups.${gi}.items.${di}.description`, 'wb-dish-desc') || '<p class="wb-dish-desc"></p>'}`).join('')}</div>`).join('')}</div>`
      : ctx.empty('Aggiungi categorie e piatti.'));
  },

  gallery(ctx, section) {
    const c = section.content || {};
    const shots = arr(c.mediaIds).filter((id) => ctx.mediaUrl(id));
    return heading(ctx, c) + (shots.length
      ? `<div class="wb-gallery">${shots.map((id, i) => `<button type="button" aria-label="Ingrandisci foto ${i + 1}">${img(ctx, id, `${ctx.text(c.heading)} ${i + 1}`)}</button>`).join('')}</div>`
      : ctx.empty('Scegli le foto della galleria dal pannello a destra.'));
  },

  contact: contactBody,

  cta(ctx, section) {
    const c = section.content || {};
    return `<div class="wb-narrow">${heading(ctx, c)}${el(ctx, 'p', c.body, 'body', 'wb-pre')}${actions(button(ctx, c.cta))}</div>`;
  },

  map(ctx, section) {
    const c = section.content || {};
    const address = c.address || ctx.settings.address;
    let src = safeEmbed(c.embedUrl);
    if (!src && c.lat && c.lng) src = `https://maps.google.com/maps?q=${Number(c.lat)},${Number(c.lng)}&z=${Number(c.zoom) || 14}&output=embed`;
    if (!src && address) src = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=${Number(c.zoom) || 15}&output=embed`;
    return heading(ctx, c) + (src
      ? `<iframe class="wb-embed" src="${escapeHtml(src)}" title="Mappa" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`
      : ctx.empty('Inserisci un indirizzo per mostrare la mappa.'));
  },

  events(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.items), (it, i) => {
      const date = it.date && !Number.isNaN(Date.parse(it.date))
        ? new Date(it.date).toLocaleDateString(ctx.locale === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
        : it.date || '';
      return `<article class="wb-card">${date ? `<div class="wb-date">${escapeHtml(date)}</div>` : ''}${el(ctx, 'h3', it.title, `items.${i}.title`)}${el(ctx, 'p', it.place, `items.${i}.place`, 'wb-muted')}${el(ctx, 'p', it.description, `items.${i}.description`, 'wb-pre')}</article>`;
    }, 'Aggiungi i prossimi eventi.');
  },

  blog(ctx, section) {
    return cardList(ctx, section, arr(section.content && section.content.items), (it, i) =>
      `<article class="wb-card">${img(ctx, it.mediaId, ctx.text(it.title))}${it.date ? `<div class="wb-date">${escapeHtml(it.date)}</div>` : ''}${el(ctx, 'h3', it.title, `items.${i}.title`)}${el(ctx, 'p', it.excerpt, `items.${i}.excerpt`, 'wb-pre')}${ctx.text(it.body) ? `<details><summary>Leggi tutto</summary><p class="wb-pre">${ctx.esc(it.body)}</p></details>` : ''}</article>`,
    'Scrivi il primo articolo.');
  },

  booking(ctx, section) {
    const c = section.content || {};
    const src = safeEmbed(c.embedUrl);
    const cta = c.cta && c.cta.href && c.cta.href !== '#booking' ? c.cta : null;
    let fallback = '';
    if (!src && !cta) {
      const phone = ctx.settings.phone;
      const wa = String(ctx.settings.whatsapp || '').replace(/\D/g, '');
      fallback = actions(
        phone ? `<a class="wb-btn" href="${escapeHtml(telHref(phone))}">Chiama ${escapeHtml(phone)}</a>` : '',
        wa ? `<a class="wb-btn wb-btn-ghost" href="https://wa.me/${wa}" target="_blank" rel="noopener">Scrivi su WhatsApp</a>` : ''
      ) || ctx.empty('Inserisci un link di prenotazione, o telefono/WhatsApp in Impostazioni.');
    }
    return `${heading(ctx, c)}${el(ctx, 'p', c.body, 'body', 'wb-pre')}${src ? `<iframe class="wb-embed" src="${escapeHtml(src)}" title="Prenotazioni" loading="lazy"></iframe>` : ''}${actions(button(ctx, cta))}${fallback}`;
  },

  footer(ctx, section) {
    const c = section.content || {};
    const cols = arr(c.columns);
    const legal = arr((ctx.navigation.find((n) => n.location === 'legal') || {}).items);
    const footerNav = arr((ctx.navigation.find((n) => n.location === 'footer') || {}).items);
    const links = [...footerNav, ...legal]
      .filter((i) => i.label)
      .map((i) => `<a href="${escapeHtml(ctx.href(i.href))}">${escapeHtml(i.label)}</a>`)
      .join('');
    const colsHtml = cols.length
      ? `<div class="wb-footer-cols">${cols.map((col) => `<div><h3>${ctx.esc(col.title)}</h3><ul>${arr(col.links).map((l) => `<li><a href="${escapeHtml(ctx.href(l.href))}">${ctx.esc(l.label)}</a></li>`).join('')}</ul></div>`).join('')}</div>`
      : '';
    const name = ctx.settings.businessName || ctx.website.name || '';
    const copyright = ctx.text(c.copyright) || `© ${new Date().getFullYear()} ${name}`;
    return `${colsHtml}${socialLinks(ctx)}${links ? `<div class="wb-socials">${links}</div>` : ''}<div class="wb-muted"${ctx.edit('copyright')}>${escapeHtml(copyright)}</div>`;
  }
};

/** CSS della singola sezione. I valori non validi vengono scartati. */
function sectionCss(section, hasBg) {
  const d = section.design || {};
  const l = section.layout || {};
  const css = [];
  const push = (prop, val) => val && css.push(`${prop}:${val}`);
  push('background-color', color(d.backgroundColor));
  push('color', color(d.textColor));
  if (font(d.fontFamily)) push('font-family', fontStack(font(d.fontFamily), 'sans-serif').replace(/'/g, '&#39;'));
  push('font-size', length(d.fontSize));
  push('border-radius', length(d.borderRadius));
  if (length(d.borderWidth)) css.push(`border-width:${length(d.borderWidth)};border-style:solid`);
  push('border-color', color(d.borderColor));
  // I valori predefiniti lasciano spazio alle regole responsive del foglio di stile.
  if (l.padding !== '4rem 1.5rem') push('padding', length(l.padding));
  if (l.margin !== '0') push('margin', length(l.margin));
  if (['left', 'center', 'right'].includes(l.alignment) && l.alignment !== 'center') push('text-align', l.alignment);
  const accent = color(d.accentColor);
  if (accent) css.push(`--wb-accent:${accent}`);
  if (hasBg && !color(d.textColor)) css.push('color:#fff');
  return css.join(';');
}

function renderSection(section, ctx, selectedId, index, seenAnchors) {
  const settings = section.settings || {};
  const layout = section.layout || {};
  const design = section.design || {};
  const type = section.type;

  let anchor = settings.anchorId || type;
  if (seenAnchors) {
    if (seenAnchors.has(anchor)) anchor = `${anchor}-${index + 1}`;
    seenAnchors.add(anchor);
  }

  const heroImage = type === 'hero' && section.content && section.content.mediaId;
  const bgUrl = ctx.mediaUrl(design.backgroundImageMediaId || heroImage);
  const overlay = typeof design.overlayOpacity === 'number' && design.overlayOpacity > 0 ? design.overlayOpacity : 0.45;
  const bg = bgUrl
    ? `<div class="wb-bg" style="background-image:url('${bgUrl}')"></div><div class="wb-overlay" style="opacity:${Math.min(overlay, 0.9)}"></div>`
    : '';

  const classes = ['wb-section', `wb-${type}-section`, visibilityClass(settings)];
  if (layout.alignment === 'left' || layout.alignment === 'right') classes.push(`wb-align-${layout.alignment}`);
  if (bgUrl) classes.push('wb-has-bg');
  if (selectedId && selectedId === section.id) classes.push('wb-selected');
  if (type === 'header' && (!section.content || section.content.sticky !== false)) classes.push('wb-sticky');
  if (['fade', 'fade-up', 'zoom'].includes(settings.animation)) classes.push('wb-anim', `wb-anim-${settings.animation}`);

  const render = RENDERERS[type];
  const body = render ? render(ctx, section) : `<h2>${escapeHtml(type)}</h2>`;
  const maxWidth = length(layout.maxWidth);
  const tag = type === 'header' ? 'header' : type === 'footer' ? 'footer' : 'section';

  return `<${tag} class="${classes.filter(Boolean).join(' ')}" id="${escapeHtml(anchor)}" data-section-id="${escapeHtml(section.id)}" data-section-type="${escapeHtml(type)}" style="${sectionCss(section, Boolean(bgUrl))}">${bg}<div class="wb-inner"${maxWidth && maxWidth !== '1120px' ? ` style="max-width:${maxWidth}"` : ''}>${body}</div></${tag}>`;
}

function jsonLd(ctx, sections, canonicalUrl, origin) {
  const s = ctx.settings;
  const data = {
    '@context': 'https://schema.org',
    '@type': s.restaurant && s.restaurant.cuisine ? 'Restaurant' : 'LocalBusiness',
    name: s.businessName || ctx.website.name
  };
  if (s.phone) data.telephone = s.phone;
  if (s.email) data.email = s.email;
  if (s.address) data.address = s.address;
  if (s.restaurant && s.restaurant.cuisine) data.servesCuisine = s.restaurant.cuisine;
  if (s.restaurant && s.restaurant.priceRange) data.priceRange = s.restaurant.priceRange;
  if (canonicalUrl) data.url = canonicalUrl;
  if (origin && ctx.mediaUrl(s.logoMediaId)) data.image = origin + ctx.mediaUrl(s.logoMediaId);
  const sameAs = Object.values(s.socials || {}).filter((v) => /^https?:\/\//i.test(v));
  if (sameAs.length) data.sameAs = sameAs;
  const faqs = arr(sections).filter((x) => x.type === 'faq').flatMap((x) => arr(x.content && x.content.items))
    .filter((f) => f.question && f.answer);
  const blocks = [data];
  if (faqs.length) {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: ctx.text(f.question),
        acceptedAnswer: { '@type': 'Answer', text: ctx.text(f.answer) }
      }))
    });
  }
  return blocks.map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('');
}

function renderDocument(opts) {
  const { website, page, sections, interactive, selectedId, viewport, canonicalUrl, origin } = opts;
  const locale = opts.locale || (website && website.locale_default) || 'it';
  const ctx = createContext({ ...opts, locale });
  const theme = (website && website.theme) || {};
  const seo = (page && page.seo) || {};
  const title = seo.title || (page && page.title) || (website && website.name) || 'Sito';
  const description = seo.description || ctx.settings.tagline || '';
  const seen = new Set();
  const list = arr(sections);
  const body = list.map((s, i) => renderSection(s, ctx, selectedId, i, seen)).join('\n');

  const extraFonts = list.map((s) => s.design && s.design.fontFamily).filter(Boolean);
  const hero = list.find((s) => s.type === 'hero');
  const ogImage = origin && ctx.mediaUrl(hero && ((hero.design && hero.design.backgroundImageMediaId) || (hero.content && hero.content.mediaId)));
  const favicon = ctx.mediaUrl(ctx.settings.faviconMediaId);
  const ga = /^G-[A-Z0-9]{4,20}$/.test(ctx.settings.ga4MeasurementId || '') ? ctx.settings.ga4MeasurementId : '';
  const wa = String(ctx.settings.whatsapp || '').replace(/\D/g, '');

  const head = [
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    description && `<meta name="description" content="${escapeHtml(description)}">`,
    canonicalUrl && `<link rel="canonical" href="${escapeHtml(seo.canonical || canonicalUrl)}">`,
    `<meta property="og:type" content="website"><meta property="og:title" content="${escapeHtml(title)}">`,
    description && `<meta property="og:description" content="${escapeHtml(description)}">`,
    ogImage && `<meta property="og:image" content="${escapeHtml(origin + ogImage)}">`,
    favicon && `<link rel="icon" href="${favicon}">`,
    `<meta name="theme-color" content="${themeTokens(theme).accent}">`,
    fontLink(theme, extraFonts),
    `<style id="wb-theme">${siteCss(theme)}${interactive ? `
.wb-section[data-section-id]:hover{outline:1px dashed var(--wb-accent);outline-offset:-1px;cursor:pointer}
.wb-section.wb-selected{outline:3px solid #4f46e5;outline-offset:-3px}
[data-edit]:hover{outline:1px dashed #4f46e5;cursor:text}
[data-edit]:focus{outline:2px solid #4f46e5;background:rgba(79,70,229,.08)}` : ''}</style>`,
    !interactive && jsonLd(ctx, list, canonicalUrl, origin)
  ].filter(Boolean).join('\n');

  const extras = [
    wa && !interactive && `<a class="wb-wa" href="https://wa.me/${wa}" target="_blank" rel="noopener" aria-label="Scrivici su WhatsApp"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg></a>`,
    ga && !interactive && `<div class="wb-cookie" role="dialog" aria-label="Cookie" hidden>Usiamo cookie di misurazione (Google Analytics) solo se li accetti.<div class="wb-actions"><button type="button" class="wb-btn" data-consent="yes">Accetta</button><button type="button" class="wb-btn wb-btn-ghost" data-consent="no">Rifiuta</button></div></div>`
  ].filter(Boolean).join('');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}">
<head>
${head}
</head>
<body data-vp="${escapeHtml(viewport || 'desktop')}">
<main id="wb-root">
${body}
</main>${extras}
${runtimeScript({ interactive: Boolean(interactive), ga })}
</body>
</html>`;
}

module.exports = { renderDocument, renderSection };
