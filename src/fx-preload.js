'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fx', {
  onStorm: (cb) => ipcRenderer.on('storm', (_e, l) => cb(l)),
  onScene: (cb) => ipcRenderer.on('scene', (_e, s) => cb(s)),
  onLantern: (cb) => ipcRenderer.on('lantern', (_e, s) => cb(s)),
});
