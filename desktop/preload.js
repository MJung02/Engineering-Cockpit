// Schmale Brücke zwischen der Cockpit-Website und dem PC. Nur diese Funktionen sind für die Seite sichtbar.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ecDesktop', {
  app: 'Engineering Cockpit Desktop',
  version: () => ipcRenderer.invoke('app:version'),
  outlook: {
    status: () => ipcRenderer.invoke('ol:status'),
    termine: (von, bis) => ipcRenderer.invoke('ol:termine', { von, bis }),
    termin: t => ipcRenderer.invoke('ol:termin', t),
    mail: m => ipcRenderer.invoke('ol:mail', m),
    mails: (tage, max) => ipcRenderer.invoke('ol:mails', { tage, max }),
    antworten: a => ipcRenderer.invoke('ol:antworten', a)
  }
});
