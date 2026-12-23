'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('arcade', {
  state: () => ipcRenderer.invoke('arcade:state'),
  begin: (game) => ipcRenderer.invoke('arcade:begin', game),
  end: (result) => ipcRenderer.invoke('arcade:end', result),
  sfx: (name) => ipcRenderer.send('arcade:sfx', name),
  on: (name, fn) => { if (['open', 'pause', 'stop'].includes(name)) ipcRenderer.on('arcade:' + name, (_e, v) => fn(v)); },
});
