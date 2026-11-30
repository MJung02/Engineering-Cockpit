'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ecSetup', { get: () => ipcRenderer.invoke('setup:get'), set: url => ipcRenderer.invoke('setup:set', url) });
