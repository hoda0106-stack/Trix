const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', { do: a => ipcRenderer.send('mini:do', String(a)), on: (c, f) => { if (['title', 'text', 'pin'].includes(c)) ipcRenderer.on('mini:' + c, (_, d) => f(d)); } });
