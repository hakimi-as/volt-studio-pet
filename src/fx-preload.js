'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fx', {
  onStunt: cb=>ipcRenderer.on('legend:stunt',(_e,v)=>cb(v)),
  onScene: (cb) => ipcRenderer.on('scene', (_e, s) => cb(s)),
  onLantern: (cb) => ipcRenderer.on('lantern', (_e, s) => cb(s)),
});
