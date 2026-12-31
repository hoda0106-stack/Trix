// التبويبات والصفحات
const SPACES = [['main', 'الرئيسية', 'home'], ['work', 'العمل', 'briefcase'], ['play', 'الألعاب', 'game'], ['fun', 'الترفيه', 'tv']];
const T = { list: [], cur: null, split: null, space: 'main', closed: [] };
const PAGES = { start: ['تبويب جديد', 'home'], games: ['ألعاب', 'game'], extensions: ['الإضافات', 'puzzle'], settings: ['الإعدادات', 'settings'] };
const tab = id => T.list.find(t => t.id === id), cur = () => tab(T.cur);
const byWc = id => T.list.find(t => t.wc === id);
const visible = t => t && (t.id === T.cur || t.id === T.split);
const inSpace = () => T.list.filter(t => t.pin || t.space === T.space);
const saveTabs = () => save('tabs', () => { const l = T.list.filter(t => !t.priv && (t.page || isWeb(t.url))); return { list: l.map(({ url, title, icon, pin, space, page, device }) => ({ url, title, icon, pin, space, page, device })), cur: l.findIndex(t => t.id === T.cur), space: T.space }; });

function newTab(o = {}) {
  const t = { id: uid(), url: '', title: '', icon: '', space: T.space, last: Date.now(), blocked: {}, hosts: new Map(), zoom: 0, ...o };
  if (!t.url && !t.page) t.page = 'start'; if (t.page) t.title = PAGES[t.page][0];
  const i = o.after ? T.list.findIndex(x => x.id === o.after) : -1; i < 0 ? T.list.push(t) : T.list.splice(i + 1, 0, t); delete t.after;
  if (!o.asleep) o.bg ? ensure(t) : activate(t.id); delete t.bg; drawTabs(); saveTabs(); return t;
}
function openUrl(url, o = {}) {
  if (has('nodupes') && !o.priv) { const d = T.list.find(t => t.url === url && !t.priv); if (d) return activate(d.id); }
  const c = cur(); if (!o.fresh && c && c.page === 'start' && !!c.priv === !!o.priv && !o.bg) return go(c, url);
  snd.tick(1100); return newTab({ url, bg: o.bg, priv: o.priv, after: o.after, token: o.token });
}
function openPage(page) { const t = T.list.find(t => t.page === page); if (t) return activate(t.id); const c = cur(); if (c && c.page === 'start') { c.page = page; c.title = PAGES[page][0]; c.pane && c.pane.remove(); c.pane = null; activate(c.id); saveTabs(); } else newTab({ page }); }
function go(t, url) {
  t.err = null; t.url = url; t.hold = true;
  if (t.page) { t.page = null; t.title = host(url); t.pane && t.pane.remove(); t.pane = t.view = null; }
  if (t.view && t.ready) { showErr(t); t.view.loadURL(url).catch(() => {}); } else { ensure(t); }
  if (visible(t)) activate(t.id); drawTabs(); saveTabs();
}
const ENGINES = { google: ['جوجل', 'https://www.google.com/search?q='], duck: ['دك دك جو', 'https://duckduckgo.com/?q='], bing: ['بينج', 'https://www.bing.com/search?q='], brave: ['بريف', 'https://search.brave.com/search?q='], youtube: ['يوتيوب', 'https://www.youtube.com/results?search_query='], wiki: ['ويكيبيديا', 'https://ar.wikipedia.org/w/index.php?search='] };
const searchUrl = (q, e) => (ENGINES[e || S.set.engine] || ENGINES.google)[1] + encodeURIComponent(q);
function toUrl(s) {
  s = s.trim(); if (!s) return ''; if (/^(https?|file):\/\//i.test(s)) return s;
  if (/^(localhost|(\d{1,3}\.){3}\d{1,3}|\[[\da-f:]+\])(:\d+)?([/?#].*)?$/i.test(s)) return 'http://' + s;
  if (!/\s/.test(s) && /^[^\s/?#@]+\.[\p{L}]{2,}(:\d+)?([/?#].*)?$/u.test(s)) return 'https://' + s;
  return searchUrl(s);
}

/* إنشاء الصفحة الفعلية */
function ensure(t) {
  if (t.pane) return t.pane;
  t.pane = h('div.pane', { onmousedown: () => { if (T.split === t.id) swapFocus(); } }); t.pane.dataset.id = t.id; $('#stage').append(t.pane);
  if (t.page) { t.pane.classList.add('inner'); RENDER[t.page](t.pane, t); return t.pane; }
  t.ready = false; const v = t.view = document.createElement('webview'); v.setAttribute('partition', t.priv ? 'trix-private' : 'persist:trix'); v.setAttribute('allowpopups', '');
  let first = t.device ? t.url : null; v.setAttribute('src', first ? 'about:blank' : t.url);
  const ev = (n, f) => v.addEventListener(n, f);
  const link = () => { try { t.wc = v.getWebContentsId(); } catch { return; } const q = early.get(t.wc); if (q) { early.delete(t.wc); q.forEach(onBlocked); } };
  ev('did-attach', () => { link(); if (t.token && t.wc) { call('opened', { token: t.token, id: t.wc }); t.token = 0; } });
  ev('dom-ready', async () => { link(); t.ready = true; if (t.token) { call('opened', { token: t.token, id: t.wc }); t.token = 0; } if (t.id === T.cur && !t.priv) call('active', t.wc); if (S.set.cpu > 1) call('cpu', { rate: S.set.cpu }); if (t.zoom) v.setZoomLevel(t.zoom); if (first) { const u = first; first = null; await applyDevice(t); v.loadURL(u).catch(() => {}); } if (t.muted) v.setAudioMuted(true); });
  ev('did-start-loading', () => { t.loading = true; drawTab(t); }); ev('did-stop-loading', () => { t.loading = false; drawTab(t); });
  const nav = u => { if (u === 'about:blank') return; t.url = u; if (!t.priv && isWeb(u)) addHistory(t); drawTab(t); saveTabs(); };
  ev('did-start-navigation', e => { if (e.isMainFrame && !e.isInPlace && !e.isSameDocument) { t.blocked = {}; t.hosts = new Map(); if (e.url !== 'about:blank') { t.err = null; showErr(t); } closeReader(t); } });
  ev('did-navigate', e => { t.icon = ''; nav(e.url); if (t.ready && t.zoom) v.setZoomLevel(t.zoom); }); ev('did-navigate-in-page', e => e.isMainFrame && nav(e.url));
  ev('page-title-updated', e => { t.title = e.title; if (!t.priv) { const x = S.history[0]; if (x && x.url === t.url) { x.title = e.title; save('history', S.history); } } drawTab(t); saveTabs(); });
  ev('page-favicon-updated', e => { t.icon = e.favicons.find(f => /^(https?|data):/.test(f)) || ''; if (!t.priv && t.icon) { const d = S.dials.find(d => host(d.url) === host(t.url)); if (d && d.icon !== t.icon) { d.icon = t.icon; save('dials', S.dials); } } drawTab(t); saveTabs(); });
  ev('did-fail-load', e => { if (!e.isMainFrame || e.errorCode === -3) return; t.err = { code: e.errorCode, text: e.errorDescription, url: e.validatedURL }; t.loading = false; if (isWeb(e.validatedURL)) t.url = e.validatedURL; if (!t.title) t.title = host(t.url); showErr(t); drawTab(t); });
  ev('render-process-gone', () => { t.err = { code: 'crash' }; showErr(t); });
  ev('media-started-playing', () => { t.audio = true; drawTabs(); }); ev('media-paused', () => { t.audio = false; drawTabs(); });
  ev('found-in-page', e => { const c = $('#find .n'); if (c) c.textContent = `${e.result.activeMatchOrdinal} من ${e.result.matches}`; });
  ev('update-target-url', e => { const s = $('#status'); s.textContent = e.url; s.style.opacity = e.url ? 1 : 0; });
  ev('enter-html-full-screen', () => document.body.classList.add('fs')); ev('leave-html-full-screen', () => document.body.classList.remove('fs'));
  ev('focus', () => { closePop(); hideSug(); if (T.split === t.id) swapFocus(); }); ev('close', () => closeTab(t.id));
  t.pane.append(v); return t.pane;
}
function showErr(t) {
  const old = t.pane && t.pane.querySelector('.err'); if (old) old.remove(); if (!t.err || !t.pane) return;
  const c = t.err.code, focus = c === 'focus', h0 = host(t.url), secure = t.url.startsWith('https://');
  const [ti, de] = c === 'crash' ? ['توقفت هذه الصفحة', 'نفدت ذاكرتها أو حدث خلل فيها. إعادة التحميل تكفي عادة.'] : focus ? ['هذا الموقع محجوب أثناء تركيزك', 'أنت من أضافه لقائمة المشتتات. أطفئ «حاجب المشتتات» لتفتحه.'] :
    c === -106 ? ['لا يوجد اتصال بالإنترنت', 'تأكد من الشبكة ثم أعد المحاولة.'] : c === -105 ? ['لم نجد هذا الموقع', 'راجع كتابة العنوان، قد يكون فيه حرف ناقص.'] : c <= -200 && c > -300 ? ['شهادة الموقع غير موثوقة', 'أوقف تريكس الاتصال لأن هوية الموقع لم تثبت. لا تُدخل بياناتك فيه.'] : ['تعذّر فتح الموقع', 'لم يرد الموقع على الطلب.'];
  t.pane.append(h('div.err', ico(focus ? 'target' : 'alert', 46), h('h1', ti), h('p', h0 && h('bdi', h0), ' ', de), h('div.row',
    focus ? h('button.main', { onclick: () => { setExt('focus', false); go(t, t.url); } }, 'إطفاء الحاجب وفتحه') : h('button.main', { onclick: () => go(t, t.url) }, 'إعادة المحاولة'),
    secure && !focus && c !== 'crash' && c !== -106 && c !== -105 && h('button', { onclick: async () => { await call('http:allow', new URL(t.url).hostname); go(t, t.url.replace(/^https/, 'http')); } }, 'فتحه باتصال غير مشفّر'),
    h('button', { onclick: () => openPage('games') }, 'العب حتى يعود')), t.err.text && h('small', { dir: 'ltr' }, t.err.text)));
}
function sleepTab(t) { if (!t.pane || t.page || visible(t)) return; t.pane.remove(); t.pane = t.view = null; t.wc = 0; t.audio = t.loading = false; t.slept = true; drawTabs(); }

function activate(id) {
  const t = tab(id); if (!t) return; if (T.split === id) T.split = T.cur; T.cur = id; t.last = Date.now(); t.slept = false; if (!t.pin) T.space = t.space;
  ensure(t); if (t.wc && !t.priv) call('active', t.wc); if (T.split && !tab(T.split)) T.split = null; if (T.split) ensure(tab(T.split)); layout(); drawTabs(); drawSpaces(); drawBar(); closePop(); hideFind(); saveTabs();
  if (t.view) t.view.focus(); else { const i = t.pane.querySelector('.hero input'); i && i.focus(); }
}
function swapFocus() { const a = T.cur; T.cur = T.split; T.split = a; T.swap = !T.swap; cur().last = Date.now(); layout(); drawTabs(); drawBar(); }
function layout() {
  const st = $('#stage'); st.classList.toggle('two', !!T.split);
  for (const t of T.list) if (t.pane) { const on = visible(t); t.pane.classList.toggle('on', on); t.pane.classList.toggle('focus', !!T.split && t.id === T.cur); t.pane.classList.toggle('second', !!T.split && (T.swap ? t.id === T.cur : t.id === T.split)); if (on && t.device) fit(t); }
}
function toggleSplit(url) {
  if (T.split && !url) { T.split = null; T.swap = false; layout(); drawTabs(); return drawBar(); }
  const c = T.cur; T.swap = false; let o; if (url) { o = newTab({ url, asleep: true, after: c }); } else o = inSpace().filter(t => t.id !== c).sort((a, b) => b.last - a.last)[0] || newTab({ page: 'start', asleep: true, after: c });
  T.split = o.id; ensure(o); o.slept = false; layout(); drawTabs(); drawBar();
}
function closeTab(id, force) {
  const i = T.list.findIndex(t => t.id === id), t = T.list[i]; if (!t) return; if (t.pin && !force) return toast('هذا التبويب مثبّت. ألغِ تثبيته أولاً.');
  const sib = inSpace(), k = sib.indexOf(t); T.list.splice(i, 1); t.pane && t.pane.remove(); if (!t.priv && isWeb(t.url)) T.closed = [{ url: t.url, title: t.title, icon: t.icon, space: t.space }, ...T.closed].slice(0, 25);
  if (T.split === id) { T.split = null; T.swap = false; } snd.tick(500);
  if (T.cur === id) { if (T.split) { T.cur = T.split; T.split = null; T.swap = false; activate(T.cur); } else { const n = sib[k + 1] || sib[k - 1]; n ? activate(n.id) : newTab(); } } else { layout(); drawTabs(); } saveTabs();
}
function step(d) { const l = inSpace(), i = l.findIndex(t => t.id === T.cur); if (l.length) activate(l[(i + d + l.length) % l.length].id); }
function setSpace(s) { T.space = s; T.split = null; T.swap = false; const l = T.list.filter(t => t.space === s && !t.pin).sort((a, b) => b.last - a.last)[0]; l ? activate(l.id) : newTab(); }

/* وضع الجوال */
const dev = t => S.devices.find(d => d.id === t.device);
function fit(t, send = true) {
  const d = dev(t), v = t.view; t.pane.classList.toggle('dev', !!(d && d.touch)); if (!v) return 1;
  if (!d || !d.touch) { v.style.cssText = ''; t.scale = 0; return 1; }
  const [w, hh] = t.rotate ? [d.h, d.w] : [d.w, d.h], r = t.pane.getBoundingClientRect(), s = Math.max(.25, Math.min(1, (r.width - 60) / w, (r.height - 56) / hh));
  v.style.cssText = `width:${Math.floor(w * s)}px;height:${Math.floor(hh * s)}px;--r:${Math.round((d.kind === 'phone' ? 46 : 22) * s)}px`;
  if (send && t.scale !== s && t.wc) { t.scale = s; call('device', { id: t.wc, device: t.device, scale: s, rotate: t.rotate }); } return s;
}
async function applyDevice(t) { const s = fit(t, false); t.scale = s; return call('device', { id: t.wc, device: t.device || null, scale: s, rotate: !!t.rotate }); }
async function setDevice(id, rotate) {
  const t = cur(); if (!t) return; if (t.page) { toast('افتح موقعاً أولاً ثم فعّل وضع الجوال'); return; }
  const changed = t.device !== id; t.device = id || null; t.rotate = !!rotate; S.set.lastDevice = id || S.set.lastDevice; saveSet(); await applyDevice(t);
  if (changed && t.view) { const u = t.url.replace(/^https:\/\/(m|mobile)\.(youtube|facebook|wikipedia)\./, 'https://www.$2.'); u !== t.url && !id ? t.view.loadURL(u).catch(() => {}) : t.view.reload(); } drawBar(); drawTabs(); saveTabs();
}
new ResizeObserver(() => { for (const t of T.list) if (visible(t) && t.device && t.pane) fit(t); }).observe($('#stage'));

/* السجل */
function addHistory(t) { const x = S.history[0]; if (x && x.url === t.url) { x.at = Date.now(); return; } S.history.unshift({ url: t.url, title: t.title || host(t.url), at: Date.now() }); S.history.length = Math.min(S.history.length, 5000); save('history', S.history); }

/* وضع القراءة */
async function reader() {
  const t = cur(); if (!t || !t.view) return; if (t.pane.querySelector('.reader')) return closeReader(t);
  const a = await call('reader', t.wc).catch(() => null); if (!a || !a.blocks.length) return toast('لا يوجد مقال واضح في هذه الصفحة');
  const body = h('article', { dir: a.dir === 'rtl' ? 'rtl' : 'ltr' }, h('h1', a.title), h('p.by', [a.by, a.site].filter(Boolean).join(' · ')), a.blocks.map(b => b.t === 'IMG' ? h('img', { src: b.x, loading: 'lazy' }) : h({ H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', P: 'p', LI: 'li', BLOCKQUOTE: 'blockquote', PRE: 'pre' }[b.t] || 'p', b.x)));
  let fs = S.set.readSize || 20; body.style.fontSize = fs + 'px'; const f = d => { fs = Math.min(34, Math.max(14, fs + d)); body.style.fontSize = fs + 'px'; S.set.readSize = fs; saveSet(); };
  const mins = Math.max(1, Math.round(a.blocks.reduce((n, b) => n + (b.t === 'IMG' ? 0 : b.x.split(/\s+/).length), 0) / 200));
  t.pane.append(h('div.reader', h('div.rbar', h('span', `مدة القراءة: ${mins} د`), h('button', { onclick: () => f(2) }, 'تكبير'), h('button', { onclick: () => f(-2) }, 'تصغير'), h('button', { onclick: () => speechSynthesis.speaking ? speechSynthesis.cancel() : speak(a.title + '. ' + a.blocks.filter(b => b.t !== 'IMG').map(b => b.x).join('\n')) }, 'استماع'), h('button', { onclick: () => closeReader(t) }, 'إغلاق')), body)); drawBar();
}
function closeReader(t) { const r = t.pane && t.pane.querySelector('.reader'); if (r) { r.remove(); speechSynthesis.cancel(); drawBar(); } }

/* رسم الشريط */
const tabIcon = (t, s = 16) => { if (t.loading) return h('i.spin'); if (t.page === 'start' && !t.priv) return h('i.mark'); if (t.page) return ico(PAGES[t.page][1], s); if (t.icon) { const i = h('img', { src: t.icon, width: s, height: s }); i.onerror = () => i.replaceWith(ico('globe', s)); return i; } return ico(t.priv ? 'ghost' : 'globe', s); };
function tabNode(t) {
  const n = h('div.tab' + (t.id === T.cur ? '.on' : '') + (t.id === T.split ? '.half' : '') + (t.pin ? '.pin' : '') + (t.priv ? '.priv' : '') + (t.slept || !t.pane ? '.zz' : ''), { role: 'tab', tabIndex: 0, title: t.title || t.url, draggable: true, 'aria-selected': String(t.id === T.cur), onclick: () => activate(t.id), onauxclick: e => e.button === 1 && closeTab(t.id), onkeydown: e => e.key === 'Enter' && activate(t.id), oncontextmenu: e => { e.preventDefault(); tabMenu(t, n); },
    ondragstart: e => { e.dataTransfer.setData('text/tab', t.id); }, ondragover: e => e.preventDefault(), ondrop: e => { const a = tab(e.dataTransfer.getData('text/tab')); if (!a || a === t) return; T.list.splice(T.list.indexOf(a), 1); T.list.splice(T.list.indexOf(t), 0, a); drawTabs(); saveTabs(); } },
    h('span.ti', tabIcon(t)), !t.pin && h('span.tt', { dir: 'auto' }, t.title || host(t.url) || 'تبويب'), t.device && ico('phone', 13), (t.audio || t.muted) && h('button.tx', { title: t.muted ? 'تشغيل الصوت' : 'كتم الصوت', onclick: e => { e.stopPropagation(); mute(t); } }, ico(t.muted ? 'mute' : 'volume', 14)), !t.pin && h('button.tx', { title: 'إغلاق التبويب', 'aria-label': 'إغلاق التبويب', onclick: e => { e.stopPropagation(); closeTab(t.id); } }, ico('x', 14)));
  t.node = n; return n;
}
function drawTabs() { const l = inSpace().sort((a, b) => !!b.pin - !!a.pin); $('#strip').replaceChildren(...l.map(tabNode), ib('plus', 'تبويب جديد (Ctrl+T)', () => newTab(), 'add')); drawSpaces(); }
function drawTab(t) { if (t.node && t.node.isConnected) t.node.replaceWith(tabNode(t)); if (t.id === T.cur) drawBar(); }
function mute(t) { t.muted = !t.muted; t.view && t.view.setAudioMuted(t.muted); drawTabs(); }
function tabMenu(t, n) {
  const m = (i, l, f) => h('button.mi', { onclick: () => { closePop(); f(); } }, ico(i), l);
  pop(n, m('pin', t.pin ? 'إلغاء التثبيت' : 'تثبيت التبويب', () => { t.pin = !t.pin; if (!t.pin) t.space = T.space; drawTabs(); saveTabs(); }), m(t.muted ? 'volume' : 'mute', t.muted ? 'تشغيل الصوت' : 'كتم الصوت', () => mute(t)), m('copy', 'فتح نسخة منه', () => newTab({ url: t.url, page: t.page, priv: t.priv, after: t.id })), m('sleep', 'تنويم التبويب', () => sleepTab(t)), m('split', 'عرضه بجانب الحالي', () => { if (t.id !== T.cur) { T.split = t.id; ensure(t); layout(); drawTabs(); } }),
    h('hr'), SPACES.filter(s => s[0] !== t.space).map(([id, name, i]) => m(i, 'نقله إلى ' + name, () => { t.space = id; t.pin = false; if (t.id === T.cur) activate(t.id); else drawTabs(); saveTabs(); })), h('hr'), m('x', 'إغلاق التبويبات الأخرى', () => inSpace().filter(x => x !== t && !x.pin).forEach(x => closeTab(x.id))));
}
function drawSpaces() { $('#spaces').replaceChildren(...SPACES.map(([id, n, i]) => { const c = T.list.filter(t => t.space === id && !t.pin).length; return h('button' + (id === T.space ? '.on' : ''), { title: `مساحة ${n}${c ? ` (${c})` : ''}`, 'aria-label': 'مساحة ' + n, onclick: () => setSpace(id) }, ico(i, 16)); })); }
