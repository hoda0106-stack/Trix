// النقل من متصفح آخر على نفس الجهاز، بطلب صريح من المستخدم.
// المفضلة والسجل تُقرأ من ملفات المتصفح. كوكيز فايرفوكس كذلك.
// متصفحات كروم تشفّر الدخول وكلمات السر بمفتاح خاص بها، ولا نحاول تجاوزه: ينقلها صاحبها بنفسه عبر إضافة صغيرة وملف CSV.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const H = () => process.env.TRIX_IMPORT_HOME || os.homedir(), win = process.platform === 'win32', mac = process.platform === 'darwin';
const loc = p => win ? path.join(process.env.LOCALAPPDATA || path.join(H(), 'AppData/Local'), p) : '', roam = p => win ? path.join(process.env.APPDATA || path.join(H(), 'AppData/Roaming'), p) : '';
const at = (w, m, l) => win ? w : path.join(H(), mac ? 'Library/Application Support/' + m : l);
const DEFS = () => [
  ['chrome', 'كروم', at(loc('Google/Chrome/User Data'), 'Google/Chrome', '.config/google-chrome'), 'chrome'], ['brave', 'بريف', at(loc('BraveSoftware/Brave-Browser/User Data'), 'BraveSoftware/Brave-Browser', '.config/BraveSoftware/Brave-Browser'), 'brave'],
  ['edge', 'إيدج', at(loc('Microsoft/Edge/User Data'), 'Microsoft Edge', '.config/microsoft-edge'), 'edge'], ['opera', 'أوبرا', at(roam('Opera Software/Opera Stable'), 'com.operasoftware.Opera', '.config/opera'), 'opera'],
  ['operagx', 'أوبرا GX', at(roam('Opera Software/Opera GX Stable'), 'com.operasoftware.OperaGX', '.config/opera-gx'), 'opera'], ['vivaldi', 'فيفالدي', at(loc('Vivaldi/User Data'), 'Vivaldi', '.config/vivaldi'), 'vivaldi'],
  ['chromium', 'كروميوم', at(loc('Chromium/User Data'), 'Chromium', '.config/chromium'), 'chrome'], ['firefox', 'فايرفوكس', at(roam('Mozilla/Firefox/Profiles'), 'Firefox/Profiles', '.mozilla/firefox'), 'firefox'],
];
const has = f => { try { return fs.statSync(f).size > 0; } catch { return false; } }, mtime = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
const sub = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(x => x.isDirectory()).map(x => path.join(d, x.name)); } catch { return []; } };
function find() {
  const out = [];
  for (const [id, name, dir, scheme] of DEFS()) {
    if (id === 'firefox') { const p = sub(dir).filter(d => has(path.join(d, 'places.sqlite'))).sort((a, b) => mtime(path.join(b, 'places.sqlite')) - mtime(path.join(a, 'places.sqlite'))); if (p[0]) out.push({ id, name, kind: 'firefox', scheme, dir: p[0] }); continue; }
    const p = [dir, ...sub(dir)].filter(d => has(path.join(d, 'History')) || has(path.join(d, 'Bookmarks'))).sort((a, b) => mtime(path.join(b, 'History')) - mtime(path.join(a, 'History'))); if (p[0]) out.push({ id, name, kind: 'chromium', scheme, dir: p[0] });
  }
  return out;
}
// المتصفح الآخر قد يكون مفتوحاً ويقفل ملفه، لذلك نقرأ من نسخة مؤقتة ثم نحذفها
// القارئ القديم لا يقرأ سجل WAL، فندمج صفحاته المكتملة في النسخة قبل فتحها
function mergeWal(f) {
  const db = fs.readFileSync(f), w = has(f + '-wal') ? fs.readFileSync(f + '-wal') : Buffer.alloc(0); let out = db;
  if (w.length > 32) {
    const size = w.readUInt32BE(8), salt = w.subarray(16, 24), pages = new Map(); let tx = [], total = 0;
    for (let o = 32; o + 24 + size <= w.length; o += 24 + size) { if (!w.subarray(o + 8, o + 16).equals(salt)) break; tx.push([w.readUInt32BE(o), w.subarray(o + 24, o + 24 + size)]); const n = w.readUInt32BE(o + 4); if (n) { total = n; for (const [k, v] of tx) pages.set(k, v); tx = []; } }
    if (total) { out = Buffer.alloc(total * size); db.copy(out, 0, 0, Math.min(db.length, out.length)); for (const [k, v] of pages) if (k <= total) v.copy(out, (k - 1) * size); }
  }
  if (out.length > 20) out[18] = out[19] = 1; fs.writeFileSync(f, out); fs.rmSync(f + '-wal', { force: true });
}
function query(file, sql) {
  if (!has(file)) return []; let DB; try { DB = require('node:sqlite').DatabaseSync; } catch { DB = require('node-sqlite3-wasm').Database; } const t = fs.mkdtempSync(path.join(os.tmpdir(), 'trix-im-')), c = path.join(t, 'db');
  try { fs.copyFileSync(file, c); for (const x of ['-wal', '-journal']) if (has(file + x)) fs.copyFileSync(file + x, c + x); if (!DB.prototype.prepare || DB.prototype.all) mergeWal(c); const db = new DB(c); try { return db.all ? db.all(sql) : db.prepare(sql).all(); } finally { db.close(); } } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
const web = u => /^https?:\/\//.test(u || '');
function bookmarks(b) {
  if (b.kind === 'firefox') return query(path.join(b.dir, 'places.sqlite'), 'SELECT p.url url, COALESCE(b.title,p.title,\'\') title FROM moz_bookmarks b JOIN moz_places p ON p.id=b.fk WHERE b.type=1 ORDER BY b.dateAdded DESC').filter(x => web(x.url)).map(x => ({ url: x.url, title: x.title || x.url }));
  const f = path.join(b.dir, 'Bookmarks'), out = []; if (!has(f)) return out; const walk = n => { if (n.type === 'url' && web(n.url)) out.push({ url: n.url, title: n.name || n.url }); (n.children || []).forEach(walk); }; Object.values(JSON.parse(fs.readFileSync(f, 'utf8')).roots || {}).forEach(r => r && typeof r === 'object' && walk(r)); return out;
}
function history(b) {
  const l = b.kind === 'firefox' ? query(path.join(b.dir, 'places.sqlite'), 'SELECT url, title, last_visit_date/1000.0 at FROM moz_places WHERE last_visit_date IS NOT NULL AND hidden=0 ORDER BY last_visit_date DESC LIMIT 3000')
    : query(path.join(b.dir, 'History'), 'SELECT url, title, last_visit_time/1000.0-11644473600000.0 at FROM urls WHERE hidden=0 ORDER BY last_visit_time DESC LIMIT 3000');
  return l.filter(x => web(x.url)).map(x => ({ url: x.url, title: x.title || x.url, at: Math.round(x.at) }));
}
const SAME = { no_restriction: 'no_restriction', none: 'no_restriction', lax: 'lax', strict: 'strict' };
function firefoxCookies(b) {
  const now = Date.now() / 1000; return query(path.join(b.dir, 'cookies.sqlite'), "SELECT name,value,host,path,CAST(expiry AS REAL) expiry,isSecure,isHttpOnly,sameSite FROM moz_cookies WHERE originAttributes=''")
    .map(c => ({ name: c.name, value: c.value, domain: c.host, hostOnly: !c.host.startsWith('.'), path: c.path, secure: !!c.isSecure, httpOnly: !!c.isHttpOnly, sameSite: { 0: c.isSecure ? 'no_restriction' : 'unspecified', 1: 'lax', 2: 'strict' }[c.sameSite] || 'unspecified', expirationDate: c.expiry > 1e11 ? c.expiry / 1000 : c.expiry })).filter(c => c.expirationDate > now);
}
async function setCookies(ses, list) {
  let n = 0; const sites = new Set(), one = async c => {
    if (!c || typeof c.name !== 'string' || typeof c.value !== 'string' || typeof c.domain !== 'string' || !c.domain) return; const h = c.domain.replace(/^\./, ''), d = { url: `http${c.secure ? 's' : ''}://${h}${c.path || '/'}`, name: c.name, value: c.value, path: c.path || '/', secure: !!c.secure, httpOnly: !!c.httpOnly, sameSite: SAME[c.sameSite] || 'unspecified' };
    if (!c.hostOnly && !c.name.startsWith('__Host-')) d.domain = c.domain; if (c.expirationDate) d.expirationDate = +c.expirationDate; try { await ses.cookies.set(d); n++; sites.add(h.split('.').slice(-2).join('.')); } catch {}
  };
  for (let i = 0; i < list.length; i += 100) await Promise.all(list.slice(i, i + 100).map(one)); await ses.cookies.flushStore(); return { cookies: n, sites: sites.size };
}

/* ناقل الدخول: إضافة صغيرة يثبّتها المستخدم في متصفحه القديم. ترسل مباشرة لهذا الجهاز فقط، برمز صالح لمرة واحدة */
let srv, timer; const stop = () => { clearTimeout(timer); if (srv) { srv.close(); if (srv.closeAllConnections) srv.closeAllConnections(); else srv.closeIdle(); srv = null; } };
function bridge(dir, text, done) {
  stop(); const code = crypto.randomBytes(24).toString('hex');
  srv = http.createServer((q, r) => {
    const end = (s, m) => { r.writeHead(s, { 'content-type': 'text/plain', connection: 'close' }); r.end(m); }, a = Buffer.from(String(q.headers['x-trix-code'] || '')), b = Buffer.from(code);
    if (q.method !== 'POST' || !/^127\.0\.0\.1:\d+$/.test(q.headers.host || '') || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return end(403, 'no');
    let s = '', len = 0; q.on('data', d => { len += d.length; if (len > 4e7) return q.destroy(); s += d; }).setEncoding('utf8');
    q.on('end', async () => { try { const l = JSON.parse(s); if (!Array.isArray(l)) throw 0; const n = await done(l); end(200, String(n.cookies)); stop(); fs.rmSync(dir, { recursive: true, force: true }); } catch { end(400, 'bad'); } });
  });
  const open = new Set(); srv.on('connection', c => { open.add(c); c.on('close', () => open.delete(c)); }); srv.closeIdle = () => setTimeout(() => open.forEach(c => c.destroy()), 500);
  return new Promise((ok, no) => srv.once('error', no).listen(0, '127.0.0.1', () => {
    timer = setTimeout(() => { stop(); fs.rmSync(dir, { recursive: true, force: true }); }, 15 * 6e4); timer.unref();
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const w = (f, s) => fs.writeFileSync(path.join(dir, f), s);
    fs.copyFileSync(path.join(__dirname, '../assets/icon.png'), path.join(dir, 'icon.png'));
    w('manifest.json', JSON.stringify({ manifest_version: 3, name: text.name, version: '1.0', permissions: ['cookies'], host_permissions: ['http://*/*', 'https://*/*'], icons: { 128: 'icon.png' }, action: { default_popup: 'popup.html', default_icon: 'icon.png' } }));
    w('popup.html', `<!doctype html><html dir="${text.dir}"><meta charset="utf-8"><style>body{width:270px;margin:0;padding:18px;font:15px/1.6 "Segoe UI",Tahoma,sans-serif;background:#0f2f39;color:#e9f3f3}button{all:unset;box-sizing:border-box;width:100%;text-align:center;background:#ff5d47;color:#0d1c21;font-weight:600;padding:9px;border-radius:9px;cursor:pointer}</style><p>${text.about}</p><button>${text.go}</button><script src="popup.js"></script></html>`);
    w('popup.js', `const b=document.querySelector('button'),p=document.querySelector('p');b.onclick=async()=>{b.remove();try{const l=await chrome.cookies.getAll({});const r=await fetch('http://127.0.0.1:${srv.address().port}/',{method:'POST',headers:{'x-trix-code':'${code}'},body:JSON.stringify(l)});if(!r.ok)throw 0;p.textContent=${JSON.stringify(text.ok)}}catch{p.textContent=${JSON.stringify(text.fail)}}};`);
    ok(dir);
  }));
}
// ملف مفضلة مصدّر من أي متصفح
const parseHtml = t => [...t.matchAll(/<a\s[^>]*href="(https?:[^"]+)"[^>]*>([^<]*)/gi)].map(m => { const d = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); return { url: d(m[1]), title: d(m[2]).trim() || d(m[1]) }; });
module.exports = { find, bookmarks, history, firefoxCookies, setCookies, bridge, stop, parseHtml };
