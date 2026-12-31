const { wrapAsync } = require('../utils/http-error');
const { renderDocument } = require('../renderer/render-site');
const { createPagesService } = require('../services/pages.service');
const { createSectionsService } = require('../services/sections.service');
const { createNavigationRepository } = require('../repositories/navigation.repository');

function createPreviewController(db) {
  const pagesService = createPagesService(db);
  const sectionsService = createSectionsService(db);
  const navRepo = createNavigationRepository(db);

  function send(res, opts) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(renderDocument(opts));
  }

  function context(req, pageId) {
    const page = pagesService.get(req.tenantId, req.website.id, pageId);
    return {
      website: req.website,
      page,
      pages: pagesService.list(req.tenantId, req.website.id),
      navigation: navRepo.list(req.tenantId, req.website.id),
      locale: req.website.locale_default || 'it'
    };
  }

  return {
    pagePreview: wrapAsync(async (req, res) => {
      const ctx = context(req, req.params.pageId);
      send(res, {
        ...ctx,
        sections: ctx.page.sections,
        interactive: req.query.interactive === '1',
        selectedId: req.query.selected || null,
        viewport: req.query.viewport || 'desktop'
      });
    }),

    livePreview: wrapAsync(async (req, res) => {
      const body = req.body || {};
      const pageId = body.pageId || req.params.pageId;
      const ctx = context(req, pageId);
      send(res, {
        ...ctx,
        website: { ...req.website, theme: body.theme || req.website.theme },
        page: { ...ctx.page, ...body.page },
        sections: Array.isArray(body.sections) ? body.sections : sectionsService.list(req.tenantId, req.website.id, pageId),
        interactive: true,
        selectedId: body.selectedId,
        viewport: body.viewport || 'desktop'
      });
    })
  };
}

module.exports = { createPreviewController };
