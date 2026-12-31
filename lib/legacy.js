// المحرك القديم (ويندوز 7 و8 و10 بنظام 32 بت): نوفّر له الواجهات الأحدث التي يستعملها تريكس
const { app, net } = require('electron'), old = +process.versions.electron.split('.')[0] < 30;
if (old) {
  app.on('web-contents-created', (_, w) => { if (!w.navigationHistory) Object.defineProperty(w, 'navigationHistory', { value: { canGoBack: () => w.canGoBack(), canGoForward: () => w.canGoForward(), goBack: () => w.goBack(), goForward: () => w.goForward() } }); });
  app.on('session-created', s => { if (!s.extensions) Object.defineProperty(s, 'extensions', { value: { loadExtension: (d, o) => s.loadExtension(d, o), removeExtension: id => s.removeExtension(id), getExtension: id => s.getExtension(id), getAllExtensions: () => s.getAllExtensions(), on: (e, f) => s.on(e, f), once: (e, f) => s.once(e, f), off: (e, f) => s.off(e, f), removeListener: (e, f) => s.removeListener(e, f) } }); });
  const { Readable } = require('stream');
  // بديل fetch: ما نحتاجه فقط (نص، بيانات، ملفات كبيرة)
  const get = (url, o = {}) => new Promise((ok, no) => {
    const r = net.request({ url: String(url), method: o.method || 'GET', redirect: 'follow' }), H = o.headers || {}; for (const [k, v] of H.entries ? H.entries() : Object.entries(H)) r.setHeader(k, v);
    r.on('error', no); r.on('response', x => { const all = () => new Promise((y, n) => { const b = []; x.on('data', c => b.push(c)); x.on('end', () => y(Buffer.concat(b))); x.on('error', n); }); let body; const h = n => { const v = x.headers[n.toLowerCase()]; return v == null ? null : [].concat(v).join(', '); };
      ok({ ok: x.statusCode >= 200 && x.statusCode < 300, status: x.statusCode, statusText: x.statusMessage, url: String(url), headers: { get: h, has: n => h(n) !== null }, get body() { return body = body || Readable.toWeb(Readable.from((async function* () { yield await all(); })())); }, text: async () => (await all()).toString('utf8'), json: async () => JSON.parse((await all()).toString('utf8')), arrayBuffer: async () => { const b = await all(); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } }); });
    if (o.body) r.write(typeof o.body === 'string' ? o.body : Buffer.from(o.body)); r.end();
  });
  if (!net.fetch) try { net.fetch = get; } catch {} if (!globalThis.fetch) globalThis.fetch = get;
}
module.exports = { old };
