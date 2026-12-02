# Engineering Cockpit – Produkt-, Markt- und Code-Analyse (2. Fassung)

Stand 02.12.2026, nach der Umsetzungsrunde (Commits `9db37d3` bis `17cefb7`). Die 1. Fassung liegt in der Git-Historie dieser Datei.

> **Ehrlich vorweg**
> - **Simuliert** sind das 100-Nutzer-Panel, das Investoren-Panel und die CEO-Stimmen: KI-Personas auf Basis von Code, Doku und Live-Test. Sie ersetzen keine echten Interviews. Die CEO-Abschnitte geben öffentlich bekannte **Denkmuster** wieder, **keine Zitate**.
> - Wettbewerber-Angaben stammen aus allgemeinem Marktwissen, nicht aus einer tagesaktuellen Recherche.
> - **Live getestet** (echte App, Server und PostgreSQL lokal):
>   - Registrierung und alle sechs Hauptbereiche
>   - Projekt anlegen, Aufgaben per Enter, Abhaken
>   - Gleichzeitiges Bearbeiten (Abgleich mit Ausgangsstand)
>   - Profil › Meine Daten (Export, Konto löschen) und Profil › Firma (Firmenbereich anlegen)
>   - Impressum und Datenschutz, Handy-Ansicht mit 500 px Breite
> - **Nicht live getestet:** Gantt-Bearbeitung, Berichte und Exporte, Desktop-App mit Outlook, kompletter Docker-Aufbau mit Caddy und KI, echter SMTP-Versand.
> - **Automatisch getestet:** 41 Server-Tests gegen PostgreSQL, bei jedem Push auf GitHub.

---

## Was sich seit der 1. Fassung geändert hat

| Befund der 1. Fassung | Jetzt |
|---|---|
| Abgleich liest Daten aller Mandanten | ✅ Filter in PostgreSQL mit Indizes je Sichtbarkeitsweg |
| Firmendaten bei firmenübergreifenden Projekten sichtbar, Firmen überschreiben sich bei gleicher Kennung | ✅ Bereich je Firma bzw. Privatperson als Teil des Schlüssels. 8 Mandanten-Tests, u. a. zwei Firmen und eine Privatperson in einem Projekt |
| Keine automatischen Tests | ✅ 41 Tests, GitHub Action bei jedem Push, Bau der Oberfläche wird mitgeprüft |
| Keine Mails | ✅ SMTP: Passwort-Link direkt an die Person, Einladungen, Benachrichtigungen mit Ruhezeit-Sammelmail |
| Gleichzeitiges Bearbeiten überschreibt | ✅ Drei-Wege-Abgleich feldweise (Titel von A + Termin von B bleiben beide) |
| Kein Anmeldeschutz | ✅ Drosselung je IP und E-Mail; echte IP hinter Caddy |
| Kein DSGVO-Export und keine Löschung | ✅ Profil › Meine Daten: Export als JSON, Konto selbst löschen (Teamarbeit bleibt anonymisiert) |
| Kein Impressum, keine Datenschutzerklärung | ✅ Öffentliche Seiten, Pflege in der Verwaltung, Vorlagen mit Platzhaltern |
| Firmen nur über den Betreiber | ✅ Profil › Firma: Firmenbereich selbst anlegen (abschaltbar) |
| Betrieb von Hand | ✅ Docker: PostgreSQL, Caddy (HTTPS), KI-Dienst, tägliche Sicherung; fertiges Image auf GHCR |
| 1,47 MB Erstladung | ✅ gzip: `app.js` 1.025 KB → 322 KB |
| *neu gefunden:* Enter im Projekt-Assistenten klickte „Lieber mit Freigabe einreichen“ | ✅ behoben: außerhalb des Feldes zählen nur Hauptknöpfe |
| Geschäftsregeln nur im Browser | ❌ offen |
| 2,2-MB-Quelldatei, 203 Text-Ersetzungen | ❌ offen |
| Automatisierungen, Integrationen, Importe | ❌ offen |

---

## Phase 1 – Wettbewerbs-Benchmark

### 1.1 Wo Engineering Cockpit vorn liegt

- **Fachsprache der Ingenieure**:
  - Vorgehensmodelle als echte Struktur (V-Modell, Scrum, Kanban, Wasserfall), dazu die Stacey-Matrix im Assistenten
  - Quality Gates mit Gate-Unterlagen auf Knopfdruck
  - Gliederungsnummern (P1, M1.2, QG2.1)
  - Lessons Learned, die bei passenden neuen Projekten wieder vorgeschlagen werden
- **Berichte, die sich selbst schreiben**: Statusbericht mit Ampel und Prognose (Earned Value), „Was hat sich geändert?“, PowerPoint und Word mit Firmenvorlage und Platzhaltern, Lenkungskreis-Deck.
- **Termin-Regeln**: Arbeitstag ≠ Zusage, Toleranz, Freigabe durch die Projektleitung, Ressourcenkonflikte über Projekte inklusive Grundlast.
- **Datensouveränität als Produkt**: eigener Server oder Cloud per Docker, KI lokal statt beim Cloud-Anbieter und je Firma abschaltbar, DSGVO-Selbstbedienung, nur ein notwendiges Cookie.
- **Plattform für gemischte Teams**: Privatkunden, kleine Firmen und Konzerne auf einer Instanz; Projekte über Firmengrenzen per Einladungslink, mit sauberer Trennung der Firmendaten. Das bieten die Wettbewerber so nicht ohne Gast-Lizenzen und Workspace-Wechsel.
- **Tempo**: Bereichswechsel in wenigen Millisekunden, 140–250 DOM-Knoten je Ansicht, keine JS-Fehler im Rundgang.

### 1.2 Wo der Marktstandard vorn liegt

- **Automatisierungen ohne Code** (Monday, Jira, ClickUp, Asana).
- **Integrationen und Marketplace**: Teams/Slack als Kanal, GitHub/GitLab, Jira-Sync, ERP und PLM, Zapier.
- **Importe** aus MS Project, Jira und Monday als Umstiegshilfe.
- **Mobile Apps**: Bei Engineering Cockpit ist etwa ein Drittel der Tippflächen kleiner als 32 px, und es gibt keinen Offline-Betrieb.
- **Regeln und Rechte serverseitig**, SAML/SCIM, Audit-Export, Zertifizierungen (ISO 27001, TISAX).
- **Echte Terminplanungs-Engine** (Kapazitätsabgleich, Basispläne) bei MS Project.

### 1.3 Vergleichsmatrix

Legende: ● stark · ◐ vorhanden, ausbaufähig · ○ fehlt.
Gap: 🟢 EC vorn · 🟡 gleichauf oder kleine Lücke · 🔴 deutliche Lücke. Δ = Änderung seit der 1. Fassung.

| Feature | Jira | Monday | Asana | ClickUp | MS Project | **Engineering Cockpit** | Gap | Δ |
|---|---|---|---|---|---|---|---|---|
| Aufgaben, Listen, Board, Schnellerfassung | ● | ● | ● | ● | ◐ | ● (Enter überall) | 🟡 | ↑ |
| Gantt, Abhängigkeiten, kritischer Pfad | ◐ | ◐ | ◐ | ◐ | ● | ● | 🟢 | |
| Phasen, Meilensteine, Quality Gates | ○ | ◐ | ◐ | ◐ | ◐ | ● | 🟢 | |
| Vorgehensmodelle | ◐ | ◐ | ◐ | ◐ | ◐ | ● | 🟢 | |
| Statusbericht mit Prognose, PowerPoint/Word | ○ | ◐ | ◐ | ◐ | ◐ | ● | 🟢 | |
| Risiken, Change Requests, Entscheidungslog, Lessons Learned | ◐ | ◐ | ◐ | ◐ | ○ | ● | 🟢 | |
| Ressourcen über Projekte | ◐ | ● | ◐ | ◐ | ● | ● | 🟡 | |
| Kapazitätsabgleich, Basispläne | ○ | ○ | ○ | ○ | ● | ◐ | 🔴 | |
| Benachrichtigungen per Mail | ● | ● | ● | ● | ◐ | ● (mit Ruhezeit-Sammelmail) | 🟡 | ↑↑ |
| Gleichzeitiges Bearbeiten | ● | ● | ● | ● | ◐ | ◐ (feldweises Zusammenführen, keine Live-Cursor) | 🟡 | ↑ |
| Automatisierungen ohne Code | ● | ● | ● | ● | ○ | ○ | 🔴 | |
| Integrationen, Importe | ● | ● | ● | ● | ◐ | ◐ (REST, MCP, Excel-Import, Outlook) | 🔴 | |
| Mobile | ● | ● | ● | ● | ○ | ◐ (responsiv, kleine Tippflächen) | 🔴 | |
| KI-Assistent | ● Cloud | ● Cloud | ● Cloud | ● Cloud | ◐ | ● lokal, je Firma abschaltbar | 🟢 | ↑ |
| Mandanten, firmenübergreifende Projekte | ◐ | ◐ | ◐ | ◐ | ○ | ● (Bereiche, Einladungslink, Gäste) | 🟢 | ↑↑ |
| DSGVO-Selbstbedienung (Export, Löschen) | ◐ | ◐ | ◐ | ◐ | ◐ | ● | 🟢 | ↑↑ |
| SSO, SAML/SCIM, Audit, Zertifizierungen | ● | ● | ● | ● | ● | ◐ (OIDC je Firma, Verlauf) / ○ | 🔴 | |
| Selbst betreiben (Docker/On-Prem) | ◐ | ○ | ○ | ○ | ● | ● (ein Befehl, Image auf GHCR) | 🟢 | ↑ |

---

## Phase 2 – 100-Nutzer-Simulation (2. Runde)

Gleiche Gruppen wie in Runde 1. **Kaufabsicht 1–5, simuliert**, jetzt auf dem Stand nach der Umsetzung:

| Gruppe | n | Runde 1 | **Runde 2** | Was die Bewertung bewegt |
|---|---|---|---|---|
| Projektingenieure | 22 | 3,9 | **4,1** | Mails statt nur Glocke; Enter überall. Wunsch: Datum und Person aus dem Text erkennen („morgen @Keller“) |
| Teamleiter | 15 | 4,1 | **4,2** | Mail-Benachrichtigung. Fehlt: Wochenmail mit Ressourcenkonflikten |
| Projektleitung / PMO | 13 | 4,3 | **4,4** | Gleichzeitiges Bearbeiten ohne Datenverlust. Fehlt: Import aus MS Project |
| Fertigungsplaner / AV | 12 | 3,0 | **3,0** | Unverändert: ohne ERP-Anbindung doppelte Pflege |
| Instandhalter | 12 | 2,8 | **2,8** | Unverändert: kleine Tippflächen, kein Offline |
| IT-Projektmanager | 12 | 2,9 | **3,0** | Docker und REST/MCP gefallen. Fehlt: Git/Jira-Anbindung |
| Geschäftsführer KMU | 7 | 3,8 | **4,2** | Firma selbst anlegen, DSGVO, eigener Server, Impressum. Fehlt: Preise, AV-Vertrag |
| Sachbearbeiter | 7 | 2,6 | **2,7** | Schnellerfassung leichter. Weiter: Fachbegriffe, viele Optionen |
| **Gesamt** | **100** | 3,5 | **3,7** | Fortschritt bei Vertrauen und Betrieb, nicht bei der operativen Fläche |

### Was ist richtig gut?
- **Schnellerfassung**: Tippen, Enter, nächste Aufgabe. Im Live-Test zwei Aufgaben hintereinander ohne Maus.
- **Projekt in einem Schritt**: Name eingeben, Enter, das Projekt ist angelegt und geöffnet. Das Vorgehensmodell lässt sich später ändern.
- **Pflichtfeld-Prüfung** verständlich („Bitte einen Namen eingeben.“).
- **Datenschutz zum Anfassen**: Export und Konto löschen ohne Support-Ticket.
- **Gemeinsames Arbeiten**: Kunde oder Lieferant per Link ins Projekt, ohne dass er Firmendaten sieht.

### Funktioniert, hakt aber in der Bedienung
- **Projekt-Assistent**: 27 Knöpfe auf der ersten Seite (Vorgehensmodell, Vorlagen, Mitglieder, Hinweise). Für die erste Nutzung zu viel. Besser: „Name + Anlegen“ zuerst, alles Weitere aufklappbar.
- **Tippflächen**: 5 von 15 (Start) bis 8 von 18 (Projekte) unter 32 px.
- **Fachbegriffe** (QG, AKV, Stacey, LPA) ohne Tooltip; einfache Sprache als Profiloption fehlt.
- **Benachrichtigungseinstellungen**: Die Schalter gibt es, aber „Tagesübersicht um 7:00“ und Push-Nachrichten haben noch keine Funktion dahinter.

### Was geht gar nicht (Blocker)
- **Geschäftsregeln nur im Browser**: Termin-Toleranz, Gate-Regeln und Rechnungsfreigabe lassen sich über die API umgehen (`server/store.py`, `push()` prüft Rechte, nicht Inhalte). Für Konzerne K.-o.
- **Kein Import** aus MS Project, Jira oder Monday → der Umstieg kostet zu viel.
- **Instandhaltung am Handy**: kleine Ziele, kein Offline.

### Was muss anders umgesetzt werden
- **Rollenbasierter Start** (Instandhaltung: Kanban und „Störung melden“; Geschäftsführung: Portfolio).
- **Projekt-Assistent zweistufig**: schnell anlegen, dann „Projekt einrichten“ als Checkliste im Projekt.
- **Tagesübersicht per Mail** tatsächlich verschicken (die Einstellung existiert).

### Was fehlt zwingend für den produktiven Einsatz
1. Serverseitige Geschäftsregeln
2. Import MS Project (XML) und Excel-Vorlagen
3. Teams- und Slack-Kanal, ausgehende Webhooks
4. AV-Vertrag als Dokument, Preise, Bezahlung
5. Überwachung (Fehler- und Verfügbarkeitsmeldungen an dich als Betreiber)

---

## Phase 3 – Deal Tank (2. Runde)

**Pitch (simuliert):** *„Engineering Cockpit ist das Projekt-Tool, das Quality Gates und V-Modell versteht, mit KI auf eurem eigenen Server. Privatkunden, kleine Firmen und Konzerne arbeiten in gemeinsamen Projekten, ohne dass Firmendaten über die Grenze gehen. Der Betrieb läuft mit einem Docker-Befehl, DSGVO-Selbstbedienung ist eingebaut. Ich frage nach 400.000 € für 10 %.“*

### Die 10 härtesten Investoren-Fragen

1. **Wer ist der erste zahlende Kunde, und was zahlt er?** Es gibt weiterhin kein Preismodell und keine Bezahlfunktion.
2. **Warum wechselt eine Projektleitung von MS Project + PowerPoint?** Ohne MS-Project-Import bleibt der Umstieg Handarbeit.
3. **Moat gegen Monday:** Gate-Vorlagen sind kopierbar. Ist die Datensouveränität (lokale KI, Docker) der eigentliche Burggraben, und reicht der für Privatkunden?
4. **Privat, KMU und Konzern:** Technisch geht das jetzt. Aber welcher Vertriebskanal erreicht alle drei?
5. **Traction:** aktive Nutzer pro Woche? Heute nicht messbar, es gibt keine Produkt-Kennzahlen.
6. **Sicherheit:** Regeln im Browser, kein Penetrationstest, keine Zertifizierung. Wie besteht ihr den Security-Fragebogen eines Konzerns?
7. **Wartbarkeit:** 203 Text-Ersetzungen auf eine 2,2-MB-Datei. Wie arbeitet ein zweiter Entwickler daran?
8. **Kosten je Kunde:** KI auf CPU, 4–8 GB RAM. Ab wie vielen Firmen braucht es GPU-Rechner, was kostet das?
9. **Betrieb rund um die Uhr:** Wer bemerkt einen Ausfall nachts? Es gibt noch kein Monitoring.
10. **Mobile:** Instandhaltung und Fertigung sind große Zielgruppen. Wann kommt eine brauchbare Handy-Bedienung?

### Die Investoren reagieren (gekürzt)

> **Victor (Skalierung):** „Letztes Mal habe ich gesagt: Mandantentrennung in die Datenbank. Das ist passiert, mit Tests. Jetzt will ich die Geschäftsregeln auf dem Server sehen.“
>
> **Sterling (Zahlen):** „Docker-Image, Sicherung, Mail. Betriebsfertig. Aber ich sehe keine Preisliste und keinen Bezahlknopf. Ohne Umsatz kein Deal.“
>
> **Nina (Product-Market-Fit):** „Projekt anlegen mit Name und Enter, Daten selbst löschen, Kunden ins Projekt holen: Das fühlt sich wie ein Produkt an. Machen Sie aus 27 Knöpfen im Assistenten 3.“
>
> **Sasha (Technik):** „Mandanten-Tests, Drosselung, DSGVO und ein ehrlicher Abgleich beim gleichzeitigen Bearbeiten. Solide Arbeit. Ich bin dabei, wenn ein externer Sicherheitstest folgt.“
>
> **Malik (Marke):** „‚Projekt-Tool mit eigener KI, eure Daten bleiben bei euch.‘ Das verkauft sich im Mittelstand. Holen Sie sich drei Referenzkunden mit Logo.“
>
> **Gloria (Bauchgefühl):** „Sie liefern in Tagen, was andere in Quartalen schaffen. Aber Sie sind allein, und wenn Sie krank werden, steht alles. Und aus diesem Grund bin ich raus.“

### Scorecard

| Kategorie | Runde 1 | **Runde 2** | Begründung |
|---|---|---|---|
| Problem & Markt | 7 | **7** | unverändert |
| Produkt & Funktionsumfang | 8 | **8** | Breite gleich, Alltag robuster |
| UX | 6 | **6,5** | Enter überall, Projekt in einem Schritt; Assistent überladen, kleine Tippflächen |
| Code-Reife & Architektur | 4 | **5** | Server sauber (3.900 Zeilen, 9 Testdateien, CI). Oberfläche weiter monolithisch, 203 Patches |
| Skalierbarkeit & Sicherheit | 4 | **6** | SQL-Filter, Mandanten-Schlüssel, Drosselung, HTTPS, Backups. Offen: Regeln im Browser, Monitoring, Pentest |
| Differenzierung / Moat | 7 | **7,5** | Datensouveränität plus firmenübergreifende Projekte als klare Geschichte |
| Geschäftsmodell | 5 | **5** | Betrieb fertig, Preise und Bezahlung fehlen |
| Traction | 2 | **2** | weiterhin keine zahlenden Nutzer |
| Team & Tempo | 6 | **6** | sehr hohes Tempo, Busfaktor 1 |
| **Gesamt** | 5,4 | **5,9** | |

**Urteil:** Drei von sechs Investoren wären jetzt mit Bedingungen dabei: Nina, Sasha und Malik.
- **Bedingungen:** Preismodell mit Bezahlfunktion, drei Referenzkunden, Geschäftsregeln auf dem Server.
- **Raus:** Sterling (kein Umsatz), Gloria (Busfaktor) und Victor bis zu den Serverregeln.

---

## Phase 4 – First-Principles- und CEO-Review

### Musks 5-Schritte-Algorithmus (simulierte Anwendung, Stand jetzt)

1. **Anforderungen hinterfragen:** 425 Zustandsfelder sind unverändert. Die neuen Funktionen dieser Runde (Mail, DSGVO, Firma anlegen) hat jemand konkret gebraucht. Das ist der richtige Maßstab. Gilt er auch für die Schalter „Push-Nachrichten“ und „Tagesübersicht“, die nichts tun? → umsetzen oder ausblenden.
2. **Streichen:** Im Projekt-Assistenten alles außer Name und „Anlegen“ hinter „Mehr Optionen“. Die Schalter ohne Funktion ausblenden.
3. **Vereinfachen:** Datum und Person direkt aus dem Aufgabentext („morgen“, „@Keller“); die Regeln gibt es schon im Assistenten.
4. **Zykluszeit:** ✅ CI bei jedem Push, ✅ Image automatisch. Nächster Hebel: Staging-Server, auf den jedes grüne Image automatisch geht.
5. **Automatisieren:** erst jetzt die Regel-Engine (Gate bestanden → nächste Phase, Team benachrichtigen) und die Tagesübersicht per Mail.

### Weitere CEO-Perspektiven (simuliert, nach öffentlich bekannten Denkmustern)

| Person | Leitfrage | Rat jetzt |
|---|---|---|
| **Paul Graham** | „Wer liebt es?“ | Das Produkt ist betriebsbereit. Jetzt 10 Projektleiter persönlich onboarden und jede Woche sprechen, bevor weitere Funktionen kommen. |
| **Jeff Bezos** | „Pressemitteilung zuerst“ | „Projektleiter im Anlagenbau sparen 4 Stunden pro Woche beim Reporting, ihre Daten bleiben im Haus.“ Dafür fehlt nur noch: Import aus MS Project. |
| **Tobi Lütke** | „Was bauen andere auf dir?“ | Webhooks und ein Vorlagen-Marktplatz (Gate-Checklisten je Branche). REST und MCP sind die Basis. |
| **Jensen Huang** | „Wo ist KI der Kern?“ | Der KI-Dienst ist austauschbar und kann auf eine GPU umziehen. Als Nächstes: Verzugsprognose aus Projekthistorie und Lessons Learned. |
| **Sam Altman** | „Agent statt Formular“ | Statusbericht, Gate-Unterlagen und Mail-Antworten als Entwurf, den die KI vorbereitet und der Mensch freigibt. Die Mail-Antwortentwürfe sind der erste Schritt. |

---

## Abschluss – Priorisierte Roadmap (aktualisiert)

### 1. Quick Wins (Tage)

| # | Maßnahme | Wo im Code |
|---|---|---|
| Q1 | **Tagesübersicht per Mail um 7:00** (die Einstellung `notif.digest` gibt es schon): überfällig, heute fällig, Freigaben | `server/benachrichtigung.py` (neben `warteschlange_senden`), `server/main.py` `_mail_loop` |
| Q2 | **Schalter ohne Funktion ausblenden** (Push, Teams-Kanal) oder als „kommt bald“ kennzeichnen | `entwurf/Main.dc.html` (Benachrichtigungen, `notif`) bzw. `entwurf/build_real.py` |
| Q3 | **Projekt-Assistent: Schnellanlage** – Name + Anlegen oben, Vorgehensmodell/Vorlage/Mitglieder unter „Mehr Optionen“ | `entwurf/Main.dc.html` (Assistent „Neues Projekt“) |
| Q4 | **Tippflächen ≥ 44 px auf dem Handy** per Media-Query für Buttons und Eingaben | CSS in `entwurf/build_real.py` (Block `CSS`) |
| Q5 | **Tooltips für Fachbegriffe** (QG, AKV, Stacey, LPA, EVM) | `entwurf/Main.dc.html` |
| Q6 | **Monitoring für den Betreiber**: `/api/v1/gesund` (DB, KI, Mail) + externer Uptime-Check; Fehler aus `clientfehler.log` in der Verwaltung anzeigen | `server/main.py`, `entwurf/real/admin.html` (`SEC.betrieb`) |
| Q7 | **Datum und Person aus dem Aufgabentext** („morgen @Keller“) in der Schnellerfassung | `entwurf/real/reset.js` (Regeln aus `ecAsk`/`ecDmIso` wiederverwenden) |
| Q8 | `datetime.utcnow()` ersetzen (Deprecation) | `server/auth.py:40`, `server/main.py` |

### 2. Architektur- und UX-Umbauten (Wochen)

1. **Geschäftsregeln auf den Server**: Schema je `typ`, Termin-Toleranz, Gate-Freigaben, AKV-Grenzen in `server/store.py` prüfen, mit Tests wie bei den Mandanten.
2. **Eine Quelle statt Entwurf + 203 Ersetzungen**: `Main.dc.html` in Module aufteilen, „Entwurf/echt“ als Schalter im Code, Vite-Build mit Code-Splitting.
3. **Row-Level-Security in PostgreSQL** zusätzlich zum `bereich` (die Datenbank selbst erzwingt die Trennung).
4. **Kernfelder als Spalten** (Status, Fälligkeit, Verantwortlich) neben JSONB → schnelle Berichte, Tagesübersicht, Automatisierungen.
5. **Echtzeit** (Server-Sent Events) statt Abruf im Intervall.
6. **Rollenbasierter Start** und „einfache Sprache“.

### 3. Strategische Erweiterungen (Monate)

1. **Preise und Bezahlung**: Privat kostenlos, Team und Business pro Nutzer, Dedicated-Instanz für Konzerne. Bezahlung z. B. über Stripe oder Paddle (Paddle übernimmt die Umsatzsteuer).
2. **Import MS Project (XML), Jira, Excel-Vorlagen** → Umstieg in Minuten.
3. **Automatisierungen ohne Code** und **Webhooks**; Teams und Slack als Kanal.
4. **Enterprise-Paket**: SAML/SCIM, Audit-Export, externer Penetrationstest, ISO 27001 bzw. TISAX, Verfügbarkeitszusage (SLA).
5. **Mobile/Offline** für Instandhaltung und Freigaben (PWA mit Offline-Speicher als erster Schritt).
6. **KI-Agent auf Projektdaten**: Verzugsprognose, Statusbericht und Gate-Unterlagen als Entwurf zur Freigabe; GPU-KI als Premium.
7. **Zweite Person im Team** (Busfaktor) und drei Referenzkunden mit Logo.
