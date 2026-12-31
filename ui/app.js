// شريط العنوان والأوامر والتشغيل
const LIST = [
  ['new', 'تبويب جديد', 'plus', () => newTab()], ['private', 'تبويب خفي', 'ghost', () => newTab({ priv: true })], ['close', 'إغلاق التبويب', 'x', () => closeTab(T.cur)], ['reopen', 'استعادة آخر تبويب مغلق', 'undo', () => reopen()],
  ['mobile', 'وضع الجوال', 'phone', () => { const t = cur(); setDevice(t.device ? null : S.set.lastDevice || 'iphone'); }], ['split', 'الشاشة المقسومة', 'split', () => toggleSplit()], ['reader', 'وضع القراءة', 'book', reader], ['translate', 'ترجمة الصفحة', 'language', () => { const t = cur(); if (web1()) openUrl(`https://translate.google.com/translate?sl=auto&tl=${S.set.lang || I.code}&u=${encodeURIComponent(t.url)}`, { fresh: true }); }],
  ['shot', 'لقطة شاشة', 'camera', () => shot(false)], ['fullshot', 'لقطة للصفحة كاملة', 'maximize', () => shot(true)], ['pip', 'فيديو عائم', 'pip', async () => { if (web1() && !await call('pip', cur().wc)) toast('لا يوجد فيديو يعمل في هذه الصفحة'); }],
  ['mini', 'شاشة مصغرة', 'pip', async () => { if (web1() && await call('mini', cur().wc) === 'video') toast('الفيديو يبقى أمامك وأنت تتنقل'); }], ['find', 'بحث في الصفحة', 'find', () => showFind()], ['bookmark', 'حفظ في المفضلة', 'star', () => star()], ['reload', 'إعادة تحميل', 'reload', () => { const t = cur(); if (t.err) go(t, t.url); else t.view && t.view.reload(); }], ['hardreload', 'إعادة تحميل كاملة', 'reload', () => cur().view && cur().view.reloadIgnoringCache()],
  ['print', 'طباعة', 'print', () => web1() && call('print', cur().wc)], ['pdf', 'حفظ الصفحة PDF', 'save', async () => { if (web1() && await call('pdf', cur().wc)) toast('حُفظت الصفحة'); }], ['devtools', 'أدوات المطور', 'bug', () => web1() && call('devtools', cur().wc)],
  ['extensions', 'الإضافات', 'puzzle', () => openPage('extensions')], ['store', 'متجر كروم الإلكتروني', 'puzzle', () => openUrl('https://chromewebstore.google.com/?hl=ar', { fresh: true })], ['games', 'ألعاب', 'game', () => openPage('games')], ['passwords', 'كلمات السر', 'key', () => openPage('settings')], ['import', 'النقل من متصفح آخر', 'download', () => importer()], ['settings', 'الإعدادات', 'settings', () => openPage('settings')], ['home', 'صفحة البداية', 'home', () => { const t = cur(); if (t.page === 'start') return; if (t.pin) return newTab(); t.pane && t.pane.remove(); Object.assign(t, { pane: null, view: null, wc: 0, page: 'start', title: PAGES.start[0], url: '', icon: '', err: null, device: null, loading: false, audio: false }); activate(t.id); }],
  ...Object.entries(PANELS).map(([k, v]) => [k, v[0], v[1], () => openPanel(k)]), ['fullscreen', 'ملء الشاشة', 'maximize', () => call('win', 'full')], ['cleardata', 'مسح بيانات التصفح', 'broom', () => openPage('settings')], ['sidebar', 'إخفاء الشريط الجانبي', 'menu', () => { S.set.rail = S.set.rail === false; saveSet(); $('#rail').hidden = S.set.rail === false; }],
];
const CMD = Object.fromEntries(LIST.map(c => [c[0], c[3]])); const run = k => CMD[k] && CMD[k]();
Object.assign(CMD, { address: () => { const i = $('#url'); i.focus(); i.select(); }, palette: () => palette(), next: () => step(1), prev: () => step(-1), back: () => { const v = cur().view; v && v.canGoBack() && v.goBack(); }, forward: () => { const v = cur().view; v && v.canGoForward() && v.goForward(); }, 'zoom+': () => zoom(.5), 'zoom-': () => zoom(-.5), zoom0: () => zoom(0) });
const web1 = () => { const t = cur(); if (t && t.wc) return true; toast('افتح موقعاً أولاً'); return false; };
function reopen() { const t = T.closed.shift(); t ? newTab(t) : toast('لا توجد تبويبات مغلقة'); }
function zoom(d) { const t = cur(); if (!t.view) return; t.zoom = d ? Math.min(6, Math.max(-5, t.zoom + d)) : 0; t.view.setZoomLevel(t.zoom); toast(`التكبير ${Math.round(1.2 ** t.zoom * 100)}%`); }
async function shot(full) { if (!web1()) return; try { const f = await call('shot', { id: cur().wc, full }); $('#stage').animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 260); toast('حُفظت اللقطة ونُسخت', ['إظهار الملف', () => call('openfile', f)]); } catch { toast('تعذّر التقاط الصفحة'); } }
function star() { const t = cur(); if (!isWeb(t.url) || t.page) return; const i = S.bookmarks.findIndex(b => b.url === t.url); i < 0 ? S.bookmarks.unshift({ url: t.url, title: t.title, icon: t.icon }) : S.bookmarks.splice(i, 1); save('bookmarks', S.bookmarks); toast(i < 0 ? 'أُضيفت للمفضلة' : 'أُزيلت من المفضلة'); drawBar(); redraw('bookmarks'); }

/* شريط الأدوات: يُبنى مرة ثم يُحدّث */
const B = {};
function buildBar() {
  const btn = (k, i, n, f) => B[k] = ib(i, n, f || (() => run(k)));
  B.url = h('input', { id: 'url', placeholder: 'ابحث أو اكتب عنواناً', dir: 'auto', spellcheck: false, autocomplete: 'off', onfocus: () => { B.url.value = shown(true); setTimeout(() => B.url.select()); }, onblur: () => { setTimeout(hideSug, 150); B.url.value = shown(); }, oninput: () => suggest(B.url.value), onkeydown: sugKey });
  B.sec = h('button.sec', { onclick: e => siteInfo(e.currentTarget) }); B.star = ib('star', 'حفظ في المفضلة (Ctrl+D)', star); B.sug = h('div.sug', { hidden: true });
  B.shield = h('button.pill', { title: 'الدرع', onclick: e => shieldPop(e.currentTarget) }, ico('shield'), h('b', '0')); B.mobile = h('button.pill', { title: 'وضع الجوال (Ctrl+Shift+M)', onclick: e => devicePop(e.currentTarget) }, ico('phone'), h('span', 'جوال'));
  $('#bar').replaceChildren(btn('back', 'right', 'رجوع'), btn('forward', 'left', 'تقدّم'), btn('reload', 'reload', 'إعادة تحميل'), btn('home', 'home', 'صفحة البداية'), h('div.addr', B.sec, B.url, B.star, B.sug), B.shield, B.mobile, btn('reader', 'book', 'وضع القراءة'), btn('translate', 'language', 'ترجمة الصفحة'), btn('shot', 'camera', 'لقطة شاشة'), btn('mini', 'pip', 'شاشة مصغرة (Alt+M)'), btn('split', 'split', 'الشاشة المقسومة'), B.acts = h('browser-action-list', { partition: 'persist:trix', alignment: 'bottom right' }), btn('extensions', 'puzzle', 'الإضافات'), btn('settings', 'settings', 'الإعدادات'), btn('palette', 'menu', 'كل الأوامر (Ctrl+K)'));
}
const shown = full => { const t = cur(); if (!t || t.page) return ''; if (full) return t.url; try { return decodeURI(t.url).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); } catch { return t.url; } };
function drawBar() {
  const t = cur(); if (!t || !B.url) return; if (document.activeElement !== B.url) B.url.value = shown();
  let b = false, f = false; try { if (t.view && t.wc) { b = t.view.canGoBack(); f = t.view.canGoForward(); } } catch {} B.back.disabled = !b; B.forward.disabled = !f;
  B.sec.replaceChildren(ico(t.priv ? 'ghost' : t.page ? 'search' : t.err && t.err.code <= -200 && t.err.code > -300 ? 'alert' : t.url.startsWith('https') ? 'lock' : 'unlock', 16)); B.sec.classList.toggle('bad', !t.page && !t.url.startsWith('https')); B.sec.title = t.page ? '' : t.url.startsWith('https') ? 'الاتصال مشفّر' : 'الاتصال غير مشفّر';
  B.star.classList.toggle('on', S.bookmarks.some(x => x.url === t.url)); B.star.hidden = !!t.page; const n = Object.entries(t.blocked).reduce((a, [, v]) => a + v, 0); B.shield.querySelector('b').textContent = n; B.shield.classList.toggle('off', !!off(t));
  const d = dev(t); B.mobile.classList.toggle('on', !!d); B.mobile.querySelector('span').textContent = d ? d.name : 'جوال'; B.split.classList.toggle('on', !!T.split); B.reader.classList.toggle('on', !!(t.pane && t.pane.querySelector('.reader'))); $('#load').classList.toggle('on', !!t.loading); document.body.classList.toggle('private', !!t.priv);
}
const rawHost = u => { try { return new URL(u).hostname; } catch { return ''; } };
const off = t => (S.set.sites || {})[rawHost(t.url)]?.shieldOff;
function shieldPop(a) {
  const t = cur(), hst = rawHost(t.url), N = { ads: 'إعلانات', trackers: 'متتبعات', annoyances: 'رسائل مزعجة', popup: 'نوافذ منبثقة' };
  const row = id => { const e = CATALOG.list.find(e => e.id === id); return h('div.line', ico(e.icon), h('span', e.name), sw(has(id), v => { setExt(id, v); }, e.name)); };
  pop(a, h('div.shield' + (off(t) ? '.off' : ''), ico('shield', 34), h('div', h('b', t.page ? 'الدرع جاهز' : off(t) ? 'الدرع متوقف هنا' : 'الدرع يعمل'), h('small', { dir: 'ltr' }, host(t.url)))),
    !t.page && h('div.line', h('span', 'تشغيل الدرع على هذا الموقع'), sw(!off(t), v => { S.set.sites = { ...S.set.sites, [hst]: { shieldOff: !v } }; saveSet().then(() => t.view && t.view.reload()); closePop(); drawBar(); }, 'الدرع على هذا الموقع')),
    h('div.counts', Object.entries(N).map(([k, n]) => h('div', h('b', t.blocked[k] || 0), h('small', n)))), t.hosts.size > 0 && h('details.box', h('summary', 'من حاول الوصول إليك'), h('div.hosts', { dir: 'ltr' }, [...t.hosts].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([x, n]) => h('div', h('span', x), h('b', n))))), h('hr'), ['adblock', 'trackers', 'cookiebanners', 'popups', 'fingerprint'].map(row));
}
function devicePop(a) {
  const t = cur(), G = { phone: 'جوالات', tablet: 'أجهزة لوحية', desktop: 'كمبيوترات' };
  pop(a, h('h3', 'اجعل الموقع يظن أنك تستخدم'), t.device && h('div.row', h('button.main', { onclick: () => { closePop(); setDevice(null); } }, 'العودة للوضع العادي'), dev(t).touch && h('button', { onclick: () => { setDevice(t.device, !t.rotate); } }, ico('rotate', 16), 'تدوير')), Object.entries(G).map(([k, n]) => [h('h4', n), S.devices.filter(d => d.kind === k).map(d => h('button.mi' + (d.id === t.device ? '.on' : ''), { onclick: () => { closePop(); setDevice(d.id); } }, ico(k), d.name, d.w && h('small', { dir: 'ltr' }, `${d.w}×${d.h}`)))]));
}
function siteInfo(a) { const t = cur(); if (t.page) return CMD.address(); pop(a, h('h3', { dir: 'ltr' }, host(t.url)), h('p', t.url.startsWith('https') ? 'اتصالك بهذا الموقع مشفّر.' : 'اتصالك بهذا الموقع غير مشفّر. لا تكتب كلمة سر هنا.'), h('button.mi', { onclick: () => { call('copy', t.url); closePop(); toast('نُسخ الرابط'); } }, ico('copy'), 'نسخ الرابط'), h('button.mi', { onclick: async () => { const u = await call('qr', t.url); a.click(); if (u) { closePop(); pop(a, h('h3', 'امسحه بجوالك'), h('div.qr', h('img', { src: u }))); } } }, ico('qr'), 'فتحه على جوالك برمز QR')); }

/* الاقتراحات */
let sug = [], sugI = -1;
function suggest(q) {
  q = q.trim().toLowerCase(); if (!q) return hideSug(); const m = x => (x.title + ' ' + x.url).toLowerCase().includes(q), seen = new Set(); sug = [];
  const add = (l, i, f) => { for (const x of l) if (x.url && !seen.has(x.url) && m(x)) { seen.add(x.url); sug.push({ i, t: x.title, s: host(x.url), f: () => f ? f(x) : nav(x.url) }); if (sug.length > 6) return; } };
  add(T.list.filter(t => t.id !== T.cur && isWeb(t.url)), 'layers', t => activate(t.id)); add(S.bookmarks, 'star'); add(S.dials.map(d => ({ ...d, title: d.name })), 'home'); add(S.history.slice(0, 1500), 'history');
  sug = [{ i: isWeb(toUrl(q)) && !toUrl(q).includes(encodeURIComponent(q) + '') ? 'globe' : 'search', t: B.url.value, s: 'بحث أو فتح', f: () => nav(toUrl(B.url.value)) }, ...sug.slice(0, 7)]; sugI = 0; drawSug();
}
const nav = u => { if (!u) return; const t = cur(); hideSug(); B.url.blur(); has('nodupes') && T.list.find(x => x.url === u && x !== t) ? openUrl(u) : go(t, u); };
function drawSug() { B.sug.hidden = false; B.sug.replaceChildren(...sug.map((s, i) => h('button' + (i === sugI ? '.on' : ''), { tabIndex: -1, onmousedown: e => { e.preventDefault(); s.f(); hideSug(); B.url.blur(); } }, ico(s.i, 16), h('span', { dir: 'auto' }, s.t), h('small', { dir: 'auto' }, s.s)))); }
function hideSug() { sug = []; if (B.sug) B.sug.hidden = true; }
function sugKey(e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!sug.length) return; e.preventDefault(); sugI = (sugI + (e.key === 'ArrowDown' ? 1 : -1) + sug.length) % sug.length; drawSug(); } else if (e.key === 'Enter') { const v = B.url.value; if (sug[sugI] && sugI) { sug[sugI].f(); hideSug(); B.url.blur(); } else if (v.trim()) nav(toUrl(v)); } else if (e.key === 'Escape') { hideSug(); B.url.blur(); } }

/* لوحة الأوامر */
function palette() {
  const p = $('#palette'); if (!p.hidden) return p.hidden = true; let l = [], i = 0; const box = h('div.res'), inp = h('input', { placeholder: 'اكتب أمراً أو اسم تبويب أو إضافة', oninput: () => { i = 0; draw(); }, onkeydown: e => { if (e.key === 'Escape') p.hidden = true; else if (/Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % (l.length || 1); draw(); } else if (e.key === 'Enter' && l[i]) { p.hidden = true; l[i][2](); } } });
  const draw = () => { const q = inp.value.trim().toLowerCase(); l = [...LIST.map(c => [c[2], c[1], c[3], '']), ...T.list.map(t => [t.page ? PAGES[t.page][1] : 'globe', t.title || t.url, () => activate(t.id), 'تبويب']), ...CATALOG.list.map(e => [e.icon, tr(has(e.id) ? 'إيقاف ' : 'تشغيل ') + tr(e.name), () => { setExt(e.id, !has(e.id)); toast(`${e.name}: ${has(e.id) ? 'تعمل' : 'متوقفة'}`); }, 'إضافة'])].filter(x => !q || (x[1] + ' ' + tr(x[1])).toLowerCase().includes(q)); if (q) l.push(['search', `بحث عن «${inp.value}»`, () => openUrl(toUrl(inp.value)), '']); l = l.slice(0, 60); box.replaceChildren(...l.map((x, k) => h('button' + (k === i ? '.on' : ''), { onclick: () => { p.hidden = true; x[2](); } }, ico(x[0]), h('span', { dir: 'auto' }, x[1]), h('small', x[3])))); const on = box.children[i]; on && on.scrollIntoView({ block: 'nearest' }); };
  p.replaceChildren(h('div.pal', inp, box)); p.hidden = false; draw(); inp.focus();
}
$('#palette').addEventListener('mousedown', e => { if (e.target.id === 'palette') e.target.hidden = true; });

/* البحث داخل الصفحة */
function showFind() { const t = cur(); if (!t.view) return; const f = $('#find'), go1 = fwd => i.value && t.view.findInPage(i.value, { forward: fwd, findNext: false }), i = h('input', { placeholder: 'ابحث في الصفحة', dir: 'auto', oninput: () => i.value ? go1(true) : t.view.stopFindInPage('clearSelection'), onkeydown: e => { if (e.key === 'Enter') t.view.findInPage(i.value, { forward: !e.shiftKey, findNext: true }); if (e.key === 'Escape') hideFind(); } }); f.replaceChildren(i, h('span.n'), ib('up', 'السابق', () => t.view.findInPage(i.value, { forward: false, findNext: true })), ib('down', 'التالي', () => t.view.findInPage(i.value, { findNext: true })), ib('x', 'إغلاق', hideFind)); f.hidden = false; f.t = t; i.focus(); }
function hideFind() { const f = $('#find'); if (f.hidden) return; f.hidden = true; try { f.t.view && f.t.view.stopFindInPage('clearSelection'); } catch {} }

function onExt(id, v) { if (id === 'ambient') snd.ambient(v); const t = T.list.find(t => t.page === 'extensions'); if (t && t.pane && !visible(t)) { t.pane.remove(); t.pane = null; } drawBar(); }

/* أحداث من العملية الرئيسية */
trix.on('shortcut', k => k.startsWith('tab:') ? (() => { const l = inSpace(), n = +k[4]; const t = n === 9 ? l[l.length - 1] : l[n - 1]; t && activate(t.id); })() : run(k));
trix.on('open', ({ url, from, bg, priv, split, token }) => { const f = byWc(from); if (split) return toggleSplit(url); openUrl(url, { bg, priv: !!priv, after: f && f.id, fresh: true, token }); });
// أحداث حجب وصلت قبل أن يُعرف رقم التبويب
const early = new Map();
trix.on('blocked', e => { S.set.blocked = (S.set.blocked || 0) + (e.kind !== 'focus'); clearTimeout(timers.bl); timers.bl = setTimeout(saveSet, 4000); if (byWc(e.id)) return onBlocked(e); if (early.size > 40) early.clear(); early.set(e.id, [...(early.get(e.id) || []), e].slice(-500)); });
function onBlocked({ id, kind, url }) { const t = byWc(id); if (kind === 'focus') { if (t) setTimeout(() => { t.err = { code: 'focus' }; t.url = url; t.title = host(url); t.loading = false; showErr(t); drawTab(t); }, 60); return; } if (!t) return; t.blocked[kind] = (t.blocked[kind] || 0) + 1; const x = rawHost(url); t.hosts.set(x, (t.hosts.get(x) || 0) + 1); if (kind === 'popup') toast('مُنعت نافذة منبثقة', ['فتحها', () => openUrl(url, { fresh: true })]); if (visible(t)) drawBar(); }
trix.on('dl', d => { const i = S.downloads.findIndex(x => x.id === d.id); if (i < 0) { S.downloads.unshift(d); toast('بدأ التنزيل: ' + d.name, ['عرض', () => openPanel('downloads', true)]); } else { S.downloads[i] = d; if (d.state === 'completed') toast('اكتمل: ' + d.name, ['إظهار', () => call('dl', { id: d.id, act: 'show' })]); } redraw('downloads'); });
trix.on('page', ({ type, data }) => { if (type === 'search') openUrl(searchUrl(data), { fresh: true }); if (type === 'translate') openUrl(`https://translate.google.com/?sl=auto&tl=${S.set.lang || I.code}&text=${encodeURIComponent(data)}`, { fresh: true }); if (type === 'speak') speak(data); if (type === 'note') { S.notes = (S.notes ? S.notes + '\n\n' : '') + data; save('notes', S.notes); redraw('notes'); } if (type === 'gesture') run({ back: 'back', forward: 'forward', close: 'close', new: 'new' }[data]); });
trix.on('select', id => { const t = byWc(id); t && activate(t.id); }); trix.on('close', id => { const t = byWc(id); t && closeTab(t.id); });
trix.on('crx', l => { S.crx = l; const t = T.list.find(t => t.page === 'extensions'); if (t && t.pane && !visible(t)) { t.pane.remove(); t.pane = null; } });
trix.on('sure', d => {
  const end = ok => { box.remove(); removeEventListener('keydown', key, true); call('sure', { id: d.id, ok }); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
  const go = h('button.main', { onclick: () => end(true) }, 'تثبيت'), box = h('div.sure', h('div.imp', { role: 'dialog', 'aria-label': d.title }, h('header', h('h2', { dir: 'auto' }, d.title)), h('div.impb', d.warn && h('p', d.warn), h('section', h('h3', 'الصلاحيات:'), d.perms.length ? d.perms.map(p => h('code', { dir: 'ltr' }, p)) : h('p', 'لا شيء'), d.more > 0 && h('code', { dir: 'ltr' }, '+' + d.more)), h('div.row', go, h('button', { onclick: () => end(false) }, 'إلغاء')))));
  document.body.append(box); addEventListener('keydown', key, true); go.focus();
});
trix.on('cred', c => {
  document.querySelectorAll('.perm.cred').forEach(n => n.remove()); const ans = async act => { n.remove(); const ok = await call('login:answer', { id: c.id, act }); if (act === 'save') { toast(ok ? 'حُفظت كلمة السر' : 'تعذّر الحفظ'); S.pws && S.pws(); } };
  const n = h('div.perm.cred', ico('key'), h('span', c.update ? 'تحديث كلمة السر في ' : 'حفظ كلمة السر لموقع ', h('bdi', host(c.origin)), c.user && h('small', { dir: 'ltr' }, c.user)), h('button.main', { onclick: () => ans('save') }, c.update ? 'تحديث' : 'حفظ'), h('button', { onclick: () => ans('no') }, 'ليس الآن'), h('button', { onclick: () => ans('never') }, 'أبداً لهذا الموقع')); $('#perms').append(n); setTimeout(() => n.isConnected && ans('no'), 45000);
});
trix.on('win', s => { document.body.classList.toggle('fullwin', !!s.full); });
trix.on('perm', p => {
  const N = { media: p.media && p.media.includes('video') ? 'استخدام الكاميرا' : 'استخدام الميكروفون', geolocation: 'معرفة موقعك', notifications: 'إرسال إشعارات لك', 'clipboard-read': 'قراءة ما نسخته', openExternal: 'فتح برنامج آخر على جهازك', midi: 'استخدام أجهزة موسيقية', 'display-capture': 'مشاركة شاشتك' }, ans = (ok, once) => { call('perm', { id: p.id, ok, once }); n.remove(); };
  const n = h('div.perm', ico({ media: 'mic', geolocation: 'pin2', notifications: 'bell' }[p.perm] || 'info'), h('span', h('bdi', host(p.origin)), ' يريد ', N[p.perm] || 'صلاحية إضافية', p.external && h('small', { dir: 'ltr' }, p.external.slice(0, 90))), h('button.main', { onclick: () => ans(true) }, 'سماح'), h('button', { onclick: () => ans(true, true) }, 'هذه المرة فقط'), h('button', { onclick: () => ans(false) }, 'رفض')); $('#perms').append(n);
});

/* الحراسة الدورية: الذاكرة والنوم والتحديث */
setInterval(async () => {
  S.metrics = await call('metrics'); const idle = T.list.filter(t => t.view && !visible(t) && !t.audio && !t.pin).sort((a, b) => a.last - b.last);
  if (S.set.memLimit && S.metrics.total > S.set.memLimit && idle[0]) { sleepTab(idle[0]); }
  if (has('autosleep')) for (const t of idle) if (Date.now() - t.last > 18e5) sleepTab(t);
}, 2500);
setInterval(() => { const t = cur(); if (has('refresh') && t && t.view && !t.loading) t.view.reload(); }, 60000);

document.addEventListener('mousedown', e => { const p = $('#pop'); if (!p.hidden && !p.contains(e.target) && !p.anchor.contains(e.target)) closePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); document.body.classList.remove('fs'); } });
document.addEventListener('click', e => { if (e.target.closest('button')) snd.tick(); });
document.addEventListener('dragover', e => e.preventDefault()); document.addEventListener('drop', e => { e.preventDefault(); const u = e.dataTransfer.getData('text/uri-list'); if (isWeb(u)) openUrl(u, { fresh: true }); });

(async () => {
  const d = await call('init'); Object.assign(S, d); S.set = d.settings; if (S.set.ui && S.set.ui !== 'ar') setLang(S.set.ui); S.dials = d.dials || [['يوتيوب', 'https://www.youtube.com/'], ['جوجل', 'https://www.google.com/'], ['واتساب', 'https://web.whatsapp.com/'], ['إنستغرام', 'https://www.instagram.com/'], ['تيك توك', 'https://www.tiktok.com/'], ['ديسكورد', 'https://discord.com/app'], ['تويتش', 'https://www.twitch.tv/'], ['ستيم', 'https://store.steampowered.com/'], ['نتفليكس', 'https://www.netflix.com/'], ['ويكيبيديا', 'https://ar.wikipedia.org/'], ['روبلوكس', 'https://www.roblox.com/']].map(([name, url]) => ({ name, url }));
  if (!S.set.focusSites) S.set.focusSites = ['youtube.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'x.com', 'reddit.com', 'snapchat.com', 'twitch.tv'];
  theme(); await saveSet(); buildBar(); drawRail(); $('#rail').hidden = S.set.rail === false;
  $('#brand').append(h('i.mark')); $('#wc').append(...(d.os === 'darwin' ? [] : []), ib('min', 'تصغير', () => call('win', 'min')), ib('max', 'تكبير', () => call('win', 'max')), ib('x', 'إغلاق', () => call('win', 'close'), 'quit'));
  const s = S.set.boot !== 'start' && d.tabs; if (s && s.list.length) { T.space = s.space || 'main'; for (const t of s.list) newTab({ ...t, asleep: true }); const c = T.list[s.cur] || T.list[0]; if (d.start) newTab({ url: d.start }); else activate(c.id); } else newTab(d.start ? { url: d.start } : {});
  welcome();
  if (has('ambient')) snd.ambient(true); if (S.set.cpu > 1) call('cpu', { rate: S.set.cpu }); S.metrics = await call('metrics');
})();
