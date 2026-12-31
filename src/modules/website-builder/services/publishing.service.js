const { parseJson } = require('../utils/json');
const { versionId } = require('../ids');
const { HttpError } = require('../utils/http-error');
const { createVersionsRepository } = require('../repositories/versions.repository');
const { createPagesRepository } = require('../repositories/pages.repository');
const { createSectionsRepository } = require('../repositories/sections.repository');
const { createNavigationRepository } = require('../repositories/navigation.repository');
const { renderDocument } = require('../renderer/render-site');

/** Parte confrontabile di uno snapshot: ignora date e identificativi di riga. */
function fingerprint(snap) {
  return JSON.stringify({
    name: snap.website.name,
    slug: snap.website.slug,
    theme: snap.website.theme,
    settings: snap.website.settings,
    pages: (snap.pages || []).map((p) => [p.slug, p.title, p.seo, (p.sections || []).map((s) => [s.type, s.content, s.design, s.layout, s.settings])]),
    nav: (snap.navigation || []).filter((n) => n.items.length).map((n) => [n.location, n.items]).sort()
  });
}

function createPublishingService(db, websitesRepo) {
  const versions = createVersionsRepository(db);
  const pagesRepo = createPagesRepository(db);
  const sectionsRepo = createSectionsRepository(db);
  const navRepo = createNavigationRepository(db);

  function snapshotOf(tenantId, website) {
    const pages = pagesRepo.listByWebsite(tenantId, website.id).map((page) => ({
      ...page,
      sections: sectionsRepo.listByPage(tenantId, page.id)
    }));
    return {
      website: {
        id: website.id,
        name: website.name,
        slug: website.slug,
        theme: website.theme,
        settings: website.settings,
        locale_default: website.locale_default
      },
      pages,
      navigation: navRepo.list(tenantId, website.id),
      capturedAt: new Date().toISOString()
    };
  }

  function mapVersion(row) {
    if (!row) return null;
    return {
      id: row.id,
      website_id: row.website_id,
      tenant_id: row.tenant_id,
      kind: row.kind,
      note: row.note,
      created_by: row.created_by,
      created_at: row.created_at,
      snapshot: parseJson(row.snapshot_json, {})
    };
  }

  function publishedSnapshot(website) {
    if (!website || !website.published_snapshot_id) return null;
    const row = versions.findById(website.published_snapshot_id);
    if (!row || row.website_id !== website.id) return null;
    return parseJson(row.snapshot_json, null);
  }

  function saveVersion(tenantId, website, kind, note, snapshot) {
    return versions.insert({
      id: versionId(),
      website_id: website.id,
      tenant_id: tenantId,
      kind,
      snapshot: snapshot || snapshotOf(tenantId, website),
      note,
      created_by: tenantId
    });
  }

  function restore(tenantId, website, snap) {
    const run = db.transaction(() => {
      pagesRepo.removeByWebsite(tenantId, website.id);
      for (const page of snap.pages || []) {
        const created = pagesRepo.insert({ ...page, website_id: website.id, tenant_id: tenantId });
        for (const section of page.sections || []) {
          sectionsRepo.insert({ ...section, page_id: created.id, website_id: website.id, tenant_id: tenantId });
        }
      }
      for (const location of ['header', 'footer', 'legal']) {
        const nav = (snap.navigation || []).find((n) => n.location === location);
        navRepo.upsert({ tenant_id: tenantId, website_id: website.id, location, items: nav ? nav.items : [] });
      }
    });
    run();
  }

  return {
    snapshotOf,
    list(tenantId, websiteId) {
      return versions.listByWebsite(tenantId, websiteId).map(mapVersion);
    },
    /** Copia di sicurezza della bozza prima di operazioni distruttive. */
    backup(tenantId, website, note) {
      return mapVersion(saveVersion(tenantId, website, 'manual', note));
    },
    status(tenantId, website) {
      const live = publishedSnapshot(website);
      return {
        published: website.status === 'published',
        publishedAt: website.published_at,
        hasUnpublishedChanges: !live || fingerprint(live) !== fingerprint(snapshotOf(tenantId, website))
      };
    },
    publish(tenantId, website, userId, note) {
      const row = saveVersion(tenantId, website, 'publish', note || 'Pubblicazione');
      websitesRepo.update(website.id, tenantId, {
        status: 'published',
        published_at: new Date().toISOString(),
        published_snapshot_id: row.id
      });
      return { version: mapVersion(row), website: websitesRepo.findById(website.id) };
    },
    unpublish(tenantId, website) {
      websitesRepo.update(website.id, tenantId, { status: 'unpublished' });
      return { website: websitesRepo.findById(website.id) };
    },
    rollback(tenantId, website, versionIdValue) {
      const row = versions.findById(versionIdValue);
      if (!row || row.tenant_id !== tenantId || row.website_id !== website.id) {
        throw new HttpError(404, 'Versione non trovata');
      }
      const snap = parseJson(row.snapshot_json, {});
      restore(tenantId, website, snap);
      const look = {
        theme: (snap.website && snap.website.theme) || website.theme,
        settings: (snap.website && snap.website.settings) || website.settings
      };
      // Una copia di sicurezza ripristina solo la bozza: non va online da sola.
      if (row.kind !== 'publish') {
        websitesRepo.update(website.id, tenantId, look);
        return { version: mapVersion(row), website: websitesRepo.findById(website.id) };
      }
      const clone = saveVersion(tenantId, website, 'publish', `Rollback a ${versionIdValue}`, snap);
      websitesRepo.update(website.id, tenantId, {
        ...look,
        status: 'published',
        published_snapshot_id: clone.id,
        published_at: new Date().toISOString()
      });
      return { version: mapVersion(clone), website: websitesRepo.findById(website.id) };
    },
    publishedPages(website) {
      const snap = publishedSnapshot(website);
      return (snap && snap.pages) || [];
    },
    isMediaPublished(tenantId, mediaId) {
      return websitesRepo.listByTenant(tenantId).some((site) => {
        if (site.status !== 'published') return false;
        const snap = publishedSnapshot(site);
        return Boolean(snap) && JSON.stringify(snap).includes(`"${mediaId}"`);
      });
    },
    renderPublished(website, pagePath, { basePath = '', baseUrl = '' } = {}) {
      const snap = publishedSnapshot(website);
      if (!snap) return null;
      const pages = snap.pages || [];
      const page = pagePath === '/' ? pages.find((p) => p.is_home) : pages.find((p) => p.path === pagePath);
      if (!page) return null;
      return renderDocument({
        website: snap.website,
        page,
        pages,
        sections: page.sections || [],
        navigation: snap.navigation || [],
        locale: snap.website.locale_default || 'it',
        basePath,
        canonicalUrl: baseUrl ? `${baseUrl}${page.path === '/' ? '/' : page.path}` : '',
        origin: baseUrl ? new URL(baseUrl).origin : ''
      });
    }
  };
}

module.exports = { createPublishingService };
