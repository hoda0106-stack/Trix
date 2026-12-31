// قلب تريكس على الجوال: الدرع وسياسات الشبكة وتشغيل إضافات الصفحات
const { FiltersEngine, adsLists, adsAndTrackingLists, fullLists, fetchResources } = require('@ghostery/adblocker');
const { Shield, cleanUrl, hostOf, isAuth } = require('../../lib/shield');
const catalog = require('../../ui/catalog'), LANGS = require('../../ui/lang'), I = require('../../ui/i18n')(LANGS);
let set = {}, scripts = [], port, seq = 0; const wait = new Map(), tabs = new Map(), hosts = new Map();
const ext = id => { const e = set.ext || {}; return id in e ? !!e[id] : !!catalog.defaults[id]; };
const env = { ext, paused: h => !!((set.sites || {})[h] || {}).shieldOff, focusBlocked: h => (set.focusSites || []).some(s => s && (h === s || h.endsWith('.' + s))) };
const shield = new Shield([], env), send = (ev, d) => port && port.postMessage({ ev, d }), native = (m, d) => new Promise(r => { const q = ++seq; wait.set(q, r); port.postMessage({ q, m, d }); });

/* ---------- قوائم الحجب ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('trix', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const idb = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const q = f(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
const NAMES = ['ads', 'trackers', 'annoyances'];
const ready = (async () => {
  await Promise.all(NAMES.map(async n => {
    try { const b = await idb('readonly', s => s.get(n)).catch(() => null); if (b) { shield.engines[n] = FiltersEngine.deserialize(new Uint8Array(b)); return; } } catch {}
    try { shield.engines[n] = FiltersEngine.deserialize(new Uint8Array(await (await fetch('filters/' + n + '.bin')).arrayBuffer())); } catch (e) { console.error('filters', n, e); }
  }));
})();
async function update() {
  const groups = { ads: adsLists, trackers: adsAndTrackingLists.filter(u => !adsLists.includes(u)), annoyances: fullLists.filter(u => !adsAndTrackingLists.includes(u)) }, get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
  const res = await fetchResources(fetch.bind(globalThis)), out = {};
  for (const [n, urls] of Object.entries(groups)) { const e = FiltersEngine.parse((await Promise.all(urls.map(get))).join('\n'), { enableCompression: false }); e.updateResources(res, String(res.length)); out[n] = e; }
  for (const n of NAMES) { shield.engines[n] = out[n]; await idb('readwrite', s => s.put(out[n].serialize().buffer, n)); } reset(); return true;
}

/* ---------- تجهيز كل موقع قبل أن يبدأ تحميله ---------- */
const extMap = () => ({ ...Object.fromEntries(catalog.list.map(e => [e.id, ext(e.id)])), select: false }); // تحديد النص له قائمة أصلية على الجوال
const tr = s => { const c = set.ui || 'ar'; if (I.code !== c) I.set(c); return I.tr(s); };
const matches = (pat, url) => { const p = String(pat || '*').trim(); return p === '*' || new RegExp('^(https?://)?(www\\.)?' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '(/.*)?$', 'i').test(url); };
function bootFor(url) {
  const auth = isAuth(url), c = shield.cosmetics(url), m = extMap(); if (auth) for (const k in m) if (k !== 'passwords') m[k] = false;
  return { css: c.styles, boot: { ext: m, css: '', scripts: c.scripts, shield: !env.paused(hostOf(url)) && !auth && shield.active().length > 0, accent: set.accent, tr: (set.ui || 'ar') === 'ar' ? null : Object.fromEntries(LANGS.page.map(k => [k, tr(k)])), user: ext('userscripts') && !auth ? scripts.filter(s => s.on && matches(s.match, url)).map(s => ({ code: s.code, css: s.css })) : [] } };
}
async function prepare(url) {
  const h = hostOf(url); if (!h || hosts.has(h)) return hosts.get(h);
  const p = (async () => { await ready; const { css, boot } = bootFor(url), pat = `*://${h.includes(':') ? `[${h.replace(/[[\]]/g, '')}]` : h}/*`; return browser.contentScripts.register({ matches: [pat], runAt: 'document_start', allFrames: false, js: [{ code: 'globalThis.__trixBoot=' + JSON.stringify(boot) }, { file: 'content.js' }], css: css.trim() ? [{ code: css }] : [] }); })().catch(e => { console.error('prepare', h, e); hosts.delete(h); });
  hosts.set(h, p); if (hosts.size > 80) { const [k, v] = hosts.entries().next().value; hosts.delete(k); v.then(r => r && r.unregister()); } return p;
}
function reset() { for (const p of hosts.values()) p.then(r => r && r.unregister()); hosts.clear(); }

/* ---------- الشبكة ---------- */
const local = h => h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || !h.includes('.') || /^(\d+\.){3}\d+$/.test(h) || h.startsWith('['), all = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, site = u => hostOf(u).split('.').slice(-2).join('.');
const top = d => tabs.get(d.tabId) || (d.frameAncestors && d.frameAncestors.length ? d.frameAncestors.at(-1).url : d.documentUrl) || '';
const blocked = (d, kind) => { if (kind !== 'focus') shield.total++; send('blocked', { id: d.tabId, kind, url: d.url }); };
browser.webRequest.onBeforeRequest.addListener(async d => {
  if (d.tabId < 0 && d.type !== 'main_frame') return {}; const h = hostOf(d.url);
  if (d.type === 'main_frame') {
    if (ext('focus') && env.focusBlocked(h)) { blocked(d, 'focus'); return { cancel: true }; }
    let url = ext('cleanlinks') ? cleanUrl(d.url) : d.url; if (ext('https') && url.startsWith('http://') && d.method === 'GET' && !local(h) && !shield.httpOnly.has(h)) url = 'https://' + url.slice(7);
    if (url !== d.url) return { redirectUrl: url }; tabs.set(d.tabId, d.url); await prepare(d.url); limit(d); return {};
  }
  await ready; const img = d.type === 'image' || d.type === 'imageset'; if (ext('noimages') && img) return { cancel: true }; const t = top(d);
  if (isAuth(t) || (isAuth(d.url) && !/^(www|apis)\./.test(h))) return {};
  if (ext('nobeacon') && (d.type === 'beacon' || d.type === 'ping')) return { cancel: true };
  if (ext('social') && /(^|\.)(connect\.facebook\.net|platform\.(twitter|x|linkedin|instagram)\.com|assets\.pinterest\.com)$/.test(h)) return { cancel: true };
  const hit = shield.check(d.url, img ? 'image' : d.type, t); if (hit) { blocked(d, hit.name); return hit.redirect ? { redirectUrl: hit.redirect } : { cancel: true }; }
  limit(d); return {};
}, all, ['blocking']);
const third = d => { const t = top(d); return d.type !== 'main_frame' && t && !isAuth(d.url) && !isAuth(t) && !env.paused(hostOf(t)) && site(t) !== site(d.url); };
browser.webRequest.onBeforeSendHeaders.addListener(d => {
  let h = d.requestHeaders; const no = (...n) => { h = h.filter(x => !n.includes(x.name.toLowerCase())); };
  if (ext('gpc')) { no('dnt', 'sec-gpc'); h.push({ name: 'DNT', value: '1' }, { name: 'Sec-GPC', value: '1' }); } if (ext('thirdcookies') && third(d)) no('cookie');
  if (ext('noreferrer') && !isAuth(d.url)) { const r = h.find(x => x.name.toLowerCase() === 'referer'); if (r && site(r.value) !== site(d.url)) no('referer'); }
  if (ext('nocache')) { no('cache-control', 'pragma'); h.push({ name: 'Cache-Control', value: 'no-cache' }, { name: 'Pragma', value: 'no-cache' }); } return { requestHeaders: h };
}, all, ['blocking', 'requestHeaders']);
browser.webRequest.onHeadersReceived.addListener(d => {
  let h = d.responseHeaders; if (ext('nojs') && /frame$/.test(d.type)) h.push({ name: 'Content-Security-Policy', value: "script-src 'none'" }); if (ext('thirdcookies') && third(d)) h = h.filter(x => x.name.toLowerCase() !== 'set-cookie'); return { responseHeaders: h };
}, all, ['blocking', 'responseHeaders']);
// حد سرعة الإنترنت: دلو واحد لكل التبويبات
let next = 0; function limit(d) { const m = +set.netLimit; if (!m) return; try { const f = browser.webRequest.filterResponseData(d.requestId); let q = Promise.resolve(); f.ondata = e => { const now = Date.now(), ms = e.data.byteLength * 8 / (m * 1e6) * 1000; next = Math.max(now, next) + ms; const at = next; q = q.then(() => new Promise(r => setTimeout(r, Math.max(0, at - Date.now())))).then(() => f.write(e.data)).catch(() => {}); }; f.onstop = () => q.then(() => f.close()); f.onerror = () => {}; } catch {} }
browser.proxy.onRequest.addListener(() => { const m = /^(?:(https?|socks[45]?):\/\/)?([\w.-]+):(\d+)$/.exec(set.proxy || ''); if (!m) return { type: 'direct' }; const type = { https: 'https', socks4: 'socks4', socks5: 'socks', socks: 'socks' }[m[1]] || 'http'; return { type, host: m[2], port: +m[3], proxyDNS: type === 'socks' }; }, { urls: ['<all_urls>'] });

/* ---------- رسائل الصفحات (غير موثوقة) ---------- */
const originOf = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : ''; } catch { return ''; } }, users = new Map();
browser.runtime.onMessage.addListener((x, s) => {
  if (!s.tab || !x) return; const id = s.tab.id, d = x.d, o = s.frameId === 0 && ext('passwords') ? originOf(s.url) : '', arr = v => Array.isArray(v) ? v.filter(a => typeof a === 'string').slice(0, 5000) : [];
  switch (x.m) {
    case 'hello': return Promise.resolve(id);
    case 'late': return (async () => { if (s.frameId !== 0 || !originOf(s.url)) return; await ready; const { css, boot } = bootFor(s.url); if (css.trim()) await browser.tabs.insertCSS(id, { code: css, cssOrigin: 'user' }); await browser.tabs.executeScript(id, { code: 'globalThis.__trixBoot=globalThis.__trixBoot||' + JSON.stringify(boot) + ';1' }); await browser.tabs.executeScript(id, { file: 'content.js' }); })();
    case 'css': return typeof d.code === 'string' ? browser.tabs[d.on ? 'insertCSS' : 'removeCSS'](id, { code: d.code, cssOrigin: 'user', frameId: s.frameId }) : undefined;
    case 'icon': if (s.frameId === 0 && typeof d === 'string') send('icon', { id, url: d.slice(0, 2000) }); return;
    case 'page:cosmetics': return Promise.resolve(shield.cosmetics(s.url, { classes: arr(d.classes), ids: arr(d.ids), hrefs: arr(d.hrefs) }).styles.trim());
    case 'page:action': if (d && typeof d.data === 'string' && ['copy', 'search', 'translate', 'speak', 'note'].includes(d.type)) send('page', { id, type: d.type, data: d.data.slice(0, 5000) }); return;
    case 'page:user': if (o && typeof d === 'string') users.set(id, [o, d.slice(0, 300)]); return;
    case 'page:cred': { if (!o || !d || typeof d.pass !== 'string' || !d.pass || d.pass.length > 1000) return; const l = users.get(id); native('cred', { origin: o, user: String(d.user || (l && l[0] === o ? l[1] : '')).slice(0, 300), pass: d.pass }); return; }
    case 'page:logins': return o ? native('logins', { origin: o }) : Promise.resolve([]);
    case 'page:login': return o ? native('login', { origin: o, id: String(d) }) : Promise.resolve(null);
  }
});
browser.tabs.onRemoved.addListener(id => { tabs.delete(id); users.delete(id); });

/* ---------- أوامر الواجهة ---------- */
const cmd = {
  settings: async d => { set = d.settings || {}; scripts = d.userscripts || []; reset(); try { browser.privacy.network.webRTCIPHandlingPolicy.set({ value: ext('webrtc') ? 'default_public_interface_only' : 'default' }).catch(() => {}); } catch {} for (const t of await browser.tabs.query({})) { const m = extMap(); if (!isAuth(t.url || '')) browser.tabs.sendMessage(t.id, { c: 'page:ext', d: m }).catch(() => {}); } return true; },
  reader: async id => { await browser.tabs.executeScript(id, { file: 'reader.js' }); return (await browser.tabs.executeScript(id, { code: 'globalThis.__trixRead' }))[0]; },
  zoom: ({ id, z }) => browser.tabs.executeScript(id, { code: `document.documentElement.style.zoom=${+z || 1};1` }).then(() => true),
  // في الشاشة المصغرة يملأ الفيديو النافذة
  fill: async ({ id, on }) => (await browser.tabs.executeScript(id, { code: `(()=>{const k='__trixFill',o=document.getElementById(k);o&&o.remove();document.querySelectorAll('[data-trix-v]').forEach(v=>v.removeAttribute('data-trix-v'));if(!${!!on})return true;const v=[...document.querySelectorAll('video')].filter(v=>!v.paused).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];if(!v)return false;v.dataset.trixV=1;const s=document.createElement('style');s.id=k;s.textContent='html{overflow:hidden!important;background:#000!important}body *{visibility:hidden!important}video[data-trix-v]{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;transform:none!important;object-fit:contain!important;background:#000!important;z-index:2147483647!important}*:has(video[data-trix-v]){transform:none!important;filter:none!important;contain:none!important;will-change:auto!important;perspective:none!important}';document.documentElement.append(s);return true})()` }))[0],
  media: ({ id, on }) => browser.tabs.executeScript(id, { code: on ? `{const v=[...document.querySelectorAll('video,audio')].sort((a,b)=>b.clientWidth-a.clientWidth)[0];v&&v.play();1}` : `document.querySelectorAll('video,audio').forEach(v=>v.pause());1` }).then(() => true),
  http: h => { shield.httpOnly.add(String(h)); return true; }, update, total: () => shield.total, eval: d => browser.tabs.executeScript(d.id, { code: d.code }).then(r => r[0]),
};
function connect() {
  port = browser.runtime.connectNative('trix');
  port.onMessage.addListener(async x => { if (x.r !== undefined) { const w = wait.get(x.r); wait.delete(x.r); return w && w(x.d ?? null); } let d = null, e; try { d = await cmd[x.m](x.d); } catch (err) { e = String(err && err.message || err); } port.postMessage({ r: x.q, d: d === undefined ? null : d, e }); });
  port.onDisconnect.addListener(() => { port = null; setTimeout(connect, 500); }); send('ready', {});
}
connect();
