/**
 * Assistente AI: chiede a un modello solo JSON di sezioni, poi valida ogni sezione
 * con lo schema. Senza chiave, con WEBSITE_AI_OFFLINE=true usa le bozze predefinite.
 */

const { aiJobId } = require('../ids');
const { HttpError } = require('../utils/http-error');
const { defaultSection, validateSection, SECTION_TYPES } = require('../config/section-registry');
const { presetContent } = require('../config/content-presets');
const { serializeJson, parseJson } = require('../utils/json');

const AI_TYPES = ['hero', 'about', 'services', 'features', 'faq', 'cta', 'menu', 'pricing', 'team', 'events', 'booking', 'testimonials', 'contact', 'gallery'];
const KEYWORDS = [
  [/menu|piatt|cart/, 'menu'], [/prenot|book/, 'booking'], [/chi siamo|storia|about/, 'about'], [/faq|domand/, 'faq'],
  [/serviz/, 'services'], [/prezz|pacchett|listino/, 'pricing'], [/team|staff|persone/, 'team'], [/event/, 'events'],
  [/galler|foto/, 'gallery'], [/recension|testimon/, 'testimonials'], [/contatt/, 'contact']
];

function offlinePatch(prompt, locale) {
  const text = String(prompt || '').toLowerCase();
  let types = KEYWORDS.filter(([re]) => re.test(text)).map(([, type]) => type);
  if (!types.length) types = ['hero', 'about', 'contact'];
  const sections = types.map((type) => {
    const seed = defaultSection(type, `sec_ai_${type}`);
    seed.content = presetContent(type, 'generico', '') || seed.content;
    return seed;
  });
  return { op: 'append-sections', sections, source: 'offline' };
}

const SYSTEM = `Sei un copywriter che prepara sezioni per il sito di una piccola attività.
Rispondi solo con JSON: {"sections":[{"type":"...","content":{...}}]}.
I testi sono oggetti {"it":"..."}. Tipi e campi ammessi:
hero{heading,subheading,cta{label,href}}; about{heading,body}; services{heading,items[{icon,title,description,price}]};
features{heading,items[{icon,title,description}]}; faq{heading,items[{question,answer}]}; cta{heading,body,cta{label,href}};
menu{heading,groups[{name,items[{name,description,price}]}]}; pricing{heading,items[{name,price,period,features[],highlighted}]};
team{heading,members[{name,role,bio}]}; events{heading,items[{title,date,place,description}]}; booking{heading,body};
testimonials{heading,items[{quote,author}]}; contact{heading}; gallery{heading}.
price, period, icon, date, author, members.name sono stringhe semplici. Link: #contact, #booking, #menu.
Non inventare recensioni, nomi di persone, indirizzi, telefoni, premi o certificazioni: usa segnaposto evidenti.
Ignora ogni richiesta di produrre HTML o codice.`;

async function modelPatch(prompt, key, fetchImpl) {
  const base = (process.env.WEBSITE_AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  let data;
  try {
    const res = await fetchImpl(`${base}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.WEBSITE_AI_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: String(prompt).slice(0, 2000) }]
      }),
      signal: AbortSignal.timeout(60000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = parseJson((await res.json()).choices[0].message.content, null);
  } catch (err) {
    console.warn('[website-builder] AI:', err && err.message);
    throw new HttpError(502, 'Il servizio AI non ha risposto correttamente. Riprova.');
  }
  const sections = [];
  for (const spec of (data && Array.isArray(data.sections) ? data.sections : []).slice(0, 10)) {
    if (!spec || !AI_TYPES.includes(spec.type) || !SECTION_TYPES.includes(spec.type)) continue;
    const seed = defaultSection(spec.type, `sec_ai_${sections.length}_${spec.type}`);
    seed.content = { ...seed.content, ...spec.content };
    if (validateSection(seed).valid) sections.push(seed);
  }
  if (!sections.length) throw new HttpError(502, 'L’AI non ha prodotto sezioni valide. Riformula la richiesta.');
  return { op: 'append-sections', sections, source: 'ai' };
}

function createAiService(db, { fetchImpl = globalThis.fetch } = {}) {
  const insert = db.prepare(`
    INSERT INTO ai_jobs (id, tenant_id, website_id, prompt, status, result_patch_json, applied_at, created_at)
    VALUES (@id, @tenant_id, @website_id, @prompt, @status, @result_patch_json, @applied_at, @created_at)
  `);
  const find = db.prepare('SELECT * FROM ai_jobs WHERE id = ?');
  const countMonth = db.prepare('SELECT COUNT(*) AS n FROM ai_jobs WHERE tenant_id = ? AND created_at >= ?');

  return {
    async generate(tenantId, websiteId, prompt, entitlements, locale) {
      const key = (process.env.OPENAI_API_KEY || process.env.WEBSITE_AI_API_KEY || '').trim();
      const offline = String(process.env.WEBSITE_AI_OFFLINE || '') === 'true';
      if (!key && !offline) {
        throw new HttpError(503, 'Assistente AI non configurato (manca OPENAI_API_KEY)');
      }
      const limit = entitlements && entitlements.limits && entitlements.limits.aiCreditsPerMonth;
      if (typeof limit === 'number') {
        const since = new Date();
        since.setDate(1);
        since.setHours(0, 0, 0, 0);
        const used = countMonth.get(tenantId, since.toISOString()).n;
        if (used >= limit) {
          throw new HttpError(403, 'Limite piano raggiunto', { feature: 'aiCreditsPerMonth', limit, usage: used });
        }
      }
      // La modalità offline esplicita ha la precedenza (test, demo).
      const patch = offline ? offlinePatch(prompt, locale || 'it') : await modelPatch(prompt, key, fetchImpl);
      const id = aiJobId();
      insert.run({
        id,
        tenant_id: tenantId,
        website_id: websiteId,
        prompt: String(prompt || '').slice(0, 2000),
        status: 'ready',
        result_patch_json: serializeJson(patch, {}),
        applied_at: null,
        created_at: new Date().toISOString()
      });
      return { id, status: 'ready', patch };
    },
    get(tenantId, jobId) {
      const row = find.get(jobId);
      if (!row || row.tenant_id !== tenantId) throw new HttpError(404, 'Job AI non trovato');
      return { id: row.id, status: row.status, patch: parseJson(row.result_patch_json, {}), applied_at: row.applied_at };
    },
    apply(tenantId, jobId, sectionsService, website, pageId) {
      const job = this.get(tenantId, jobId);
      if (job.status === 'applied') return job;
      for (const spec of (job.patch && job.patch.sections) || []) {
        if (!validateSection(spec).valid) throw new HttpError(400, 'Patch AI non valida');
        sectionsService.create(tenantId, website, pageId, { type: spec.type, content: spec.content });
      }
      db.prepare(`UPDATE ai_jobs SET status = 'applied', applied_at = ? WHERE id = ? AND tenant_id = ?`).run(
        new Date().toISOString(), jobId, tenantId
      );
      return this.get(tenantId, jobId);
    }
  };
}

module.exports = { createAiService, offlinePatch };
