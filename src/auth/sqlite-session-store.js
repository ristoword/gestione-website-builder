/** Sessioni su SQLite: i login sopravvivono a riavvii e deploy (se il file è su volume). */
const session = require('express-session');

class SqliteSessionStore extends session.Store {
  constructor(db) {
    super();
    db.exec('CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL)');
    this.q = {
      get: db.prepare('SELECT data FROM sessions WHERE sid = ? AND expires > ?'),
      set: db.prepare('INSERT OR REPLACE INTO sessions (sid, data, expires) VALUES (?, ?, ?)'),
      del: db.prepare('DELETE FROM sessions WHERE sid = ?'),
      prune: db.prepare('DELETE FROM sessions WHERE expires <= ?')
    };
  }

  run(cb, fn) {
    try {
      cb && cb(null, fn());
    } catch (err) {
      cb && cb(err);
    }
  }

  expiry(sess) {
    return sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + 86400000;
  }

  get(sid, cb) {
    this.run(cb, () => {
      const row = this.q.get.get(sid, Date.now());
      return row ? JSON.parse(row.data) : null;
    });
  }

  set(sid, sess, cb) {
    this.run(cb, () => {
      this.q.prune.run(Date.now());
      this.q.set.run(sid, JSON.stringify(sess), this.expiry(sess));
    });
  }

  destroy(sid, cb) {
    this.run(cb, () => {
      this.q.del.run(sid);
    });
  }

  touch(sid, sess, cb) {
    this.set(sid, sess, cb);
  }
}

module.exports = { SqliteSessionStore };
