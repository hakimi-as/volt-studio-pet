'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ward', {
  state: () => ipcRenderer.invoke('ward:state'),
  tint: () => ipcRenderer.invoke('ward:tint'),
  target: (t) => ipcRenderer.invoke('ward:target', t),
  setForm: (i) => ipcRenderer.invoke('ward:setForm', i),
  setLook: (look) => ipcRenderer.invoke('ward:setLook', look),
  signature: (form) => ipcRenderer.invoke('ward:signature', form),
  sandbox: (on) => ipcRenderer.invoke('ward:sandbox', on),
  undoDaily: () => ipcRenderer.invoke('ward:undoDaily'),
  play: (name) => ipcRenderer.invoke('ward:play', name),
  exportImage: (req) => ipcRenderer.invoke('ward:export', req),
  name: (who, name) => ipcRenderer.invoke('ward:name', who, name),
  load: () => ipcRenderer.invoke('ward:load'),
  save: (look) => ipcRenderer.invoke('ward:save', look),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
});
