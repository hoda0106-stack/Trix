// يعمل داخل كل صفحة في عالم معزول: لا تستطيع المواقع رؤية أي شيء من هنا.
const { ipcRenderer, webFrame } = require('electron');
const boot = ipcRenderer.sendSync('page:boot', location.href) || { ext: {}, css: '', scripts: [], user: [] };
const main = code => webFrame.executeJavaScript(code).catch(() => {});
const act = (type, data) => ipcRenderer.send('page:action', { type, data });
const addCss = (css, cssOrigin = 'user') => { try { return webFrame.insertCSS(css, { cssOrigin }); } catch { return null; } };
const css = text => { const k = addCss(text, parseInt(process.versions.chrome) < 112 ? 'author' : 'user'); /* المحرك القديم لا يزيل أنماط user */ return () => k && webFrame.removeInsertedCSS(k); };
const onDom = fn => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', fn, { once: true }) : fn();
const on = (t, ev, fn, o = true) => { t.addEventListener(ev, fn, o); return () => t.removeEventListener(ev, fn, o); };
const all = (...offs) => () => offs.forEach(f => f && f());
const every = (ms, fn) => { const i = setInterval(fn, ms); return () => clearInterval(i); };
const typingIn = e => { const t = e.composedPath()[0]; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
const yt = /(^|\.)youtube\.com$/.test(location.hostname);
const accent = boot.accent || '#ff5d47';

/* ---------- الدرع: تنظيف أماكن الإعلانات ---------- */
if (boot.css) addCss(boot.css);
for (const s of boot.scripts) main(`(()=>{try{${s}\n}catch(e){}})()`);
if (boot.shield) {
  const seen = { classes: new Set(), ids: new Set(), hrefs: new Set() };
  let queue = { classes: [], ids: [], hrefs: [] }, t = 0;
  const add = (k, v) => { if (v && typeof v === 'string' && !seen[k].has(v)) { seen[k].add(v); queue[k].push(v); } };
  const scan = el => { add('ids', el.id); el.classList && el.classList.forEach(c => add('classes', c)); if (el.tagName === 'A') add('hrefs', el.href); };
  const flush = async () => {
    t = 0; const q = queue; if (!q.classes.length && !q.ids.length && !q.hrefs.length) return;
    queue = { classes: [], ids: [], hrefs: [] };
    const r = await ipcRenderer.invoke('page:cosmetics', q).catch(() => ''); if (r) addCss(r);
  };
  const soon = () => { if (!t) t = setTimeout(flush, 120); };
  onDom(() => {
    document.querySelectorAll('[id],[class],a[href]').forEach(scan); flush();
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'attributes') scan(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) { scan(n); n.querySelectorAll('[id],[class],a[href]').forEach(scan); } } soon(); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
  });
}

/* ---------- طبقة واجهة تريكس فوق الصفحة ---------- */
let layer;
function ui() {
  if (layer) { if (!layer.host.isConnected) document.documentElement.append(layer.host); return layer; }
  const host = document.createElement('trix-layer');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'closed' }), sh = new CSSStyleSheet();
  sh.replaceSync(`:host{direction:rtl}*{box-sizing:border-box;font:500 13px/1.4 "IBM Plex Sans Arabic","Segoe UI",Tahoma,sans-serif}
  .bar{position:absolute;display:flex;align-items:center;gap:2px;padding:4px;background:#1d2024;color:#e4f1f2;border-radius:10px;pointer-events:auto;box-shadow:0 6px 20px #0007}
  button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 10px;border-radius:7px;color:inherit;white-space:nowrap;font:500 13px/1.4 "Segoe UI",Tahoma,sans-serif}
  button:hover{background:#ffffff1f}button.on{background:${accent};color:#0b1d23}button:focus-visible{outline:2px solid ${accent}}
  b{min-width:44px;text-align:center;font-weight:600;direction:ltr}input{width:86px;accent-color:${accent}}
  .top{position:absolute;left:22px;bottom:22px;width:46px;height:42px;padding:0;pointer-events:auto;background:${accent};border-radius:8px;display:grid;place-items:center;font-size:20px}
  .top:hover{filter:brightness(1.15)}.read{position:absolute;top:0;right:0;height:3px;background:${accent}}
  .img{position:absolute;max-width:80vw;max-height:86vh;inset:0;margin:auto;border-radius:10px;box-shadow:0 10px 50px #000c}
  .col{flex-direction:column;align-items:stretch}.chip{position:absolute;background:#1d2024;color:#f2f2f2;padding:4px 10px;border-radius:6px;font-size:13px}.line{position:absolute;inset-inline:0;height:40px;background:#ffd23f33;border-block:1px solid #ffd23faa}.boss{position:absolute;inset:0;background:#fff;pointer-events:auto}.cine{position:absolute;box-shadow:0 0 0 9999px #000d}
  .toc{position:absolute;left:16px;top:60px;max-width:280px;max-height:70vh;overflow:auto;background:#1d2024;color:#f2f2f2;border-radius:8px;padding:4px;pointer-events:auto}.toc summary{padding:6px 10px;cursor:pointer}.toc button{display:block;overflow:hidden;text-overflow:ellipsis;width:100%}
  canvas{position:absolute;inset:0;width:100%;height:100%}.rule{position:absolute;border:2px dashed ${accent};background:${accent}22}.rule b{position:absolute;bottom:-26px;right:0;background:#1d2024;color:#fff;padding:2px 8px;border-radius:6px}
  .toast{position:absolute;bottom:26px;right:50%;transform:translateX(50%);background:#1d2024;color:#fff;padding:9px 16px;border-radius:10px}`);
  root.adoptedStyleSheets = [sh]; document.documentElement.append(host);
  return layer = { host, root };
}
const tt = s => { if (!boot.tr || typeof s !== 'string') return s; const k = s.trim(); if (boot.tr[k]) return boot.tr[k]; let n; const t = k.replace(/\d+/, x => { n = x; return '{}'; }); return n === undefined ? s : boot.tr[t] ? boot.tr[t].replace('{}', n) : boot.tr[t.replace('{} ', '')] ? n + ' ' + boot.tr[t.replace('{} ', '')] : s; };
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); if (boot.tr) { props = { ...props }; for (const k of ['textContent', 'title', 'placeholder']) if (props[k]) props[k] = tt(props[k]); } Object.assign(n, props); n.append(...kids); return n; };
const btn = (text, title, fn) => el('button', { textContent: text, title, onclick: e => { if (e.isTrusted) fn(e); } });
const toast = t => { const n = el('div', { className: 'toast', textContent: t }); ui().root.append(n); setTimeout(() => n.remove(), 1600); };
const fromUi = e => layer && e.composedPath().includes(layer.host);

/* ---------- لوحة الفيديو المشتركة ---------- */
const vid = { flags: {}, cur: null, gains: new WeakMap() };
function videoPanel(flag) {
  vid.flags[flag] = true;
  if (!vid.off) {
    let bar, timer;
    const hide = () => { bar && bar.remove(); bar = null; vid.cur = null; };
    const draw = v => {
      hide(); vid.cur = v; const f = vid.flags; bar = el('div', { className: 'bar', dir: 'rtl' });
      if (f.speed) {
        const lab = el('b', { textContent: v.playbackRate + '×' });
        const set = r => { v.playbackRate = Math.min(4, Math.max(.25, r)); lab.textContent = v.playbackRate + '×'; };
        bar.append(btn('−', 'أبطأ', () => set(v.playbackRate - .25)), lab, btn('+', 'أسرع', () => set(v.playbackRate + .25)));
      }
      if (f.volume) {
        const g = vid.gains.get(v), lab = el('b', { textContent: Math.round((g ? g.gain.value : 1) * 100) + '%' });
        bar.append(el('input', { type: 'range', min: 1, max: 4, step: .1, value: g ? g.gain.value : 1, title: 'تضخيم الصوت', oninput() { if (boost(v, +this.value)) lab.textContent = Math.round(this.value * 100) + '%'; else { lab.textContent = 'محمي'; this.disabled = true; } } }), lab);
      }
      if (f.loop) { const b = btn('تكرار', 'إعادة الفيديو تلقائياً', () => { v.loop = !v.loop; b.classList.toggle('on', v.loop); }); b.classList.toggle('on', v.loop); bar.append(b); }
      if (f.pip) bar.append(btn('عائم', 'فيديو في نافذة صغيرة', () => pip(v)));
      if (f.skip10) bar.append(btn('10−', 'ترجيع 10 ثوانٍ', () => { v.currentTime -= 10; }), btn('10+', 'تقديم 10 ثوانٍ', () => { v.currentTime += 10; }));
      if (f.vrotate) bar.append(btn('تدوير', 'تدوير الفيديو', () => { const a = v.trixA = ((v.trixA || 0) + 90) % 360, k = a % 180 ? Math.min(v.clientHeight / v.clientWidth, 1) : 1; v.style.setProperty('transform', a ? `rotate(${a}deg) scale(${k})` : '', 'important'); }));
      if (f.vbright) bar.append(btn('سطوع', 'تفتيح الفيديو', () => { const b = v.trixB = ((v.trixB || 0) + 1) % 4; v.style.setProperty('filter', b ? `brightness(${1 + b * .25})` : '', 'important'); toast(b ? `السطوع ${100 + b * 25}%` : 'السطوع العادي'); }));
      if (f.vshot) bar.append(btn('صورة', 'حفظ اللقطة', () => { try { const c = el('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); el('a', { href: c.toDataURL('image/png'), download: `video-${Math.round(v.currentTime)}.png` }).click(); } catch { toast('هذا الموقع لا يسمح بحفظ الصورة'); } }));
      if (f.cinema) bar.append(btn('سينما', 'تعتيم ما حول الفيديو', () => { if (vid.dark) { vid.dark.remove(); vid.dark = null; return; } const n = vid.dark = el('div', { className: 'cine' }), place = () => { if (!n.isConnected) return; const r = v.getBoundingClientRect(); n.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; requestAnimationFrame(place); }; ui().root.prepend(n); place(); }));
      const r = v.getBoundingClientRect(); bar.style.left = Math.max(8, r.left + 10) + 'px'; bar.style.top = Math.max(8, r.top + 10) + 'px';
      ui().root.append(bar);
    };
    const offs = all(on(window, 'mousemove', e => {
      if (fromUi(e)) return clearTimeout(timer);
      const v = [...document.querySelectorAll('video')].find(v => { const r = v.getBoundingClientRect(); return r.width > 200 && r.height > 110 && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; });
      if (v && v !== vid.cur) draw(v);
      clearTimeout(timer); timer = setTimeout(hide, v ? 2500 : 300);
    }, { capture: true, passive: true }), on(window, 'scroll', hide), hide);
    vid.off = offs;
  }
  return () => { delete vid.flags[flag]; if (!Object.keys(vid.flags).length) { vid.off(); vid.off = null; } };
}
function boost(v, val) {
  let g = vid.gains.get(v);
  if (!g) {
    let ok = !v.srcObject && (v.currentSrc.startsWith('blob:') || !!v.crossOrigin);
    try { ok = ok || new URL(v.currentSrc).origin === location.origin; } catch {}
    if (!ok) return false; // فيديو من خادم آخر: التضخيم سيكتم صوته
    const c = new AudioContext(); g = c.createGain(); c.createMediaElementSource(v).connect(g); g.connect(c.destination); vid.gains.set(v, g);
  }
  g.context.resume(); g.gain.value = val; return true;
}
const pip = v => document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture().catch(() => toast('هذا الفيديو لا يسمح بالنافذة العائمة'));

/* ---------- صوت ---------- */
let ac; function clack() {
  ac = ac || new AudioContext(); const t = ac.currentTime, b = ac.createBuffer(1, 1400, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 160);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1700 + Math.random() * 900; g.gain.value = .35; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
}

/* ---------- أدوات صغيرة مشتركة ---------- */
const filt = {}; let filtOff;
const filter = (id, v) => { v ? filt[id] = v : delete filt[id]; if (filtOff) filtOff(); const l = Object.values(filt); filtOff = l.length ? css(`html{filter:${l.join(' ')}!important}`) : null; };
const page = f => () => { filter(f[0], f[1]); return () => filter(f[0]); };
const setVal = (i, v) => { const P = i instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
const chip = (place, text) => { const n = el('div', { className: 'chip', textContent: text || '' }); n.style.cssText = place; ui().root.append(n); return n; };
const canvasFx = draw => { const c = el('canvas'), x = c.getContext('2d'); ui().root.append(c); let raf; const t = () => { if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height); raf = requestAnimationFrame(t); }; t(); return () => { cancelAnimationFrame(raf); c.remove(); }; };

/* ---------- كلمات السر ---------- */
function passwords() {
  const text = i => i && i.tagName === 'INPUT' && /^(text|email|tel|)$/.test(i.getAttribute('type') || ''), vis = i => i.offsetWidth > 0 && i.offsetHeight > 0;
  const pass = r => [...r.querySelectorAll('input[type=password]')].filter(vis);
  const userOf = p => { const l = [...(p.form || document).querySelectorAll('input')].filter(i => text(i) && vis(i)), before = l.filter(i => i.compareDocumentPosition(p) & 4); return before.find(i => /user|email|login/i.test(i.autocomplete + i.name + i.id)) || before[before.length - 1]; };
  const isUser = i => text(i) && (/username|email/.test(i.autocomplete) || (i.type === 'email') || /user|login|identifier/i.test(i.name + ' ' + i.id) || pass(i.form || document).some(p => userOf(p) === i));
  let sent = '';
  const grab = () => { for (const i of document.querySelectorAll('input')) if (isUser(i) && i.value && vis(i)) ipcRenderer.send('page:user', i.value.slice(0, 300)); const p = pass(document).find(p => p.value); if (!p || pass(p.form || document).length > 2) return; const u = userOf(p), k = (u ? u.value : '') + '\n' + p.value; if (k === sent) return; sent = k; ipcRenderer.send('page:cred', { user: u ? u.value : '', pass: p.value }); };
  let box; const hide = () => { box && box.remove(); box = null; };
  const show = async i => {
    if (!(i.type === 'password' || isUser(i))) return; const l = await ipcRenderer.invoke('page:logins').catch(() => []); hide(); if (!l.length || document.activeElement !== i) return;
    box = el('div', { className: 'bar col', dir: 'rtl' }, ...l.slice(0, 6).map(x => btn(x.user || 'بدون اسم', 'تعبئة', async () => {
      const r = await ipcRenderer.invoke('page:login', x.id); hide(); if (!r) return;
      const p = i.type === 'password' ? i : pass(i.form || document)[0], u = i.type === 'password' ? userOf(i) : i; if (u && r.user && (i !== p || !u.value)) setVal(u, r.user); if (p) setVal(p, r.pass);
    })));
    const r = i.getBoundingClientRect(); box.style.left = r.left + 'px'; box.style.top = r.bottom + 4 + 'px'; box.style.minWidth = Math.min(r.width, 340) + 'px'; ui().root.append(box);
  };
  return all(on(window, 'submit', grab), on(window, 'click', e => { if (!fromUi(e) && e.composedPath().some(n => n.matches && n.matches('button,[type=submit],[role=button]'))) grab(); }), on(window, 'keydown', e => { if (e.key === 'Enter' && typingIn(e)) grab(); if (e.key === 'Escape') hide(); }),
    on(window, 'focusin', e => show(e.composedPath()[0])), on(window, 'mousedown', e => { if (!fromUi(e)) { hide(); const i = e.composedPath()[0]; if (i === document.activeElement) show(i); } }), on(window, 'scroll', hide), hide);
}

/* ---------- الإضافات ---------- */
const mods = {
  ytskip: () => yt && every(350, () => {
    const p = document.querySelector('.ad-showing'); if (!p) return;
    const v = p.querySelector('video'); if (v && isFinite(v.duration) && v.duration > 0) { v.muted = true; v.currentTime = v.duration; }
    const b = document.querySelector('.ytp-skip-ad-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button'); b && b.click();
  }),
  noshorts: () => yt && css('ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],a[title="Shorts"],a[href^="/shorts"],ytm-reel-shelf-renderer,ytm-pivot-bar-item-renderer:has(.pivot-shorts){display:none!important}'),
  speed: () => videoPanel('speed'), volume: () => videoPanel('volume'), pip: () => videoPanel('pip'), loop: () => videoPanel('loop'),
  noautoplay: () => on(document, 'play', e => { if (!navigator.userActivation.hasBeenActive) e.target.pause(); }),
  zoomimg: () => {
    let n; const hide = () => { n && n.remove(); n = null; };
    return all(on(window, 'mousemove', e => { const im = e.altKey && e.composedPath().find(x => x.tagName === 'IMG'); if (!im) return hide(); if (!n) { n = el('img', { className: 'img' }); ui().root.append(n); } const s = im.currentSrc || im.src; if (n.src !== s) n.src = s; }), on(window, 'keyup', e => e.key === 'Alt' && hide()), hide);
  },
  dark: () => {
    let off, dead;
    const go = () => {
      if (dead) return;
      const lum = n => { const m = n && getComputedStyle(n).backgroundColor.match(/[\d.]+/g); if (!m || (m[3] !== undefined && +m[3] < .5)) return null; return (.299 * m[0] + .587 * m[1] + .114 * m[2]) / 255; };
      const l = lum(document.body) ?? lum(document.documentElement) ?? (getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 0 : 1);
      if (l > .45) off = all(page(['dark', 'invert(.91) hue-rotate(180deg)'])(), css('html{background:#fff!important;color-scheme:light!important}img,video,picture,canvas,iframe,embed,object,trix-layer,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}picture img{filter:none!important}'));
    };
    onDom(go); return () => { dead = true; off && off(); };
  },
  bluelight: () => { let n; onDom(() => { n = el('div'); n.style.cssText = 'position:absolute;inset:0;background:#ff9a3c;opacity:.2;mix-blend-mode:multiply'; ui().root.append(n); ui().host.style.mixBlendMode = 'multiply'; }); return () => { n && n.remove(); if (layer) layer.host.style.mixBlendMode = ''; }; },
  gray: page(['gray', 'grayscale(1)']), contrast: page(['contrast', 'contrast(1.22)']), sepia: page(['sepia', 'sepia(.42)']),
  bigfont: () => css('body{zoom:1.2!important}img,video,canvas,iframe,svg{zoom:.8333!important}'),
  nosticky: () => {
    const hid = new Set(), run = () => document.querySelectorAll('body *').forEach(n => { if (hid.has(n)) return; const s = getComputedStyle(n); if (s.position !== 'fixed' && s.position !== 'sticky') return; const r = n.getBoundingClientRect(); if (r.width > innerWidth * .5 && r.height > 0 && r.height < innerHeight * .45) { hid.add(n); n.dataset.trixP = n.style.position; n.style.setProperty('position', s.position === 'fixed' ? 'absolute' : 'static', 'important'); } });
    let t; onDom(run); return all(on(window, 'scroll', () => { clearTimeout(t); t = setTimeout(run, 200); }), () => hid.forEach(n => { n.style.position = n.dataset.trixP; delete n.dataset.trixP; }));
  },
  noanim: () => css('*,*::before,*::after{animation-duration:.001s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}'),
  progress: () => { let n; const up = () => { const d = document.documentElement, h = d.scrollHeight - innerHeight; if (n) n.style.width = (h > 50 ? scrollY / h * 100 : 0) + '%'; }; onDom(() => { n = el('div', { className: 'read' }); ui().root.append(n); up(); }); return all(on(window, 'scroll', up), () => n && n.remove()); },
  totop: () => { let n; return all(on(window, 'scroll', () => { if (scrollY > innerHeight * 1.5) { if (!n) { n = btn('↑', 'العودة للأعلى', () => scrollTo({ top: 0, behavior: 'smooth' })); n.className = 'top'; ui().root.append(n); } } else if (n) { n.remove(); n = null; } }), () => n && n.remove()); },
  trail: () => {
    let c, x, parts = [], raf;
    const tick = () => { x.clearRect(0, 0, c.width, c.height); parts = parts.filter(p => (p.l -= .035) > 0); for (const p of parts) { x.save(); x.translate(p.x, p.y); x.rotate(p.a += .06); x.globalAlpha = p.l; x.fillStyle = accent; const s = 9 * p.l; x.beginPath(); x.moveTo(0, -s); x.lineTo(s, s); x.lineTo(-s, s); x.fill(); x.restore(); } raf = parts.length ? requestAnimationFrame(tick) : 0; };
    return all(on(window, 'mousemove', e => { if (!c) { c = el('canvas'); ui().root.append(c); x = c.getContext('2d'); } if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } parts.push({ x: e.clientX, y: e.clientY, l: 1, a: Math.random() * 6 }); if (!raf) raf = requestAnimationFrame(tick); }, { capture: true, passive: true }), () => { cancelAnimationFrame(raf); c && c.remove(); });
  },
  select: () => {
    let bar; const hide = () => { bar && bar.remove(); bar = null; };
    return all(on(window, 'mouseup', e => { if (fromUi(e) || e.button) return; setTimeout(() => {
      hide(); const s = getSelection(), t = s.toString().trim(); if (t.length < 2 || typingIn(e) || !s.rangeCount) return;
      const r = s.getRangeAt(0).getBoundingClientRect(); if (!r.width) return;
      const go = (n, d) => btn(n, n, () => { act(d, t.slice(0, 5000)); hide(); if (d === 'copy') toast('نُسخ'); if (d === 'note') toast('حُفظ في الملاحظات'); });
      bar = el('div', { className: 'bar', dir: 'rtl' }, go('نسخ', 'copy'), go('بحث', 'search'), go('ترجمة', 'translate'), go('استماع', 'speak'), go('حفظ', 'note'));
      ui().root.append(bar); const b = bar.getBoundingClientRect();
      bar.style.left = Math.min(innerWidth - b.width - 8, Math.max(8, r.left + r.width / 2 - b.width / 2)) + 'px'; bar.style.top = (r.top > b.height + 14 ? r.top - b.height - 8 : r.bottom + 8) + 'px';
    }, 10); }), on(window, 'mousedown', e => !fromUi(e) && hide()), on(window, 'scroll', hide), hide);
  },
  unlock: () => all(css('*{user-select:text!important;-webkit-user-select:text!important}'), ...['contextmenu', 'copy', 'cut', 'paste', 'selectstart', 'dragstart'].map(ev => on(window, ev, e => { if (ev === 'paste' || ev === 'cut') { if (!/password/i.test(e.target.type || '')) return; } e.stopImmediatePropagation(); }))),
  gestures: () => {
    let s, moved; return all(on(window, 'mousedown', e => { if (e.button === 2) { s = [e.clientX, e.clientY]; moved = false; } }), on(window, 'mousemove', e => { if (s && !(e.buttons & 2)) s = null; else if (s && Math.hypot(e.clientX - s[0], e.clientY - s[1]) > 40) moved = true; }),
      on(window, 'mouseup', e => { if (e.button !== 2 || !s) return; if (moved) { const x = e.clientX - s[0], y = e.clientY - s[1]; act('gesture', Math.abs(x) > Math.abs(y) ? (x > 0 ? 'forward' : 'back') : (y > 0 ? 'close' : 'new')); } s = null; }),
      on(window, 'contextmenu', e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }));
  },
  autoscroll: () => { let raf; const stop = () => { cancelAnimationFrame(raf); raf = 0; }, step = () => { scrollBy({ top: 1, behavior: 'instant' }); raf = requestAnimationFrame(step); }; return all(on(window, 'keydown', e => { if (e.altKey && e.code === 'KeyS') { e.preventDefault(); raf ? stop() : step(); } }), stop); },
  vim: () => on(window, 'keydown', e => { if (typingIn(e) || e.ctrlKey || e.metaKey || e.altKey) return; const m = { KeyJ: 120, KeyK: -120 }[e.code]; if (m) scrollBy({ top: m, behavior: 'smooth' }); else if (e.code === 'KeyG') scrollTo({ top: e.shiftKey ? 0 : document.documentElement.scrollHeight, behavior: 'smooth' }); }),
  typing: () => on(window, 'keydown', e => { if (typingIn(e) && !e.repeat) clack(); }),
  outline: () => css(`*{outline:1px solid ${accent}88!important}`),
  ruler: () => { let s, n; return all(on(window, 'mousedown', e => { if (e.altKey && !e.button) { e.preventDefault(); e.stopImmediatePropagation(); s = [e.clientX, e.clientY]; n && n.remove(); n = el('div', { className: 'rule' }, el('b')); ui().root.append(n); } }), on(window, 'mousemove', e => { if (!s) return; const w = Math.abs(e.clientX - s[0]), h = Math.abs(e.clientY - s[1]); Object.assign(n.style, { left: Math.min(e.clientX, s[0]) + 'px', top: Math.min(e.clientY, s[1]) + 'px', width: w + 'px', height: h + 'px' }); n.firstChild.textContent = `${w} × ${h}`; }), on(window, 'mouseup', () => { if (s) { s = null; const o = n; setTimeout(() => o.remove(), 2500); } }), () => n && n.remove()); },
  passwords,
  blurleave: () => { let off; const b = () => { off = off || css('body{filter:blur(16px)!important}'); }, f = () => { off && off(); off = null; }; return all(on(window, 'blur', e => e.target === window && b()), on(window, 'focus', e => e.target === window && f()), f); },
  nocomments: () => yt && css('ytd-comments,#comments,ytm-comments-entry-point-header-renderer{display:none!important}'),
  norecs: () => yt && css('#related,ytd-watch-next-secondary-results-renderer{display:none!important}'),
  skip10: () => videoPanel('skip10'), vrotate: () => videoPanel('vrotate'), vbright: () => videoPanel('vbright'), vshot: () => videoPanel('vshot'), cinema: () => videoPanel('cinema'),
  vkeys: () => on(window, 'keydown', e => { if (typingIn(e) || e.ctrlKey || e.altKey || e.metaKey) return; const v = [...document.querySelectorAll('video')].find(v => !v.paused) || document.querySelector('video'), d = { KeyZ: -.25, KeyX: .25 }[e.code]; if (!v || !(d || e.code === 'KeyC')) return; v.playbackRate = d ? Math.min(4, Math.max(.25, v.playbackRate + d)) : 1; toast(v.playbackRate + '×'); }),
  clearfont: () => css(':not(i):not([class*=icon]):not([class*=Icon]):not(code):not(pre):not(svg *){font-family:"Segoe UI","SF Arabic",Tahoma,"Noto Sans Arabic",sans-serif!important}'),
  lines: () => css('p,li,blockquote,dd{line-height:2!important}'), underline: () => css('a[href]{text-decoration:underline!important;text-underline-offset:3px!important}'),
  visited: () => css('a:visited,a:visited *{color:#a56bd6!important}'), thinscroll: () => css('::-webkit-scrollbar{width:7px!important;height:7px!important}::-webkit-scrollbar-button{display:none!important}::-webkit-scrollbar-thumb{background:#888a!important;border-radius:7px!important}::-webkit-scrollbar-track{background:transparent!important}'),
  dimimg: () => css('img:not(:hover),video:not(:hover){opacity:.62!important}'),
  bigcursor: () => css(`*{cursor:url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24"><path d="M3 2l16 11-7 1-3 7z" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>')}") 5 4,auto!important}`),
  readline: () => { const n = el('div', { className: 'line' }); ui().root.append(n); return all(on(window, 'mousemove', e => { n.style.top = e.clientY - 20 + 'px'; }), () => n.remove()); },
  newtabext: () => on(window, 'click', e => { const a = e.composedPath().find(n => n.tagName === 'A' && n.href); if (a && /^https?:$/.test(a.protocol) && a.hostname !== location.hostname && !a.target) { a.target = '_blank'; a.relList.add('noopener'); } }),
  copylink: () => on(window, 'click', e => { const a = e.altKey && e.composedPath().find(n => n.tagName === 'A' && n.href); if (a) { e.preventDefault(); e.stopImmediatePropagation(); act('copy', a.href); toast('نُسخ الرابط'); } }),
  slash: () => on(window, 'keydown', e => { if (e.code !== 'Slash' || typingIn(e) || e.ctrlKey || e.altKey) return; const i = [...document.querySelectorAll('input[type=search],input[name=q],input[name=search],input[name=search_query],[role=search] input,input[placeholder*="بحث"],input[placeholder*="earch"]')].find(i => i.offsetWidth); if (i) { e.preventDefault(); i.focus(); i.select(); } }),
  toc: () => { let n; onDom(() => setTimeout(() => { const hs = [...document.querySelectorAll('h1,h2,h3')].filter(x => x.offsetHeight && x.textContent.trim()).slice(0, 40); if (hs.length < 3) return; n = el('details', { className: 'toc' }, el('summary', { textContent: 'الفهرس' }), ...hs.map(x => { const b = btn(x.textContent.trim().slice(0, 60), '', () => x.scrollIntoView({ behavior: 'smooth', block: 'start' })); b.style.paddingInlineStart = 8 + (x.tagName[1] - 1) * 12 + 'px'; return b; })); ui().root.append(n); }, 400)); return () => n && n.remove(); },
  readtime: () => { let n; onDom(() => setTimeout(() => { const w = [...document.querySelectorAll('article p,main p,p')].filter((p, i, a) => a.indexOf(p) === i).reduce((s, p) => s + p.textContent.trim().split(/\s+/).length, 0); if (w > 250) n = chip('left:16px;top:16px', Math.max(1, Math.round(w / 200)) + ' د قراءة'); }, 400)); return () => n && n.remove(); },
  marker: () => { const H = new Highlight(); CSS.highlights.set('trix', H); return all(css('::highlight(trix){background:#ffe45c;color:#111}'), on(window, 'keydown', e => { if (e.altKey && e.code === 'KeyH') { const s = getSelection(); if (s.rangeCount && !s.isCollapsed) { e.preventDefault(); H.add(s.getRangeAt(0).cloneRange()); s.removeAllRanges(); } } }), () => CSS.highlights.delete('trix')); },
  formsave: () => { const key = i => 'draft:' + location.pathname + ':' + (i.name || i.id || [...document.querySelectorAll('textarea')].indexOf(i)); let t; onDom(() => setTimeout(() => { for (const i of document.querySelectorAll('textarea')) { const v = localStorage.getItem(key(i)); if (v && !i.value) { setVal(i, v); toast('أُعيد النص الذي كتبته'); } } }, 500)); return all(on(window, 'input', e => { const i = e.composedPath()[0]; if (i.tagName !== 'TEXTAREA') return; clearTimeout(t); t = setTimeout(() => { try { i.value.length > 20 ? localStorage.setItem(key(i), i.value) : localStorage.removeItem(key(i)); } catch {} }, 250); }), on(window, 'submit', e => e.target.querySelectorAll('textarea').forEach(i => { clearTimeout(t); localStorage.removeItem(key(i)); }))); },
  tablecopy: () => on(window, 'dblclick', e => { const t = e.altKey && e.composedPath().find(n => n.tagName === 'TABLE'); if (t) { e.preventDefault(); act('copy', [...t.rows].map(r => [...r.cells].map(c => c.innerText.trim().replace(/\s+/g, ' ')).join('\t')).join('\n').slice(0, 100000)); toast('نُسخ الجدول'); } }),
  clock: () => { const n = chip('right:16px;top:16px;direction:ltr'), f = () => { n.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }; f(); return all(every(5000, f), () => n.remove()); },
  boss: () => { let n, t; const off = () => { if (n) { n.remove(); n = null; document.title = t; } }; return all(on(window, 'keydown', e => { if (e.altKey && e.code === 'KeyB') { e.preventDefault(); if (n) return off(); t = document.title; document.title = tt('مستند جديد'); document.querySelectorAll('video,audio').forEach(v => v.pause()); n = el('div', { className: 'boss' }); ui().root.append(n); } }), off); },
  confetti: () => { let ps = []; const C = ['#ff5d47', '#ffd23f', '#3bceac', '#4d9de0', '#f7f7f7'], off = canvasFx(x => { ps = ps.filter(p => p.l > 0); for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += .28; p.l -= .016; x.globalAlpha = Math.max(0, p.l); x.fillStyle = p.c; x.fillRect(p.x, p.y, 7, 4 + 4 * Math.sin(p.l * 20)); } x.globalAlpha = 1; }); return all(off, on(window, 'mousedown', e => { for (let i = 0; i < 26; i++) ps.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 11, vy: -Math.random() * 9 - 1, l: 1, c: C[i % 5] }); })); },
  snow: () => { const f = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 1 + Math.random() * 2.6, Math.random() * 6]); return canvasFx((x, w, h) => { x.fillStyle = '#fff'; x.shadowColor = '#0006'; x.shadowBlur = 2; for (const p of f) { p[1] += p[2] / 1600; p[3] += .012; if (p[1] > 1.02) p[1] = -.02; x.beginPath(); x.arc(p[0] * w + Math.sin(p[3]) * 18, p[1] * h, p[2], 0, 7); x.fill(); } }); },
  fps: () => { const n = chip('left:16px;top:16px;direction:ltr'); let c = 0, t = performance.now(), raf; const f = now => { c++; if (now - t > 500) { n.textContent = Math.round(c * 1000 / (now - t)) + ' FPS'; c = 0; t = now; } raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => { cancelAnimationFrame(raf); n.remove(); }; },
  elinfo: () => { let n; const hide = () => { n && n.remove(); n = null; }; return all(on(window, 'mousemove', e => { if (!e.ctrlKey || fromUi(e)) return hide(); const t = e.target, r = t.getBoundingClientRect(), s = getComputedStyle(t); if (!n) n = chip(''); n.style.cssText = `direction:ltr;white-space:pre;left:${Math.min(e.clientX + 14, innerWidth - 280)}px;top:${Math.min(e.clientY + 16, innerHeight - 110)}px`; n.textContent = `${t.tagName.toLowerCase()}${t.id ? '#' + t.id : ''}  ${Math.round(r.width)}×${Math.round(r.height)}\n${s.fontSize} ${s.fontFamily.split(',')[0]}\ncolor ${s.color}\nbackground ${s.backgroundColor}`; }), on(window, 'keyup', e => e.key === 'Control' && hide()), hide); },
  altimg: () => css('img:not([alt]){outline:4px solid #e5283c!important;outline-offset:-4px!important}'),
  headings: () => css([1, 2, 3, 4, 5, 6].map(i => `h${i}::before{content:"H${i} ";color:#e5283c;font:600 12px monospace}`).join('')),
  winsize: () => { let n, t; return all(on(window, 'resize', () => { if (!n) n = chip('left:50%;top:16px;transform:translateX(-50%);direction:ltr'); n.textContent = `${innerWidth} × ${innerHeight}`; clearTimeout(t); t = setTimeout(() => { n.remove(); n = null; }, 1500); }), () => n && n.remove()); },
  // تعمل مرة واحدة عند بداية الصفحة
  fingerprint: () => main(`(()=>{const n=${(Math.random() * 1e9) | 0};const P=CanvasRenderingContext2D.prototype,g=P.getImageData,C=HTMLCanvasElement.prototype,u=C.toDataURL,b=C.toBlob;
    const mix=d=>{for(let i=0;i<d.length;i+=4*(37+n%61))d[i]^=1;return d};P.getImageData=function(...a){const r=g.apply(this,a);mix(r.data);return r};
    const cp=c=>{try{const k=document.createElement('canvas');k.width=c.width;k.height=c.height;const x=k.getContext('2d');x.drawImage(c,0,0);const d=g.call(x,0,0,k.width,k.height);mix(d.data);x.putImageData(d,0,0);return k}catch{return c}};
    C.toDataURL=function(...a){return u.apply(cp(this),a)};C.toBlob=function(...a){return b.apply(cp(this),a)};
    const def=(o,k,v)=>Object.defineProperty(o,k,{get:()=>v,configurable:true});def(Navigator.prototype,'hardwareConcurrency',4+n%3*4);def(Navigator.prototype,'deviceMemory',8);})()`),
  present: () => main(`(()=>{const D=Document.prototype;Object.defineProperty(D,'hidden',{get:()=>false,configurable:true});Object.defineProperty(D,'visibilityState',{get:()=>'visible',configurable:true});D.hasFocus=()=>true;const s=e=>e.stopImmediatePropagation();for(const t of ['visibilitychange','webkitvisibilitychange'])document.addEventListener(t,s,true);window.addEventListener('visibilitychange',s,true);window.addEventListener('blur',e=>{if(e.target===window)s(e)},true);})()`),
  userscripts: () => { for (const s of boot.user) s.css ? addCss(s.code) : onDom(() => main(`(()=>{${s.code}\n})()`)); },
  json: () => onDom(() => {
    if (!/^(application|text)\/([\w.+-]+\+)?json$/.test(document.contentType)) return; let data; const raw = document.body.textContent; try { data = JSON.parse(raw); } catch { return; }
    const val = v => { const s = el('span', { textContent: JSON.stringify(v) }); s.style.color = typeof v === 'string' ? '#8fd694' : v === null || typeof v === 'boolean' ? '#ff9b85' : '#7fd4ec'; return s; };
    const node = (k, v, depth) => {
      const key = k === null ? '' : k + ': ';
      if (v === null || typeof v !== 'object') { const d = el('div', {}, key, val(v)); d.style.paddingLeft = '18px'; return d; }
      const ks = Object.keys(v), d = el('details', { open: depth < 2 }, el('summary', { textContent: `${key}${Array.isArray(v) ? '[' : '{'} ${ks.length} ${Array.isArray(v) ? ']' : '}'}` })); d.style.paddingLeft = '14px'; let done = 0;
      const fill = () => { if (!done++) d.append(...ks.map(x => node(x, v[x], depth + 1))); }; d.open ? fill() : d.addEventListener('toggle', fill); return d;
    };
    document.body.replaceChildren(node(null, data, 0)); document.body.style.cssText = 'background:#1d2024;color:#e4f1f2;font:14px/1.7 Consolas,Menlo,monospace;margin:0;padding:20px;direction:ltr;overflow-wrap:anywhere';
  }),
};
const live = {};
function apply(map) {
  for (const id in mods) {
    if (map[id] && !(id in live)) { try { live[id] = mods[id]() || null; } catch (e) { console.warn('[trix]', id, e); live[id] = null; } }
    else if (!map[id] && live[id] && typeof live[id] === 'function') { live[id](); delete live[id]; }
  }
}
if (/^(https?|file|data):/.test(location.protocol)) { apply(boot.ext); ipcRenderer.on('page:ext', (_, m) => apply(m)); }
