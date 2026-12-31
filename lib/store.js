const fs = require('fs'), path = require('path');
// تخزين JSON بسيط: كتابة مؤجلة وذرّية
class Store {
  constructor(dir) { this.dir = dir; this.data = {}; this.timers = {}; fs.mkdirSync(dir, { recursive: true }); }
  file(k) { return path.join(this.dir, k + '.json'); }
  get(k, def) {
    if (!(k in this.data)) {
      try { this.data[k] = JSON.parse(fs.readFileSync(this.file(k), 'utf8')); }
      catch (e) {
        if (e.code !== 'ENOENT') { try { fs.renameSync(this.file(k), this.file(k) + '.bad'); } catch {} }
        this.data[k] = def;
      }
    }
    return this.data[k];
  }
  set(k, v) { this.data[k] = v; clearTimeout(this.timers[k]); this.timers[k] = setTimeout(() => this.write(k), 300); }
  write(k) {
    clearTimeout(this.timers[k]); delete this.timers[k];
    const f = this.file(k);
    fs.writeFileSync(f + '.tmp', JSON.stringify(this.data[k])); fs.renameSync(f + '.tmp', f);
  }
  flush() { for (const k of Object.keys(this.timers)) this.write(k); }
}
module.exports = { Store };
