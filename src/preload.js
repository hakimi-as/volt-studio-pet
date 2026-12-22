'use strict';
// Pet window bridge: a handful of fire-and-forget messages, nothing else.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('volt', {
  press: () => ipcRenderer.send('pet:press'),
  release: () => ipcRenderer.send('pet:release'),
  menu: () => ipcRenderer.send('pet:menu'),
  hit: (over) => ipcRenderer.send('pet:hit', !!over),
  fed: () => ipcRenderer.send('pet:fed'),
  on: (channel, cb) => {
    if (['init', 'frame', 'look', 'zoom', 'clickThrough', 'sfx', 'evolve'].includes(channel)) ipcRenderer.on(channel, (_e, data) => cb(data));
  },
});
