// اللوحات الجانبية
const APPS = [['whatsapp', 'واتساب', 'https://web.whatsapp.com/', 'chat'], ['telegram', 'تيليجرام', 'https://web.telegram.org/a/', 'send'], ['discord', 'ديسكورد', 'https://discord.com/app', 'users'], ['instagram', 'إنستغرام', 'https://www.instagram.com/', 'camera'], ['tiktok', 'تيك توك', 'https://www.tiktok.com/', 'film'], ['x', 'إكس', 'https://x.com/', 'hash'], ['ytmusic', 'موسيقى يوتيوب', 'https://music.youtube.com/', 'music'], ['spotify', 'سبوتيفاي', 'https://open.spotify.com/', 'sound'], ['claude', 'مساعد Claude', 'https://claude.ai/', 'bot'], ['chatgpt', 'مساعد ChatGPT', 'https://chatgpt.com/', 'spark']];
const P = { id: null, views: {}, off: null };
const apps = () => [...APPS.filter(a => (S.set.apps || ['whatsapp', 'telegram', 'discord', 'instagram', 'ytmusic', 'claude']).includes(a[0])), ...(S.set.myApps || []).map(a => [a.id, a.name, a.url, 'globe'])];
const PANELS = { control: ['لوحة التحكم', 'gauge', pControl], tools: ['صندوق الأدوات', 'tools', pTools], notes: ['ملاحظات ومهام', 'note', pNotes], timer: ['مؤقت التركيز', 'timer', pTimer], bookmarks: ['المفضلة', 'star', pBookmarks], history: ['السجل', 'history', pHistory], downloads: ['التنزيلات', 'download', pDownloads] };

function drawRail() {
  const b = (id, n, i, f) => { const x = ib(i, n, f || (() => openPanel(id))); if (P.id === id) x.classList.add('on'); x.dataset.p = id; return x; };
  const k = id => b(id, PANELS[id][0], PANELS[id][1]);
  $('#rail').replaceChildren(h('div', k('control')), h('div.mid2', h('div.apps', apps().map(a => { const x = b(a[0], a[1], a[3]); x.replaceChildren(logo(a[2], 19, { mono: true, name: a[1] })); return x; }), ib('plus', 'إضافة تطبيق للشريط', e => addApp(e.currentTarget))), ['tools', 'notes', 'timer'].map(k), b('games', 'ألعاب', 'game', () => openPage('games')), ['bookmarks', 'history', 'downloads'].map(k)), h('div.end', b('extensions', 'الإضافات', 'puzzle', () => openPage('extensions')), b('settings', 'الإعدادات', 'settings', () => openPage('settings'))));
}
function addApp(anchor) {
  const on = new Set(S.set.apps || ['whatsapp', 'telegram', 'discord', 'instagram', 'ytmusic', 'claude']), u = h('input', { placeholder: 'عنوان الموقع', dir: 'ltr' }), n = h('input', { placeholder: 'الاسم' });
  pop(anchor, h('h3', 'تطبيقات الشريط الجانبي'), APPS.map(a => h('div.line', logo(a[2], 18, { mono: true }), h('span', a[1]), sw(on.has(a[0]), v => { v ? on.add(a[0]) : on.delete(a[0]); S.set.apps = [...on]; saveSet(); drawRail(); }, a[1]))),
    (S.set.myApps || []).map(a => h('div.line', ico('globe'), h('span', a.name), ib('trash', 'حذف', () => { S.set.myApps = S.set.myApps.filter(x => x !== a); saveSet(); drawRail(); closePop(); }))),
    h('h3', 'أضف موقعاً من عندك'), n, u, h('button.main', { onclick: () => { const url = toUrl(u.value); if (!isWeb(url) || !u.value.trim()) return toast('اكتب عنوان الموقع أولاً'); S.set.myApps = [...(S.set.myApps || []), { id: uid(), name: n.value.trim() || host(url), url }]; saveSet(); drawRail(); closePop(); } }, 'إضافة'));
}
function openPanel(id, force) {
  if (P.off) { P.off(); P.off = null; } const body = $('#pbody'), pn = $('#panel');
  if ((P.id === id && !force) || !id) { P.id = null; pn.hidden = true; return drawRail(); }
  P.id = id; pn.hidden = false; for (const n of [...body.children]) if (!n.dataset.app) n.remove(); for (const k in P.views) P.views[k].style.display = 'none'; snd.tick(700);
  const app = apps().find(a => a[0] === id), [name, , fn] = app ? [app[1]] : PANELS[id];
  $('#phead').replaceChildren(h('h2', name), app && ib('reload', 'إعادة تحميل', () => P.views[id].reload()), app && ib('maximize', 'فتح في تبويب', () => openUrl(app[2], { fresh: true })), app && ib('sleep', 'إيقاف التطبيق', () => { P.views[id].remove(); delete P.views[id]; openPanel(null); }), ib('x', 'إغلاق اللوحة', () => openPanel(null)));
  pn.classList.toggle('app', !!app);
  if (app) { let v = P.views[id]; if (!v) { v = P.views[id] = document.createElement('webview'); v.setAttribute('partition', 'persist:trix'); v.setAttribute('allowpopups', ''); v.setAttribute('src', app[2]); v.dataset.app = id; body.append(v); } v.style.display = ''; }
  else { const c = h('div.pc'); body.append(c); P.off = fn(c) || null; }
  drawRail();
}
const redraw = id => { if (P.id === id) openPanel(id, true); };

/* لوحة التحكم */
function pControl(c) {
  const mem = S.mem || 8192, dial = (label, unit) => { const v = h('b', '0'), bar = h('i'); return { n: h('div.dial', h('div.tri', bar), h('div', v, h('span', unit)), h('small', label)), set(x, p) { v.textContent = x; bar.style.height = Math.min(100, p) + '%'; } }; };
  const a = dial('الذاكرة', 'ميغابايت'), b = dial('المعالج', '%'), d = dial('محجوب الآن', 'عنصر'), list = h('div.kill');
  const lim = (key, opts, fn) => seg(opts, S.set[key] || 0, v => { S.set[key] = v; saveSet(); fn && fn(v); });
  c.append(h('div.dials', a.n, b.n, d.n),
    h('h3', 'حد الذاكرة'), h('p', 'عند تجاوزه ينام أقدم تبويب لا تستعمله.'), lim('memLimit', [[0, 'مفتوح'], [1024, '1 غ.ب'], [2048, '2 غ.ب'], [4096, '4 غ.ب'], [8192, '8 غ.ب']]),
    h('h3', 'حد المعالج'), h('p', 'يبطّئ سكربتات المواقع ليبقى جهازك سريعاً للعبة.'), lim('cpu', [[0, 'مفتوح'], [2, 'نصف'], [4, 'ربع'], [8, 'ثُمن']], v => call('cpu', { rate: v || 1 })),
    h('h3', 'حد الإنترنت'), h('p', 'لا يستهلك تريكس أكثر من هذه السرعة.'), lim('netLimit', [[0, 'مفتوح'], [50, '50'], [20, '20'], [5, '5'], [1, '1 ميغابت']]),
    h('h3', 'قاتل التبويبات الثقيلة'), list);
  const up = async () => {
    const m = S.metrics; a.set(m.total || 0, (m.total || 0) / (S.set.memLimit || mem) * 100); b.set(m.cpu || 0, m.cpu || 0); d.set(m.blocked || 0, Math.min(100, (m.blocked || 0) / 5));
    const l = T.list.filter(t => t.wc && m.tabs[t.wc]).map(t => [t, m.tabs[t.wc]]).sort((x, y) => y[1].mem - x[1].mem).slice(0, 12), top = l[0] ? l[0][1].mem : 1;
    list.replaceChildren(...(l.length ? l.map(([t, x]) => h('div.k', h('i', { style: `width:${x.mem / top * 100}%` }), h('span', { dir: 'auto' }, t.title || host(t.url)), h('b', x.mem + ' م.ب'), h('b', x.cpu + '%'), ib('x', 'إنهاء التبويب', () => { closeTab(t.id); up(); }))) : [h('p', 'لا توجد مواقع مفتوحة الآن.')]));
  };
  up(); const i = setInterval(up, 1500); return () => clearInterval(i);
}

/* الأدوات */
function calc(s) {
  s = s.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s|,/g, ''); let i = 0;
  const num = () => { if (s[i] === '-') { i++; return -pow(); } if (s[i] === '+') { i++; return pow(); } if (s[i] === '(') { i++; const v = add(); if (s[i++] !== ')') throw 0; return v; } if (s.slice(i, i + 4) === 'sqrt') { i += 4; return Math.sqrt(num()); } const m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
  const pct = () => { let v = num(); while (s[i] === '%') { i++; v /= 100; } return v; };
  const pow = () => { const v = pct(); if (s[i] === '^') { i++; return v ** pow(); } return v; };
  const mul = () => { let v = pow(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * pow() : v / pow(); return v; };
  const add = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
  const v = add(); if (i !== s.length || !isFinite(v)) throw 0; return +v.toPrecision(12);
}
function genPass(n, sym) { const A = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789' + (sym ? '!@#$%^&*-_=+?' : ''), max = 256 - 256 % A.length; let o = ''; while (o.length < n) for (const b of crypto.getRandomValues(new Uint8Array(64))) if (b < max && o.length < n) o += A[b % A.length]; return o; }
const UNITS = { 'الطول': { 'متر': 1, 'كيلومتر': 1000, 'سنتيمتر': .01, 'ميل': 1609.344, 'قدم': .3048, 'إنش': .0254 }, 'الوزن': { 'كيلوغرام': 1, 'غرام': .001, 'رطل': .45359237, 'أونصة': .028349523 }, 'البيانات': { 'ميغابايت': 1, 'غيغابايت': 1000, 'تيرابايت': 1e6, 'كيلوبايت': .001 } };
function pTools(c) {
  const act = (i, n, k) => h('button.tool', { onclick: () => run(k) }, ico(i, 22), n), out = h('output', '0'), box = (i, n, ...k) => h('details.box', h('summary', ico(i), n), k);
  const ci = h('input', { placeholder: 'مثال: ‎(15+5)×3', dir: 'ltr', oninput: () => { try { out.textContent = ci.value.trim() ? calc(ci.value) : '0'; } catch { out.textContent = '…'; } } });
  const pw = h('input', { readOnly: true, dir: 'ltr' }); let len = 18, sy = true; const gp = () => pw.value = genPass(len, sy); gp();
  const qi = h('input', { dir: 'ltr', value: (cur() || {}).url || '', placeholder: 'رابط أو نص' }), qim = h('div.qr'), qr = async () => { const u = qi.value && await call('qr', qi.value); qim.replaceChildren(u ? h('img', { src: u }) : ''); };
  const uk = h('select', { onchange: () => fillU() }, Object.keys(UNITS).map(k => h('option', k))), ua = h('select', { onchange: () => conv() }), ub = h('select', { onchange: () => conv() }), un = h('input', { type: 'number', value: 1, oninput: () => conv() }), uo = h('output');
  const conv = () => uo.textContent = +(un.value * UNITS[uk.value][ua.value] / UNITS[uk.value][ub.value]).toPrecision(8), fillU = () => { const k = Object.keys(UNITS[uk.value]); ua.replaceChildren(...k.map(x => h('option', x))); ub.replaceChildren(...k.map(x => h('option', x))); ub.selectedIndex = 1; conv(); }; fillU();
  const sw1 = h('div.swatch'), co = h('input', { readOnly: true, dir: 'ltr' });
  const wt = h('textarea', { rows: 4, placeholder: 'الصق نصاً هنا', oninput: () => { const s = wt.value.trim(); wo.textContent = `${s ? s.split(/\s+/).length : 0} كلمة · ${[...s].length} حرف`; } }), wo = h('output', '0 كلمة');
  const copy = i => h('button', { onclick: () => { call('copy', i.value); toast('نُسخ'); } }, 'نسخ');
  c.append(h('div.grid3', act('camera', 'لقطة شاشة', 'shot'), act('maximize', 'لقطة كاملة', 'fullshot'), act('book', 'قراءة', 'reader'), act('language', 'ترجمة', 'translate'), act('pip', 'فيديو عائم', 'pip'), act('find', 'بحث بالصفحة', 'find'), act('print', 'طباعة', 'print'), act('save', 'حفظ PDF', 'pdf'), act('bug', 'أدوات المطور', 'devtools')),
    box('calc', 'آلة حاسبة', ci, out), box('key', 'مولّد كلمات السر', pw, field('الطول', h('input', { type: 'range', min: 8, max: 40, value: len, oninput: e => { len = +e.target.value; gp(); } })), field('رموز خاصة', sw(sy, v => { sy = v; gp(); }, 'رموز خاصة')), h('div.row', h('button.main', { onclick: gp }, 'توليد'), copy(pw))),
    box('qr', 'رمز QR للصفحة', qi, h('button.main', { onclick: qr }, 'إنشاء الرمز'), qim),
    box('pipette', 'لاقط الألوان', h('button.main', { onclick: async () => { try { const r = await new EyeDropper().open(); co.value = r.sRGBHex; sw1.style.background = r.sRGBHex; } catch {} } }, 'التقط لوناً من الشاشة'), sw1, co, copy(co)),
    box('ruler', 'محوّل الوحدات', uk, h('div.row', un, ua), h('div.row', uo, ub)), box('text', 'عدّاد الكلمات', wt, wo));
}
function pNotes(c) {
  const ul = h('div.todos'), inp = h('input', { placeholder: 'مهمة جديدة ثم Enter', onkeydown: e => { if (e.key === 'Enter' && inp.value.trim()) { S.todos.unshift({ t: inp.value.trim(), d: false }); inp.value = ''; draw(); } } });
  const draw = () => { save('todos', S.todos); ul.replaceChildren(...S.todos.map(x => h('div.todo' + (x.d ? '.d' : ''), h('button.ck', { 'aria-label': 'إنجاز', onclick: () => { x.d = !x.d; draw(); } }, x.d && ico('check', 14)), h('span', { dir: 'auto' }, x.t), ib('x', 'حذف', () => { S.todos = S.todos.filter(y => y !== x); draw(); })))); }; draw();
  c.append(h('h3', 'المهام'), inp, ul, h('h3', 'الملاحظات'), h('textarea.pad', { dir: 'auto', value: S.notes, placeholder: 'اكتب هنا، يُحفظ تلقائياً.', oninput: e => { S.notes = e.target.value; save('notes', S.notes); } }));
}
const F = { left: 1500, total: 1500, run: false };
setInterval(() => { if (!F.run) return; F.left = Math.max(0, Math.round((F.end - Date.now()) / 1000)); if (!F.left) { F.run = false; F.left = F.total; snd.beep(); toast('انتهى الوقت. خذ استراحة.'); if (F.lock) { setExt('focus', false); F.lock = false; } } F.draw && F.draw(); }, 500);
function pTimer(c) {
  const t = h('div.clock'), b = h('button.main', { onclick: () => { F.run = !F.run; if (F.run) { F.end = Date.now() + F.left * 1000; if (lock && !has('focus')) { F.lock = true; setExt('focus', true); } } else if (F.lock) { setExt('focus', false); F.lock = false; } F.draw(); } }); let lock = !!F.lock;
  F.draw = () => { t.textContent = `${String(F.left / 60 | 0).padStart(2, '0')}:${String(F.left % 60).padStart(2, '0')}`; b.textContent = F.run ? 'إيقاف مؤقت' : 'ابدأ'; t.style.setProperty('--p', F.left / F.total); };
  c.append(t, h('div.row', b, h('button', { onclick: () => { F.run = false; F.left = F.total; F.draw(); } }, 'من جديد')), seg([[300, '5'], [900, '15'], [1500, '25'], [3000, '50 دقيقة']], F.total, v => { F.total = F.left = v; F.run = false; F.draw(); }), field('احجب المشتتات أثناء المؤقت', sw(lock, v => lock = v, 'حجب المشتتات'), 'تختار المواقع من الإعدادات'));
  F.draw(); return () => F.draw = null;
}
const item = (x, extra) => h('div.item', { tabIndex: 0, onclick: () => openUrl(x.url), onauxclick: e => e.button === 1 && openUrl(x.url, { bg: true, fresh: true }), onkeydown: e => e.key === 'Enter' && e.target === e.currentTarget && openUrl(x.url) }, x.icon ? (() => { const i = h('img', { src: x.icon, width: 16, height: 16 }); i.onerror = () => i.replaceWith(ico('globe', 16)); return i; })() : ico('globe', 16), h('span', h('b', { dir: 'auto' }, x.title || x.url), h('small', { dir: 'ltr' }, host(x.url))), extra);
function searchable(c, get, row, empty, tail) {
  const box = h('div.list'), q = h('input', { placeholder: 'ابحث هنا', oninput: () => draw() });
  const draw = () => { const s = q.value.trim().toLowerCase(), l = get().filter(x => !s || (x.title + ' ' + x.url).toLowerCase().includes(s)).slice(0, 300); let last; box.replaceChildren(...(l.length ? l.flatMap(x => { const d = x.at && day(x.at), r = [row(x, draw)]; if (d && d !== last && tail) { last = d; r.unshift(h('h4', d)); } return r; }) : [h('p', s ? 'لا نتائج.' : empty)])); }; c.append(q, box); draw(); return draw;
}
function pBookmarks(c) { searchable(c, () => S.bookmarks, (x, d) => item(x, ib('trash', 'حذف', e => { e.stopPropagation(); S.bookmarks = S.bookmarks.filter(y => y !== x); save('bookmarks', S.bookmarks); d(); drawBar(); })), 'اضغط النجمة في شريط العنوان لحفظ صفحة هنا.'); }
function pHistory(c) { c.append(h('div.row', h('button', { onclick: () => { S.history = []; save('history', []); redraw('history'); } }, ico('trash', 15), 'مسح السجل'), T.closed.length > 0 && h('button', { onclick: () => reopen() }, ico('undo', 15), 'استعادة آخر تبويب'))); searchable(c, () => S.history, (x, d) => item(x, h('span.e', when(x.at), ib('x', 'حذف', e => { e.stopPropagation(); S.history.splice(S.history.indexOf(x), 1); save('history', S.history); d(); }))), 'السجل فارغ.', true); }
function pDownloads(c) {
  const ST = { completed: 'اكتمل', cancelled: 'أُلغي', interrupted: 'انقطع', paused: 'متوقف مؤقتاً', progressing: 'يجري التنزيل' };
  c.append(h('div.row', h('button', { onclick: () => { call('dl', { act: 'clear' }); S.downloads = S.downloads.filter(d => d.state === 'progressing' || d.state === 'paused'); redraw('downloads'); } }, ico('trash', 15), 'مسح القائمة')));
  if (!S.downloads.length) c.append(h('p', 'لم تنزّل شيئاً بعد.'));
  for (const d of S.downloads.slice(0, 100)) { const a = act => () => call('dl', { id: d.id, act }), live = d.state === 'progressing' || d.state === 'paused';
    c.append(h('div.dl', h('b', { dir: 'auto' }, d.name), live && h('div.track', h('i', { style: `width:${d.total ? d.got / d.total * 100 : 30}%` })), h('small', `${ST[d.state] || d.state} · ${size(d.got)}${d.total && live ? ' من ' + size(d.total) : ''}${d.speed ? ' · ' + size(d.speed) + '/ث' : ''}`), h('div.row', d.state === 'progressing' && h('button', { onclick: a('pause') }, 'إيقاف'), d.state === 'paused' && h('button', { onclick: a('resume') }, 'متابعة'), live && h('button', { onclick: a('cancel') }, 'إلغاء'), d.state === 'completed' && h('button', { onclick: async () => { const e = await a('open')(); if (e) toast('تعذّر فتح الملف'); } }, 'فتح'), !live && h('button', { onclick: a('show') }, 'إظهار في المجلد')))); }
}
