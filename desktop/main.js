// Engineering Cockpit – Desktop-App.
// Zeigt die Cockpit-Website des eingestellten Servers (Änderungen an der Website sind sofort da)
// und ergänzt nur die Brücke zum PC (Outlook). App-Updates kommen über GitHub Releases (electron-updater).
'use strict';
const { app, BrowserWindow, ipcMain, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const outlook = require('./outlook');
const apple = require('./apple');

const KONFIG = () => path.join(app.getPath('userData'), 'config.json');
function ladeKonfig() { try { return JSON.parse(fs.readFileSync(KONFIG(), 'utf8')); } catch (e) { return {}; } }
function speichereKonfig(k) { fs.mkdirSync(path.dirname(KONFIG()), { recursive: true }); fs.writeFileSync(KONFIG(), JSON.stringify(k, null, 2)); }
let konf = {}, fenster = null;
const herkunft = () => { try { return new URL(konf.server).origin; } catch (e) { return null; } };
const vomServer = u => { try { return new URL(u).origin === herkunft(); } catch (e) { return false; } };

function serverFragen() {
  const w = new BrowserWindow({ width: 560, height: 380, resizable: false, title: 'Cockpit-Server', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'setup-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  w.loadFile(path.join(__dirname, 'setup.html'));
  return w;
}

function hauptfenster() {
  fenster = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, title: 'Engineering Cockpit', show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  fenster.once('ready-to-show', () => fenster.show());
  // Nur der eigene Server läuft im App-Fenster; alles andere öffnet der Standardbrowser
  fenster.webContents.on('will-navigate', (e, u) => { if (!vomServer(u)) { e.preventDefault(); shell.openExternal(u); } });
  fenster.webContents.setWindowOpenHandler(({ url }) => { if (vomServer(url)) return { action: 'allow' }; shell.openExternal(url); return { action: 'deny' }; });
  fenster.webContents.on('did-fail-load', (e, code, desc, url) => {
    if (vomServer(url)) dialog.showMessageBox(fenster, { type: 'warning', title: 'Server nicht erreichbar', message: 'Das Cockpit unter ' + konf.server + ' ist nicht erreichbar.', detail: desc + '\n\nMenü › Datei › „Server-Adresse ändern“ oder später erneut versuchen.' });
  });
  fenster.loadURL(konf.server);
}

function menue() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    // macOS: erster Menüpunkt ist immer das App-Menü (Über, Ausblenden, Beenden mit Cmd+Q)
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Datei', submenu: [
      { label: 'Neu laden', accelerator: 'F5', click: () => fenster && fenster.reload() },
      { label: 'Server-Adresse ändern …', click: () => serverFragen() },
      { type: 'separator' }, { role: 'quit', label: 'Beenden' }] },
    { label: 'Bearbeiten', submenu: [{ role: 'undo', label: 'Rückgängig' }, { role: 'redo', label: 'Wiederholen' }, { type: 'separator' }, { role: 'cut', label: 'Ausschneiden' }, { role: 'copy', label: 'Kopieren' }, { role: 'paste', label: 'Einfügen' }, { role: 'selectAll', label: 'Alles auswählen' }] },
    { label: 'Ansicht', submenu: [{ role: 'zoomIn', label: 'Größer' }, { role: 'zoomOut', label: 'Kleiner' }, { role: 'resetZoom', label: 'Normale Größe' }, { role: 'togglefullscreen', label: 'Vollbild' }] },
    { label: 'Hilfe', submenu: [
      { label: 'Nach Updates suchen', click: () => updatesPruefen(true) },
      { label: 'Über Engineering Cockpit', click: () => dialog.showMessageBox(fenster, { title: 'Engineering Cockpit', message: 'Engineering Cockpit Desktop ' + app.getVersion(), detail: 'Server: ' + konf.server + '\nOutlook-Anbindung: klassisches Outlook für Windows (Termine, ungelesene Mails, Antwortentwürfe)' }) }] }
  ]));
}

function updatesPruefen(manuell) {
  if (!app.isPackaged || konf.updates === false) { if (manuell) dialog.showMessageBox(fenster, { message: konf.updates === false ? 'Updates kommen über die Softwareverteilung eurer IT.' : 'Updates gibt es nur in der installierten App.' }); return; }
  // macOS: Selbst-Update geht nur mit signierter App (Apple-Entwicklerkonto). Bis dahin neue Version von GitHub laden.
  if (process.platform === 'darwin') { if (manuell) dialog.showMessageBox(fenster, { message: 'Auf dem Mac bitte die neue Version herunterladen.', detail: 'https://engineering-cockpit.onrender.com/download' }); return; }
  let au; try { au = require('electron-updater').autoUpdater; } catch (e) { return; }
  au.autoDownload = true; au.autoInstallOnAppQuit = true;
  if (manuell) au.once('update-not-available', () => dialog.showMessageBox(fenster, { message: 'Die App ist aktuell (' + app.getVersion() + ').' }));
  au.once('update-downloaded', i => dialog.showMessageBox(fenster, { type: 'info', buttons: ['Jetzt neu starten', 'Später'], message: 'Version ' + i.version + ' ist bereit.', detail: 'Sie wird beim nächsten Schließen installiert.' }).then(r => { if (r.response === 0) au.quitAndInstall(); }));
  au.checkForUpdates().catch(() => { if (manuell) dialog.showMessageBox(fenster, { message: 'Update-Server nicht erreichbar.' }); });
}

// Brücke: nur Anfragen von der eigenen Cockpit-Seite werden beantwortet
const nurVomServer = fn => (e, a) => (vomServer(e.senderFrame ? e.senderFrame.url : e.sender.getURL()) ? fn(a) : Promise.resolve({ fehler: 'Nicht erlaubt.' }));
ipcMain.handle('app:version', nurVomServer(() => Promise.resolve(app.getVersion())));
ipcMain.handle('ol:status', nurVomServer(() => outlook.status()));
ipcMain.handle('ol:termine', nurVomServer(a => outlook.termine(a)));
ipcMain.handle('ol:termin', nurVomServer(a => outlook.termin(a)));
ipcMain.handle('ol:mail', nurVomServer(a => outlook.mail(a)));
ipcMain.handle('ol:mails', nurVomServer(a => outlook.mails(a)));
ipcMain.handle('ol:antworten', nurVomServer(a => outlook.antworten(a)));
ipcMain.handle('ol:abwesenheiten', nurVomServer(a => outlook.abwesenheiten(a)));
ipcMain.handle('ap:abwesenheiten', nurVomServer(a => apple.abwesenheiten(a)));
ipcMain.handle('setup:get', () => ({ server: konf.server || '' }));
ipcMain.handle('setup:set', (e, url) => {
  let u; try { u = new URL(String(url).trim()); } catch (er) { return { fehler: 'Bitte eine Adresse wie https://cockpit.firma.de eingeben.' }; }
  if (!/^https?:$/.test(u.protocol)) return { fehler: 'Nur http:// oder https://' };
  konf.server = u.origin + u.pathname.replace(/\/?$/, '/'); speichereKonfig(konf);
  BrowserWindow.getAllWindows().forEach(w => { if (w !== fenster) w.close(); });
  if (fenster) fenster.loadURL(konf.server); else hauptfenster();
  return { ok: true };
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
  app.whenReady().then(() => {
    konf = ladeKonfig(); menue();
    // Firmen-Verteilung: Server-Adresse und Update-Verhalten über Umgebungsvariablen vorgeben
    if (!konf.server && process.env.EC_COCKPIT_SERVER) { konf.server = process.env.EC_COCKPIT_SERVER; speichereKonfig(konf); }
    if (process.env.EC_COCKPIT_UPDATES === 'aus') konf.updates = false;
    if (!konf.server) serverFragen(); else { hauptfenster(); setTimeout(() => updatesPruefen(false), 5000); }
  });
  app.on('window-all-closed', () => app.quit());
}
