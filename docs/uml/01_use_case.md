# 1 · Use-Case-Diagramm

**Systemgrenze:** Engineering Cockpit (Web-App, Desktop-App, Server)
**Bezug:** US-001 bis US-004 (Projekt anlegen, aus Vorlage), REQ-KOMM-001/002/005 (Kommentare, @-Erwähnung, Benachrichtigung), REQ-RECHT-002/005 (Projektrollen, serverseitige Prüfung), REQ-KERN-008 (Kennung)

Die Datei [01_use_case.puml](01_use_case.puml) enthält dasselbe Diagramm in **UML-Notation (PlantUML)**: Strichmännchen, Ellipsen, «include»/«extend». Die Mermaid-Fassung unten zeigt GitHub direkt an.

```mermaid
flowchart LR
    PL(["👤 Projektleiter"])
    MA(["👤 Mitarbeiter"])
    PV(["👤 Privatnutzer"])
    HA(["👤 Haupt-Admin"])
    GIT(["⚙ Git-Dienst<br/>(GitHub/GitLab)"])
    MAIL(["⚙ Mail-Server"])

    subgraph SYS["Engineering Cockpit"]
        direction TB
        UC1(("Registrieren<br/>(mit Zustimmung<br/>Datenschutz)"))
        UC2(("Projekt anlegen"))
        UC3(("Projekt aus<br/>Vorlage anlegen"))
        UC4(("Projekt aus Jira /<br/>MS Project importieren"))
        UC5(("Aufgabe anlegen"))
        UC6(("Aufgabe zuweisen"))
        UC7(("Kommentieren"))
        UC8(("Person mit @<br/>erwähnen"))
        UC9(("Aufgabe erledigen"))
        UC10(("Benachrichtigung<br/>erhalten"))
        UC11(("Berechtigung prüfen"))
        UC12(("Kennung vergeben<br/>(z. B. WG-101)"))
        UC13(("Termin verschieben"))
        UC14(("Verschiebung<br/>freigeben"))
        UC15(("Firmenbereich<br/>anlegen"))
        UC16(("Commit mit Aufgabe<br/>verknüpfen"))
    end

    PL --- UC2 & UC6 & UC14
    MA --- UC5 & UC7 & UC9 & UC10 & UC13
    PV --- UC1 & UC2
    HA --- UC15
    GIT --- UC16
    UC10 --- MAIL

    UC3 -. "«extend»" .-> UC2
    UC4 -. "«extend»" .-> UC2
    UC5 -. "«include»" .-> UC11
    UC5 -. "«include»" .-> UC12
    UC6 -. "«include»" .-> UC10
    UC8 -. "«extend»" .-> UC7
    UC8 -. "«include»" .-> UC10
    UC9 -. "«include»" .-> UC10
    UC13 -. "«include»" .-> UC11
    UC14 -. "«extend»" .-> UC13

    classDef actor fill:#fff,stroke:#333,stroke-width:1px
    classDef uc fill:#E8F1FB,stroke:#0F6CBD
    class PL,MA,PV,HA,GIT,MAIL actor
    class UC1,UC2,UC3,UC4,UC5,UC6,UC7,UC8,UC9,UC10,UC11,UC12,UC13,UC14,UC15,UC16 uc
```

Der Projektleiter erbt alle Use Cases des Mitarbeiters (Generalisierung, im PlantUML-Diagramm als Pfeil `PL --|> MA`).

## Akteure

| Akteur | Art | Beschreibung |
|---|---|---|
| Projektleiter | primär | Rolle „Owner“ im Projekt; plant, weist zu, entscheidet über Verschiebungen |
| Mitarbeiter | primär | Rolle „Bearbeiter“; bearbeitet, kommentiert, erledigt Aufgaben |
| Privatnutzer | primär | Konto ohne Firma; keine Teams und keine Freigabewege |
| Haupt-Admin | primär | Betreiber der Plattform; legt Firmenbereiche an |
| Git-Dienst | sekundär (System) | meldet Commits und Pull-/Merge-Requests per Webhook |
| Mail-Server | sekundär (System) | stellt Benachrichtigungen per E-Mail zu |

## Zentrale Use Cases

| Use Case | Vorbedingung | Hauptszenario | Nachbedingung |
|---|---|---|---|
| Aufgabe zuweisen | Person ist Owner oder Bearbeiter im Projekt | 1. „Wer erledigt es?“ → Kollege wählen · 2. Server prüft Berechtigung · 3. Ist der Kollege kein Projektmitglied, nimmt ihn der Server als Bearbeiter auf · 4. Server erzeugt Nachricht `zuweisung` | Kollege sieht die Aufgabe und hat eine Nachricht (Glocke, ggf. Mail) |
| Person mit @ erwähnen | Kommentar wird geschrieben | 1. „@“ tippen → Vorschlagsliste „Nachname, Vorname“ · 2. Auswahl · 3. Senden · 4. Server erkennt die Erwähnung | Erwähnte Person erhält `erwaehnung` (nicht zusätzlich `kommentar`) |
| Termin verschieben | Aufgabe gehört zu einem Projekt | 1. Neues Fälligkeitsdatum · 2. Server prüft Toleranz und Meilenstein | innerhalb der Toleranz gespeichert, sonst abgelehnt mit Grund → Antrag an die Projektleitung |
