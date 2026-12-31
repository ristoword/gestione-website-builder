const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const session = require('express-session');
const request = require('supertest');

process.env.WB_MEDIA_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-media-'));

const { openDatabase } = require('../db/sqlite');
const { migrate } = require('../db/migrate');
const { createRouter } = require('../website-builder.routes');
const { createPublicRenderer } = require('../renderer/renderer.middleware');
const { createAiService } = require('../services/ai.service');

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('editor professionale: contenuti, pubblicazione, sito pubblico', () => {
  let db;
  let app;
  let site;
  let homeId;
  const asOwner = (req) => req.set('x-test-user', 'usr_pro');
  const api = (p) => `/api/website-builder/websites/${site.id}${p}`;
  const sections = async () => (await asOwner(request(app).get(api(`/pages/${homeId}/sections`)))).body.sections;

  before(async () => {
    db = openDatabase(':memory:');
    migrate(db);
    app = express();
    app.use(express.json({ limit: '2mb' }));
    app.use(session({ secret: 'test', resave: false, saveUninitialized: false }));
    app.use((req, _res, next) => {
      const id = req.headers['x-test-user'];
      if (id) req.session.user = { id, email: `${id}@example.com`, type: 'customer', products: ['sitoweb_pro'] };
      next();
    });
    app.use('/api/website-builder', createRouter({ db }));
    app.use(createPublicRenderer(db));
    const res = await asOwner(request(app).post('/api/website-builder/websites').send({ name: 'Sito Pro' }));
    site = res.body.website;
    homeId = site.pages[0].id;
  });

  it('salva, riordina ed elimina le sezioni in un colpo solo', async () => {
    const list = await sections();
    const next = list.filter((s) => s.type !== 'about').reverse();
    const res = await asOwner(request(app).put(api(`/pages/${homeId}/content`)).send({ sections: next }));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(res.body.sections.map((s) => s.id), next.map((s) => s.id));
    const bad = await asOwner(request(app).put(api(`/pages/${homeId}/content`)).send({ sections: [{ type: 'hero', content: { nope: 1 } }] }));
    assert.equal(bad.status, 400);
    assert.equal((await sections()).length, next.length, 'un salvataggio rifiutato non deve cancellare nulla');
  });

  it('elimina e duplica una pagina', async () => {
    const created = await asOwner(request(app).post(api('/pages')).send({ title: 'Listino' }));
    const copy = await asOwner(request(app).post(api(`/pages/${created.body.page.id}/duplicate`)).send({}));
    assert.equal(copy.status, 201, JSON.stringify(copy.body));
    const del = await asOwner(request(app).delete(api(`/pages/${copy.body.page.id}`)));
    assert.equal(del.status, 200, JSON.stringify(del.body));
  });

  it('pubblica: sito su /s/slug, immagini visibili solo se usate, modulo contatti', async () => {
    const used = await asOwner(request(app).post(api('/media')).send({ contentBase64: PNG, filename: 'a.png' }));
    const unused = await asOwner(request(app).post(api('/media')).send({ contentBase64: PNG, filename: 'b.png' }));
    const list = await sections();
    list.find((s) => s.type === 'hero').content.mediaId = used.body.media.id;
    await asOwner(request(app).put(api(`/pages/${homeId}/content`)).send({ sections: list }));

    assert.equal((await request(app).get(`/s/${site.slug}`)).status, 404);
    assert.equal((await request(app).get(`/media/${used.body.media.id}`)).status, 404);
    await asOwner(request(app).post(api('/publish')).send({}));

    const page = await request(app).get(`/s/${site.slug}`);
    assert.equal(page.status, 200);
    assert.ok(page.text.includes(`/media/${used.body.media.id}`));
    assert.ok(page.text.includes('application/ld+json'));
    assert.equal((await request(app).get(`/media/${used.body.media.id}`)).status, 200);
    assert.equal((await request(app).get(`/media/${unused.body.media.id}`)).status, 404);

    const invalid = await request(app).post(`/forms/${site.id}`).send({ name: 'M', email: 'x', message: 'ciao' });
    assert.equal(invalid.status, 400);
    const sent = await request(app).post(`/forms/${site.id}`).send({ name: 'Mario', email: 'm@example.com', message: 'ciao', consent: 'yes' });
    assert.equal(sent.status, 201);
    const inbox = await asOwner(request(app).get(api('/messages')));
    assert.equal(inbox.body.messages[0].name, 'Mario');
    const other = await request(app).get(api('/messages')).set('x-test-user', 'usr_other');
    assert.equal(other.status, 403);
  });

  it('segnala le modifiche non pubblicate', async () => {
    const before = await asOwner(request(app).get(api('/publish-status')));
    assert.equal(before.body.hasUnpublishedChanges, false);
    await asOwner(request(app).patch(api('')).send({ settings: { phone: '123' } }));
    const after = await asOwner(request(app).get(api('/publish-status')));
    assert.equal(after.body.hasUnpublishedChanges, true);
  });

  it('il client non può forzare stato o snapshot pubblicato', async () => {
    await asOwner(request(app).post(api('/unpublish')).send({}));
    const res = await asOwner(request(app).patch(api('')).send({ status: 'published', published_snapshot_id: 'ver_x' }));
    assert.equal(res.body.website.status, 'unpublished');
    assert.notEqual(res.body.website.published_snapshot_id, 'ver_x');
  });

  it('il dominio non si verifica con il solo token fuori dallo stub', async () => {
    const stub = process.env.WEBSITE_BUILDER_DNS_STUB;
    delete process.env.WEBSITE_BUILDER_DNS_STUB;
    const add = await asOwner(request(app).post(api('/domains')).send({ host: 'www.esempio.invalid', type: 'custom' }));
    const res = await asOwner(request(app).post(api(`/domains/${add.body.domain.id}/verify`)).send({ token: add.body.domain.verification_token }));
    assert.equal(res.status, 400);
    if (stub !== undefined) process.env.WEBSITE_BUILDER_DNS_STUB = stub;
  });

  it('AI con chiave: accetta solo sezioni valide dal modello', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.WEBSITE_AI_OFFLINE;
    const content = JSON.stringify({ sections: [
      { type: 'faq', content: { heading: { it: 'Domande' }, items: [] } },
      { type: 'hero', content: { html: '<script>' } },
      { type: 'inventata', content: {} }
    ] });
    const ai = createAiService(db, { fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) }) });
    const job = await ai.generate('usr_pro', site.id, 'faq', { limits: {} }, 'it');
    assert.deepEqual(job.patch.sections.map((s) => s.type), ['faq']);
    delete process.env.OPENAI_API_KEY;
  });
});
