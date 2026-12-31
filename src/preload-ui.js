const { contextBridge, ipcRenderer } = require('electron');
const { injectBrowserAction } = require('electron-chrome-extensions/browser-action');
injectBrowserAction();
const INV = ['init', 'save', 'device', 'metrics', 'limits', 'cpu', 'shot', 'reader', 'print', 'pdf', 'dl', 'crx:add', 'sure', 'crx:remove', 'crx:open', 'win', 'clear', 'proxy', 'dns', 'perm', 'filters:update', 'http:allow', 'copy', 'qr', 'pip', 'mini', 'devtools', 'openfile', 'active', 'opened', 'crx:install', 'login:list', 'login:answer', 'login:reveal', 'login:remove', 'login:import', 'import:find', 'import:run', 'import:bridge', 'import:html', 'wallpaper'];
const ON = ['shortcut', 'open', 'blocked', 'dl', 'page', 'perm', 'win', 'crx', 'cred', 'sure', 'select', 'close', 'imported'];
contextBridge.exposeInMainWorld('trix', {
  call: (c, d) => INV.includes(c) ? ipcRenderer.invoke('ui:' + c, d) : Promise.reject(new Error(c)),
  on: (c, f) => { if (ON.includes(c)) ipcRenderer.on('ui:' + c, (_, d) => f(d)); },
});
