'use strict';
// Theatre bridge: one command channel (checked in main) and one state feed. Nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lw', {
  cmd: (type, arg) => ipcRenderer.invoke('lw:cmd', String(type), arg),
  onState: (cb) => ipcRenderer.on('lw:state', (_e, s) => cb(s)),
});
