// الشاشة المصغرة: نافذة صغيرة تبقى فوق كل النوافذ والبرامج، وتكمل الصفحة من مكانها
const { BrowserWindow, WebContentsView, BrowserView, ipcMain, screen } = require('electron');
const path = require('path'), HEAD = 36, SCALE = .72;
const minis = new Map();
// أكبر فيديو يعمل الآن في الصفحة، ومكان التمرير
const STATE = `(()=>{const v=[...document.querySelectorAll('video')].filter(v=>!v.paused&&v.readyState>1).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];return{y:scrollY,t:v&&isFinite(v.duration)?v.currentTime:0,video:!!v}})()`;
const PIP = `(async()=>{const v=[...document.querySelectorAll('video')].filter(v=>!v.paused).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];if(!v)return false;if(document.pictureInPictureElement!==v)await v.requestPictureInPicture();return true})()`;
const RESTORE = s => `(()=>{const s=${JSON.stringify({ y: +s.y || 0, t: +s.t || 0 })};scrollTo(0,s.y);if(!s.t)return;let n=0;const i=setInterval(()=>{const v=document.querySelector('video');if(v&&v.readyState>0){if(Math.abs(v.currentTime-s.t)>4)v.currentTime=s.t;v.play().catch(()=>{});clearInterval(i)}if(++n>40)clearInterval(i)},250)})()`;

function open({ url, state = {}, priv, opts, wire, back, text }) {
  const area = screen.getPrimaryDisplay().workArea, w0 = 460, h0 = 330, n = minis.size % 5;
  const win = new BrowserWindow({ width: w0, height: h0, x: area.x + area.width - w0 - 24 - n * 28, y: area.y + area.height - h0 - 24 - n * 28, minWidth: 260, minHeight: 190, frame: false, alwaysOnTop: true, fullscreenable: false, maximizable: false, show: false, title: 'Trix', backgroundColor: '#0f2f39', icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, '../preload-mini.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, partition: 'trix-ui' } });
  win.removeMenu(); win.setAlwaysOnTop(true, 'screen-saver'); if (process.platform !== 'win32') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const view = new (win.contentView ? WebContentsView : BrowserView)({ webPreferences: opts.webPreferences }), wc = view.webContents; let first = true;
  win.contentView ? win.contentView.addChildView(view) : win.setBrowserView(view); wire(wc);
  const fit = () => { const [w, h] = win.getContentSize(), box = { width: w, height: Math.max(1, h - HEAD) }; view.setBounds({ x: 0, y: HEAD, ...box }); const k = w < 760 ? SCALE : 1; wc.enableDeviceEmulation({ screenPosition: 'desktop', screenSize: { width: 0, height: 0 }, viewPosition: { x: 0, y: 0 }, deviceScaleFactor: 0, viewSize: { width: Math.round(box.width / k), height: Math.round(box.height / k) }, scale: k }); };
  const title = () => win.isDestroyed() || win.webContents.send('mini:title', wc.getTitle());
  win.on('resize', fit); wc.on('page-title-updated', title); wc.on('did-navigate', () => { fit(); title(); });
  wc.once('dom-ready', () => { fit(); });
  wc.on('did-stop-loading', () => { if (first) { first = false; wc.executeJavaScript(RESTORE(state), true).catch(() => {}); } });
  wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.control || i.meta) && i.code === 'KeyW') { e.preventDefault(); win.close(); } });
  win.webContents.on('did-finish-load', () => { win.webContents.send('mini:text', text); title(); win.show(); });
  const id = win.webContents.id; minis.set(id, { win, wc, back });
  win.on('closed', () => { minis.delete(id); if (!wc.isDestroyed()) wc.close(); });
  win.loadFile(path.join(__dirname, '../ui/mini.html')); wc.loadURL(url).catch(() => {});
  return win;
}
ipcMain.on('mini:do', async (e, a) => {
  const m = minis.get(e.sender.id); if (!m) return;
  if (a === 'close') m.win.close();
  else if (a === 'pin') { const on = !m.win.isAlwaysOnTop(); m.win.setAlwaysOnTop(on, 'screen-saver'); e.sender.send('mini:pin', on); }
  else if (a === 'back') { m.back(m.wc.getURL()); m.win.close(); }
});
module.exports = { open, STATE, PIP, closeAll: () => { for (const m of [...minis.values()]) m.win.destroy(); }, has: wc => [...minis.values()].some(m => m.wc === wc) };
