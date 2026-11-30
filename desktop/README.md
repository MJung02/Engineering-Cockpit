# Engineering Cockpit – Desktop-App

Die App zeigt die Cockpit-Website des eingestellten Servers in einem eigenen Fenster.
Änderungen an der Website sind sofort auch in der App (Neu laden genügt).
Die App ergänzt nur eine schmale Brücke zum PC: **Outlook** (klassisches Outlook für Windows).

| | Browser | Desktop-App |
|---|---|---|
| Cockpit (Projekte, Aufgaben, KI …) | ✓ | ✓ (dieselbe Website) |
| „Mein Tag“ mit Outlook-Terminen | – (Hinweis auf die App) | ✓ |
| Fokuszeit in Outlook eintragen | – | ✓ (auf Klick) |
| Besprechung → Outlook-Termin | – | ✓ (öffnet zum Prüfen und Einladen) |
| Mail-Entwurf in Outlook öffnen | – („Im Mailprogramm öffnen“) | ✓ (nie automatisch senden) |

Outlook wird über die lokale COM-Schnittstelle angesprochen (PowerShell). Dafür braucht es keine
Freigabe der IT. Das „neue Outlook“ hat diese Schnittstelle nicht; dafür wäre später Microsoft Graph nötig.

## Installieren und Server wählen

1. Installer aus den GitHub Releases laden (`Engineering Cockpit Setup x.y.z.exe`) und ausführen.
   **Mac:** `Engineering-Cockpit-x.y.z-mac.dmg` öffnen und die App in „Programme“ ziehen. Die App ist (noch) nicht
   signiert: beim ersten Start Rechtsklick › „Öffnen“. Auf dem Mac gibt es kein Outlook und kein Selbst-Update.
2. Beim ersten Start die Server-Adresse eingeben, z. B. `https://cockpit.firma.de` (lokal: `http://localhost:8080`).
   Ändern: Menü › Datei › „Server-Adresse ändern“.

Für die Verteilung durch die IT (Intune, SCCM …):
- `EC_COCKPIT_SERVER=https://cockpit.firma.de` setzt die Adresse vor.
- `EC_COCKPIT_UPDATES=aus` schaltet den Selbst-Update ab (Updates kommen dann über die Softwareverteilung).

## Updates

- **Website-Änderungen** brauchen kein App-Update.
- **App-Updates** (nur wenn sich die Brücke ändert): Version in `package.json` erhöhen, Tag `desktop-vX.Y.Z` pushen.
  GitHub Actions (`.github/workflows/desktop.yml`) baut den Installer und legt ein Release an.
  Die installierten Apps prüfen beim Start, laden im Hintergrund und installieren beim nächsten Schließen
  (oder sofort über „Jetzt neu starten“). Manuell: Menü › Hilfe › „Nach Updates suchen“.

## Entwickeln

```
cd desktop
npm install
npm start          # App mit der eingestellten Server-Adresse starten
npm run dist       # Installer lokal bauen (dist/)
```

## Sicherheit

- Im App-Fenster läuft nur der eingestellte Server; andere Links öffnet der Standardbrowser.
- Die Website sieht nur `window.ecDesktop` (Outlook: Status, Termine lesen, Termin anlegen, Mail-Entwurf öffnen).
- Anfragen an die Brücke werden nur von der eigenen Cockpit-Seite angenommen; Eingaben werden geprüft und
  als Daten (nicht als Befehl) an PowerShell übergeben.
