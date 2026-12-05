# UML- und SysML-Diagramme · Engineering Cockpit

| Nr. | Diagramm | Inhalt | Abgeleitet aus |
|---|---|---|---|
| 1 | [Use-Case-Diagramm](01_use_case.md) ([PlantUML](01_use_case.puml)) | Akteure und Anwendungsfälle: Projekt anlegen, Aufgabe zuweisen, @-Erwähnung, Benachrichtigung | USER_STORIES (EP-01), ANFORDERUNGEN (REQ-KOMM, REQ-RECHT) |
| 2 | [Klassendiagramm](02_klassendiagramm.md) | (a) Fachmodell, (b) Server-Komponenten | `server/db.py`, `server/store.py`, `server/regeln.py` |
| 3 | [Sequenzdiagramme](03_sequenzdiagramm.md) | Aufgabe zuweisen; Termin hinter Meilenstein | `test_zuweisung.py`, `test_regeln.py` |
| 4 | [Aktivitätsdiagramm](04_aktivitaetsdiagramm.md) | Änderung speichern (`store.push`), Zuweisung auswerten | `server/store.py` |
| 5 | [Zustandsdiagramm](05_zustandsdiagramm.md) | Lebenszyklus einer Aufgabe, Termin-Teilautomat | Board-Spalten, `regeln.pruefen` |
| 6 | [SysML](06_sysml.md) | Anforderungs-, Blockdefinitions- und parametrisches Diagramm | ANFORDERUNGEN, Architektur, Code-Formeln |

**Anzeigen:** GitHub und die Markdown-Vorschau in VS Code (Erweiterung „Markdown Preview Mermaid Support“) zeichnen die Diagramme direkt. Die Bilder im Ordner [bilder/](bilder/) sind daraus erzeugt (SVG, z. B. für Word oder PowerPoint).

**Pflege:** Die Diagramme stehen als Text in den `.md`-Dateien. Nach einer Änderung neu zeichnen mit:

```
npx -y @mermaid-js/mermaid-cli -i docs/uml/02_klassendiagramm.md -o docs/uml/bilder/02_klassendiagramm.svg
```
