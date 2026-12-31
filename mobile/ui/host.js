// يصل واجهة تريكس بالتطبيق الأصلي: نفس واجهة نسخة الكمبيوتر فوق محرك الجوال
(() => {
  let seq = 0; const wait = new Map(), on = {}, views = new Map(), early = [];
  const N = (m, a) => new Promise(r => { const id = ++seq; wait.set(id, r); window.TrixNative.send(JSON.stringify({ id, m, a: a === undefined ? null : a })); });
  window.__n = (id, d) => { const f = wait.get(id); wait.delete(id); f && f(d); };
  const emit = (n, d) => (on[n] || []).forEach(f => f(d));
  window.NATIVE = N; const bg = (m, d) => N('bg', { m, d });
  const gOf = wc => { for (const v of views.values()) if (v.wc === wc) return v; };

  /* عنصر الصفحة: بديل webview */
  const real = document.createElement.bind(document);
  document.createElement = (t, ...a) => t === 'webview' ? page() : real(t, ...a);
  function page() {
    const v = real('div'), g = 'g' + ++seq; v.className = 'gv'; Object.assign(v, { g, wc: -seq, b: false, f: false, url: '', title: '' }); let src = '', born = false;
    const fire = (n, o) => v.dispatchEvent(Object.assign(new Event(n), o)); v.fire = fire;
    const start = () => { if (born || !v.isConnected || !src) return; born = true; views.set(g, v); const adopt = v.adopt; N('web.new', { g, adopt, url: adopt ? '' : src, priv: v.getAttribute('partition') === 'trix-private' }).then(() => { fire('dom-ready'); layout(); }); };
    const set = v.setAttribute.bind(v); v.setAttribute = (k, x) => { set(k, x); if (k === 'src') { src = x; start(); } }; v.start = start;
    Object.assign(v, {
      getWebContentsId: () => v.wc, loadURL: async u => { v.quiet = 0; N('web.load', { g, url: u }); }, getURL: () => v.url, getTitle: () => v.title, canGoBack: () => v.b, canGoForward: () => v.f, goBack: () => N('web.do', { g, a: 'back' }), goForward: () => N('web.do', { g, a: 'fwd' }), reload: () => N('web.do', { g, a: 'reload' }), reloadIgnoringCache: () => N('web.do', { g, a: 'hard' }), stop: () => N('web.do', { g, a: 'stop' }),
      setZoomLevel: z => { v.z = z; v.wc > 0 && bg('zoom', { id: v.wc, z: 1.2 ** z }); }, setAudioMuted: m => N('web.mute', { g, on: m }), focus() {}, executeJavaScript: code => bg('eval', { id: v.wc, code }),
      findInPage: async (s, o = {}) => { const r = await N('web.find', { g, s: o.findNext ? '' : s, back: o.forward === false }); if (r) fire('found-in-page', { result: { activeMatchOrdinal: r.i, matches: r.n } }); }, stopFindInPage: () => N('web.find', { g, stop: true }),
    });
    return v;
  }
  new MutationObserver(() => { for (const [g, v] of views) if (!v.isConnected) { views.delete(g); N('web.close', { g }); } document.querySelectorAll('.gv').forEach(v => v.start && v.start()); layout(); }).observe(document, { childList: true, subtree: true });

  /* أين تظهر الصفحة، وأي لمسات تخص الواجهة */
  const MODAL = ['#pop', '#palette', '#panel', '#sheet', '#import', '#welcome', '#tabsheet', '.sug'], TOUCH = ['#toasts .toast', '#perms .perm', '#find']; let raf = 0, was = '';
  const seen = e => e && !e.hidden && e.isConnected && getComputedStyle(e).display !== 'none', rect = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(x => Math.round(x * 10) / 10); };
  function layout() { if (!raf) raf = requestAnimationFrame(() => { raf = 0;
    const show = []; for (const v of views.values()) { const p = v.closest('.pane'); if (p && p.classList.contains('on') && v.g !== MINI.g && !p.querySelector('.err,.reader')) show.push({ g: v.g, r: rect(v) }); }
    document.documentElement.classList.toggle('web', show.length > 0);
    const s = JSON.stringify({ w: innerWidth, show, modal: MODAL.some(q => seen(document.querySelector(q))), ui: TOUCH.flatMap(q => [...document.querySelectorAll(q)].filter(seen).map(rect)) }); if (s !== was) { was = s; N('layout', JSON.parse(s)); } }); }
  window.MINI = { g: null, async open(t) { const v = t.view; /* تبويب وُلد للتو: ننتظر حتى تُنشأ صفحته */ for (let i = 0; i < 60 && !views.has(v.g); i++) { v.start(); await new Promise(r => setTimeout(r, 50)); } MINI.g = v.g; MINI.t = t.id; layout(); if (await N('mini.open', { g: v.g, title: t.title || t.url }) === false && MINI.g === v.g) { MINI.g = MINI.t = null; layout(); } }, close() { if (!MINI.g) return; MINI.g = MINI.t = null; N('mini.close', {}); layout(); } };
  window.relayout = layout; addEventListener('resize', layout); new MutationObserver(layout).observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] }); document.addEventListener('transitionend', layout);

  /* أحداث التطبيق */
  const web = { start: (v, d) => { v.fire('did-start-navigation', { isMainFrame: true, url: d.url }); v.fire('did-start-loading'); }, stop: v => v.fire('did-stop-loading'),
    loc: (v, d) => { const same = v.url && v.url.split('#')[0] === d.url.split('#')[0] && v.url !== d.url; v.url = d.url; v.fire(same ? 'did-navigate-in-page' : 'did-navigate', { isMainFrame: true, url: d.url }); }, nav: (v, d) => { if (d.b != null) v.b = d.b; if (d.f != null) v.f = d.f; drawBar(); },
    title: (v, d) => { if (d.t) { v.title = d.t; v.fire('page-title-updated', { title: d.t }); } }, err: (v, d) => { if (v.quiet > Date.now()) return; v.fire('did-stop-loading'); v.fire('did-fail-load', { isMainFrame: true, errorCode: d.code, errorDescription: d.text, validatedURL: d.url }); }, crash: v => v.fire('render-process-gone'),
    tab: (v, d) => { v.wc = d.id; v.fire('dom-ready'); if (v.z) v.setZoomLevel(v.z); }, full: (v, d) => v.fire(d.on ? 'enter-html-full-screen' : 'leave-html-full-screen'), media: (v, d) => v.fire(d.on ? 'media-started-playing' : 'media-paused'), close: v => v.fire('close'), front: v => { const p = v.closest('.pane'); p && activate(p.dataset.id); } };
  const nat = {
    web: d => { const v = views.get(d.g); if (v) web[d.ev](v, d); }, icon: d => { const v = gOf(d.id); v && v.fire('page-favicon-updated', { favicons: [d.url] }); },
    blocked: d => { if (d.kind === 'focus') { const v = gOf(d.id) || [...views.values()].find(v => v.closest('.pane.on')); if (v) { v.quiet = Date.now() + 1500; if (v.wc < 0) { v.wc = d.id; v.fire('dom-ready'); } } } emit('blocked', d); },
    newweb: d => { const t = newTab({ url: d.url || 'about:blank', priv: d.priv, after: (T.list.find(t => t.view && t.view.g === d.from) || {}).id, adopt: d.adopt }); relayout(); return t; },
    ctx: d => ctxMenu(d), back: () => goBackOnce(), open: d => emit('open', { url: /^[a-z][\w-]*:\/\//i.test(d.url) ? d.url : toUrl(d.url) }), prompt: d => promptSheet(d), kb: on => { document.documentElement.classList.toggle('kb', on); layout(); }, spoke: end => { if (end) speaking = false; }, mini: d => miniEvent(d.a), exts: l => { emit('crx', l); }, dlist: d => emit('dl', d),
  };
  window.__e = (n, d) => { if (!window.READY && n !== 'icon') return early.push([n, d]); nat[n] ? nat[n](d) : emit(n, d); };
  window.goLive = () => { window.READY = true; early.splice(0).forEach(([n, d]) => window.__e(n, d)); };

  /* نفس أوامر نسخة الكمبيوتر */
  const push = async () => bg('settings', { settings: await get('settings'), userscripts: S.userscripts }), get = async k => k === 'settings' ? S.set : S[k];
  const flags = () => N('flags', Object.fromEntries(['popups', 'nonotify', 'nolocation', 'select', 'passwords', 'noautoplay', 'gpc', 'clearexit'].map(k => [k, has(k)]).concat([['dns', S.set.dns || ''], ['ground', getComputedStyle(document.documentElement).getPropertyValue('--g').trim()], ['lang', S.set.ui || 'ar'], ['t', { search: tr('بحث'), translate: tr('ترجمة'), speak: tr('استماع'), note: tr('ملاحظة') }]])));
  const GONE = 'هذا الأمر غير متاح على الجوال';
  const H = {
    init: async () => { if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true })); const d = await N('init'); S.versions = d.versions; if (d.start && !/^https?:/.test(d.start)) d.start = toUrl(d.start); setTimeout(goLive); return { settings: {}, tabs: null, history: [], bookmarks: [], notes: '', todos: [], userscripts: [], dials: null, downloads: [], wallpaper: '', ...d.data, devices: DEVICES(d.engine), crx: d.crx || [], start: d.start, mem: d.mem, os: 'android', versions: d.versions }; },
    save: async ({ key, value }) => { await N('save', { key, value: JSON.stringify(value) }); if (key === 'settings' || key === 'userscripts') { clearTimeout(H.t); H.t = setTimeout(() => { push(); flags(); }, 120); if (H.first !== false) { H.first = false; clearTimeout(H.t); /* الواجهة لا تنتظر محرك المواقع: أول موقع هو الذي ينتظره */ push(); await flags(); } } },
    device: async ({ id, device }) => { const v = gOf(id), d = S.devices.find(d => d.id === device); return v && N('web.agent', { g: v.g, desktop: !!d && d.kind === 'desktop', ua: d ? d.ua || '' : '' }); },
    metrics: async () => { const m = await N('metrics'); m.blocked = await Promise.race([bg('total'), new Promise(r => setTimeout(r, 800, 0))]) || 0; m.tabs = {}; return m; },
    shot: async ({ id, full }) => { const r = await N('web.shot', { g: gOf(id).g, full: !!full }); if (!r) throw 0; return r; }, reader: id => bg('reader', id), print: id => N('web.print', { g: gOf(id).g }), pdf: id => N('web.pdf', { g: gOf(id).g }),
    dl: d => N('dl', d), openfile: f => N('openfile', f), win: a => a === 'full' ? N('full') : null, clear: d => N('clear', d), perm: d => N('perm', d), 'filters:update': async () => (await bg('update')) === true || { error: 'net' }, 'http:allow': h => bg('http', h), copy: t => N('copy', t), qr: t => QR(t),
    active: wc => { const v = gOf(wc); return v && N('web.active', { g: v.g }); }, 'crx:remove': id => N('ext.remove', id), 'crx:open': id => N('ext.options', id), 'crx:install': url => N('ext.install', url), 'crx:click': id => N('ext.click', { id, g: (cur().view || {}).g || '' }),
    'login:list': () => N('login.list'), 'login:answer': d => N('login.answer', d), 'login:reveal': id => N('login.reveal', id), 'login:remove': id => N('login.remove', id),
    'login:import': async () => { const t = await N('pick', { type: '*/*' }); return t == null ? null : importCsv(t); }, 'import:html': async () => { const t = await N('pick', { type: 'text/html' }); return t == null ? null : parseMarks(t); },
    wallpaper: () => N('wallpaper'), pip: async wc => { const v = gOf(wc); if (!v) return false; run('mini'); return true; }, mini: async () => 'page', cpu: async () => {}, limits: async () => {}, opened: async () => {}, proxy: async () => {}, dns: async () => {}, devtools: async () => toast(GONE), 'crx:add': async () => null,
  };
  // القراءة الصوتية: محرك النظام بدل محرك الصفحة
  let speaking = false; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { get speaking() { return speaking; }, cancel() { speaking = false; N('speak', { stop: true }); }, getVoices: () => [{ lang: 'ar' }, { lang: 'en' }], speak(u) { const add = speaking; speaking = true; N('speak', { text: u.text, lang: u.lang, add }).then(r => { if (r !== 'ok') { speaking = false; toast('جهازك لا يحتوي صوتاً لهذه اللغة. ثبّته من إعدادات القراءة الصوتية في الجوال.'); } }); } } });
  window.trix = { on: (n, f) => { (on[n] = on[n] || []).push(f); }, call: async (c, d) => { if (!H[c]) throw new Error(c); return H[c](d); } };
  const DEVICES = v => { const fx = os => `Mozilla/5.0 (${os}; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`, ios = d => `Mozilla/5.0 (${d}; CPU ${d === 'iPad' ? '' : 'iPhone '}OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1`;
    return [{ id: 'windows', name: 'كمبيوتر ويندوز', kind: 'desktop', ua: fx('Windows NT 10.0; Win64; x64') }, { id: 'mac', name: 'كمبيوتر ماك', kind: 'desktop', ua: fx('Macintosh; Intel Mac OS X 10.15') }, { id: 'linux', name: 'كمبيوتر لينكس', kind: 'desktop', ua: '' }, { id: 'iphone', name: 'آيفون', kind: 'phone', ua: ios('iPhone') }, { id: 'ipad', name: 'آيباد', kind: 'tablet', ua: ios('iPad') }]; };
})();
