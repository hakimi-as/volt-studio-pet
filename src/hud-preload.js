'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hud', {
  onState: (fn) => ipcRenderer.on('hud', (_e, s) => fn(s)),
  cancel: () => ipcRenderer.send('hud:cancel'),
});
