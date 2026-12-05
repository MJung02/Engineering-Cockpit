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
    antworten: a => ipcRenderer.invoke('ol:antworten', a),
    abwesenheiten: (von, bis) => ipcRenderer.invoke('ol:abwesenheiten', { von, bis })
  },
  // Apple Kalender (nur Mac): Abwesenheiten lesen
  apple: process.platform === 'darwin' ? { abwesenheiten: (von, bis) => ipcRenderer.invoke('ap:abwesenheiten', { von, bis }) } : null
});
