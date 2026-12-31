// الترجمة: النص العربي هو المفتاح. لغة بلا ترجمة لنص معيّن ترجع للإنجليزية
(function (f) { if (typeof module === 'object') module.exports = f; else window.I18N = f; })(function (LANGS) {
  let code = 'ar', d = {}, tpl = [], heads = []; const ar = /[\u0600-\u06ff]/, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mem = new Map();
  function set(c) { code = LANGS[c] ? c : 'ar'; mem.clear(); d = code === 'ar' ? {} : { ...LANGS.en, ...LANGS[code] }; const ks = Object.keys(d); tpl = ks.filter(k => k.includes('{}')).sort((a, b) => b.length - a.length).map(k => [new RegExp('^' + esc(k).replace(/\\\{\\\}/g, '([^·]*?)') + '$', 's'), d[k]]); heads = LANGS.heads.filter(k => d[k]).sort((a, b) => b.length - a.length); }
  function one(s, loose) {
    if (d[s]) return d[s]; if (!loose) return s;
    if (s.includes('\n')) return s.split('\n').map(x => tr(x)).join('\n');
    if (s.includes(' · ')) return s.split(' · ').map(x => tr(x)).join(' · ');
    for (const [r, v] of tpl) { const m = s.match(r); if (m) { let i = 1; return v.replace(/\{\}/g, () => tr(m[i++])); } }
    for (const k of heads) if (s.startsWith(k + ' ')) return d[k] + ' ' + tr(s.slice(k.length + 1));
    const u = s.match(/^([\d.,]+)( ?)(.+)$/); if (u && d[u[3]]) return u[1] + ' ' + d[u[3]]; const w = s.match(/^(.+?) \((\d+)\)$/); if (w) return tr(w[1]) + ` (${w[2]})`; const q = s.match(/^(.*)\/ث$/); if (q) return tr(q[1]) + '/s'; return s;
  }
  function tr(s, loose = true) { if (code === 'ar' || typeof s !== 'string' || !ar.test(s)) return s; const k = (loose ? 1 : 0) + s; if (mem.has(k)) return mem.get(k); const [, a, m, b] = s.match(/^(\s*)([\s\S]*?)(\s*)$/), v = a + one(m, loose) + b; if (mem.size > 4000) mem.clear(); mem.set(k, v); return v; }
  return { tr, set, get code() { return code; }, rtl: () => ['ar', 'fa', 'ur'].includes(code) };
});
if (typeof window === 'object' && window.LANGS) {
  const I = window.I = I18N(LANGS), src = new WeakMap(), AT = ['title', 'placeholder', 'aria-label']; window.tr = I.tr;
  // أسماء اللغات بلغتها، من المتصفح نفسه
  const nameIn = (c, l) => { try { const n = new Intl.DisplayNames([l], { type: 'language' }).of(c); return n && n !== c ? n[0].toLocaleUpperCase(l) + n.slice(1) : null; } catch { return null; } };
  window.langName = c => c === 'ar' ? 'العربية' : nameIn(c, c) || nameIn(c, 'en') || c; window.langLabel = c => nameIn(c, I.code) || nameIn(c, 'en') || c;
  const skip = e => e && e.closest && e.closest('[data-raw]');
  const text = n => { const p = n.parentElement; if (!p || skip(p)) return; let o = src.get(n); if (!o || o.now !== n.data) src.set(n, o = { ar: n.data }); const v = I.tr(o.ar, p.dir !== 'auto'); o.now = v; if (n.data !== v) n.data = v; };
  const attrs = e => { if (skip(e)) return; let o = src.get(e); if (!o) src.set(e, o = {}); for (const a of AT) { const c = e.getAttribute(a); if (c == null) continue; if (!o[a] || o[a].now !== c) o[a] = { ar: c }; const v = I.tr(o[a].ar); o[a].now = v; if (c !== v) e.setAttribute(a, v); } };
  const walk = r => { if (r.nodeType === 3) return text(r); if (r.nodeType !== 1) return; attrs(r); const w = document.createTreeWalker(r, 5); let n; while ((n = w.nextNode())) n.nodeType === 3 ? text(n) : attrs(n); };
  new MutationObserver(l => { if (I.code === 'ar' && !I.used) return; for (const m of l) if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') text(m.target); else attrs(m.target); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: AT });
  window.setLang = c => { if (c !== 'ar' || I.code !== 'ar') { if (!I.used) { I.used = true; walk(document.body); } I.set(c); } document.documentElement.lang = I.code; document.documentElement.dir = I.rtl() ? 'rtl' : 'ltr'; walk(document.body); };
}
