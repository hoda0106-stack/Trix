// ما يختلف على الجوال: شريط سفلي وأوراق منزلقة ومتجر إضافات وشاشة مصغرة
// إضافات تحتاج فأرة أو لوحة مفاتيح لا مكان لها هنا
const DESK = new Set('gestures vim zoomimg autoscroll copylink tablecopy marker elinfo ruler boss bigcursor readline trail thinscroll winsize vkeys typing slash dimimg blurleave'.split(' '));
CATALOG.list.splice(0, CATALOG.list.length, ...CATALOG.list.filter(e => !DESK.has(e.id)));
Object.assign(CATALOG.list.find(e => e.id === 'pip'), { name: 'فيديو عائم', desc: 'زر فوق الفيديو يخرجه في شاشة مصغرة تبقى أمامك.' });
const sheetEl = () => { let s = $('#sheet'); if (!s) { s = h('div', { hidden: true, onclick: e => e.target === s && shut() }); s.id = 'sheet'; document.body.append(s); } return s; };
var shut = () => { const s = $('#sheet'); if (s) { s.hidden = true; s.replaceChildren(); } };
const sheet = (...k) => { closePop(); if (asked) asked(null); const s = sheetEl(); s.replaceChildren(h('div.sh', h('i.grip'), k)); s.hidden = false; };
const act = (i, n, f, on) => h('button.ac' + (on ? '.on' : ''), { onclick: () => { shut(); f(); } }, h('i', typeof i === 'string' ? ico(i, 22) : i), h('span', n));
const share = () => { const t = cur(); if (!t.page) NATIVE('share', { url: t.url, title: t.title }); };

/* الشريط السفلي */
const M = {};
function bottomBar() {
  const n = h('nav'); n.id = 'nav'; M.count = h('b', '1');
  n.append(B.back, B.forward, B.home, M.mini = ib('pip', 'شاشة مصغرة', () => run('mini')), M.tabs = h('button.ib.cnt', { 'aria-label': 'التبويبات', onclick: tabSheet }, M.count), ib('menu', 'القائمة', menuSheet)); document.body.append(n);
  $('#bar').append(B.addr = B.url.parentElement, B.reload, B.shield); for (const b of [...$('#bar').children]) if (![B.addr, B.reload, B.shield].includes(b)) b.remove();
  const D = drawTabs; drawTabs = function () { D(); M.count.textContent = T.list.length; if (seenTabs()) tabSheet(true); relayout(); }; const Z = drawBar; drawBar = function () { Z(); if (M.mini) M.mini.classList.toggle('on', !!MINI.g); relayout(); };
}
const seenTabs = () => { const s = $('#sheet'); return s && !s.hidden && s.querySelector('.tl'); };
function tabSheet(keep) {
  const old = keep === true && $('#sheet .tl'), top = old ? old.scrollTop : 0, l = inSpace(), row = t => h('div.tr' + (t.id === T.cur ? '.on' : '') + (t.priv ? '.priv' : ''), { onclick: () => { shut(); activate(t.id); } }, h('i', t.page ? tabIcon(t, 22) : logo(t.url, 22, t)), h('div', h('b', { dir: 'auto' }, t.title || host(t.url)), h('small', { dir: 'ltr' }, t.page ? '' : host(t.url))), t.id === MINI.t && ico('pip', 16), (t.audio || t.muted) && ib(t.muted ? 'mute' : 'volume', t.muted ? 'تشغيل الصوت' : 'كتم الصوت', e => { e.stopPropagation(); mute(t); }), ib('x', 'إغلاق التبويب', e => { e.stopPropagation(); closeTab(t.id, true); }));
  const box = h('div.tl', l.map(row));
  sheet(h('div.spc', SPACES.map(([id, n, i]) => h('button' + (id === T.space ? '.on' : ''), { onclick: () => { setSpace(id); tabSheet(); } }, ico(i, 17), n))), box, h('div.row.tf', h('button.main', { onclick: () => { shut(); newTab(); } }, ico('plus', 17), 'تبويب جديد'), h('button', { onclick: () => { shut(); newTab({ priv: true }); } }, ico('ghost', 17), 'تبويب خفي'), T.closed.length > 0 && ib('undo', 'استعادة آخر تبويب مغلق', () => { shut(); reopen(); }))); box.scrollTop = top; if (!old) { const on = box.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' }); }
}
function menuSheet() {
  const t = cur(), w = !t.page && !!t.view, starred = S.bookmarks.some(b => b.url === t.url);
  sheet(w && h('div.ag', act('star', starred ? 'محفوظة' : 'حفظ في المفضلة', star, starred), act('share', 'مشاركة', share), act('desktop', 'وضع الكمبيوتر', () => setDevice(t.device ? null : 'windows'), !!t.device), act('book', 'وضع القراءة', reader), act('language', 'ترجمة الصفحة', () => run('translate')), act('find', 'بحث في الصفحة', showFind), act('camera', 'لقطة شاشة', () => shot(false)), act('split', 'الشاشة المقسومة', () => run('split'), !!T.split)),
    h('div.ag', act('puzzle', 'الإضافات', () => openPage('extensions')), act('game', 'ألعاب', () => openPage('games')), act('star', 'المفضلة', () => openPanel('bookmarks', true)), act('history', 'السجل', () => openPanel('history', true)), act('download', 'التنزيلات', () => openPanel('downloads', true)), act('gauge', 'لوحة التحكم', () => openPanel('control', true)), act('tools', 'صندوق الأدوات', () => openPanel('tools', true)), act('note', 'ملاحظات ومهام', () => openPanel('notes', true)), act('timer', 'مؤقت التركيز', () => openPanel('timer', true)), act('phone', 'تغيير الجهاز', () => devicePop(B.shield)), act('search', 'كل الأوامر', palette), act('settings', 'الإعدادات', () => openPage('settings'))),
    S.crx.length > 0 && h('div.ag', S.crx.map(x => act(x.icon ? h('img', { src: x.icon, width: 24, height: 24 }) : 'puzzle', x.name, () => call('crx:click', x.id)))),
    h('h3', 'تطبيقات'), h('div.ag', apps().map(a => act(logo(a[2], 22, { name: a[1] }), a[1], () => openUrl(a[2], { fresh: true }))), act('plus', 'إضافة', () => addApp(M.tabs))));
}
function ctxMenu(d) {
  const l = d.link, i = d.src, b = (ic, n, f) => h('button.mi', { onclick: () => { shut(); f(); } }, ico(ic), n), from = cur();
  sheet(h('p.cu', { dir: 'ltr' }, (l || i).slice(0, 140)), l && [b('plus', 'فتح في تبويب جديد', () => { openUrl(l, { bg: true, fresh: true, after: from.id, priv: from.priv }); toast('فُتح في تبويب جديد'); }), b('pip', 'فتح في شاشة مصغرة', async () => { const t = newTab({ url: l, bg: true, priv: from.priv, after: from.id }); setTimeout(() => miniOpen(t), 60); }), b('split', 'فتح في الشاشة المقسومة', () => toggleSplit(l)), b('ghost', 'فتح في تبويب خفي', () => openUrl(l, { priv: true, fresh: true })), b('copy', 'نسخ الرابط', () => { call('copy', l); toast('نُسخ الرابط'); }), b('download', 'تنزيل الرابط', () => NATIVE('dl', { act: 'url', url: l, g: from.view.g })), b('share', 'مشاركة الرابط', () => NATIVE('share', { url: l, title: '' }))],
    i && h('hr'), i && [b('download', d.type === 1 ? 'حفظ الصورة' : 'تنزيل الفيديو', () => NATIVE('dl', { act: 'url', url: i, g: from.view.g })), d.type === 1 && b('search', 'البحث عن هذه الصورة', () => openUrl('https://lens.google.com/uploadbyurl?url=' + encodeURIComponent(i), { fresh: true }))]);
}

/* الشاشة المصغرة: الصفحة نفسها تنتقل لنافذة عائمة دون انقطاع، وأنت تفتح غيرها */
async function miniOpen(t) {
  if (!t || !t.view) return toast('افتح موقعاً أولاً'); if (MINI.g) MINI.close(); await MINI.open(t); bgFill(t, true);
  if (visible(t)) { if (T.split) { T.split = T.split === t.id ? null : T.split; T.swap = false; } const o = inSpace().filter(x => x !== t).sort((a, b) => b.last - a.last)[0]; o ? activate(o.id) : newTab({ space: t.space }); } drawTabs(); drawBar();
}
const bgFill = (t, on) => t.wc > 0 && NATIVE('bg', { m: 'fill', d: { id: t.wc, on } });
function miniEvent(a) { const t = tab(MINI.t); if (a === 'back' && t) return activate(t.id); if (a === 'close') { if (t && t.wc > 0) { bgFill(t, false); NATIVE('bg', { m: 'media', d: { id: t.wc, on: false } }); } MINI.close(); drawBar(); drawTabs(); } if (a === 'pause' && t) NATIVE('bg', { m: 'media', d: { id: t.wc, on: !t.audio } }); }
CMD.mini = () => { const t = cur(); if (MINI.g && t.page) return activate(MINI.t); miniOpen(t.page ? null : t); }; const li = LIST.find(c => c[0] === 'mini'); li[3] = CMD.mini; CMD.pip = CMD.mini; LIST.find(c => c[0] === 'pip')[3] = CMD.mini;
for (const k of ['sidebar', 'devtools', 'fullscreen']) LIST.splice(LIST.findIndex(c => c[0] === k), 1); LIST.find(c => c[0] === 'mobile').splice(1, 1, 'وضع الكمبيوتر'); CMD.mobile = LIST.find(c => c[0] === 'mobile')[3] = () => { const t = cur(); setDevice(t.device ? null : 'windows'); };
LIST.find(c => c[0] === 'store')[1] = 'متجر الإضافات'; CMD.store = LIST.find(c => c[0] === 'store')[3] = () => { S.extTab = 'crx'; const t = T.list.find(t => t.page === 'extensions'); if (t && t.pane) { t.pane.remove(); t.pane = null; } openPage('extensions'); };
{ const A = activate; activate = function (id) { if (MINI.t === id) { const t = tab(id); bgFill(t, false); MINI.close(); } A(id); relayout(); }; const C = closeTab; closeTab = function (id, f) { if (MINI.t === id) MINI.close(); C(id, f); }; const Sl = sleepTab; sleepTab = t => t.id === MINI.t ? undefined : Sl(t);
  const E = ensure; ensure = function (t) { const a = t.adopt, n = !t.pane, p = E(t); if (a && n && t.view) t.adopt = null; return p; }; const O = document.createElement; document.createElement = (k, ...x) => { const v = O(k, ...x); if (k === 'webview') { const t = T.list.find(t => t.adopt && !t.view); if (t) v.adopt = t.adopt; } return v; };
  const P0 = openPanel; openPanel = function (id, f) { const a = apps().find(a => a[0] === id); a ? openUrl(a[2], { fresh: true }) : P0(id, f); relayout(); }; const go0 = go; go = function (t, u) { $('#panel').hidden || openPanel(null); go0(t, u); }; const ou = openUrl; openUrl = function (u, o) { $('#panel').hidden || openPanel(null); return ou(u, o); };
  drawRail = () => {}; }

/* نوافذ المواقع: تنبيه وتأكيد وقوائم اختيار وتواريخ */
let asked = null; const PERMS = { '<all_urls>': 'قراءة وتغيير كل المواقع', tabs: 'رؤية تبويباتك', history: 'قراءة السجل', bookmarks: 'قراءة المفضلة', cookies: 'قراءة الكوكيز', downloads: 'إدارة التنزيلات', webRequest: 'متابعة طلبات الشبكة', clipboardRead: 'قراءة ما نسخته', clipboardWrite: 'النسخ إلى الحافظة', geolocation: 'معرفة موقعك', notifications: 'إرسال إشعارات لك', privacy: 'تغيير إعدادات الخصوصية', proxy: 'التحكم باتصالك' };
function promptSheet(d) {
  if (asked) asked(null); const end = v => { if (asked !== end) return; asked = null; NATIVE('prompt', { id: d.id, ok: v !== null, ...(v || {}) }); shut(); }; const site = () => host(cur().url), I2 = (type, value, x = {}) => h('input', { type, value: value || '', dir: 'auto', ...x });
  const yes = (t, f) => h('button.main', { onclick: () => end(f ? f() : {}) }, t), no = h('button', { onclick: () => end(null) }, 'إلغاء'), head = t => h('h3', t), msg = d.msg && h('p.msg', { dir: 'auto' }, d.msg), foot = (...k) => h('div.row.tf', k); let body = [];
  if (d.kind === 'alert') body = [head(site()), msg, foot(yes('حسناً'))]; if (d.kind === 'confirm') body = [head(site()), msg, foot(yes('حسناً'), no)];
  if (d.kind === 'text') { const i = I2('text', d.value); body = [head(site()), msg, i, foot(yes('حسناً', () => ({ v: i.value })), no)]; }
  if (d.kind === 'auth') { const u = I2('text', d.value, { placeholder: 'اسم المستخدم' }), p = I2('password', '', { placeholder: 'كلمة السر' }); body = [head('الموقع يطلب تسجيل الدخول'), msg, !d.only && u, p, foot(yes('دخول', () => ({ v: u.value, v2: p.value })), no)]; }
  if (d.kind === 'input') { const i = I2(d.type, d.value, { min: d.min || null, max: d.max || null, step: d.step || null }); body = [head(d.type === 'color' ? 'اختر لوناً' : 'اختر الوقت'), i, foot(yes('حسناً', () => ({ v: i.value })), h('button', { onclick: () => end({ v: '' }) }, 'مسح'), no)]; }
  if (d.kind === 'leave') body = [head('مغادرة الصفحة؟'), h('p.msg', 'قد يضيع ما كتبته ولم تحفظه.'), foot(yes('مغادرة'), no)]; if (d.kind === 'repost') body = [head('إرسال البيانات مرة ثانية؟'), h('p.msg', 'إعادة التحميل ترسل ما كتبته من جديد.'), foot(yes('إرسال'), no)];
  if (d.kind === 'install') body = [head(`إضافة «${d.name}» إلى تريكس؟`), h('ul.pl', [...new Set([...(d.hosts || []), ...(d.perms || [])].map(p => /^(<all_urls>|\*:\/\/\*\/|https?:\/\/\*\/)/.test(p) ? 'قراءة وتغيير كل المواقع' : PERMS[p] || (/:\/\//.test(p) ? 'قراءة ' + p : '')).filter(Boolean))].slice(0, 12).map(p => h('li', p))), foot(yes(d.more ? 'سماح' : 'تثبيت'), no)];
  if (d.kind === 'choice') { const on = new Set(d.items.filter(i => i.on).map(i => i.id)); let g = ''; const l = h('div.ch', d.items.map(i => { const hd = i.group && i.group !== g && h('h4', i.group); g = i.group; const b = h('button.mi' + (on.has(i.id) ? '.on' : ''), { dir: 'auto', disabled: i.off, onclick: () => { if (!d.many) return end({ ids: [i.id] }); on.has(i.id) ? on.delete(i.id) : on.add(i.id); b.classList.toggle('on', on.has(i.id)); } }, i.n || ' '); return [hd, b]; })); body = [d.title && head(d.title), l, d.many && foot(yes('تم', () => ({ ids: [...on] })), no)]; }
  asked = null; sheet(body); asked = end; const f = $('#sheet input'); f && f.focus(); const o = $('#sheet .ch .on'); o && o.scrollIntoView({ block: 'center' });
}
{ const s0 = shut; shut = function () { s0(); if (asked) { const a = asked; a(null); } }; }

/* زر الرجوع في الجهاز */
function goBackOnce() {
  if (document.body.classList.contains('fs')) return NATIVE('web.do', { g: cur().view.g, a: 'unfull' }); if ($('#import')) return $('#import').remove(); if (!$('#pop').hidden) return closePop(); if (!$('#palette').hidden) return $('#palette').hidden = true; const s = $('#sheet'); if (s && !s.hidden) return shut(); if (!$('#panel').hidden) return openPanel(null); if (!$('#find').hidden) return hideFind(); if (document.activeElement === B.url) return B.url.blur();
  const t = cur(); if (t.pane && t.pane.querySelector('.reader')) return closeReader(t); if (t.view && t.view.canGoBack()) return t.view.goBack(); const g = t.pane.querySelector('.ghead button'); if (g) return g.click(); if (T.list.length > 1 && !t.pin) return closeTab(t.id); if (t.page !== 'start') return closeTab(t.id, true); NATIVE('leave');
}

/* متجر الإضافات */
const AMO = 'https://addons.mozilla.org/api/v5/addons/', LANG2 = () => ({ ar: 'ar', en: 'en-US' }[I.code] || I.code), loc = x => x == null ? '' : typeof x === 'string' ? x : x[LANG2()] || x['en-US'] || x[x._default] || Object.values(x).find(v => typeof v === 'string') || '';
window.STORE_NAME = 'متجر الإضافات';
window.storeBox = redraw => {
  const out = h('div.cards'), inst = h('div.cards'), title = h('h2', 'الأكثر استخداماً'), q = h('input', { placeholder: 'اسم الإضافة', dir: 'auto', enterKeyHint: 'search', onkeydown: e => { if (e.key === 'Enter') { q.blur(); find(q.value.trim()); } } });
  const mine = () => inst.replaceChildren(...(S.crx.length ? S.crx.map(x => h('div.card', h('i.gem', x.icon ? h('img', { src: x.icon, width: 30, height: 30 }) : ico('puzzle', 20)), h('div', h('b', { dir: 'auto' }, x.name), h('p', { dir: 'auto' }, x.desc), h('div.row', h('button', { onclick: () => call('crx:click', x.id) }, 'فتح'), x.options && h('button', { onclick: () => call('crx:open', x.id) }, 'خياراتها'))), ib('trash', 'إزالة', async () => { await call('crx:remove', x.id); S.crx = S.crx.filter(y => y !== x); toast('أُزيلت ' + x.name); mine(); }))) : [h('p', 'لا توجد إضافات من المتجر بعد.')]));
  const add = async (r, b) => { b.disabled = true; b.textContent = 'يثبّت…'; const x = await call('crx:install', r.current_version.file.url); if (!x || x.error) { b.disabled = false; b.textContent = 'تثبيت'; return x && x.error === 'no' ? 0 : toast('تعذّر تثبيت ' + loc(r.name)); } S.crx = [...S.crx.filter(y => y.id !== x.id), x]; b.textContent = 'مثبّتة'; toast('ثُبّتت ' + x.name); mine(); };
  const find = async s => { title.textContent = s ? `نتائج «${s}»` : 'الأكثر استخداماً'; out.replaceChildren(h('i.spin')); try { const p = new URLSearchParams({ app: 'android', type: 'extension', page_size: 25, lang: LANG2(), ...(s ? { q: s } : { sort: 'users', promoted: 'recommended' }) }), d = await (await fetch(AMO + 'search/?' + p)).json();
    out.replaceChildren(...(d.results.length ? d.results.map(r => { const has1 = S.crx.some(x => x.id === r.guid); return h('div.card', h('i.gem', h('img', { src: r.icon_url, width: 30, height: 30 })), h('div', h('b', { dir: 'auto' }, loc(r.name)), h('p', { dir: 'auto' }, loc(r.summary)), h('small', { dir: 'ltr' }, `★ ${(r.ratings.average || 0).toFixed(1)}  ·  ${(r.average_daily_users || 0).toLocaleString('en')}`)), h('button', { disabled: has1, onclick: e => add(r, e.currentTarget) }, has1 ? 'مثبّتة' : 'تثبيت')); }) : [h('p', 'لا نتائج.')])); } catch { out.replaceChildren(h('p', 'تعذّر الوصول إلى المتجر. تأكد من الإنترنت.'), h('button', { onclick: () => find(s) }, 'إعادة المحاولة')); } };
  mine(); find(''); return h('div.exts', h('section', h('h2', 'ابحث في متجر الإضافات'), h('div.storebar', q, h('button.main', { onclick: () => { q.blur(); find(q.value.trim()); } }, ico('search', 16), 'بحث'))), h('section', h('h2', 'المثبّتة'), inst), h('section', title, out));
};

/* النقل من متصفح آخر: أندرويد يمنع قراءة متصفح آخر، فالنقل بملفات يصدّرها صاحبها */
const parseMarks = t => [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('a[href^="http"]')].map(a => ({ url: a.href, title: a.textContent.trim() || a.href }));
async function importCsv(t) { const [head, ...rows] = CSV(t), H = (head || []).map(x => x.trim().toLowerCase()), i = n => H.indexOf(n), u = i('url'), n = i('username'), p = i('password'); if (u < 0 || p < 0) return -1; return NATIVE('login.import', rows.filter(r => r[p]).map(r => { let o = ''; try { const x = new URL(r[u]); if (/^https?:$/.test(x.protocol)) o = x.origin; } catch {} return { origin: o, user: r[n] || '', pass: r[p] }; }).filter(x => x.origin)); }
importer = function () {
  let box = $('#import'); if (box) box.remove(); const ol = (...l) => h('ol', l.map(x => h('li', x)));
  box = h('div', h('div.imp', h('header', h('h2', 'النقل من متصفح آخر'), ib('x', 'إغلاق', () => box.remove())), h('div.impb', h('p', 'نظام الجوال يمنع أي تطبيق من قراءة متصفح آخر، لذلك تنقل بياناتك بملف.'),
    h('section', h('h3', 'كلمات السر'), ol('افتح كروم، ثم الإعدادات، ثم «مدير كلمات المرور».', 'اضغط الترس ثم «تصدير كلمات المرور» واحفظ الملف.', 'اختر الملف هنا، ثم احذفه.'), h('button.main', { onclick: pickPasswords }, ico('key', 16), 'اختيار ملف كلمات السر')),
    h('section', h('h3', 'المفضلة'), h('p', 'صدّرها من متصفح الكمبيوتر كملف HTML وأرسله لجوالك.'), h('button', { onclick: async () => { const m = await call('import:html'); if (m) toast(`نُقلت ${addMarks(m)} صفحة إلى المفضلة`); } }, ico('star', 16), 'مفضلة من ملف')))));
  box.id = 'import'; document.body.append(box);
};
{ const st = RENDER.settings; RENDER.settings = function (p) { st(p); const k = p.querySelector('.keys'); k && k.closest('section').remove(); for (const f of p.querySelectorAll('.field')) if (/مجلد التنزيل|لأغراض/.test(f.textContent)) f.remove(); const s = [...p.querySelectorAll('.sets>section')]; s.at(-1).replaceChildren(h('h2', 'عن تريكس'), h('p', h('b', 'تطوير أحمد شاكر عياش')), h('p', `الإصدار ${S.versions.app}، ومحرك جيكو ${S.versions.engine}. قوائم الحجب من EasyList وuBlock Origin، والأيقونات من Lucide وSimple Icons. الشعارات ملك لأصحابها.`)); s[2].append(h('div.field', h('span', 'المتصفح الأساسي في جوالك'), h('button', { onclick: () => NATIVE('default') }, 'تعيين'))); }; }
{ const pc = PANELS.control[2]; PANELS.control[2] = c => { const off = pc(c), hs = [...c.querySelectorAll('h3')]; for (const t of ['حد المعالج', 'قاتل التبويبات الثقيلة']) { const x = hs.find(e => e.dataset.k === t || e.textContent === t || e.textContent === tr(t)); if (x) { let n = x.nextElementSibling; x.remove(); while (n && n.tagName !== 'H3') { const m = n.nextElementSibling; n.remove(); n = m; } } } return off; };
  const pt = PANELS.tools[2]; PANELS.tools[2] = c => { const o = pt(c); for (const b of c.querySelectorAll('.tool')) if ([tr('أدوات المطور'), 'أدوات المطور'].includes(b.textContent)) b.remove(); for (const b of c.querySelectorAll('details')) if ([tr('لاقط الألوان'), 'لاقط الألوان'].includes(b.querySelector('summary').textContent)) b.remove(); return o; }; }
// محتوى الأدوات يُغلق اللوحة عند تشغيل أمر على الصفحة
$('#panel').addEventListener('click', e => { if (e.target.closest('.tool')) setTimeout(() => openPanel(null)); });
{ const bb = buildBar; buildBar = function () { bb(); bottomBar(); }; }
// لا تُفتح لوحة المفاتيح وحدها عند فتح تبويب
{ const A = activate; activate = function (id) { A(id); const a = document.activeElement; if (a && a.closest('.hero')) a.blur(); }; }
