// النقل من متصفح آخر: المفضلة والسجل وتسجيل الدخول وكلمات السر
const IMP_ICON = new Set(['chrome', 'brave', 'opera', 'operagx', 'vivaldi', 'firefox']);
const PWPAGE = { chrome: 'chrome://password-manager/settings', brave: 'brave://password-manager/settings', edge: 'edge://wallet/passwords', opera: 'opera://settings/passwords', vivaldi: 'vivaldi://password-manager/settings', firefox: 'about:logins' };
function addMarks(l) { const have = new Set(S.bookmarks.map(b => b.url)), n = l.filter(b => !have.has(b.url) && have.add(b.url)); S.bookmarks = [...S.bookmarks, ...n]; save('bookmarks', S.bookmarks); drawBar(); return n.length; }
function addVisits(l) { const have = new Set(S.history.map(b => b.url)), n = l.filter(b => !have.has(b.url)); S.history = [...S.history, ...n].sort((a, b) => b.at - a.at).slice(0, 5000); save('history', S.history); return n.length; }
const pickPasswords = async () => { const n = await call('login:import'); if (n == null) return null; toast(n < 0 ? 'هذا الملف ليس ملف كلمات سر' : `نُقلت ${n} كلمة سر. احذف الملف الآن لأنه غير مشفّر.`); S.pws && S.pws(); return n; };
function importer() {
  let box = $('#import'); if (box) box.remove(); const body = h('div.impb'), close = () => { S.onImported = null; box.remove(); };
  box = h('div', { onmousedown: e => e.target === box && close() }, h('div.imp', { role: 'dialog', 'aria-label': 'النقل من متصفح آخر' }, h('header', h('h2', 'النقل من متصفح آخر'), ib('x', 'إغلاق', close)), body)); box.id = 'import'; document.body.append(box);
  const addr = u => h('button.addrc', { dir: 'ltr', title: 'نسخ', onclick: () => { call('copy', u); toast('نُسخ العنوان. الصقه في متصفحك القديم.'); } }, u, ico('copy', 14)), steps = (...l) => h('ol', l.map(x => h('li', x)));
  const list = async () => {
    body.replaceChildren(h('p', 'نبحث عن المتصفحات على جهازك…')); const l = await call('import:find') || [];
    body.replaceChildren(h('p', l.length ? 'اختر المتصفح الذي تريد النقل منه.' : 'لم نجد متصفحاً آخر على هذا الجهاز. ما زال بإمكانك النقل من ملف.'), h('div.impl', l.map(b => h('button', { onclick: () => one(b) }, IMP_ICON.has(b.id) ? logo(`https://${b.id}.import/`, 26) : ico('globe', 26), h('span', b.name), ico('left', 16)))),
      h('div.row', h('button', { onclick: async () => { const m = await call('import:html'); if (m) toast(`نُقلت ${addMarks(m)} صفحة إلى المفضلة`); } }, ico('star', 16), 'مفضلة من ملف'), h('button', { onclick: pickPasswords }, ico('key', 16), 'كلمات سر من ملف')));
  };
  const one = b => {
    const ff = b.kind === 'firefox', want = new Set(['bookmarks', 'history', ...(ff ? ['cookies'] : [])]), out = h('p.impo', { role: 'status' }), line = (k, i, n) => h('div.line', ico(i), h('span', n), sw(true, v => v ? want.add(k) : want.delete(k), n));
    const goB = h('button.main', { onclick: async () => {
      goB.disabled = true; out.textContent = 'ننقل الآن…'; const r = await call('import:run', { id: b.id, what: [...want] }), t = []; goB.disabled = false;
      if (r.bookmarks) t.push(tr('المفضلة: {}').replace('{}', addMarks(r.bookmarks))); if (r.history) t.push(tr('السجل: {}').replace('{}', addVisits(r.history))); if (r.cookies) t.push(tr('مواقع نُقل دخولها: {}').replace('{}', r.cookies.sites)); if (r.error) t.push(tr('جزء لم يُنقل. أغلق المتصفح الآخر وأعد المحاولة.')); out.textContent = t.join(' · ') || 'لا يوجد ما يُنقل'; } }, 'نقل');
    const br = h('div'), bridge = async e => {
      e.currentTarget.disabled = true; const d = await call('import:bridge'); if (!d) { toast('تعذّر تجهيز الناقل'); return one(b); }
      br.replaceChildren(steps(['افتح هذا العنوان في متصفحك القديم: ', addr(b.scheme + '://extensions')], 'فعّل «وضع المطوّر» من أعلى الصفحة.', ['اضغط «تحميل إضافة غير مضغوطة» واختر المجلد ', h('b', { dir: 'ltr' }, 'Trix Transfer'), ' من سطح المكتب.'], 'اضغط أيقونة تريكس بين الإضافات ثم «نقل الدخول إلى تريكس».'), h('p.impo', 'ننتظر المتصفح الآخر. يتوقف الانتظار بعد 15 دقيقة.'));
      S.onImported = n => br.replaceChildren(h('p.impo', tr('مواقع نُقل دخولها: {}').replace('{}', n.sites)), h('p', 'احذف «ناقل تريكس» من متصفحك القديم. وإذا طلب موقع الدخول من جديد فهو يربط الدخول بالمتصفح نفسه.'));
    };
    body.replaceChildren(h('button.mi', { onclick: list }, ico('right', 16), 'كل المتصفحات'),
      h('section', h('h3', b.name), line('bookmarks', 'star', 'المفضلة'), line('history', 'history', 'السجل'), ff && line('cookies', 'unlock', 'تسجيل الدخول في المواقع'), goB, out),
      !ff && h('section', h('h3', 'تسجيل الدخول في المواقع'), h('p', 'هذا المتصفح يشفّر دخولك ولا يعطيه لأي برنامج، لذلك تنقله أنت بإضافة صغيرة تعمل مرة واحدة.'), br),
      h('section', h('h3', 'كلمات السر'), steps(['افتح هذا العنوان في متصفحك القديم: ', addr(PWPAGE[b.id] || PWPAGE[b.scheme] || PWPAGE.chrome)], 'اختر «تصدير كلمات السر» واحفظ الملف.', 'اختر الملف هنا، ثم احذفه.'), h('button', { onclick: pickPasswords }, ico('key', 16), 'اختيار ملف كلمات السر')));
    if (!ff) br.append(h('button', { onclick: bridge }, ico('unlock', 16), 'تجهيز الناقل'));
  };
  list();
}
trix.on('imported', n => { toast('وصل تسجيل دخولك من المتصفح الآخر'); S.onImported && S.onImported(n); });
