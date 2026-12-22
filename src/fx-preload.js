'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fx', {
  onScene: (cb) => ipcRenderer.on('scene', (_e, s) => cb(s)),
  onLantern: (cb) => ipcRenderer.on('lantern', (_e, s) => cb(s)),
});
