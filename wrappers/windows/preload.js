// The one opening between the page and the program: ask(word, text) -> text. Everything else stays closed.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('BabyWin', { ask: (word, text) => ipcRenderer.invoke('baby', String(word), String(text || '{}')) });
