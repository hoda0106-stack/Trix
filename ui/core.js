// أدوات مشتركة وحالة التطبيق
const $ = s => document.querySelector(s), call = window.trix.call;
// append وreplaceChildren تتجاهلان القيم الفارغة وتفرد القوائم
const flat = k => k.flat(9).filter(x => x != null && x !== false);
for (const m of ['append', 'replaceChildren']) { const o = Element.prototype[m]; Element.prototype[m] = function (...k) { return o.apply(this, flat(k)); }; }
function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), n = document.createElement(tag || 'div'); if (cls.length) n.className = cls.join(' ');
  if (props != null && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style') n.style.cssText = v; else if (k in n && !/^(list|role|type)$/.test(k)) n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
  n.append(...kids); return n;
}
function ico(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), NS = 'http://www.w3.org/2000/svg';
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  for (const [t, a] of ICONS[name] || ICONS.globe) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); s.append(e); } return s;
}
// شعار الموقع الحقيقي: من مكتبة الشعارات، ثم أيقونة الموقع نفسه، ثم رمز عام
const brandOf = u => { let x; try { x = new URL(u); } catch { return null; } const hs = x.hostname; if (/google\./.test(hs) && x.pathname.startsWith('/maps')) return ['googlemaps', BRANDS.googlemaps]; let best, n = 0; for (const e of Object.entries(BRANDS)) for (const d of e[1].h) if ((hs === d || hs.endsWith('.' + d)) && d.length > n) { best = e; n = d.length; } return best && best[0] === 'google' && !/^(www\.)?google\.com$/.test(hs) ? null : best; };
const NS = 'http://www.w3.org/2000/svg';
function svg(paths, size, fill) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); for (const [d, c] of paths) { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('fill', c || fill); s.append(e); } return s; }
const GOOGLE = [['M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z', '#4285f4'], ['M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z', '#34a853'], ['M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z', '#fbbc05'], ['M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z', '#ea4335']];
function logo(url, size = 28, opt = {}) {
  const b = brandOf(url); if (b) return b[0] === 'google' && !opt.mono ? svg(GOOGLE, size) : svg([[b[1].d]], size, opt.mono ? 'currentColor' : b[1].c);
  const letter = () => h('span.letter', ico('globe', size)); const srcs = [opt.icon, isWeb(url) && new URL(url).origin + '/favicon.ico'].filter(Boolean); if (!srcs.length) return letter();
  const i = h('img', { width: size, height: size }); i.onerror = () => { srcs.shift(); srcs.length ? i.src = srcs[0] : i.replaceWith(letter()); }; i.src = srcs[0]; return i;
}
const ib = (icon, title, fn, cls = '') => h('button.ib' + (cls && '.' + cls), { title, 'aria-label': title, onclick: fn }, ico(icon));
const field = (label, ctl, note) => h('label.field', h('span', label, note && h('small', note)), ctl);
const sw = (on, fn, label) => h('button.sw', { role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: e => { e.stopPropagation(); const b = e.currentTarget, v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); fn(v); } }, h('i'));
const seg = (opts, val, fn) => { const g = h('div.seg'); g.append(...opts.map(([v, t]) => h('button', { 'aria-pressed': String(v === val), onclick: e => { for (const b of g.children) b.setAttribute('aria-pressed', b === e.currentTarget); fn(v); } }, t))); return g; };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isWeb = u => /^https?:\/\//i.test(u || '');
const uid = () => Math.random().toString(36).slice(2, 10);
const size = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' غ.ب' : b > 1e6 ? (b / 1e6).toFixed(1) + ' م.ب' : Math.max(0, Math.round(b / 1e3)) + ' ك.ب';
const when = t => new Date(t).toLocaleTimeString('ar-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
const day = t => new Date(t).toLocaleDateString(I.code === 'ar' ? 'ar-u-nu-latn-ca-gregory' : I.code + '-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
function toast(msg, action) { const n = h('div.toast', h('span', msg), action && h('button', { onclick: () => { action[1](); n.remove(); } }, action[0])); $('#toasts').append(n); setTimeout(() => n.remove(), action ? 7000 : 3200); }

const S = { set: {}, history: [], bookmarks: [], notes: '', todos: [], userscripts: [], dials: [], downloads: [], crx: [], devices: [], metrics: { tabs: {} } };
const timers = {};
const save = (key, value) => { clearTimeout(timers[key]); timers[key] = setTimeout(() => call('save', { key, value: typeof value === 'function' ? value() : value }), 150); };
const saveSet = () => call('save', { key: 'settings', value: S.set });
const has = id => (id in (S.set.ext || {})) ? !!S.set.ext[id] : !!CATALOG.defaults[id];
function setExt(id, v) { S.set.ext = { ...S.set.ext, [id]: v }; saveSet(); onExt(id, v); }

const THEMES = [
  { id: 'coral', name: 'بترولي', g: '#0f2f39', a: '#ff5d47' }, { id: 'reef', name: 'غابة', g: '#12331f', a: '#c3e34a' },
  { id: 'graphite', name: 'رمادي', g: '#25272b', a: '#f2533f' },
  { id: 'berry', name: 'توت', g: '#3b1230', a: '#ff9cc0' }, { id: 'dune', name: 'كثبان', g: '#3c2a1e', a: '#f3b74a' },
  { id: 'night', name: 'ليل', g: '#151b3a', a: '#8fb2ff' }, { id: 'ink', name: 'أسود', g: '#141414', a: '#f1f1f1' },
  { id: 'ice', name: 'جليد', g: '#d9ebee', a: '#0a6a82' }, { id: 'peach', name: 'خوخ', g: '#ffe4d8', a: '#c93a24' },
];
function theme() {
  const t = THEMES.find(t => t.id === S.set.theme) || THEMES[0], g = S.set.ground || t.g, a = S.set.color || t.a, r = document.documentElement.style;
  const lum = c => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
  r.setProperty('--g', g); r.setProperty('--a', a); r.setProperty('--ink', lum(g) > .5 ? '#0d1c21' : '#e9f3f3'); r.setProperty('--on', lum(a) > .45 ? '#0d1c21' : '#ffffff'); r.colorScheme = lum(g) > .5 ? 'light' : 'dark';
  S.set.accent = a; MESH.recolor();
}

/* صوت: نقرات الواجهة والموسيقى المولّدة */
const snd = {
  ctx() { return this.c = this.c || new AudioContext(); },
  tick(f = 900) { if (!has('clicks')) return; const c = this.ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + .05); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .07); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .08); },
  beep() { const c = this.ctx(); [660, 880, 1100].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .18; o.frequency.value = f; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .42); }); },
  ambient(on) {
    clearInterval(this.i); if (this.out) { const o = this.out; o.gain.linearRampToValueAtTime(0, this.c.currentTime + 1); setTimeout(() => o.disconnect(), 1500); this.out = null; }
    if (!on) return; const c = this.ctx(), out = this.out = c.createGain(), dl = c.createDelay(2), fb = c.createGain(); out.gain.value = .5; dl.delayTime.value = .74; fb.gain.value = .45; dl.connect(fb).connect(dl); dl.connect(out); out.connect(c.destination);
    const scale = [0, 3, 5, 7, 10, 12, 15, 17], note = () => { const f = 146.8 * 2 ** (scale[Math.random() * 8 | 0] / 12) * (Math.random() > .75 ? 2 : 1), o = c.createOscillator(), g = c.createGain(), t = c.currentTime, l = 2 + Math.random() * 4; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + l * .4); g.gain.linearRampToValueAtTime(0, t + l); o.connect(g); g.connect(out); g.connect(dl); o.start(t); o.stop(t + l); };
    note(); this.i = setInterval(() => Math.random() > .3 && note(), 900);
  },
};
function speak(text) {
  speechSynthesis.cancel(); const ar = /[\u0600-\u06ff]/.test(text), vs = speechSynthesis.getVoices(), v = vs.find(v => v.lang.startsWith(ar ? 'ar' : 'en'));
  if (!vs.length || (ar && !v)) toast('جهازك لا يحتوي صوتاً عربياً للقراءة. ثبّته من إعدادات اللغة في النظام.');
  for (const part of text.match(/[^.!?؟\n]{1,220}([.!?؟\n]|$)|.{1,220}/g) || []) { const u = new SpeechSynthesisUtterance(part); if (v) u.voice = v; u.lang = ar ? 'ar-SA' : 'en-US'; speechSynthesis.speak(u); }
}

/* نافذة منبثقة صغيرة قرب زر */
function pop(anchor, ...kids) {
  const p = $('#pop'); if (!p.hidden && p.anchor === anchor) return closePop();
  p.anchor = anchor; p.replaceChildren(...kids); p.hidden = false; const r = anchor.getBoundingClientRect(), w = p.offsetWidth;
  // إن لم يتسع المكان تحت الزر تُفتح القائمة فوقه
  p.style.maxHeight = 'none'; const below = innerHeight - r.bottom - 20, above = r.top - 20, up = p.offsetHeight > below && above > below; p.style.maxHeight = Math.max(120, up ? above : below) + 'px'; p.style.top = (up ? Math.max(8, r.top - 8 - p.offsetHeight) : r.bottom + 8) + 'px';
  p.style.left = Math.min(innerWidth - w - 10, Math.max(10, r.left + r.width / 2 - w / 2)) + 'px';
}
// خلفية صفحة البداية: من الصفحة نفسها ومن الإعدادات
const wallSeg = () => seg([['mesh', 'تموجات'], ['photo', 'صورتي'], ['plain', 'سادة']], S.set.wall || 'mesh', async v => {
  if (v === 'photo') { const i = await call('wallpaper'); if (i) { S.wallpaper = i; call('save', { key: 'wallpaper', value: i }); } else if (!S.wallpaper) return; }
  S.set.wall = v; saveSet(); document.querySelectorAll('.wall').forEach(b => b.draw && b.draw());
});
function closePop() { $('#pop').hidden = true; }

// لغات الواجهة، ولغات ترجمة الصفحات
const UI_LANGS = Object.keys(LANGS).filter(k => !['heads', 'page'].includes(k)); UI_LANGS.sort((a, b) => langName(a).localeCompare(langName(b))); UI_LANGS.unshift('ar');
const PAGE_LANGS = 'af sq am ar hy as ay az bm eu be bn bho bs bg ca ceb zh-CN zh-TW co hr cs da dv doi nl en eo et ee fil fi fr fy gl ka de el gn gu ht ha haw he hi hmn hu is ig ilo id ga it ja jv kn kk km rw gom ko kri ku ckb ky lo la lv ln lt lg lb mk mai mg ms ml mt mi mr mni-Mtei lus mn my ne no ny or om ps fa pl pt pa qu ro ru sm sa gd nso sr st sn sd si sk sl so es su sw sv tl tg ta tt te th ti ts tr tk ak uk ur ug uz vi cy xh yi yo zu'.split(' ');
const applyLang = c => { S.set.ui = c; saveSet(); setLang(c); for (const t of T.list) if (t.page === 'start' && t.pane) { t.pane.remove(); t.pane = null; } const t = cur(); if (t && t.page === 'start') activate(t.id); }, langSel = () => h('select', { 'aria-label': 'اللغة', 'data-raw': '', onchange: e => applyLang(e.target.value) }, UI_LANGS.map(c => h('option', { value: c, selected: c === (S.set.ui || 'ar') }, langName(c))));
