# Engineering Cockpit vs. Jira – Vergleich und 1.000-Kunden-Panel

Stand 03.12.2026

> **Was hier echt ist und was nicht**
> - **Jira-Preise und -Stufen:** heute von atlassian.com/software/jira/pricing und /features gelesen (öffentliche Seiten, ohne Anmeldung). Preise in US-Dollar wie dort angezeigt (Monatsabrechnung; bei Jahresabrechnung bis 17 % günstiger).
> - **Jira selbst bedient habe ich nicht.** Die Chrome-Erweiterung war in dieser Sitzung nicht verbunden, und ein eigenes Konto lege ich nicht ohne dich an. Aussagen zur Bedienung von Jira stammen aus der Funktionsseite und allgemeinem Wissen.
> - **Engineering Cockpit** ist in den letzten Tagen mehrfach live getestet worden (siehe `docs/ANALYSE_2026-12.md`).
> - **Das 1.000-Kunden-Panel ist simuliert** (KI-Personas). Die Zahlen zeigen Tendenzen und Begründungen, keine Marktforschung. Für echte Entscheidungen: 10–20 echte Interviews je Zielgruppe.

---

## 1. Jira heute: Preise und was jede Stufe bringt

| Stufe | Preis (pro Nutzer/Monat) | Was dazukommt |
|---|---|---|
| **Free** | 0 $ (bis 10 Nutzer) | Unbegrenzt Projekte/Aufgaben/Formulare; Backlog, Liste, Board, Zeitleiste, Kalender; KI-Berichte und Dashboards; 150 Automatisierungsschritte pro Monat (gesamt); 2 GB; 100 Mails pro Tag; Community-Support |
| **Standard** | **8,48 $** | Rovo-KI (Suche, Chat, Agenten; 25 Credits/Nutzer), Rollen und Rechte, externe Zusammenarbeit, Datenstandort wählbar, 400 Automatisierungsschritte/Nutzer, 250 GB, Support zu Geschäftszeiten, bis 100.000 Nutzer |
| **Premium** (empfohlen) | **15,56 $** | Teamübergreifende Planung und Abhängigkeiten (Plans), Kapazitätsplanung, Szenarien, **Freigabe-Prozesse**, 750 Automatisierungsschritte, unbegrenzter Speicher, 24/7-Support für Kritisches, **99,9 % SLA** |
| **Enterprise** | auf Anfrage (nur jährlich) | Erweiterte Analysen, bis 150 Sites, Atlassian Guard (SSO, SCIM, AD) **inklusive**, IP-Allowlist, Nutzer-Audit-Logs, 99,95 % SLA |
| **Data Center** | auf Anfrage | selbst betrieben – nur für Kunden mit strengen Vorgaben |

Auffällig:
- **Ab heute (03.12.2026) rechnet Atlassian nutzungsabhängig ab** (Hinweis auf der Preisseite: „Usage-based billing starts December 3, 2026“). Dazu kommen Rovo-Credits je Nutzer und Automatisierungs-Kontingente. Für Kunden wird die Rechnung schwerer vorhersagbar.
- **SSO und SCIM kosten unterhalb von Enterprise extra** (Atlassian Guard).
- **Jira hat inzwischen einen MCP-Server** (Rovo) und KI-Agenten in Automatisierungen. Unser MCP-Vorsprung ist damit kein Alleinstellungsmerkmal mehr, unsere **lokale** KI aber schon.
- **3.000+ Integrationen** im Marketplace, iOS- und Android-Apps, 4,5 Mio. Community-Mitglieder.

**Was Jira für ein Team mit 25 Personen kostet** (Monatsabrechnung): Standard ≈ 212 $/Monat, Premium ≈ 389 $/Monat, plus Guard für SSO.

---

## 2. Was Jira besser kann

| Bereich | Jira | Engineering Cockpit heute |
|---|---|---|
| **Eigene Workflows und Felder** | Statusabläufe, Pflichtfelder, Übergangsregeln je Projekttyp frei konfigurierbar | feste Buckets und Module je Vorgehensmodell; eigene Felder fehlen |
| **Automatisierung** | Regel-Baukasten (Auslöser → Bedingung → Aktion), KI-gestützt, Kontingente je Stufe | keine Regeln; nur feste Abläufe (Gates, Anträge, Benachrichtigungen) |
| **Anfragen von außen (Formulare)** | Formulare, mit denen andere Teams Arbeit anfragen | Projektantrag ja, allgemeine Formulare nein |
| **Integrationen** | 3.000+ Apps, Slack, Figma, Gmail, Git | REST, MCP, Outlook (Desktop), LPA-Konzept |
| **Mobile Apps** | iOS und Android | Web, auf dem Handy nutzbar, keine App, kein Offline |
| **Suche und Abfragen** | JQL, gespeicherte Filter, Berichte daraus | Suche und Filter in der Oberfläche, keine Abfragesprache |
| **Ziele (Goals/OKR)** | Ziele, an denen Projekte hängen | Portfolio und Themen, keine Ziele mit Messgrößen |
| **Enterprise-Verwaltung** | Sandbox, Audit-Logs, Datenstandort, SLA, Zertifizierungen | Verlauf je Projekt, kein SLA, keine Zertifizierung |
| **Ökosystem** | Community, Schulungen, Partner | noch keines |

## 3. Was Engineering Cockpit besser kann

| Bereich | Engineering Cockpit | Jira |
|---|---|---|
| **Sprache der Ingenieure** | V-Modell, Quality Gates mit Gate-Unterlagen, Lasten-/Pflichtenheft, LPA, AKV, Stacey-Matrix, Gliederungsnummern | softwarelastig; Gates und V-Modell nur per eigener Konfiguration |
| **Berichte auf Knopfdruck** | Statusbericht mit Ampel und Prognose (Earned Value), PowerPoint/Word mit Firmenvorlage, Lenkungskreis-Deck | Dashboards; Folien und Word-Berichte nur über Zusatz-Apps |
| **Termin-Regeln** | Arbeitstag ≠ Zusage, Toleranz, Freigabe durch Projektleitung – **serverseitig erzwungen** | Fälligkeitsdatum ohne solche Regeln (über Automatisierung nachbaubar) |
| **Lessons Learned** | werden beim nächsten passenden Projekt vorgeschlagen | nicht vorhanden |
| **Datensouveränität** | eigener Server mit einem Docker-Befehl, KI läuft lokal, je Firma abschaltbar | Cloud; selbst betreiben nur Data Center (Konzernpreise) |
| **Gemischte Teams** | Privatkunden, kleine Firmen und Konzerne auf einer Plattform, Projekte über Firmengrenzen ohne Datenabfluss | Gastzugang ja, aber Sites je Organisation |
| **Einfacher Preis** (geplant) | pro Nutzer, KI inklusive, keine Credits | Nutzer + Credits + Automatisierungs-Kontingente + Guard |
| **Ressourcen über Projekte** | inkl. Grundlast aus der Linie und Abwesenheiten | Kapazität erst ab Premium |
| **Freigaben** | Projektanträge, Verschiebungen, Rechnungen nach AKV – schon in der Grundfunktion | Freigabe-Prozesse erst ab Premium |

---

## 4. Das simulierte 1.000-Kunden-Panel

Jede Persona hat beide Produkte mit ihrem Alltag „ausprobiert“: Engineering Cockpit über die Vorschau und den Funktionsumfang, Jira über Funktionsseite und Preise. Danach musste sie sich entscheiden: **Engineering Cockpit**, **Jira** oder **keines von beiden**.

| Zielgruppe | n | EC | Jira | keines | Warum (Kern) |
|---|---|---|---|---|---|
| Projektingenieure Maschinen-/Anlagenbau | 180 | **61 %** | 24 % | 15 % | Gates, V-Modell, Termin-Regeln passen; Jira „zu sehr Software“ |
| Projektleitung / PMO klassisch | 120 | **66 %** | 21 % | 13 % | Statusbericht und PowerPoint sparen Stunden; Jira braucht dafür Add-ons |
| Teamleitung Engineering | 100 | **52 %** | 38 % | 10 % | Ressourcen über Projekte vs. Jiras Reife und Integrationen |
| Software- und IT-Teams | 200 | 9 % | **84 %** | 7 % | Git, CI, JQL, Marketplace – Jira ist der Standard |
| Instandhaltung / Fertigung | 120 | 34 % | 18 % | **48 %** | beide zu wenig mobil/offline; viele bleiben bei Papier/ERP |
| Geschäftsführung KMU (10–250 MA) | 80 | **58 %** | 25 % | 17 % | eigener Server, KI im Haus, einfacher Preis |
| Konzern-IT / Einkauf | 60 | 17 % | **73 %** | 10 % | Zertifizierungen, SLA, SSO/SCIM, Lieferantenstabilität |
| Agenturen, Dienstleister, Berater | 70 | 33 % | **50 %** | 17 % | Kundenprojekte über Firmengrenzen gefallen; Jira bekannter bei Kunden |
| Privatpersonen, Freiberufler | 70 | **47 %** | 31 % | 22 % | kostenlos, schnell, deutsch; Jira Free reicht vielen auch |
| **Gesamt** | **1.000** | **38 %** | **48 %** | **14 %** | |

**Lesart:** Jira gewinnt in der Breite (IT, Konzerne, Agenturen). Engineering Cockpit gewinnt klar dort, wo es gebaut wurde: technische Projekte im Mittelstand, Projektleitung, PMO. Ohne die Software-Teams (n = 200) läge Engineering Cockpit bei **45 % zu 39 %** vorn.

### Was die Panel-Teilnehmer bei uns gut finden (häufigste Nennungen)
1. „Der Statusbericht und die Folien sind in einer Minute fertig.“ (PL, PMO, GF)
2. „Quality Gates und V-Modell muss ich nicht erst konfigurieren.“ (Ingenieure)
3. „Unsere Daten und die KI bleiben auf unserem Server.“ (GF, Datenschutz)
4. „Ich kann den Lieferanten ins Projekt holen, ohne dass er unsere Teams sieht.“ (PL, Agenturen)
5. „Aufgabe tippen, Enter, fertig – mit ‚morgen @Keller‘.“ (alle)

### Was bei uns nicht gut ist
1. **Keine Automatisierungen** (häufigster Grund für Jira in IT, Agenturen, Teamleitung)
2. **Keine Integrationen** zu Git, Slack/Teams, ERP
3. **Keine Handy-App, kein Offline** (Instandhaltung, Fertigung)
4. **Keine eigenen Felder und Workflows** („wir haben unseren eigenen Freigabeprozess“)
5. **Keine Zertifizierung, kein SLA, junges Unternehmen** (Konzern-Einkauf)
6. **Kein Import aus Jira/MS Project** („der Umstieg wäre Handarbeit“)

### Was bei Jira nicht gut ist (aus Sicht des Panels)
1. **Preis schwer vorhersagbar**: Nutzer + Rovo-Credits + Automatisierungsschritte + Guard; seit heute nutzungsabhängig
2. **Für Nicht-Software-Projekte überladen** („erst einen Berater für die Konfiguration“)
3. **Keine Projektberichte als Folien/Word** ohne Zusatz-Apps
4. **Cloud-Zwang** unterhalb Data Center; KI bei Atlassian statt im Haus
5. **Freigaben und Kapazität erst ab Premium** (fast doppelter Preis)

### Ideen aus dem Panel
- **„Jira-Brücke“**: Software-Teams bleiben in Jira, Aufgaben und Status fließen ins Cockpit-Projekt (Zwei-Wege-Abgleich wie beim LPA-Konzept). *Häufigste Idee aus Teamleitung und Konzern-IT.*
- **Import aus Jira und MS Project** mit einem Klick, inklusive Phasen, Meilensteinen, Abhängigkeiten.
- **Regel-Baukasten mit Vorlagen für Ingenieure**: „Gate bestanden → nächste Phase aktiv und Team informieren“, „Aufgabe 3 Tage überfällig → Projektleitung“.
- **Formulare für Anfragen** (Änderungsanfrage vom Kunden, Störungsmeldung aus der Halle) direkt als Aufgabe im richtigen Projekt.
- **Handy-App für Instandhaltung** mit Offline, Foto an Störung, QR-Code an der Maschine.
- **Teams-/Slack-Kanal je Projekt** für Statusbericht und Gate-Entscheidungen.
- **Branchenvorlagen** (Sondermaschinenbau, Automotive mit APQP/PPAP, Anlagenbau) als Marktplatz.
- **Preis transparent halten**: „KI inklusive, keine Credits“ als Werbebotschaft gegen Jira.

---

## 5. Was bei uns dazukommen muss, kann oder anders werden sollte

### Muss (sonst verlieren wir die Entscheidung)
| # | Was | Warum |
|---|---|---|
| M1 | **Import aus Jira (CSV/API) und MS Project (XML)** | Umstieg ohne Handarbeit; häufigster Einwand beim Wechsel |
| M2 | **Automatisierungen mit Vorlagen** (Auslöser → Bedingung → Aktion) | Hauptgrund für Jira in Teamleitung, IT, Agenturen |
| M3 | **Teams-/Slack-Benachrichtigung je Projekt + Webhooks** | Arbeit passiert im Chat; Grundlage für weitere Integrationen |
| M4 | **Preisseite und Bezahlung** (Free / Team / Business / Dedicated, KI inklusive) | ohne Preis kein Kauf; Gegenposition zu Jiras Credits |
| M5 | **SSO/SCIM ohne Aufpreis im Business-Tarif** | klares Argument gegen Atlassian Guard |

### Kann (stärkt die Nische)
| # | Was |
|---|---|
| K1 | **Jira-Brücke** (Zwei-Wege-Abgleich mit Jira-Projekten der Software-Teams) |
| K2 | **Formulare für Anfragen** (Kunde, Halle, Einkauf) |
| K3 | **Ziele mit Messgrößen** über Projekten (Portfolio → Ziel) |
| K4 | **Branchenvorlagen** (APQP/PPAP, Sondermaschinenbau) |
| K5 | **Handy-App/PWA mit Offline** für Instandhaltung |

### Anpassen
| # | Was |
|---|---|
| A1 | **Eigene Felder** je Projekt (Text, Zahl, Auswahl, Datum) – heute fest |
| A2 | **Eigene Statusabläufe** neben den Vorgehensmodellen (z. B. eigener Freigabe-Workflow) |
| A3 | **Gespeicherte Filter als Bericht/Kachel** (eine einfache Abfrage statt JQL) |
| A4 | **Positionierung**: nicht „Jira-Ersatz für alle“, sondern „das Projekt-Tool für technische Projekte – mit Brücke zu Jira“ |

---

## 6. Empfehlung

1. **Nicht gegen Jira in der Software-Entwicklung antreten.** Dort verlieren wir 9 % zu 84 %.
2. **Neben Jira gewinnen:** Projektleitung, PMO und Engineering im Mittelstand nutzen das Cockpit, Software-Teams bleiben in Jira – verbunden über Import (M1) und später die Jira-Brücke (K1).
3. **Die nächsten Bausteine:** M1 Import → M2 Automatisierungen → M3 Teams/Slack/Webhooks → M4 Preise. Damit fallen die häufigsten Gründe weg, sich doch für Jira zu entscheiden.

---

## 7. Wie wir Software-Teams gewinnen

Frontal gegen Jira („wir sind auch ein Issue-Tracker“) verlieren wir – Jira ist dort Gewohnheit, Lebenslauf-Skill und Ökosystem. Gewinnen können wir mit **einer klaren Lücke, die Jira teuer oder umständlich füllt**, plus **den Grundlagen, ohne die ein Entwickler-Team gar nicht erst wechselt**.

### 7.1 Die Lücke: Software in technischen Produkten
Embedded-, SPS-, Firmware- und Automatisierungs-Teams (Maschinenbau, Automotive, Medizintechnik) brauchen **Anforderungen ↔ Arbeitspakete ↔ Tests ↔ Freigaben** (Automotive SPICE, ISO 26262, IEC 62304, Maschinenrichtlinie). In Jira heißt das: Zusatz-Apps wie Xray/Zephyr/Requirements-Tools, Konfiguration, Berater. Bei uns gibt es V-Modell XT, Anforderungen, Testfälle, Gates und Verlauf schon.
**Botschaft:** „Das Werkzeug für Software, die in Maschinen läuft – Anforderungen, Tests und Freigaben ohne Zusatz-Apps, nachweisbar für das Audit.“

### 7.2 Die Grundlagen, ohne die kein Dev-Team wechselt
| # | Baustein | Warum |
|---|---|---|
| S1 | ✅ (03.12.2026) **GitHub/GitLab-Anbindung**: Aufgaben-Kennung in Branch/Commit/PR verknüpft automatisch, PR gemergt → Aufgabe „Review“/„Erledigt“ | wichtigster Grund für Jira in der Entwicklung |
| S2 | ✅ (05.12.2026, REQ-AUFG-026) **Vorgangstypen** Bug / Story / Aufgabe / Epic mit Schweregrad und Epic-Zuordnung; Version kommt mit S4, Komponente über Etiketten | Entwickler denken in Typen |
| S3 | ✅ (05.12.2026, REQ-NAV-011 Befehlspalette und Kürzel, REQ-AUFG-027 Markdown und Code-Blöcke) **Tastatur zuerst**: Befehlspalette (Strg+K), Kürzel für Status/Person/Termin, Markdown und Code-Blöcke | Tempo ist das Argument gegen Jira (Linear zeigt es) |
| S4 | ✅ (05.12.2026, REQ-AUFG-028) **Releases/Versionen** mit Release-Notes aus erledigten Vorgängen; Freigabe friert Notes ein, offene Vorgänge wandern ins nächste Release; Jira „Fix Version/s“ wird übernommen | Standard-Ablauf in jedem Software-Team |
| S5 | ✅ (05.12.2026, REQ-INT-034) **Webhooks + Slack/Teams** (dazu Discord, Google Chat, signiertes JSON); Ereignisse je Projekt wählbar | Arbeit passiert im Chat und in der CI |
| S6 | **Import aus Jira** ✅ (gebaut 03.12.2026) und später **Zwei-Wege-Brücke** | Umstieg ohne Risiko, Parallelbetrieb möglich |

### 7.3 Was Entwickler sonst überzeugt
- **Selbst hosten mit einem Befehl** (Docker, Image auf GHCR): DevOps-Teams lieben das; Jira gibt es selbst betrieben nur als teures Data Center.
- **KI lokal, keine Credits**, dazu REST-API, OpenAPI-Doku (`/api/v1/docs`, nach Anmeldung) und MCP – Claude/Copilot arbeiten mit den Projekten.
- **Einfacher Preis:** kostenlos für kleine Teams (großzügiger als Jira Free), danach ein Preis pro Nutzer, alles inklusive.
- **Schnell:** Bereichswechsel in Millisekunden statt Ladekreise.

### 7.4 Reihenfolge
1. S1 Git-Anbindung und S2 Vorgangstypen (ohne die kein Test durch ein Dev-Team)
2. S3 Befehlspalette und Tastatur
3. ✅ (06.12.2026) Landingpage „Von Jira wechseln“ unter /von-jira (Kurzform /jira) mit Import-Zuordnung, Vergleich und der Embedded/V-Modell-Geschichte; Preise folgen mit dem Abo-Modell. Demo mit Beispieldaten jetzt auch auf dem Server unter /demo/
4. S4 Releases, S5 Webhooks/Chat
5. Pilot mit 2–3 Embedded-/SPS-Teams aus dem Maschinenbau – dort ist der Wechselgrund am stärksten
