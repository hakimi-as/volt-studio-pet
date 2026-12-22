'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('toy', {
  press: () => ipcRenderer.send('toy:press'),
  release: () => ipcRenderer.send('toy:release'),
});
