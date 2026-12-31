/** Design system del sito pubblicato. Solo valori sanificati entrano nel CSS. */

const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i;
const LENGTH_RE = /^-?[\d.]+(px|rem|em|%|vh|vw)?(\s+-?[\d.]+(px|rem|em|%|vh|vw)?){0,3}$|^auto$/i;
const FONT_RE = /^[a-z0-9 ,'-]{1,80}$/i;

const GOOGLE_FONTS = {
  'DM Sans': 'DM+Sans:wght@400;500;600;700',
  Inter: 'Inter:wght@400;500;600;700',
  Manrope: 'Manrope:wght@400;500;600;700',
  Lato: 'Lato:wght@400;700',
  Poppins: 'Poppins:wght@400;500;600;700',
  Montserrat: 'Montserrat:wght@400;500;600;700',
  'Source Sans 3': 'Source+Sans+3:wght@400;600;700',
  'Work Sans': 'Work+Sans:wght@400;500;600;700',
  'Playfair Display': 'Playfair+Display:wght@500;600;700',
  'Cormorant Garamond': 'Cormorant+Garamond:wght@500;600;700',
  Lora: 'Lora:wght@500;600;700',
  Fraunces: 'Fraunces:wght@500;600;700',
  'Libre Baskerville': 'Libre+Baskerville:wght@400;700',
  Oswald: 'Oswald:wght@500;600;700',
  Pacifico: 'Pacifico'
};

const color = (v, fallback = '') => (COLOR_RE.test(String(v || '').trim()) ? String(v).trim() : fallback);
const length = (v, fallback = '') => (LENGTH_RE.test(String(v || '').trim()) ? String(v).trim() : fallback);
const font = (v, fallback = '') => (FONT_RE.test(String(v || '').trim()) ? String(v).trim() : fallback);

/** "Lora" -> "'Lora', serif"; una pila già scritta resta invariata. */
function fontStack(name, generic) {
  return name.includes(',') ? name : `'${name.replace(/'/g, '')}', ${generic}`;
}

/** Testo nero o bianco, quello più leggibile sul colore dato. */
function readableOn(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#111111';
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#111111' : '#ffffff';
}

function themeTokens(theme) {
  const colors = (theme && theme.colors) || {};
  const fonts = (theme && theme.fonts) || {};
  const accent = color(colors.accent, '#c9a227');
  return {
    bg: color(colors.background, '#ffffff'),
    text: color(colors.text, '#1a1a1a'),
    accent,
    onAccent: readableOn(accent),
    primary: color(colors.primary, '#1a1a1a'),
    body: font(fonts.body, 'DM Sans'),
    heading: font(fonts.heading, 'Playfair Display'),
    radius: length(theme && theme.radius, '12px'),
    buttonRadius: theme && theme.buttonStyle === 'square' ? '4px' : theme && theme.buttonStyle === 'soft' ? '10px' : '999px'
  };
}

function fontLink(theme, extra = []) {
  const t = themeTokens(theme);
  const families = [...new Set([t.body, t.heading, ...extra])]
    .map((name) => GOOGLE_FONTS[name])
    .filter(Boolean);
  if (!families.length) return '';
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&amp;')}&amp;display=swap">`;
}

function siteCss(theme) {
  const t = themeTokens(theme);
  return `
:root{--wb-bg:${t.bg};--wb-text:${t.text};--wb-accent:${t.accent};--wb-on-accent:${t.onAccent};--wb-primary:${t.primary};--wb-font-body:${fontStack(t.body, 'system-ui,sans-serif')};--wb-font-heading:${fontStack(t.heading, 'Georgia,serif')};--wb-radius:${t.radius};--wb-btn-radius:${t.buttonRadius};--wb-line:color-mix(in srgb,currentColor 14%,transparent);--wb-soft:color-mix(in srgb,currentColor 5%,transparent)}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:5rem}
body{margin:0;background:var(--wb-bg);color:var(--wb-text);font-family:var(--wb-font-body);line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:hidden}
img{max-width:100%;display:block}
a{color:inherit}
h1,h2,h3{font-family:var(--wb-font-heading);line-height:1.15;margin:0 0 .6em;text-wrap:balance}
h1{font-size:clamp(2.2rem,6vw,4.2rem)}
h2{font-size:clamp(1.7rem,3.6vw,2.6rem)}
h3{font-size:1.2rem}
p{margin:0 0 1rem}
.wb-pre{white-space:pre-line}
.wb-section{position:relative;padding:clamp(3rem,7vw,5.5rem) 1.5rem;text-align:center}
.wb-inner{position:relative;max-width:1120px;margin:0 auto}
.wb-narrow{max-width:720px;margin-left:auto;margin-right:auto}
.wb-muted{opacity:.7}
.wb-btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;padding:.8rem 1.6rem;background:var(--wb-accent);color:var(--wb-on-accent);border:2px solid var(--wb-accent);border-radius:var(--wb-btn-radius);font:600 1rem var(--wb-font-body);text-decoration:none;cursor:pointer;transition:transform .15s,box-shadow .15s}
.wb-btn:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.18)}
.wb-btn-ghost{background:transparent;color:inherit;border-color:currentColor}
.wb-actions{display:flex;flex-wrap:wrap;gap:.75rem;justify-content:center;margin-top:1.5rem}
.wb-align-left .wb-actions{justify-content:flex-start}
.wb-align-right .wb-actions{justify-content:flex-end}
.wb-header-section{padding:.85rem 1.5rem;border-bottom:1px solid var(--wb-line);background:var(--wb-bg);z-index:30}
.wb-sticky{position:sticky;top:0}
.wb-header-section>.wb-inner{position:static}
.wb-header{display:flex;align-items:center;justify-content:space-between;gap:1.25rem;text-align:left}
.wb-brand{display:flex;align-items:center;gap:.7rem;font:700 1.3rem var(--wb-font-heading);text-decoration:none}
.wb-brand img{height:44px;width:auto}
.wb-nav{display:flex;align-items:center;gap:1.4rem;margin-left:auto}
.wb-nav a:not(.wb-btn){text-decoration:none;font-weight:500;opacity:.82}
.wb-nav a:not(.wb-btn):hover,.wb-nav a[aria-current=page]{opacity:1;text-decoration:underline;text-underline-offset:6px;text-decoration-color:var(--wb-accent);text-decoration-thickness:2px}
.wb-burger{display:none;margin-left:auto;background:none;border:1px solid var(--wb-line);border-radius:8px;color:inherit;font-size:1.3rem;padding:.25rem .7rem;cursor:pointer}
.wb-hero-section{min-height:min(78vh,720px);display:flex;align-items:center}
.wb-hero-section>.wb-inner{width:100%}
.wb-hero p{font-size:1.2rem;max-width:640px;margin-left:auto;margin-right:auto;opacity:.92}
.wb-align-left .wb-hero p{margin-left:0}
.wb-bg{position:absolute;inset:0;background-size:cover;background-position:center}
.wb-overlay{position:absolute;inset:0;background:#000}
.wb-has-bg{color:#fff}
.wb-split{display:grid;grid-template-columns:1fr 1fr;gap:3rem;align-items:center;text-align:left}
.wb-split img{width:100%;border-radius:var(--wb-radius);aspect-ratio:4/3;object-fit:cover}
.wb-split .wb-actions{justify-content:flex-start}
.wb-grid{display:grid;gap:1.5rem;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));margin-top:2rem}
.wb-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}
.wb-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.wb-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.wb-card{background:var(--wb-soft);border:1px solid var(--wb-line);border-radius:var(--wb-radius);padding:1.75rem;text-align:left;display:flex;flex-direction:column}
.wb-card>img{border-radius:calc(var(--wb-radius) - 4px);aspect-ratio:4/3;object-fit:cover;width:100%;margin-bottom:1rem}
.wb-icon{font-size:2rem;margin-bottom:.75rem}
.wb-price{font:700 1.9rem var(--wb-font-heading);color:var(--wb-accent)}
.wb-featured{border:2px solid var(--wb-accent);box-shadow:0 16px 40px rgba(0,0,0,.12)}
.wb-card ul{padding-left:1.1rem;margin:0 0 1rem}
.wb-card .wb-btn{margin-top:auto}
.wb-card blockquote{margin:0 0 1.25rem;font-size:1.05rem}
.wb-stars{color:var(--wb-accent);letter-spacing:.15em;margin-bottom:.5rem}
.wb-author{display:flex;align-items:center;gap:.75rem;margin-top:auto}
.wb-avatar{width:56px;height:56px;border-radius:50%;object-fit:cover}
.wb-team-photo{aspect-ratio:1;border-radius:50%!important;max-width:170px;margin-left:auto!important;margin-right:auto!important}
.wb-gallery{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));margin-top:2rem}
.wb-gallery button{padding:0;border:0;background:none;cursor:zoom-in;overflow:hidden;border-radius:var(--wb-radius)}
.wb-gallery img{width:100%;aspect-ratio:1;object-fit:cover;transition:transform .35s}
.wb-gallery button:hover img{transform:scale(1.06)}
.wb-lightbox{position:fixed;inset:0;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;z-index:100;padding:2rem;cursor:zoom-out}
.wb-lightbox img{max-height:100%;max-width:100%}
.wb-menu{columns:2 320px;column-gap:3rem;text-align:left;margin-top:2rem}
.wb-menu-group{break-inside:avoid;margin-bottom:2rem}
.wb-menu-group h3{border-bottom:2px solid var(--wb-accent);padding-bottom:.4rem}
.wb-dish{display:flex;gap:.75rem;align-items:baseline}
.wb-dish strong{font-weight:600}
.wb-dots{flex:1;border-bottom:1px dotted color-mix(in srgb,currentColor 40%,transparent)}
.wb-dish-desc{font-size:.9em;opacity:.7;margin:0 0 .9rem}
.wb-faq{max-width:760px;margin:2rem auto 0;text-align:left}
.wb-faq details{border-bottom:1px solid var(--wb-line);padding:1rem 0}
.wb-faq summary{cursor:pointer;font-weight:600;font-size:1.05rem}
.wb-faq details p{margin:.75rem 0 0}
.wb-form{display:grid;gap:.75rem;text-align:left}
.wb-form input,.wb-form textarea{width:100%;padding:.8rem 1rem;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:8px;background:transparent;color:inherit;font:1rem var(--wb-font-body)}
.wb-form .wb-hp{position:absolute;left:-9999px}
.wb-consent{display:flex;gap:.5rem;font-size:.85rem;align-items:flex-start}
.wb-consent input{width:auto;margin-top:.3rem}
.wb-form-msg{margin:0;font-weight:600}
.wb-info{list-style:none;padding:0;margin:0 0 1.5rem}
.wb-info li{margin-bottom:.45rem}
.wb-hours{width:100%;max-width:360px;border-collapse:collapse}
.wb-hours td{padding:.35rem 0;border-bottom:1px solid var(--wb-line)}
.wb-hours td+td{text-align:right}
.wb-embed{width:100%;height:420px;border:0;border-radius:var(--wb-radius);margin-top:1.5rem}
.wb-date{font-size:.85rem;font-weight:600;color:var(--wb-accent);text-transform:uppercase;letter-spacing:.06em;margin-bottom:.4rem}
.wb-footer-section{padding:3rem 1.5rem 2rem;border-top:1px solid var(--wb-line)}
.wb-footer-cols{display:grid;gap:2rem;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));text-align:left;margin-bottom:2rem}
.wb-footer-cols ul{list-style:none;padding:0;margin:0}
.wb-socials{display:flex;gap:1.25rem;justify-content:center;flex-wrap:wrap;margin-bottom:1rem}
.wb-wa{position:fixed;right:1.1rem;bottom:1.1rem;width:56px;height:56px;border-radius:50%;background:#25d366;display:flex;align-items:center;justify-content:center;z-index:40;box-shadow:0 6px 18px rgba(0,0,0,.3)}
.wb-cookie{position:fixed;left:1rem;right:1rem;bottom:1rem;max-width:620px;margin:0 auto;background:#111;color:#fff;border-radius:14px;padding:1.1rem 1.25rem;z-index:60;font-size:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.wb-cookie .wb-actions{margin-top:.5rem}
.wb-cookie .wb-btn{padding:.45rem 1rem;font-size:.85rem}
.wb-empty{border:1px dashed currentColor;border-radius:var(--wb-radius);padding:2rem;opacity:.55;margin-top:1rem}
.wb-anim{opacity:0;transition:opacity .7s ease,transform .7s ease}
.wb-anim-fade-up{transform:translateY(28px)}
.wb-anim-zoom{transform:scale(.95)}
.wb-anim.wb-in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.wb-anim{opacity:1;transform:none;transition:none}}
@media (min-width:901px){.wb-hide-desktop{display:none!important}}
@media (min-width:601px) and (max-width:900px){.wb-hide-tablet{display:none!important}}
@media (max-width:900px){.wb-cols-3,.wb-cols-4{grid-template-columns:repeat(2,minmax(0,1fr))}.wb-split{grid-template-columns:1fr;gap:2rem}
.wb-burger{display:block}.wb-nav{display:none;position:absolute;left:0;right:0;top:100%;flex-direction:column;align-items:stretch;background:var(--wb-bg);color:var(--wb-text);padding:1rem 1.5rem;gap:.9rem;border-bottom:1px solid var(--wb-line);text-align:center}.wb-nav.wb-open{display:flex}}
@media (max-width:600px){.wb-hide-mobile{display:none!important}.wb-cols-2,.wb-cols-3,.wb-cols-4{grid-template-columns:1fr}}
`;
}

module.exports = { siteCss, fontLink, themeTokens, color, length, font, fontStack, GOOGLE_FONTS };
