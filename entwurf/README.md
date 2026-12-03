# Entwurf – Quelle und Werkzeuge

| Datei | Zweck |
|---|---|
| `src/` | **Quelle** der Oberfläche = die echte App, in Modulen: `vorlage/` (je Bildschirm), `skript/` (Konstanten, Methoden, je Thema ein Teil der Darstellung), `REIHENFOLGE.txt`. Der Schalter `EC_REAL` unterscheidet echte App (mit Server) und Vorschau mit Beispieldaten. |
| `real/` | Teile nur für den Betrieb mit Server: `reset.js` (Hilfsfunktionen, Beispieldaten entfernen), `sync.js` (Abgleich), `boot.js` (Anmeldung, Start), `admin.html` (Verwaltung), `demo-server.js` (Server-Ersatz im Browser für die Vorschau) |
| `zusammenbauen.py` | setzt `Main.dc.html` aus `src/` zusammen (`--pruefen` für CI) |
| `Main.dc.html` | **Ergebnis** aus `src/`. Nicht direkt bearbeiten. Läuft auch als claude.ai-Artifact. |
| `dc-runtime.js` | eigene, schlanke Laufzeit für Vorlage und Logik im Browser |
| `build_real.py` | baut die echte App nach `web/` (ohne Textersetzungen, nur Ausgabe) |
| `build_pages.py` | baut die GitHub-Pages-Vorschau: Startseite mit Beispieldaten, `app/` mit eigenem Konto (Demo-Server im Browser) |
| `pack.py` | baut den Ordner `github_upload/` (Seite + Quelle + Doku + v2.0-App, ohne Geheimnisse) |
| `selftest.js` | Klicktest im Browser: `index.html?selftest` öffnen, Ergebnis steht unten auf der Seite |
| `v2_zu_cockpit.py` | setzt einen v2.0-Datenexport (JSON je Tabelle) in `cockpit_import.json` um |

## Ändern und bauen

1. In `entwurf/src/` ändern (nicht in `Main.dc.html`).
2. `python entwurf/zusammenbauen.py` – setzt `Main.dc.html` zusammen.
3. `python entwurf/build_real.py` – echte App nach `web/`; `python entwurf/build_pages.py .` – Vorschau für GitHub Pages.
4. Committen: `src/`, `Main.dc.html`, `web/` und die Vorschau. Die CI prüft, dass alles zusammenpasst.

## Neue Version veröffentlichen

```
python entwurf\pack.py
```

Danach den Inhalt von `github_upload/` ins Repository `MJung02/Engineering-Cockpit` legen. GitHub Pages zeigt ihn unter https://mjung02.github.io/Engineering-Cockpit/.

## Eigene Daten aus v2.0 laden

1. Tabellen aus der v2.0-Datenbank als JSON exportieren (projekte, tasks, meilensteine, interaktionen, zeitbuchungen, projekt_positionen) in einen lokalen Ordner.
2. `v2_zu_cockpit.py` in diesen Ordner kopieren und starten → `cockpit_import.json`.
3. Im Entwurf: Projekte › Import › „Projekte aus v2.0 übernehmen“ → Datei wählen. Die Daten bleiben nur im eigenen Browser.

Echte Daten nie ins Repository legen.
