# 3 · Sequenzdiagramme

Beide Abläufe sind aus Unittests abgeleitet. Jede Nachricht im Diagramm entspricht einem Aufruf im Code. Die Prüfungen am Ende (Hendrik sieht die Aufgabe, hat genau eine Nachricht) sind die `assert`-Zeilen der Tests.

## 3.1 Aufgabe an Kollegen zuweisen

**Quelle:** `server/tests/test_zuweisung.py::test_zuweisung_an_kollegen_ausserhalb_des_projekts`
**Ausgangslage im Test (Fixture `team`):** Manuel (Firmen-Admin) und Hendrik gehören zur Firma „Zuweisung GmbH“. Manuel legt das Projekt „Was geht ab“ (Code `WG`) an. Hendrik ist kein Projektmitglied.

```mermaid
sequenceDiagram
    autonumber
    actor M as Manuel (Browser)
    participant API as main.sync_push
    participant S as store.push
    participant R as regeln.pruefen
    participant G as git.kennung_vergeben
    participant Z as store._zuweisung_und_erwaehnung
    participant DB as PostgreSQL
    participant B as benachrichtigung
    actor H as Hendrik (Browser)

    M->>API: POST /api/v1/sync {task TZW1, projekt PZW, owner "H. Hansen", due 2026-12-04}
    API->>S: push(user=Manuel, changes)
    S->>DB: SELECT objekte WHERE typ='task' AND id='TZW1'
    DB-->>S: (kein Eintrag)
    S->>S: Manuel Mitglied von PZW? ja (Owner)
    S->>R: pruefen(task, neu, alt=None)
    R-->>S: None (kein Einwand, neue Aufgabe)
    S->>G: kennung_vergeben(PZW, TZW1)
    G-->>S: daten + kid "WG-101"
    S->>DB: INSERT objekte (version = nextval)
    S->>DB: INSERT verlauf (aktion 'neu')
    S->>Z: (task, owner "H. Hansen", alt=None)
    Z->>Z: _person(): Hendrik im Kreis von Manuel? ja (gleiche Firma)
    Z->>DB: Hendrik in projekt_mitglied? nein
    Z->>DB: Rolle von Manuel? Owner ⇒ darf aufnehmen
    Z->>DB: mitglied_dazu(PZW, Hendrik, 'Bearbeiter') + pmem ergänzen
    Z->>DB: INSERT objekte (msg 'zuweisung', empfaenger = Hendrik)
    Z-->>S: neu_msg += Nachricht
    S->>B: neue_nachrichten(neu_msg)
    B-->>S: Mail an Hendrik (oder Warteschlange in der Ruhezeit)
    S-->>API: {n: 1, abgelehnt: 0}
    API-->>M: 200 OK

    H->>API: GET /api/v1/sync?seit=0
    API->>S: pull(Hendrik)
    S->>DB: SELECT … WHERE sichtbar (Projektmitglied ODER Empfänger)
    DB-->>S: task TZW1, msg zuweisung
    S-->>H: Objekte
    Note over H: assert ('task','TZW1') in sicht(h)<br/>assert len(nachrichten(h,'zuweisung')) == 1
```

**Alternative (Test `test_fremde_person_bekommt_nichts`):** Ist die Person nicht im Kreis (weder Firma noch gemeinsames Projekt), liefert `_person()` nichts. Dann wird niemand aufgenommen und keine Nachricht erzeugt.

**Wiederholung (zweiter Teil desselben Tests):** Speichert Manuel die Aufgabe erneut mit derselben Person, gilt `owner == alt.owner`. Es entsteht keine zweite Nachricht.

## 3.2 Termin verschieben über die Toleranz hinaus

**Quelle:** `server/tests/test_regeln.py::test_toleranz_und_meilenstein`. Bearbeiterin B verschiebt die Aufgabe TREG. Toleranz: 3 Tage (`STANDARD_TOLERANZ`), Meilenstein-Ende: 20.12.2026.

Im Test: +2 Tage ist frei, +5 Tage abgelehnt („Freigabe“), 14.12. → 22.12. abgelehnt („Meilenstein“), früher geht immer. Das Diagramm zeigt den Meilenstein-Fall.

```mermaid
sequenceDiagram
    autonumber
    actor MA as Mitarbeiter
    participant S as store.push
    participant R as regeln.pruefen
    participant P as regeln.Projekt
    participant DB as PostgreSQL

    MA->>S: task TREG due 14.12. → 22.12.
    S->>R: pruefen(task, neu, alt)
    R->>P: Projekt(cur, pk, user)
    R->>P: leitung?
    P->>DB: Rolle in projekt_mitglied
    DB-->>P: Bearbeiter
    P-->>R: false
    R->>DB: st_dueReq genehmigt für 20.12.?
    DB-->>R: nein
    R->>P: meilenstein_ende(ms)
    P-->>R: 20.12.
    R-->>S: "… läge nach dem Meilenstein (20.12.) …"
    S->>S: ablehnen(grund, alter Stand, alte Version)
    S-->>MA: {abgelehnt: 1, gruende: [...], zurueck: [alter Stand]}
    Note over MA: assert abgelehnt == 1 und 'Meilenstein' in gruende[0]<br/>Browser setzt den Termin auf 14.12. zurück und zeigt den Grund
```
