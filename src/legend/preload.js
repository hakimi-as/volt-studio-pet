'use strict'
const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('haven',{profile:()=>ipcRenderer.invoke('legend:profile')})
