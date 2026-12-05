# 5 · Zustandsdiagramm

## 5.1 Lebenszyklus einer Aufgabe

Zustände sind die Spalten des Boards (`bucket`) und das Kennzeichen „erledigt“ (`st_done`). Parallel dazu läuft der Termin-Teilautomat (Region 2). Die Übergänge rechts vom Schrägstrich sind die Aktionen des Servers.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Angelegt : anlegen / Kennung vergeben (WG-101)

    state Offen {
        direction LR
        Backlog --> Fokus : einplanen
        Fokus --> WartetAuf : blockiert ("Warten auf")
        WartetAuf --> Fokus : Antwort da
        Fokus --> Backlog : zurückstellen
    }

    Angelegt --> Offen
    Offen --> Erledigt : abhaken / Nachricht "erledigt" an Ersteller
    Offen --> Erledigt : Pull-/Merge-Request mit Kennung gemergt (Git)
    Erledigt --> Offen : wieder öffnen
    Offen --> Geloescht : löschen (Papierkorb)
    Erledigt --> Geloescht : löschen
    Geloescht --> [*]

    note right of Offen
        Zuweisung an andere Person (owner ändert sich):
        Person wird ggf. Projekt-Bearbeiter,
        bekommt Nachricht "zuweisung".
        Selbstübergang, Zustand bleibt.
    end note
```

## 5.2 Termin einer Aufgabe (Region 2)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> TerminGueltig

    TerminGueltig --> TerminGueltig : früher legen [immer erlaubt]
    TerminGueltig --> TerminGueltig : später legen [Tage ≤ Toleranz UND vor Meilenstein-Ende] / speichern
    TerminGueltig --> TerminGueltig : später legen [Projektleitung]
    TerminGueltig --> AntragOffen : später legen [Tage > Toleranz ODER nach Meilenstein] / ablehnen, Antrag stellen

    AntragOffen --> Genehmigt : Projektleitung genehmigt
    AntragOffen --> TerminGueltig : Projektleitung lehnt ab / alter Termin bleibt
    Genehmigt --> TerminGueltig : neuen Termin speichern [Datum = genehmigtes Datum]
```

Die Wächterbedingungen in eckigen Klammern sind genau die Prüfungen in `regeln.pruefen` für den Typ `task`. Abgesichert sind sie durch `test_regeln.py::test_toleranz_und_meilenstein` und `test_antrag_nur_leitung_entscheidet`.
