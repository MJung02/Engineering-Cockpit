# 6 · SysML-Diagramme

SysML erweitert UML um Diagramme für das Gesamtsystem. Hier sind es drei: Anforderungsdiagramm (req), Blockdefinitionsdiagramm (bdd) und parametrisches Diagramm (par). Die Anforderungs-IDs stammen aus [ANFORDERUNGEN.md](../ANFORDERUNGEN.md), die Prüfungen aus `server/tests/`.

## 6.1 Anforderungsdiagramm (req)

Ausschnitt: Zusammenarbeit an Aufgaben. «satisfy» zeigt, welcher Block eine Anforderung erfüllt, «verify», welcher Test sie nachweist, «deriveReqt», welche Anforderung aus einer anderen abgeleitet ist.

```mermaid
requirementDiagram

    requirement REQ_RECHT_005 {
        id: "REQ-RECHT-005"
        text: "Jede Abfrage wird serverseitig nach Firma und Berechtigung gefiltert"
        risk: high
        verifymethod: test
    }
    functionalRequirement REQ_RECHT_002 {
        id: "REQ-RECHT-002"
        text: "Projektrollen Owner, Bearbeiter, Mitwirkender je Projekt"
        risk: medium
        verifymethod: test
    }
    functionalRequirement REQ_KOMM_001 {
        id: "REQ-KOMM-001"
        text: "Kommentare an jedem Arbeitsobjekt mit at-Person"
        risk: medium
        verifymethod: test
    }
    functionalRequirement REQ_KOMM_002 {
        id: "REQ-KOMM-002"
        text: "Benachrichtigungscenter mit Link auf das Objekt"
        risk: medium
        verifymethod: test
    }
    functionalRequirement REQ_KOMM_003 {
        id: "REQ-KOMM-003"
        text: "Benachrichtigung zusaetzlich per Mail, sofort oder gesammelt"
        risk: low
        verifymethod: inspection
    }
    functionalRequirement REQ_ZUW {
        id: "REQ-AUFG-ZUW"
        text: "Zugewiesene Person sieht die Aufgabe und wird benachrichtigt"
        risk: high
        verifymethod: test
    }
    functionalRequirement REQ_KERN_008 {
        id: "REQ-KERN-008"
        text: "Projektweit eindeutige lesbare Kennung je Arbeitsobjekt"
        risk: medium
        verifymethod: test
    }
    designConstraint REQ_TOL {
        id: "REQ-PLAN-TOL"
        text: "Spaeterer Termin ohne Freigabe nur bis Toleranz und vor Meilenstein"
        risk: medium
        verifymethod: test
    }

    element store_push {
        type: "Block"
        docref: "server/store.py push"
    }
    element regeln_pruefen {
        type: "Block"
        docref: "server/regeln.py pruefen"
    }
    element git_kennung {
        type: "Block"
        docref: "server/git.py kennung_vergeben"
    }
    element benachrichtigung {
        type: "Block"
        docref: "server/benachrichtigung.py"
    }
    element test_zuweisung {
        type: "Testfall"
        docref: "server/tests/test_zuweisung.py"
    }
    element test_regeln {
        type: "Testfall"
        docref: "server/tests/test_regeln.py"
    }
    element test_git {
        type: "Testfall"
        docref: "server/tests/test_git.py"
    }

    REQ_ZUW - derives -> REQ_KOMM_002
    REQ_ZUW - derives -> REQ_RECHT_002
    REQ_KOMM_001 - derives -> REQ_KOMM_002
    REQ_TOL - derives -> REQ_RECHT_002
    store_push - satisfies -> REQ_RECHT_005
    store_push - satisfies -> REQ_ZUW
    store_push - satisfies -> REQ_KOMM_001
    regeln_pruefen - satisfies -> REQ_TOL
    git_kennung - satisfies -> REQ_KERN_008
    benachrichtigung - satisfies -> REQ_KOMM_003
    test_zuweisung - verifies -> REQ_ZUW
    test_zuweisung - verifies -> REQ_KOMM_001
    test_regeln - verifies -> REQ_TOL
    test_regeln - verifies -> REQ_RECHT_002
    test_git - verifies -> REQ_KERN_008
```

`REQ-AUFG-ZUW` und `REQ-PLAN-TOL` sind hier neu formuliert, weil die Anforderungsbeschreibung sie bisher nur in User Stories und Tests enthält. Bei der nächsten Überarbeitung von ANFORDERUNGEN.md sollten sie dort mit eigener ID aufgenommen werden.

## 6.2 Blockdefinitionsdiagramm (bdd)

Das System „Engineering Cockpit“ und seine Teile. Eine Raute (Komposition) bedeutet: Der Teil gehört fest zum Ganzen. Wertattribute (values) sind die einstellbaren Größen, Ports sind die Schnittstellen nach außen.

```mermaid
classDiagram
    direction TB

    class EngineeringCockpit {
        <<block>>
        values
        +Tarif: Free|Team|Business
        +Region: Frankfurt
    }
    class Oberflaeche {
        <<block>>
        values
        +Sprache: de|en
        ports
        +HTTPS 443
    }
    class WebApp {
        <<block>>
        +app.js, sync.js, boot.js
    }
    class DesktopApp {
        <<block Electron>>
        ports
        +Outlook COM
    }
    class Server {
        <<block FastAPI, Docker>>
        values
        +PORT
        +DATABASE_URL
        ports
        +REST /api/v1
        +Webhook /api/v1/git
    }
    class Synchronisation {
        <<block store>>
        +push()
        +pull()
    }
    class Geschaeftsregeln {
        <<block regeln>>
        values
        +Toleranz_Tage: 0..365 = 3
    }
    class Benachrichtigung {
        <<block>>
        values
        +Ruhezeit: 18-7 Uhr, Wochenende
    }
    class GitAnbindung {
        <<block git>>
    }
    class KIDienst {
        <<block llama.cpp>>
        ports
        +OpenAI-kompatibel
    }
    class Datenbank {
        <<block PostgreSQL / Neon>>
        values
        +seq_version
    }
    class ReverseProxy {
        <<block Caddy>>
        ports
        +HTTPS 443
    }
    class Mailserver {
        <<external>>
        ports
        +SMTP
    }
    class GitHubGitLab {
        <<external>>
    }

    EngineeringCockpit *-- Oberflaeche
    EngineeringCockpit *-- Server
    EngineeringCockpit *-- Datenbank
    EngineeringCockpit *-- "0..1" KIDienst
    EngineeringCockpit *-- "0..1" ReverseProxy
    Oberflaeche <|-- WebApp
    Oberflaeche <|-- DesktopApp
    Server *-- Synchronisation
    Server *-- Geschaeftsregeln
    Server *-- Benachrichtigung
    Server *-- GitAnbindung
    Synchronisation --> Geschaeftsregeln : prüft
    Synchronisation --> Datenbank : liest/schreibt
    Benachrichtigung --> Mailserver : SMTP
    GitAnbindung <-- GitHubGitLab : Webhook
    Oberflaeche --> ReverseProxy : HTTPS
    ReverseProxy --> Server : HTTP
```

Beim Hosting auf Render übernimmt Render die Rolle des Reverse-Proxys (HTTPS). Caddy wird nur beim eigenen Server mit `docker-compose.yml` genutzt.

## 6.3 Parametrisches Diagramm (par)

Constraint-Blöcke (abgerundet) enthalten die Gleichungen, die Rechtecke sind die Parameter mit ihrer Quelle. Alle Gleichungen stehen so im Code.

```mermaid
flowchart LR
    subgraph C1["«constraint» Terminverschiebung · regeln.pruefen"]
        direction TB
        EQ1(["Δ = neu − alt  (Tage)<br/>erlaubt = (Δ ≤ 0) ∨ Leitung ∨ Genehmigt<br/>∨ (Δ ≤ T ∧ neu ≤ M_Ende)"])
    end
    P_alt["alt : Datum<br/>(gespeicherter Termin)"] --> EQ1
    P_neu["neu : Datum<br/>(Eingabe)"] --> EQ1
    P_T["T : Tage = 3<br/>(st_dueTol, 0..365)"] --> EQ1
    P_M["M_Ende : Datum<br/>(Meilenstein im Projektplan)"] --> EQ1
    P_L["Leitung : bool<br/>(Rolle Owner oder pl)"] --> EQ1
    P_G["Genehmigt : bool<br/>(st_dueReq.st = genehmigt)"] --> EQ1
    EQ1 --> R_erl["erlaubt : bool<br/>→ speichern oder ablehnen"]

    subgraph C2["«constraint» Planbare Wochenstunden · Profil › Arbeitszeit"]
        direction TB
        EQ2(["h_plan = h_soll · n_Tage / 5 · a / 100"])
    end
    P_h["h_soll : h/Woche<br/>(frei, 1..60, 0,5er-Schritte)"] --> EQ2
    P_n["n_Tage : 0..5<br/>(Arbeitstage Mo–Fr)"] --> EQ2
    P_a["a : % = 50..100<br/>(planbarer Anteil, 5er-Schritte)"] --> EQ2
    EQ2 --> R_h["h_plan : h/Woche<br/>→ Kapazität, Mein Tag"]

    subgraph C3["«constraint» Aufwand · Aufgabendetail"]
        direction TB
        EQ3(["est = max(0,5 ; round(2 · x) / 2)"])
    end
    P_x["x : h<br/>(Eingabe)"] --> EQ3
    EQ3 --> R_e["est : h<br/>(30-Minuten-Raster)"]
    R_e --> EQ2b(["Auslastung = Σ est / h_plan"])
    R_h --> EQ2b
    EQ2b --> R_aus["Auslastung : %<br/>→ Ampel in der Teamplanung"]
```

**Beispielrechnung** zum Prüfen: h_soll = 40, n_Tage = 5, a = 80 % ⇒ h_plan = 40 · 5/5 · 0,8 = **32 h**. Eingabe x = 1,3 h ⇒ est = round(2,6)/2 = **1,5 h**. Terminverschiebung 14.12. → 16.12. (Δ = 2 ≤ 3, Meilenstein 20.12.) ⇒ **erlaubt**; 14.12. → 22.12. ⇒ **abgelehnt** (nach Meilenstein).
