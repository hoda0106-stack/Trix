// كلمات السر: تُشفَّر بمفتاح نظام التشغيل ولا تُرسل إلا لنفس الموقع الذي حُفظت منه
const { safeStorage } = require('electron'), csv = require('./csv');
const originOf = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : ''; } catch { return ''; } };
class Logins {
  constructor(store) { this.s = store; }
  get ready() { return safeStorage.isEncryptionAvailable(); }
  all() { return this.s.get('logins', []); }
  list() { return this.all().map(({ id, origin, user, at }) => ({ id, origin, user, at })); }
  forOrigin(o) { return o ? this.all().filter(l => l.origin === o) : []; }
  reveal(l) { try { return safeStorage.decryptString(Buffer.from(l.pass, 'base64')); } catch { return null; } }
  known(o, user, pass) { const l = this.forOrigin(o).find(l => l.user === user); return l ? (this.reveal(l) === pass ? 'same' : 'update') : 'new'; }
  save(o, user, pass) {
    if (!this.ready || !o || !pass) return false; const enc = safeStorage.encryptString(pass).toString('base64'), a = this.all(), l = a.find(l => l.origin === o && l.user === user);
    if (l) { l.pass = enc; l.at = Date.now(); } else a.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), origin: o, user, pass: enc, at: Date.now() }); this.s.set('logins', a); return true;
  }
  remove(id) { this.s.set('logins', this.all().filter(l => l.id !== id)); }
  import(text) { const [head, ...rows] = csv(text), h = (head || []).map(x => x.trim().toLowerCase()), i = n => h.indexOf(n), u = i('url'), n = i('username'), p = i('password'); if (u < 0 || p < 0) return -1; let c = 0; for (const r of rows) if (r[p] && this.save(originOf(r[u]), r[n] || '', r[p])) c++; return c; }
}
module.exports = { Logins, originOf };
