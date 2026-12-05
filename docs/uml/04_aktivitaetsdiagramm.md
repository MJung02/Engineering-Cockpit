# 4 · Aktivitätsdiagramm

## 4.1 Änderung speichern (Server, `store.push`)

Jede Änderung aus dem Browser (Aufgabe, Kommentar, Projekt …) durchläuft diesen Ablauf. Die Schleife läuft je Änderung in einer gemeinsamen Datenbank-Transaktion. Die Swimlanes sind Browser, Server (`store`) und Benachrichtigung. Die doppelt umrandete Aktion ist ein Aufruf der Geschäftsregeln (`regeln.pruefen`, siehe Sequenzdiagramm 3.2).

```mermaid
flowchart TD
    START((●)) --> A1

    subgraph BR["Browser"]
        A1["Änderung erfassen<br/>(z. B. Aufgabe zuweisen)"] --> A2["POST /api/v1/sync<br/>mit Änderungsliste und Ausgangsstand"]
        Z2["Grund anzeigen,<br/>alten Stand zurücksetzen"]
        Z3["Gespeicherten Stand übernehmen"]
    end

    subgraph SV["Server · store.push"]
        A2 --> L{"weitere<br/>Änderung?"}
        L -- nein --> N1["neue Nachrichten<br/>versenden"]
        L -- ja --> B1{"Typ und Kennung<br/>gültig?"}
        B1 -- nein --> REJ["ablehnen(grund)"]
        B1 -- ja --> B2["bestehenden Eintrag laden<br/>(eigener Bereich, sonst Projekt)"]
        B2 --> B3{"privat und nicht<br/>Besitzer?"}
        B3 -- ja --> REJ
        B3 -- nein --> B4{"Projektmitglied?"}
        B4 -- nein --> REJ
        B4 -- ja --> B5{"jemand hat zwischendurch<br/>geändert?"}
        B5 -- ja --> B6["feldweise zusammenführen<br/>(Drei-Wege-Abgleich)"]
        B5 -- nein --> R1[["regeln.pruefen:<br/>Rolle, Leitung, Toleranz,<br/>Meilenstein prüfen"]]
        B6 --> R1
        R1 --> OK{"Einwand?"}
        OK -- ja --> REJ
        OK -- nein --> K1{"Aufgabe in<br/>einem Projekt?"}
        K1 -- ja --> K2["Kennung vergeben<br/>(WG-101)"]
        K1 -- nein --> W1
        K2 --> W1["speichern: neue Version<br/>+ Verlauf-Eintrag"]
        W1 --> Z1{"Aufgabe, Kommentar<br/>oder erledigt?"}
        Z1 -- nein --> L
        Z1 -- ja --> ZW["Zuweisung / @-Erwähnung /<br/>Kommentar / Erledigt auswerten"]
        ZW --> L
        REJ --> L
    end

    subgraph NB["Benachrichtigung"]
        N1 --> N0{"Mail eingerichtet und<br/>Person will Mails?"}
        N0 -- nein --> ANT
        N0 -- ja --> N2{"Ruhezeit?<br/>(18–7 Uhr, Wochenende)"}
        N2 -- ja --> N3["in Warteschlange<br/>(gesammelte Mail später)"]
        N2 -- nein --> N4["Mail sofort senden"]
    end

    N3 --> ANT
    N4 --> ANT
    ANT{"abgelehnte<br/>Änderungen?"} -- ja --> Z2
    ANT -- nein --> Z3
    Z2 --> ENDE((◉))
    Z3 --> ENDE
```

## 4.2 Teilaktivität „Zuweisung auswerten“ (`_zuweisung_und_erwaehnung`)

```mermaid
flowchart TD
    S((●)) --> C1{"owner geändert und<br/>nicht ich selbst?"}
    C1 -- nein --> E((◉))
    C1 -- ja --> C2["Person suchen: Kürzel, Name,<br/>E-Mail oder „Nachname, Vorname“<br/>im Kreis (Firma + gemeinsame Projekte)"]
    C2 --> C3{"gefunden?"}
    C3 -- nein --> E
    C3 -- ja --> C4{"schon Projektmitglied?"}
    C4 -- ja --> C7
    C4 -- nein --> C5{"bin ich Owner<br/>oder Bearbeiter?"}
    C5 -- nein --> C7
    C5 -- ja --> C6["als Bearbeiter aufnehmen<br/>+ Mitgliederliste ergänzen"]
    C6 --> C7["Nachricht „zuweisung“<br/>an die Person"]
    C7 --> E
```
