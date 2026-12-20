'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('anteenaDesktop', Object.freeze({
  isDesktop: true,
  getStatus: () => ipcRenderer.invoke('anteena:desktop-status'),
  saveOpenAiKey: value => ipcRenderer.invoke('anteena:save-openai-key', value),
  clearOpenAiKey: () => ipcRenderer.invoke('anteena:clear-openai-key')
}));
