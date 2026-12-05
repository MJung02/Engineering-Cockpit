# 2 · Klassendiagramm

Zwei Sichten: **(a) Fachmodell**, so wie es in der Datenbank steht (`server/db.py`), und **(b) Server-Komponenten**, also die Python-Module mit ihren wichtigsten Operationen. Die Module sind keine Klassen im Python-Sinn, sie werden hier als «module» dargestellt. Die einzige echte Klasse mit Verhalten ist `regeln.Projekt`.

## (a) Fachmodell

Alle Inhalte (Projekte, Aufgaben, Kommentare, Nachrichten …) liegen in **einer** Tabelle `objekte`, unterschieden über `typ`. Die Spezialisierungen zeigen die wichtigsten Typen mit den Feldern in `daten` (JSON).

```mermaid
classDiagram
    direction LR

    class Firma {
        +id: str
        +name: str
        +aktiv: bool
        +einstellungen: JSON
    }
    class Benutzer {
        +id: str
        +email: str
        +name: str
        +kuerzel: str
        +rolle: nutzer|admin|gast
        +firma_rolle: admin|mitglied
        +zustimmung_am: Zeitpunkt
    }
    class Objekt {
        <<abstract>>
        +typ: str
        +id: str
        +bereich: str
        +projekt: str
        +privat: bool
        +daten: JSON
        +version: int
        +geloescht: bool
    }
    class Projekt {
        +name: str
        +code: str
        +pl: Kuerzel
        +tree: Phase[]
    }
    class Aufgabe {
        +title: str
        +kid: str
        +owner: Kuerzel
        +co: Kuerzel[]
        +due: Datum
        +dueTime: Uhrzeit
        +est: Stunden
        +bucket: str
        +prio: str
        +ms: MeilensteinID
    }
    class Kommentar {
        +eintraege: Liste aus wer, wann, text
    }
    class Nachricht {
        +typ: zuweisung|erwaehnung|kommentar|erledigt|system
        +titel: str
        +text: str
        +ref: AufgabeID
        +at: Zeitpunkt
    }
    class Projektmitglied {
        +rolle: Owner|Bearbeiter|Mitwirkender
    }
    class Verlauf {
        +nr: int
        +aktion: neu|aendern|loeschen
        +zeit: Zeitpunkt
        +daten: JSON
    }
    class Einladung {
        +code: str
        +rolle: str
        +projekt_rolle: str
        +max_nutzung: int
        +ablauf: Zeitpunkt
    }
    class GitVerbindung {
        +anbieter: github|gitlab
        +geheimnis: str
        +repo: str
        +ereignisse: int
    }
    class Sitzung {
        +token_hash: str
        +ablauf: Zeitpunkt
    }

    Objekt <|-- Projekt
    Objekt <|-- Aufgabe
    Objekt <|-- Kommentar
    Objekt <|-- Nachricht

    Firma "0..1" o-- "*" Benutzer : gehört zu
    Benutzer "1" -- "*" Projektmitglied
    Projekt "1" *-- "1..*" Projektmitglied : mind. ein Owner
    Projekt "1" *-- "*" Aufgabe
    Aufgabe "1" *-- "0..1" Kommentar : st_comments
    Benutzer "1" --> "*" Objekt : ersteller
    Nachricht "*" --> "1" Benutzer : empfaenger
    Objekt "1" *-- "*" Verlauf : jede Änderung
    Projekt "1" *-- "*" GitVerbindung
    Einladung "*" --> "0..1" Projekt
    Einladung "*" --> "0..1" Firma
    Benutzer "1" *-- "*" Sitzung
```

**Invarianten** (vom Server erzwungen, durch Tests abgesichert):

- Der Schlüssel eines Objekts ist `(typ, id, bereich)`. `bereich` ist bei Projektdaten leer, sonst Firmen-ID oder `u:<Benutzer>`. So kollidieren gleiche Kennungen zweier Firmen nicht.
- `Aufgabe.kid` (z. B. `WG-101`) vergibt der Server. Sie ist eindeutig je Projekt und danach unveränderlich (`git.kennung_vergeben`, Test `test_git.py::test_kennungen_eindeutig_und_fest`).
- `Aufgabe.est` wird in 0,5-Stunden-Schritten gespeichert.
- Jede Änderung erzeugt eine neue globale `version` (Sequenz `seq_version`) und einen `Verlauf`-Eintrag (REQ-KERN-006).

## (b) Server-Komponenten

```mermaid
classDiagram
    direction TB

    class main {
        <<module FastAPI>>
        +sync_push(aenderungen)
        +sync_pull(seit)
        +registrieren(email, name, passwort, zustimmung)
        +firma_gruenden(name)
        +git_webhook(vid)
    }
    class store {
        <<module>>
        +push(user, changes) Ergebnis
        +pull(user, seit) Objekte
        +kreis(cur, uid) Menge
        +mitglied_dazu(cur, projekt, uid, rolle)
        +zusammenfuehren(basis, theirs, mine) dict
        -_zuweisung_und_erwaehnung(cur, user, typ, oid, pk, daten, alt, neu_msg)
        -_person(cur, uid, name) Benutzer
        -_nachricht(cur, von, an, typ, titel, text, ctx, ref, neu_msg)
    }
    class regeln {
        <<module>>
        +STANDARD_TOLERANZ = 3
        +pruefen(cur, user, typ, oid, pk, daten, alt, hat_alt) Grund
    }
    class RegelProjekt {
        <<regeln.Projekt>>
        +daten: dict
        +rolle: str
        +leitung: bool
        +toleranz() int
        +meilenstein_ende(node_id) Datum
    }
    class git {
        <<module>>
        +kennung_vergeben(cur, pk, oid, daten, alt) dict
        +webhook(vid, kopf, rumpf)
    }
    class benachrichtigung {
        <<module>>
        +neue_nachrichten(liste) int
        +warteschlange_senden(erzwingen)
        +ruhezeit() bool
    }
    class auth {
        <<module>>
        +create_user(email, name, pw, rolle, zustimmung)
        +ist_hauptadmin(u) bool
        +new_session(uid)
    }
    class db {
        <<module PostgreSQL>>
        +tx() Cursor
        +rows(cur) list
        +get_setting(schluessel, standard)
    }
    class mail {
        <<module SMTP>>
        +aktiv() bool
        +senden(an, betreff, text)
    }

    main ..> store : nutzt
    main ..> auth : nutzt
    store ..> regeln : prüft jede Änderung
    regeln ..> RegelProjekt : erzeugt
    store ..> git : Kennung
    store ..> benachrichtigung : neue Nachrichten
    benachrichtigung ..> mail
    store ..> db
    auth ..> db
```
