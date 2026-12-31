const { app, BrowserWindow, ipcMain, session, webContents, Menu, dialog, shell, clipboard, ClipboardItem, nativeImage, nativeTheme, net, safeStorage } = require('electron');
const { old } = require('./lib/legacy'), path = require('path'), fs = require('fs'), os = require('os');
const { Store } = require('./lib/store');
const { Shield, cleanUrl, hostOf, isAuth } = require('./lib/shield');
const { Logins, originOf } = require('./lib/logins');
const { ElectronChromeExtensions } = require('electron-chrome-extensions');
const { installChromeWebStore, installExtension, uninstallExtension } = require('electron-chrome-web-store');
const { devices, defaultDevice } = require('./lib/devices');
const catalog = require('./ui/catalog');
const mini = require('./lib/mini'), importer = require('./lib/importer'), unpack = require('./lib/unpack');
const LANGS = require('./ui/lang'), I = require('./ui/i18n')(LANGS);

app.setName('Trix');
if (process.env.TRIX_DATA) app.setPath('userData', process.env.TRIX_DATA);
if (!app.requestSingleInstanceLock()) app.exit(0);
// جوجل يرفض الدخول من متصفح يقدّم نفسه على أنه كروم، ويقبله حين يعرّف بنفسه
const REAL_UA = app.userAgentFallback.replace(/\S+ (?=Chrome\/)/, `Trix/${app.getVersion()} `);
app.userAgentFallback = defaultDevice.ua;

const MAIN = 'persist:trix', PRIVATE = 'trix-private';
let win, store, shield, logins, exts, quitting = false;
const settings = () => store.get('settings', {});
// تترجم نصوص القوائم ونوافذ النظام
const tr = s => { const c = settings().ui || 'ar'; if (I.code !== c) I.set(c); return I.tr(s); };
const L = o => Array.isArray(o) ? o.map(L) : typeof o === 'string' ? tr(o) : o && Object.getPrototypeOf(o) === Object.prototype ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ['label', 'title', 'message', 'detail', 'name'].includes(k) ? tr(v) : ['buttons', 'filters', 'submenu'].includes(k) ? L(v) : v])) : o;
const ext = id => { const e = settings().ext || {}; return id in e ? !!e[id] : !!catalog.defaults[id]; };
const extMap = () => Object.fromEntries(catalog.list.map(e => [e.id, ext(e.id)]));
const send = (ch, d) => { if (win && !win.isDestroyed()) win.webContents.send('ui:' + ch, d); };
const guest = id => { const w = webContents.fromId(id); return w && !w.isDestroyed() && w !== win.webContents ? w : null; };
const guests = () => webContents.getAllWebContents().filter(w => !w.isDestroyed() && w.getType() === 'webview');
const web = u => /^https?:\/\//i.test(u || '');
const openArg = argv => argv.slice(1).find(web);

/* ---------- الجلسات ---------- */
const env = { realUA: REAL_UA,
  ext, topUrl: id => { const w = id && webContents.fromId(id); return w && !w.isDestroyed() ? w.getURL() : ''; },
  paused: h => !!((settings().sites || {})[h] || {}).shieldOff,
  focusBlocked: h => (settings().focusSites || []).some(s => s && (h === s || h.endsWith('.' + s))),
};
const downloads = new Map(); let dlSeq = 0;
const ask = new Map(); let askSeq = 0;
const AUTO = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock', 'mediaKeySystem', 'storage-access', 'top-level-storage-access']);
const ASK = new Set(['media', 'geolocation', 'notifications', 'clipboard-read', 'openExternal', 'midi', 'midiSysex', 'display-capture', 'idle-detection', 'keyboardLock']);
const permKey = (origin, p) => origin + '|' + p;

function setup(ses, priv) {
  shield.attach(ses, (id, kind, url) => send('blocked', { id, kind, url }));
  ses.setPermissionRequestHandler((wc, p, cb, d) => {
    if (AUTO.has(p)) return cb(true);
    if (!ASK.has(p) || !wc) return cb(false);
    if ((p === 'notifications' && ext('nonotify')) || (p === 'geolocation' && ext('nolocation'))) return cb(false);
    let origin; try { origin = new URL(d.requestingUrl || wc.getURL()).origin; } catch { return cb(false); }
    const key = permKey(origin, p), saved = p !== 'openExternal' && !priv && store.get('perms', {})[key];
    if (saved) return cb(saved === 'allow');
    const id = ++askSeq; ask.set(id, { cb, key, keep: p !== 'openExternal' && !priv, wc: wc.id });
    send('perm', { id, wc: wc.id, origin, perm: p, media: d.mediaTypes, external: d.externalURL });
    wc.once('destroyed', () => { if (ask.delete(id)) cb(false); });
  });
  ses.setPermissionCheckHandler((wc, p, origin) => {
    if (AUTO.has(p)) return true;
    let o = origin; try { o = new URL(origin).origin; } catch {}
    return !priv && store.get('perms', {})[permKey(o, p)] === 'allow';
  });
  ses.on('will-download', (_, item, wc) => {
    const dir = settings().dlDir || app.getPath('downloads'); fs.mkdirSync(dir, { recursive: true });
    const p = path.parse(path.basename(item.getFilename()) || 'download'); let f = path.join(dir, p.base);
    const used = f => fs.existsSync(f) || [...downloads.values()].some(d => d.path === f && d.state === 'progressing');
    for (let i = 1; used(f); i++) f = path.join(dir, `${p.name} (${i})${p.ext}`);
    item.setSavePath(f);
    const d = { id: Date.now() + '-' + ++dlSeq, name: path.basename(f), path: f, url: priv ? '' : item.getURL(), total: item.getTotalBytes(), got: 0, state: 'progressing', at: Date.now(), speed: 0 };
    downloads.set(d.id, d); d.item = item; let last = [Date.now(), 0];
    const push = () => { const { item: _i, ...o } = d; send('dl', o); };
    item.on('updated', (_, s) => { d.got = item.getReceivedBytes(); d.total = item.getTotalBytes(); d.state = item.isPaused() ? 'paused' : s; const n = Date.now(); if (n - last[0] > 400) { d.speed = (d.got - last[1]) / (n - last[0]) * 1000; last = [n, d.got]; push(); } });
    item.once('done', (_, s) => { d.got = item.getReceivedBytes(); d.state = s; d.speed = 0; d.item = null; push(); if (!priv) { const l = store.get('downloads', []); const { item: _i, ...o } = d; l.unshift(o); store.set('downloads', l.slice(0, 200)); } });
    push();
  });
}

/* ---------- وضع الجوال والتنكّر ---------- */
const emu = new Map();
const dbg = async (wc, m, p) => { if (!wc.debugger.isAttached()) wc.debugger.attach('1.3'); return wc.debugger.sendCommand(m, p || {}); };
async function setDevice(wc, id, scale = 1, rotate = false) {
  const d = devices.find(x => x.id === id), was = emu.get(wc.id);
  if (!d) {
    if (!was) return false; emu.delete(wc.id);
    await dbg(wc, 'Emulation.clearDeviceMetricsOverride'); await dbg(wc, 'Emulation.setTouchEmulationEnabled', { enabled: false });
    await dbg(wc, 'Emulation.setEmitTouchEventsForMouse', { enabled: false });
    await dbg(wc, 'Emulation.setUserAgentOverride', { userAgent: defaultDevice.ua, platform: defaultDevice.platform, userAgentMetadata: defaultDevice.meta });
    return true;
  }
  emu.set(wc.id, id);
  await dbg(wc, 'Emulation.setUserAgentOverride', { userAgent: d.ua, platform: d.platform, ...(d.meta && { userAgentMetadata: d.meta }) });
  if (d.touch) {
    const [w, h] = rotate ? [d.h, d.w] : [d.w, d.h];
    await dbg(wc, 'Emulation.setDeviceMetricsOverride', { width: w, height: h, screenWidth: w, screenHeight: h, deviceScaleFactor: d.dpr, mobile: true, scale, screenOrientation: { type: rotate ? 'landscapePrimary' : 'portraitPrimary', angle: rotate ? 90 : 0 } });
    await dbg(wc, 'Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await dbg(wc, 'Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
  } else {
    await dbg(wc, 'Emulation.clearDeviceMetricsOverride'); await dbg(wc, 'Emulation.setTouchEmulationEnabled', { enabled: false }); await dbg(wc, 'Emulation.setEmitTouchEventsForMouse', { enabled: false });
  }
  return was !== id;
}

/* ---------- الاختصارات (بحسب مكان الزر، فتعمل مع لوحة المفاتيح العربية) ---------- */
function shortcut(i) {
  const c = i.control || i.meta, s = i.shift, a = i.alt, k = i.code;
  if (c && !a) {
    if (/^Digit[1-9]$/.test(k) && !s) return 'tab:' + k[5];
    const m = s ? { KeyT: 'reopen', KeyN: 'private', KeyM: 'mobile', KeyS: 'shot', KeyE: 'extensions', KeyR: 'hardreload', KeyI: 'devtools', Tab: 'prev', Delete: 'cleardata', KeyA: 'reader' }
      : { KeyT: 'new', KeyW: 'close', KeyL: 'address', KeyK: 'palette', KeyF: 'find', KeyR: 'reload', KeyD: 'bookmark', KeyH: 'history', KeyJ: 'downloads', KeyP: 'print', KeyN: 'new', KeyB: 'sidebar', Tab: 'next', Equal: 'zoom+', NumpadAdd: 'zoom+', Minus: 'zoom-', NumpadSubtract: 'zoom-', Digit0: 'zoom0', Backslash: 'split', Comma: 'settings' };
    return m[k];
  }
  if (a && !c) return { ArrowLeft: 'back', ArrowRight: 'forward', KeyP: 'pip', KeyM: 'mini', Home: 'home' }[k];
  if (!c && !a) return { F5: 'reload', F11: 'fullscreen', F12: 'devtools' }[k];
}
const lastInput = new Map();
function watchKeys(wc) {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return; lastInput.set(wc.id, Date.now());
    const s = shortcut(i); if (s) { e.preventDefault(); if (!i.isAutoRepeat || /zoom|next|prev/.test(s)) send('shortcut', s); }
  });
}

/* ---------- قائمة الزر الأيمن ---------- */
function contextMenu(wc, p, priv) {
  const open = (url, o = {}) => send('open', { url, from: wc.id, priv, ...o }), t = [], sep = () => t.length && t.push({ type: 'separator' });
  const q = p.selectionText.trim();
  if (web(p.linkURL)) t.push({ label: 'فتح في تبويب جديد', click: () => open(p.linkURL, { bg: true }) }, { label: 'فتح في الشاشة المقسومة', click: () => open(p.linkURL, { split: true }) }, { label: 'فتح في شاشة مصغرة', click: () => openMini(p.linkURL, priv) }, { label: 'فتح في تبويب خفي', click: () => open(p.linkURL, { priv: true }) }, { label: 'نسخ الرابط', click: () => clipboard.writeText(cleanUrl(p.linkURL)) }, { label: 'تنزيل الرابط', click: () => wc.downloadURL(p.linkURL) });
  if (p.mediaType === 'image') { sep(); t.push({ label: 'حفظ الصورة', click: () => wc.downloadURL(p.srcURL) }, { label: 'نسخ الصورة', click: () => wc.copyImageAt(p.x, p.y) }); if (web(p.srcURL)) t.push({ label: 'البحث عن هذه الصورة', click: () => open('https://lens.google.com/uploadbyurl?url=' + encodeURIComponent(p.srcURL)) }); }
  if (p.mediaType === 'video' && web(p.srcURL)) { sep(); t.push({ label: 'تنزيل الفيديو', click: () => wc.downloadURL(p.srcURL) }); }
  if (p.isEditable) { sep(); t.push({ label: 'تراجع', role: 'undo' }, { label: 'قص', role: 'cut', enabled: p.editFlags.canCut }, { label: 'نسخ', role: 'copy', enabled: p.editFlags.canCopy }, { label: 'لصق', role: 'paste' }, { label: 'تحديد الكل', role: 'selectAll' }); for (const s of p.dictionarySuggestions || []) t.unshift({ label: s, click: () => wc.replaceMisspelling(s) }); }
  else if (q) { sep(); t.push({ label: 'نسخ', role: 'copy' }, { label: `بحث عن «${q.slice(0, 24)}${q.length > 24 ? '…' : ''}»`, click: () => send('page', { id: wc.id, type: 'search', data: q }) }, { label: 'ترجمة التحديد', click: () => send('page', { id: wc.id, type: 'translate', data: q }) }); }
  if (!priv) { const x = exts.getContextMenuItems(wc, p); if (x.length) { sep(); t.push(...x); } }
  if (!t.length) t.push({ label: 'رجوع', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() }, { label: 'تقدّم', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() }, { label: 'إعادة تحميل', click: () => wc.reload() }, { type: 'separator' }, { label: 'وضع الجوال', click: () => send('shortcut', 'mobile') }, { label: 'وضع القراءة', click: () => send('shortcut', 'reader') }, { label: 'لقطة شاشة', click: () => send('shortcut', 'shot') }, { label: 'شاشة مصغرة', click: () => handlers.mini(wc.id) });
  t.push({ type: 'separator' }, { label: 'فحص العنصر', click: () => wc.inspectElement(p.x, p.y) });
  Menu.buildFromTemplate(t.map(x => x.constructor === Object ? L(x) : x)).popup({ window: win });
}

const popupOpts = priv => ({ frame: true, autoHideMenuBar: true, titleBarStyle: 'default', backgroundColor: '#ffffff', icon: path.join(__dirname, 'assets/icon.png'), webPreferences: { partition: priv ? PRIVATE : MAIN, preload: path.join(__dirname, 'preload-page.js'), nodeIntegration: false, contextIsolation: true, sandbox: true, webviewTag: false } });
// نوافذ «الدخول بحساب…» تبقى مرتبطة بالموقع الذي فتحها حتى يكتمل التسجيل
function windows(wc, priv) {
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (!web(url) && url !== 'about:blank' && url !== '') return { action: 'deny' };
    const human = Date.now() - (lastInput.get(wc.id) || 0) < 5000, auth = isAuth(url), blank = !web(url);
    if ((ext('popups') && !human) || (!auth && !blank && shield.check(url, 'sub_frame', wc.getURL()))) { send('blocked', { id: wc.id, kind: 'popup', url }); return { action: 'deny' }; }
    if (disposition === 'new-window' || auth || blank) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, ...popupOpts(priv) } };
    send('open', { url, from: wc.id, bg: disposition === 'background-tab', priv }); return { action: 'deny' };
  });
  wc.on('did-create-window', w => { w.removeMenu(); const c = w.webContents; trackInput(c); windows(c, priv); c.on('context-menu', (_, p) => contextMenu(c, p, priv)); });
}
function openMini(url, priv, state) {
  return mini.open({ url, state, priv, opts: popupOpts(priv), text: { pin: tr('تثبيت فوق النوافذ'), back: tr('إرجاع إلى تبويب'), close: tr('إغلاق'), dir: I.rtl() ? 'rtl' : 'ltr' },
    wire: c => { trackInput(c); limitNet(c); windows(c, priv); c.on('context-menu', (_, p) => contextMenu(c, p, priv)); },
    back: u => { if (win.isMinimized()) win.restore(); win.focus(); if (web(u)) send('open', { url: u, priv }); } });
}
function trackInput(wc) { wc.on('input-event', (_, e) => { if (/mouseDown|touchStart|gestureTap|rawKeyDown|keyDown/i.test(e.type)) lastInput.set(wc.id, Date.now()); }); }

function wireGuest(wc) {
  const priv = wc.session !== session.fromPartition(MAIN);
  watchKeys(wc); limitNet(wc); trackInput(wc);
  if (!priv) exts.addTab(wc, win);
  wc.setWebRTCIPHandlingPolicy(ext('webrtc') ? 'default_public_interface_only' : 'default');
  wc.on('context-menu', (_, p) => contextMenu(wc, p, priv));
  windows(wc, priv);
  const id = wc.id;
  wc.once('destroyed', () => { emu.delete(id); lastInput.delete(id); netOn.delete(id); });
}

/* ---------- النافذة ---------- */
function createWindow() {
  const b = store.get('bounds', { width: 1360, height: 860 });
  win = new BrowserWindow({ ...b, minWidth: 760, minHeight: 520, frame: false, show: false, title: 'Trix', backgroundColor: '#0f2f39', icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload-ui.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: true, partition: 'trix-ui', spellcheck: false } });
  win.removeMenu(); win.once('ready-to-show', () => { if (b.max) win.maximize(); win.show(); });
  const wc = win.webContents, page = 'ui/index.html';
  watchKeys(wc);
  wc.on('will-navigate', e => e.preventDefault()); wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-attach-webview', (e, prefs, params) => {
    if (![MAIN, PRIVATE].includes(params.partition) || !/^(https?:|about:blank|file:|chrome-extension:)/i.test(params.src || 'about:blank')) return e.preventDefault();
    Object.assign(prefs, { preload: path.join(__dirname, 'preload-page.js'), nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, spellcheck: true, partition: params.partition });
  });
  wc.on('did-attach-webview', (_, g) => wireGuest(g));
  wc.session.setPermissionRequestHandler((_, p, cb) => cb(p === 'fullscreen'));
  for (const ev of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) win.on(ev, () => send('win', { max: win.isMaximized(), full: win.isFullScreen() }));
  win.on('closed', () => { mini.closeAll(); importer.stop(); });
  win.on('close', () => store.set('bounds', { ...win.getNormalBounds(), max: win.isMaximized() }));
  win.loadFile(path.join(__dirname, page));
}

/* ---------- إضافات كروم الخارجية ---------- */
const crxDir = () => path.join(app.getPath('userData'), 'chrome-extensions');
const readManifest = dir => {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^\uFEFF/, '')); let msg = {};
  for (const l of ['ar', m.default_locale]) try { msg = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(dir, '_locales', l, 'messages.json'), 'utf8'))).map(([k, v]) => [k.toLowerCase(), v.message])); break; } catch {}
  const t = s => String(s || '').replace(/__MSG_(\w+)__/g, (_, k) => msg[k.toLowerCase()] || k);
  return { m, name: t(m.name), desc: t(m.description) };
};
const main = () => session.fromPartition(MAIN), storeDir = () => path.join(app.getPath('userData'), 'store-extensions');
const manual = new Map(); // المثبّتة من ملف أو مجلد
const loadCrx = async dir => { const x = await late(main().extensions.loadExtension(dir), 20000, 'لم تستجب الإضافة'); return { ...describe(x), dir }; };
function describe(x) {
  let name = x.name, desc = ''; try { const r = readManifest(x.path); name = r.name || name; desc = r.desc; } catch {}
  const m = x.manifest, a = m.action || m.browser_action || {}, ic = m.icons || {}, big = Object.keys(ic).sort((a, b) => b - a)[0]; let icon = '';
  if (big) try { const f = path.join(x.path, ic[big]); if (f.startsWith(x.path) && /\.(png|jpe?g|webp)$/i.test(f)) icon = `data:image/${path.extname(f).slice(1)};base64,` + fs.readFileSync(f).toString('base64'); } catch {}
  return { id: x.id, name, desc, icon, version: m.version, popup: a.default_popup || '', options: (m.options_ui || {}).page || m.options_page || '' };
}
const crxList = () => main().extensions.getAllExtensions().map(describe);
const keepManual = () => store.set('crx', [...manual.values()]);
const allow = async (name, m, icon) => {
  const perms = [...new Set([...(m.permissions || []), ...(m.host_permissions || []), ...(m.content_scripts || []).flatMap(c => c.matches || [])].filter(p => typeof p === 'string'))], every = perms.some(p => /^(<all_urls>|\*:\/\/\*\/|https?:\/\/\*\/)/.test(p));
  // السؤال داخل نافذة تريكس نفسها: نافذة النظام قد تختفي خلفها فيبدو المتصفح معلّقاً
  const id = ++askSeq; return new Promise(ok => { sure.set(id, ok); send('sure', { id, title: tr('إضافة «{}» إلى تريكس؟').replace('{}', name), warn: every ? tr('تستطيع هذه الإضافة قراءة وتغيير كل المواقع التي تزورها.') : '', perms: perms.slice(0, 12).map(p => p.slice(0, 90)), more: Math.max(0, perms.length - 12) }); });
};
const sure = new Map(), late = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(what)), ms); })]).finally(() => clearTimeout(t)); };
let trusted = '';
async function startExtensions() {
  const s = main();
  exts = new ElectronChromeExtensions({ license: 'GPL-3.0', session: s,
    createTab: d => new Promise((ok, no) => { const k = ++openSeq; opening.set(k, w => ok([w, win])); setTimeout(() => opening.delete(k) && no(new Error('timeout')), 15000); send('open', { url: d.url || 'https://www.google.com/', bg: d.active === false, token: k }); }),
    selectTab: t => send('select', t.id), removeTab: t => send('close', t.id),
    createWindow: async d => { const w = new BrowserWindow({ width: d.width || 900, height: d.height || 680, parent: win, ...popupOpts(false) }); const u = Array.isArray(d.url) ? d.url[0] : d.url; if (u) w.loadURL(u); return w; } });
  if (ElectronChromeExtensions.handleCRXProtocol) ElectronChromeExtensions.handleCRXProtocol(session.fromPartition('trix-ui'));
  let t; const push = () => { clearTimeout(t); t = setTimeout(() => send('crx', crxList()), 200); }; for (const e of ['extension-loaded', 'extension-unloaded']) s.extensions.on(e, push);
  try { await late(installChromeWebStore({ session: s, extensionsPath: storeDir(), minimumManifestVersion: 2, beforeInstall: async d => ({ action: trusted === d.id || await allow(d.localizedName || d.manifest.name, d.manifest, d.icon) ? 'allow' : 'deny' }) }), 25000, 'timeout'); } catch (e) { console.error('store', e.message); }
  // إضافة علّقت تريكس في المرة السابقة أثناء تحميلها لا تُحمّل مرة أخرى
  const bad = store.get('crxload', ''); if (bad) { store.set('crx', store.get('crx', []).filter(c => c.dir !== bad)); }
  for (const c of store.get('crx', [])) try { mark(c.dir); const x = await loadCrx(c.dir); manual.set(x.id, { dir: c.dir, base: c.base }); } catch (e) { console.error('crx', e.message); }
  mark('');
}
const opening = new Map(); let openSeq = 0; let markT; const mark = d => { store.set('crxload', d); store.flush(); };
async function addCrx({ kind, path: given } = {}) {
  let src = !app.isPackaged && process.env.TRIX_DATA && given;
  if (!src) {
    const r = await dialog.showOpenDialog(win, L(kind === 'folder' ? { title: 'اختر مجلد الإضافة', properties: ['openDirectory'] } : { title: 'اختر ملف الإضافة', properties: ['openFile'], filters: [{ name: 'إضافات كروم', extensions: ['crx', 'zip'] }] }));
    if (r.canceled) return null; src = r.filePaths[0];
  }
  const dest = path.join(crxDir(), 'x' + Date.now()); fs.mkdirSync(dest, { recursive: true });
  try {
    const root = await unpack(src, dest);
    const { m, name } = readManifest(root);
    if (!given && !await allow(name, m)) { fs.rmSync(dest, { recursive: true }); return null; }
    mark(root); const x = await loadCrx(root); manual.set(x.id, { dir: root, base: dest }); keepManual(); clearTimeout(markT); markT = setTimeout(mark, 10000, ''); return x;
  } catch (e) { mark(''); await fs.promises.rm(dest, { recursive: true, force: true }).catch(() => {}); return { error: tr(e.message) }; }
}

/* ---------- أوامر الواجهة ---------- */
async function copyPng(buf) {
  try {
    if (clipboard.writeImage) clipboard.writeImage(nativeImage.createFromBuffer(buf));
    else await clipboard.write([new ClipboardItem({ 'image/png': new Blob([buf], { type: 'image/png' }) })]);
  } catch (e) { console.warn('clipboard', e.message); }
}
async function clearData({ history, cookies, cache } = {}) {
  const s = session.fromPartition(MAIN);
  if (cache) { await s.clearCache(); await s.clearStorageData({ storages: ['shadercache', 'cachestorage'] }); }
  if (cookies) await s.clearStorageData({ storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'filesystem', 'websql'] });
  if (history) { store.set('history', []); store.set('downloads', []); }
}
// الحد يُطبّق على كل صفحة مفتوحة
const netOn = new Set();
async function limitNet(g) {
  const n = settings().netLimit; if (!n && !netOn.has(g.id)) return;
  const v = n ? n * 125000 : -1; netOn.add(g.id);
  try { await dbg(g, 'Network.enable', { maxTotalBufferSize: 0, maxResourceBufferSize: 0 }); await dbg(g, 'Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: v, uploadThroughput: v }); if (!n) { netOn.delete(g.id); await dbg(g, 'Network.disable'); } } catch (e) { console.warn('net', e.message); }
}
function applyNet() {
  const s = settings(), both = [MAIN, PRIVATE].map(p => session.fromPartition(p));
  for (const g of guests()) limitNet(g);
  for (const x of both) {
    x.setProxy(s.proxy ? { mode: 'fixed_servers', proxyRules: s.proxy, proxyBypassRules: '<local>' } : { mode: 'system' });
  }
  const D = { cloudflare: 'https://cloudflare-dns.com/dns-query', google: 'https://dns.google/dns-query', quad9: 'https://dns.quad9.net/dns-query', adguard: 'https://dns.adguard-dns.com/dns-query' }[s.dns];
  app.configureHostResolver(D ? { secureDnsMode: 'secure', secureDnsServers: [D] } : { secureDnsMode: 'automatic', secureDnsServers: [] });
}
const SAVE = new Set(['settings', 'tabs', 'history', 'bookmarks', 'notes', 'todos', 'userscripts', 'dials', 'wallpaper']);
const handlers = {
  init: () => ({ settings: settings(), tabs: store.get('tabs', null), history: store.get('history', []), bookmarks: store.get('bookmarks', []), notes: store.get('notes', ''), todos: store.get('todos', []), userscripts: store.get('userscripts', []), dials: store.get('dials', null), downloads: store.get('downloads', []),
    devices, crx: crxList(), wallpaper: store.get('wallpaper', ''), start: openArg(process.argv), mem: Math.round(os.totalmem() / 1048576), os: process.platform, versions: { app: app.getVersion(), chrome: process.versions.chrome } }),
  save: ({ key, value }) => {
    if (!SAVE.has(key)) return; const net0 = JSON.stringify([settings().netLimit, settings().proxy, settings().dns]); store.set(key, value);
    if (key === 'settings') { if (JSON.stringify([value.netLimit, value.proxy, value.dns]) !== net0) applyNet(); const m = extMap(); for (const g of guests()) { if (!isAuth(g.getURL())) g.send('page:ext', m); g.setWebRTCIPHandlingPolicy(m.webrtc ? 'default_public_interface_only' : 'default'); } }
  },
  device: async ({ id, device, scale, rotate }) => { const w = guest(id); return w ? setDevice(w, device, scale, rotate) : false; },
  metrics: () => {
    const pm = new Map(app.getAppMetrics().map(m => [m.pid, m])), mem = m => (m.memory.privateBytes || m.memory.workingSetSize) / 1024;
    let total = 0, cpu = 0; for (const m of pm.values()) { total += mem(m); cpu += m.cpu.percentCPUUsage; }
    const tabs = {}; for (const g of guests()) { const m = pm.get(g.getOSProcessId()); if (m) tabs[g.id] = { mem: Math.round(mem(m)), cpu: +m.cpu.percentCPUUsage.toFixed(1) }; }
    return { total: Math.round(total), cpu: Math.min(100, Math.round(cpu)), tabs, blocked: shield.total };
  },
  cpu: async ({ rate }) => { await Promise.all(guests().map(g => (rate > 1 || g.debugger.isAttached()) && dbg(g, 'Emulation.setCPUThrottlingRate', { rate: rate || 1 }).catch(() => {}))); },
  shot: async ({ id, full }) => {
    const w = guest(id); if (!w) return null; let buf;
    if (full) { const m = await dbg(w, 'Page.getLayoutMetrics'), s = m.cssContentSize; buf = Buffer.from((await dbg(w, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: s.width, height: Math.min(s.height, 16000), scale: 1 } })).data, 'base64'); }
    else buf = (await w.capturePage()).toPNG();
    const dir = path.join(app.getPath('pictures'), 'Trix'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `trix-${new Date().toISOString().replace(/[:.]/g, '-')}.png`); fs.writeFileSync(f, buf); await copyPng(buf); return f;
  },
  reader: async id => {
    const w = guest(id); if (!w) return null;
    const lib = fs.readFileSync(require.resolve('@mozilla/readability/Readability.js'), 'utf8');
    return w.executeJavaScriptInIsolatedWorld(1207, [{ code: `(()=>{${lib}
      const a=new Readability(document.cloneNode(true)).parse(); if(!a) return null;
      const d=new DOMParser().parseFromString(a.content,'text/html'), out=[];
      for(const n of d.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,img')){ if(n.tagName!=='IMG'&&n.parentElement.closest('p,li,blockquote,pre'))continue;
        if(n.tagName==='IMG'){ if(/^https?:/.test(n.src)) out.push({t:'IMG',x:n.src}); continue } const x=n.textContent.trim(); if(x) out.push({t:n.tagName,x}); }
      return {title:a.title,by:a.byline||'',site:a.siteName||location.hostname,dir:a.dir||getComputedStyle(document.body).direction,blocks:out.slice(0,3000)} })()` }]);
  },
  print: id => { const w = guest(id); if (w) w.print(); },
  pdf: async id => { const w = guest(id); if (!w) return null; const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), (w.getTitle() || tr('صفحة')).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) + '.pdf') }); if (r.canceled) return null; fs.writeFileSync(r.filePath, await w.printToPDF({ printBackground: true })); return r.filePath; },
  dl: ({ id, act }) => {
    const live = downloads.get(id), d = live || store.get('downloads', []).find(x => x.id === id), i = live && live.item;
    if (act === 'pause' && i) i.pause(); else if (act === 'resume' && i) i.resume(); else if (act === 'cancel' && i) i.cancel();
    else if (act === 'show' && d) shell.showItemInFolder(d.path); else if (act === 'open' && d && d.state === 'completed') return shell.openPath(d.path);
    else if (act === 'clear') store.set('downloads', []);
    else if (act === 'dir') return dialog.showOpenDialog(win, L({ properties: ['openDirectory', 'createDirectory'] })).then(r => r.canceled ? null : r.filePaths[0]);
  },
  openfile: p => { if (typeof p === 'string' && p.startsWith(path.join(app.getPath('pictures'), 'Trix')) && p.endsWith('.png')) shell.showItemInFolder(p); },
  'crx:add': addCrx, sure: ({ id, ok }) => { const f = sure.get(id); if (f) { sure.delete(id); f(!!ok); } },
  'crx:remove': async id => { const x = manual.get(id); if (x) { main().extensions.removeExtension(id); manual.delete(id); keepManual(); if (x.base && x.base.startsWith(crxDir())) fs.rmSync(x.base, { recursive: true, force: true }); } else await uninstallExtension(id, { session: main(), extensionsPath: storeDir() }); },
  'crx:install': async id => { if (!/^[a-p]{32}$/.test(id)) return { error: 'id' }; try { const x = await installExtension(id, { session: main(), extensionsPath: storeDir() }); return describe(x); } catch (e) { console.error('install', id, e.message); return { error: e.message }; } },
  active: id => { const w = guest(id); if (w && w.session === main()) exts.selectTab(w); },
  opened: ({ token, id }) => { const f = opening.get(token), w = guest(id); if (f && w) { opening.delete(token); f(w); } },
  'login:list': () => ({ ready: logins.ready, list: logins.list() }),
  'login:answer': ({ id, act }) => { const c = creds.get(id); creds.delete(id); if (!c) return; if (act === 'save') return logins.save(c.origin, c.user, c.pass); if (act === 'never') store.set('nologin', [...store.get('nologin', []), c.origin]); },
  'login:reveal': id => { const l = logins.all().find(l => l.id === id); return l ? logins.reveal(l) : null; },
  'login:remove': id => logins.remove(id),
  'login:import': async () => { const r = await dialog.showOpenDialog(win, L({ title: 'اختر ملف كلمات السر', properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv'] }] })); if (r.canceled) return null; return logins.ready ? logins.import(fs.readFileSync(r.filePaths[0], 'utf8')) : -2; },
  wallpaper: async () => { const r = await dialog.showOpenDialog(win, L({ title: 'اختر صورة', properties: ['openFile'], filters: [{ name: 'صور', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] })); if (r.canceled) return null; const i = nativeImage.createFromPath(r.filePaths[0]); if (i.isEmpty()) return null; const s = i.getSize(), k = Math.min(1, 2560 / s.width); return 'data:image/jpeg;base64,' + i.resize({ width: Math.round(s.width * k), quality: 'best' }).toJPEG(84).toString('base64'); },
  'crx:open': id => { const x = main().extensions.getExtension(id), p = x && describe(x).options; if (!p) return; const w = new BrowserWindow({ width: 940, height: 700, parent: win, ...popupOpts(false) }); w.removeMenu(); w.loadURL(`chrome-extension://${id}/${p.replace(/^\//, '')}`); },
  win: a => { if (a === 'min') win.minimize(); else if (a === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); else if (a === 'full') win.setFullScreen(!win.isFullScreen()); else if (a === 'close') win.close(); },
  clear: clearData,
  perm: ({ id, ok, once }) => { const a = ask.get(id); if (!a) return; ask.delete(id); if (a.keep && !once) store.set('perms', { ...store.get('perms', {}), [a.key]: ok ? 'allow' : 'deny' }); a.cb(!!ok); },
  'filters:update': async () => { try { const r = await require('./lib/build-filters').build(path.join(app.getPath('userData'), 'filters'), net.fetch.bind(net)); shield.load(); return !!r; } catch (e) { return { error: e.message }; } },
  'http:allow': h => { shield.httpOnly.add(String(h)); },
  copy: t => clipboard.writeText(String(t)),
  qr: t => require('qrcode').toDataURL(String(t), { margin: 1, width: 440, color: { dark: '#0d2b34', light: '#ffffff' } }).catch(() => null),
  pip: id => { const w = guest(id); return w && w.executeJavaScript(`(async()=>{if(document.pictureInPictureElement){await document.exitPictureInPicture();return true}const v=[...document.querySelectorAll('video')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];if(!v)return false;await v.requestPictureInPicture();return true})()`, true).catch(() => false); },
  'import:find': () => importer.find().map(({ id, name, kind, scheme }) => ({ id, name, kind, scheme })),
  'import:run': async ({ id, what }) => {
    const b = importer.find().find(b => b.id === id), r = {}; if (!b) return { error: 1 };
    for (const k of ['bookmarks', 'history', 'cookies']) if ((what || []).includes(k)) try { r[k] = k === 'cookies' ? (b.kind === 'firefox' ? await importer.setCookies(main(), importer.firefoxCookies(b)) : null) : importer[k](b); } catch (e) { console.error('import', k, e.code || e.message); r.error = e.code || e.message; }
    return r;
  },
  'import:bridge': async () => {
    const dir = path.join(app.getPath('desktop'), 'Trix Transfer');
    try { await importer.bridge(dir, { dir: I.rtl() ? 'rtl' : 'ltr', name: tr('ناقل تريكس'), about: tr('ينقل تسجيل دخولك إلى تريكس على هذا الجهاز فقط.'), go: tr('نقل الدخول إلى تريكس'), ok: tr('تم. ارجع إلى تريكس، واحذف هذه الإضافة من هنا.'), fail: tr('لم يتم. ابدأ النقل من تريكس مرة أخرى.') }, async l => { const n = await importer.setCookies(main(), l); send('imported', n); return n; }); if (!process.env.TRIX_DATA) shell.showItemInFolder(path.join(dir, 'manifest.json')); return dir; } catch (e) { console.error('bridge', e.message); return null; }
  },
  'import:html': async () => { const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'HTML', extensions: ['html', 'htm'] }] }); return r.canceled ? null : importer.parseHtml(fs.readFileSync(r.filePaths[0], 'utf8')); },
  // فيديو يعمل: يطفو كما هو دون انقطاع. غير ذلك: الصفحة نفسها في نافذة صغيرة
  mini: async id => {
    const w = guest(id); if (!w || !web(w.getURL())) return null;
    const st = await w.executeJavaScript(mini.STATE).catch(() => ({}));
    if (st.video && await w.executeJavaScript(mini.PIP, true).catch(() => false)) return 'video';
    if (st.video) w.executeJavaScript('document.querySelectorAll("video").forEach(v=>v.pause())').catch(() => {});
    openMini(w.getURL(), w.session !== session.fromPartition(MAIN), st); return 'page';
  },
  devtools: id => { const w = guest(id); if (w) w.isDevToolsOpened() ? w.closeDevTools() : w.openDevTools({ mode: 'detach' }); },
};
for (const [k, f] of Object.entries(handlers)) ipcMain.handle('ui:' + k, (e, d) => { if (!win || e.sender !== win.webContents) throw new Error('denied'); return f(d); });

/* ---------- أوامر الصفحات (غير موثوقة) ---------- */
const matches = (pat, url) => { const p = String(pat || '*').trim(); return p === '*' || new RegExp('^(https?://)?(www\\.)?' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '(/.*)?$', 'i').test(url); };
ipcMain.on('page:boot', (e, href) => {
  let r = { ext: {}, css: '', scripts: [], user: [] };
  try {
    const url = String(href), c = shield.cosmetics(url), paused = env.paused(hostOf(url));
    const m = extMap(); if (isAuth(url)) for (const k in m) if (k !== 'passwords') m[k] = false;
    r = { ext: m, css: c.styles, scripts: c.scripts, shield: !paused && !isAuth(url) && /^https?:/.test(url) && shield.active().length > 0, accent: settings().accent, tr: (settings().ui || 'ar') === 'ar' ? null : Object.fromEntries(LANGS.page.map(k => [k, tr(k)])), user: ext('userscripts') && !isAuth(url) ? store.get('userscripts', []).filter(s => s.on && matches(s.match, url)).map(s => ({ code: s.code, css: s.css })) : [] };
  } catch (err) { console.error('boot', err.message); }
  e.returnValue = r;
});
ipcMain.handle('page:cosmetics', (e, q) => { const arr = x => Array.isArray(x) ? x.filter(s => typeof s === 'string').slice(0, 5000) : []; return shield.cosmetics(e.sender.getURL(), { classes: arr(q.classes), ids: arr(q.ids), hrefs: arr(q.hrefs) }).styles.trim(); });
ipcMain.on('page:action', (e, { type, data } = {}) => {
  if (typeof data !== 'string' || !['copy', 'search', 'translate', 'speak', 'note', 'gesture'].includes(type)) return;
  if (Date.now() - (lastInput.get(e.sender.id) || 0) > 3000) return;
  if (type === 'copy') clipboard.writeText(data); else send('page', { id: e.sender.id, type, data: data.slice(0, 5000) });
});

const creds = new Map(), lastUser = new Map(); let credSeq = 0;
const credOk = e => ext('passwords') && e.sender.session === main() && e.senderFrame && !e.senderFrame.parent ? originOf(e.senderFrame.url) : '';
ipcMain.on('page:user', (e, u) => { const o = credOk(e); if (o && typeof u === 'string') lastUser.set(e.sender.id, [o, u.slice(0, 300)]); });
ipcMain.on('page:cred', (e, d = {}) => {
  const origin = credOk(e); if (!origin || !logins.ready || typeof d.pass !== 'string' || !d.pass || d.pass.length > 1000 || store.get('nologin', []).includes(origin)) return;
  const l = lastUser.get(e.sender.id), user = String(d.user || (l && l[0] === origin ? l[1] : '')).slice(0, 300), k = logins.known(origin, user, d.pass); if (k === 'same') return;
  for (const [i, c] of creds) if (c.origin === origin) creds.delete(i);
  const id = ++credSeq; creds.set(id, { origin, user, pass: d.pass }); send('cred', { id, origin, user, update: k === 'update' });
});
ipcMain.handle('page:logins', e => logins.forOrigin(credOk(e)).map(l => ({ id: l.id, user: l.user })));
ipcMain.handle('page:login', (e, id) => { if (Date.now() - (lastInput.get(e.sender.id) || 0) > 3000) return null; const l = logins.forOrigin(credOk(e)).find(l => l.id === id); return l ? { user: l.user, pass: logins.reveal(l) } : null; });

app.on('second-instance', (_, argv) => { const u = openArg(argv); if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (u) send('open', { url: u }); } });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', e => {
  if (quitting || !store) return; quitting = true; store.set('crxload', ''); session.fromPartition(MAIN).cookies.flushStore().catch(() => {});
  if (ext('clearexit')) { e.preventDefault(); clearData({ history: true, cookies: true, cache: true }).catch(() => {}).finally(() => { store.set('tabs', null); store.flush(); app.quit(); }); } else store.flush();
});
app.whenReady().then(async () => {
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
  nativeTheme.themeSource = 'dark';
  store = new Store(path.join(app.getPath('userData'), 'data'));
  shield = new Shield([path.join(app.getPath('userData'), 'filters'), path.join(__dirname, 'assets/filters')], env);
  setup(session.fromPartition(MAIN), false); setup(session.fromPartition(PRIVATE), true); applyNet();
  logins = new Logins(store);
  if (process.env.TRIX_DATA && !app.isPackaged && process.platform === 'linux') if (old) require('./test/plain')(safeStorage); else safeStorage.setUsePlainTextEncryption(true);
  await startExtensions();
  createWindow();
});
