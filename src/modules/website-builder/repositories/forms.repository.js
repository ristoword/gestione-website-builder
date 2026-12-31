const { formId, submissionId } = require('../ids');
const { parseJson } = require('../utils/json');

function createFormsRepository(db) {
  const findForm = db.prepare('SELECT * FROM forms WHERE website_id = ? LIMIT 1');
  const insertForm = db.prepare(`
    INSERT INTO forms (id, website_id, tenant_id, name, fields_json, settings_json, created_at, updated_at)
    VALUES (?, ?, ?, 'Contatti', '[]', '{}', ?, ?)
  `);
  const insertSubmission = db.prepare(`
    INSERT INTO form_submissions (id, form_id, website_id, tenant_id, payload_json, ip_hash, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const list = db.prepare(
    'SELECT * FROM form_submissions WHERE tenant_id = ? AND website_id = ? ORDER BY created_at DESC LIMIT 500'
  );
  const remove = db.prepare('DELETE FROM form_submissions WHERE id = ? AND tenant_id = ? AND website_id = ?');

  return {
    addSubmission(website, payload, ipHash) {
      const now = new Date().toISOString();
      let form = findForm.get(website.id);
      if (!form) {
        insertForm.run(formId(), website.id, website.tenant_id, now, now);
        form = findForm.get(website.id);
      }
      const id = submissionId();
      insertSubmission.run(id, form.id, website.id, website.tenant_id, JSON.stringify(payload), ipHash || null, now);
      return id;
    },
    list(tenantId, websiteId) {
      return list.all(tenantId, websiteId).map((r) => ({ id: r.id, created_at: r.created_at, ...parseJson(r.payload_json, {}) }));
    },
    remove(tenantId, websiteId, id) {
      return remove.run(id, tenantId, websiteId).changes > 0;
    }
  };
}

module.exports = { createFormsRepository };
