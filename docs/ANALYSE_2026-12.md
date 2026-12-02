# Engineering Cockpit – Produkt-, Markt- und Code-Analyse

Stand 02.12.2026 · Grundlage: Codebasis `github_upload/` (82 Commits seit 16.11.2026), Doku (`ANFORDERUNGEN.md`, `USER_STORIES.md`, `PLATTFORM_KONZEPT.md`, `BETRIEB.md`) und ein Live-Test der echten App (Server + PostgreSQL lokal, Browser).

> **Ehrlich vorweg**
> - Das **100-Nutzer-Panel**, das **Investoren-Panel** und die **CEO-Stimmen** sind **simuliert** (KI-Personas auf Basis von Code und Doku). Sie ersetzen keine echten Interviews. Sie zeigen, *wo* man echte Nutzer zuerst fragen sollte.
> - Die CEO-Abschnitte geben **Denkmuster** wieder, die diese Personen öffentlich vertreten. Es sind **keine echten Zitate**.
> - Wettbewerber-Angaben stammen aus allgemeinem Marktwissen und sind nicht tagesaktuell recherchiert. Preise und Funktionen vor einer Entscheidung prüfen.
> - Live getestet: Registrierung, Startseite, „Meine Arbeit“, Aufgabe anlegen per Enter, Speichern am Server. Nicht live getestet: Gantt, Berichte, Exporte, Desktop-App mit Outlook.

---

## Kurzfazit

Engineering Cockpit ist **fachlich erstaunlich tief** für sein Alter. Es denkt in der Sprache von Ingenieuren im Maschinen- und Anlagenbau: Quality Gates, V-Modell, Lasten- und Pflichtenheft, LPA, AKV, Stacey-Matrix, Earned Value, Lessons Learned. Diese Tiefe ist der Burggraben.

Gleichzeitig ist das Fundament **noch ein Prototyp mit Server dahinter**:
- eine 2,2-MB-Quelldatei
- eine echte App, die über 203 Text-Ersetzungen aus dem Entwurf gebaut wird
- Geschäftsregeln, die nur im Browser gelten
- keine automatisierten Tests im Repo

Für Pilotkunden reicht das. Für Konzerne und viele Mandanten reicht es nicht.

**Größte Chance:** „Das Projekt-Cockpit für den technischen Mittelstand, das die Sprache der Ingenieure spricht, DSGVO-sicher, mit KI ohne Cloud.“

**Größtes Risiko:** Funktionsbreite wächst schneller als Fundament und Zielgruppenschärfe.

---

## Phase 1 – Wettbewerbs-Benchmark

### 1.1 Was Engineering Cockpit heute schon besser kann

| Stärke | Warum das zählt |
|---|---|
| **Vorgehensmodelle als echte Struktur** (Wasserfall, V-Modell, Scrum, Kanban, Liste) inkl. **Stacey-Matrix** im Projekt-Assistenten | Jira und Monday bieten Vorlagen, aber kein Modell, das Board, Phasen, Gates und Module umbaut. |
| **Quality Gates mit Gate-Unterlagen per Knopfdruck** (Checkliste, Stand, Risiken, Entscheidungsvorlage als Folien) | Spart pro Gate Stunden Folienbau. Bei Jira, Monday und Asana gibt es das nicht. |
| **Gliederungsnummern** (P1, M1.2, QG2.1, T2.2.1), Meilensteine als Termin *oder* Zeitraum, Grenzen im Gantt | Entspricht der Denkweise in Lastenheft und Terminplan, ähnlich MS Project. |
| **Statusbericht mit Ampeln und Prognose (Earned Value)**, „Was hat sich seit letzter Woche geändert?“ automatisch | Der Wochenbericht schreibt sich fast selbst. Gibt es sonst nur in MS Project und teuren PPM-Tools. |
| **Word und PowerPoint mit Firmenvorlage und Platzhaltern** (`{{Projekt}}`, `{{Ampel}}`, `{{PlanIst}}`) | Lenkungskreise leben in PowerPoint. Monday und Asana exportieren Tabellen, keine fertigen Decks. |
| **Ressourcenkonflikte über alle Projekte** inkl. Grundlast aus der Linie und Abwesenheiten | Realistischer als die meisten Auslastungsansichten, weil die Linientätigkeit mitzählt. |
| **Lessons Learned, die wiederkommen** (Vorschlag beim Anlegen und passend zur nächsten Phase) | Wissensmanagement, das tatsächlich genutzt wird. Ein echtes Alleinstellungsmerkmal. |
| **Termine verschieben mit Regeln** (Arbeitstag ≠ Zusage, Toleranz, Freigabe durch PL) | Löst einen echten Konflikt zwischen Ingenieur und Projektleitung. Kein Wettbewerber trennt das so sauber. |
| **AKV, RACI, Rechnungsfreigabe nach AKV-Grenze, Change Requests mit Nachtrag** | Brücke zu Controlling und Einkauf, die in Jira und Asana fehlt. |
| **KI lokal auf dem eigenen Server**, je Firma abschaltbar; **MCP-Server und REST-API** | Datensouveränität ist im deutschen Mittelstand ein Kaufargument. MCP ist ein Zukunftsthema, das Wettbewerber erst nachrüsten. |
| **Outlook ohne IT-Freigabe** (Desktop-App über COM): Termine, Fokuszeit, Mail-Antwortentwürfe | Pragmatisch. In Konzernen dauert eine Graph-Freigabe Monate. |
| **Schlanke Oberfläche, schnell**: echte App lädt lokal in 83 ms, 249 DOM-Knoten auf der Startseite | Weniger Ballast als ClickUp und Monday. |

### 1.2 Wo der Marktstandard vorn liegt

| Lücke | Wer es besser kann | Schwere |
|---|---|---|
| **Automatisierungen** („wenn Status X, dann Y“) ohne Programmieren | Monday, Jira, ClickUp, Asana | hoch |
| **Integrationen**: Slack und Teams als Kanal, GitHub und GitLab, Jira-Sync, ERP (SAP), PLM (Teamcenter, Windchill), Zapier/Make | alle; Jira mit Marketplace | hoch |
| **Benachrichtigungen per E-Mail und Push**, Zusammenfassungen | alle | hoch |
| **Mobile Apps** (iOS/Android, offline) | Monday, Asana, ClickUp, Jira | mittel |
| **Echte Terminplanungs-Engine**: Kapazitätsabgleich (Leveling), Basisplan, Kalender je Ressource, Vorgangsarten | MS Project | mittel |
| **Rechte serverseitig** auf Feld- und Workflow-Ebene; SAML, SCIM, Audit-Export | Jira, Monday Enterprise, Asana Enterprise | hoch (Konzern) |
| **Mehrbenutzer-Bearbeitung ohne Überschreiben** (Echtzeit, Konflikte) | Monday, Asana, ClickUp | hoch |
| **Eigene Berichte und Dashboards** frei zusammenstellen, Abfragesprache (JQL) | Jira, Monday | mittel |
| **Vorlagen-Ökosystem und Marketplace** | Monday, ClickUp, Jira | mittel |
| **Zertifizierungen** (ISO 27001, SOC 2, TISAX für Automotive) | alle Großen | hoch (Konzern) |

### 1.3 Vergleichsmatrix

Legende: ● stark · ◐ vorhanden, ausbaufähig · ○ fehlt.
Gap: 🟢 EC vorn · 🟡 gleichauf oder kleine Lücke · 🔴 deutliche Lücke.

| Feature | Jira | Monday | Asana | ClickUp | MS Project | **Engineering Cockpit** | Gap |
|---|---|---|---|---|---|---|---|
| Aufgaben, Listen, Board | ● | ● | ● | ● | ◐ | ● | 🟡 |
| Gantt mit Abhängigkeiten, kritischer Pfad | ◐ | ◐ | ◐ | ◐ | ● | ● | 🟢 |
| Phasen, Meilensteine, **Quality Gates** | ○ | ◐ | ◐ | ◐ | ◐ | ● | 🟢 |
| Vorgehensmodelle (V-Modell, Scrum, Kanban, Wasserfall) | ◐ (agil) | ◐ | ◐ | ◐ | ◐ (klassisch) | ● | 🟢 |
| Statusbericht mit Prognose (EVM) | ○ | ◐ | ◐ | ◐ | ● | ● | 🟢 |
| PowerPoint/Word mit Firmenvorlage | ○ | ○ | ○ | ○ | ◐ | ● | 🟢 |
| Ressourcen, Kapazität über Projekte | ◐ | ● | ◐ | ◐ | ● | ● | 🟡 |
| Kapazitätsabgleich (Leveling), Basispläne | ○ | ○ | ○ | ○ | ● | ◐ | 🔴 |
| Risiken, Change Requests, Offene Punkte, Entscheidungslog | ◐ | ◐ | ◐ | ◐ | ○ | ● | 🟢 |
| Lessons Learned mit Vorschlägen | ○ | ○ | ○ | ○ | ○ | ● | 🟢 |
| Zeiterfassung | ◐ (Add-on) | ● | ◐ | ● | ◐ | ◐ | 🟡 |
| Automatisierungen ohne Code | ● | ● | ● | ● | ○ | ○ | 🔴 |
| Integrationen / Marketplace | ● | ● | ● | ● | ◐ | ◐ (REST, MCP, LPA-Konzept) | 🔴 |
| Benachrichtigungen Mail/Push | ● | ● | ● | ● | ◐ | ◐ (nur Glocke in der App) | 🔴 |
| Mobile App | ● | ● | ● | ● | ○ | ◐ (responsive Web) | 🟡 |
| Echtzeit-Zusammenarbeit, Konfliktlösung | ● | ● | ● | ● | ◐ | ◐ (Abgleich, letzter Stand gewinnt) | 🔴 |
| KI-Assistent | ● (Cloud) | ● (Cloud) | ● (Cloud) | ● (Cloud) | ◐ | ● (**lokal**, je Firma abschaltbar) | 🟢 |
| SSO, Rollen, Gäste | ● | ● | ● | ● | ● | ◐ (SSO je Firma, Rollen je Projekt, Gäste) | 🟡 |
| SAML/SCIM, Audit-Export, Zertifizierungen | ● | ● | ● | ● | ● | ○ / ◐ (Verlauf, CSV) | 🔴 |
| On-Premise / eigener Server | ◐ (Data Center) | ○ | ○ | ○ | ● | ● (Docker) | 🟢 |
| Preis-Einstieg, Einfachheit | ◐ | ● | ● | ◐ | ○ | ● | 🟢 |

---

## Phase 2 – 100-Nutzer-Simulation

**Methode** (angelehnt an *synthetic-user-feedback* und *synthetic-consumer-research*): sieben Zielgruppen mit realistischer Verteilung. Jede Gruppe geht ihren Alltag im Cockpit durch.

Die **Kaufabsicht** ist auf einer Skala 1–5 angegeben, im Stil der *Semantic Similarity Rating*-Methode: Freitext-Reaktion → Skalenwert. Alle Werte sind **simuliert**.

| Gruppe | n | Kaufabsicht (Ø, simuliert) | Kernaussage |
|---|---|---|---|
| Projektingenieure (Konstruktion, Elektro, SW) | 22 | 3,9 | „Endlich ein Tool, das Gates und V-Modell versteht. Aber ich will Mails, nicht noch eine Glocke.“ |
| Teamleiter / Abteilungsleiter | 15 | 4,1 | „Ressourcenkonflikte über Projekte sind Gold. Ich brauche das als Wochenmail.“ |
| Projektleiter / PMO (klassisch) | 13 | 4,3 | „Statusbericht und PowerPoint auf Knopfdruck sparen mir einen halben Tag pro Woche.“ |
| Fertigungsplaner / AV | 12 | 3,0 | „Gut für Projekte, aber meine Welt ist das ERP. Ohne SAP-Anbindung doppelt pflegen.“ |
| Instandhalter / Schichtleiter | 12 | 2,8 | „Kanban mit ‚Störung melden‘ ist nett. Am Handy mit Handschuhen zu klein, kein Offline.“ |
| IT-Projektmanager | 12 | 2,9 | „Scrum ist ordentlich, aber ohne Git-/Jira-Anbindung bleibt das Team in Jira.“ |
| Geschäftsführer KMU (10–250 MA) | 7 | 3,8 | „Portfolio und Lenkungskreis-Deck überzeugen. Was kostet es, wer hostet, wer haftet?“ |
| Sachbearbeiter, weniger technikaffin | 7 | 2,6 | „Viele Begriffe (QG, AKV, Stacey). ‚Meine Aufgaben‘ ist einfach, der Rest schüchtert ein.“ |
| **Gesamt** | **100** | **3,5** | Stark bei PL/PMO und Teamleitung, schwach in der operativen Fläche (AV, Instandhaltung, Sachbearbeitung). |

### Was ist richtig gut?
- **Enter-zum-Bestätigen und Schnellerfassung**: im Live-Test zwei Aufgaben hintereinander nur mit Tastatur, gespeichert, Cursor bleibt im Feld.
- **Erster Start**: leere, aufgeräumte Startseite mit „Erste Schritte (0 von 5)“ statt überladenem Demo-Dashboard.
- **Statusbericht, Gate-Unterlagen, Lenkungskreis-Deck**: lösen das größte Zeitproblem der Projektleitung.
- **Termin-Logik mit Toleranz und Freigabe**: „Ich darf meinen Arbeitstag schieben, die Zusage nicht.“ Das verstehen alle sofort.
- **Lessons Learned beim Anlegen**: macht Erfahrung nutzbar statt Archiv.
- **Einladungslinks** (Rolle, Gültigkeit, Domain, Gast): Lieferanten und Kunden ohne IT-Ticket einbinden.

### Funktioniert, hakt aber in der Bedienung
- **Fachbegriffe ohne Erklärung** (QG, AKV, Stacey, LPA, TG2.1) überfordern Gelegenheitsnutzer → Tooltips und „einfache Sprache“-Modus.
- **Sehr viele Optionen pro Ansicht** (Meine Arbeit: 5 Reiter × 5 Ansichten × 4 Filter × Sortierung). Mächtig, aber die Standard-Ansicht sollte weniger zeigen.
- **Drag & Drop am Handy**: Es gibt Ausweichknöpfe („⇄ Tippen zum Verschieben“), aber Instandhaltung braucht große Ziele und Offline-Fähigkeit.
- **„Abwesenheit“ als Reiter in Meine Arbeit** wirkt deplatziert, gehört ins Profil bzw. Team.
- **Glocke als einziger Benachrichtigungsweg**: Wer die App nicht offen hat, verpasst Freigaben.

### Was geht gar nicht (Blocker)
- **Keine E-Mail-Benachrichtigungen**, Passwort vergessen nur über den Admin → bei Privatkunden ein Abbruchgrund.
- **Geschäftsregeln nur im Browser** (Termin-Toleranz, Gate-Regeln, Rechnungsfreigabe nach AKV): Über die API kann jedes Projektmitglied sie umgehen. Für Konzerne mit Compliance ein K.-o.-Kriterium. (`server/store.py`, `push()` prüft nur, *wer* schreiben darf, nicht *was*.)
- **Gleichzeitiges Bearbeiten**: Ganze Objekte werden ersetzt. Zwei Personen an derselben Aufgabe → einer verliert Änderungen (vermutet aus dem Datenmodell, Test empfohlen).
- **Kein Import aus Jira, MS Project (.mpp/.xml), Monday** → Umstieg zu teuer.

### Was muss anders umgesetzt werden
- **Rollenbasierte Startoberfläche**: Instandhalter sehen Kanban und „Störung melden“, PL sieht Portfolio. Nicht jeder alles.
- **Benachrichtigungen als Regelwerk** („Mail mich bei Freigaben, Rest als Wochenzusammenfassung“).
- **Begriffe**: Klartext zuerst, Fachkürzel in Klammern („Quality Gate (QG)“).
- **Ein Weg zum Anlegen**: „+ Neu“ global plus Inline-Felder überall gleich.

### Was fehlt zwingend für den produktiven Einsatz
1. E-Mail-Versand (Einladung, Passwort, Freigaben, Wochenzusammenfassung)
2. Serverseitige Validierung und Rechte auf Geschäftsregeln
3. Import aus MS Project, Excel-Vorlagen der Firma, Jira
4. Teams- und Slack-Kanalnachrichten, Webhooks
5. Datenexport und Löschung je Person bzw. Firma (DSGVO), AV-Vertrag, Impressum
6. Sicherung und Wiederherstellung je Firma

---

## Phase 3 – Deal Tank / Shark Tank

**Pitch (simuliert):** *„Ich bin Manuel Jung, Gründer von Engineering Cockpit. Ingenieure im Maschinen- und Anlagenbau verwalten Projekte heute in Excel, MS Project und PowerPoint. Jira ist ihnen zu softwarelastig, Monday zu bunt und zu flach. Engineering Cockpit spricht ihre Sprache: Quality Gates, V-Modell, Lessons Learned, Statusbericht auf Knopfdruck, KI auf dem eigenen Server. Ich frage nach 400.000 € für 10 %.“*

### Die 10 härtesten Investoren-Fragen

1. **Wer genau zahlt?** Projektleitung, Abteilung, IT oder Geschäftsführung? Wer unterschreibt bei 50 Lizenzen?
2. **Warum wechselt jemand von MS Project + PowerPoint?** Wechselkosten sind Gewohnheit, nicht Geld. Was ist der *eine* Moment, der überzeugt?
3. **Burggraben gegen Monday und Jira:** Monday kann morgen eine „Quality Gate“-Vorlage bauen. Was davon ist *nicht* kopierbar?
4. **Fokus:** Privatkunden, KMU *und* Konzerne gleichzeitig? Das sind drei Vertriebsmodelle.
5. **Traction:** Wie viele zahlende Nutzer, wie viele aktive pro Woche? (Heute: keine Daten.)
6. **Technische Skalierung:** Der Abgleich liest die neuesten Einträge *aller* Mandanten und filtert in Python. Was passiert bei 1.000 Firmen?
7. **Sicherheit:** Regeln nur im Browser, ein Server-Admin, keine Zertifizierung. Wie kommen Sie bei einem Konzern durch den Security-Fragebogen?
8. **Team:** Ein Entwickler, 82 Commits in 2,5 Wochen. Beeindruckendes Tempo, aber Busfaktor 1. Wer betreibt das nachts?
9. **Wartbarkeit:** 2,2 MB in einer Quelldatei, 425 Zustandsfelder, 203 Text-Patches für den Build. Wie schnell ist ein neuer Entwickler produktiv?
10. **Preis und Marge:** Lokale KI auf CPU braucht 4–8 GB RAM pro Instanz. Was kostet ein Kunde im Betrieb, was zahlt er?

### Die Investoren reagieren (gekürzt)

> **Victor (Tech, Skalierung):** „Die Fachlichkeit ist ein echter Vorsprung. Aber das Fundament ist ein Prototyp mit Server. Ich will sehen, dass die Mandantentrennung in der Datenbank sitzt, nicht im Python-Filter.“
>
> **Sterling (Zahlen):** „Projektmanagement ist ein Haifischbecken, die Großen geben Milliarden für Vertrieb aus. Ihr Kostenvorteil ist null, Ihr Vertriebsvorteil die Nische. Zeigen Sie mir 10 zahlende Mittelständler, dann reden wir.“
>
> **Nina (Product-Market-Fit):** „Projektleiter würden das *heute* nutzen, der Statusbericht allein ist es wert. Aber Sie verkaufen an alle. Gehen Sie in *eine* Branche: Sondermaschinenbau.“
>
> **Sasha (Technik, Sicherheit):** „Lokale KI und MCP sind clever und zeitgemäß. Aber wenn die Freigaberegeln nur im Browser gelten, ist das bei einem Audit sofort durch. Das ist reparierbar, muss aber vor dem ersten Konzern passieren.“
>
> **Malik (Marke):** „‚Engineering Cockpit‘ ist ehrlich, aber austauschbar. ‚Das Projekt-Tool, das Gates versteht‘ ist die Geschichte. Bauen Sie eine Community von Projektleitern.“
>
> **Gloria (Bauchgefühl):** „Ich mag Gründer, die so schnell liefern. Aber Sie wollen Privatkunden *und* Konzerne, und wer alles will, kriegt nichts. Und aus diesem Grund bin ich raus.“

### Scorecard

| Kategorie | Score | Begründung |
|---|---|---|
| Problem & Markt | **7/10** | Echtes, teures Problem (Statusberichte, Gate-Vorbereitung, Ressourcenkonflikte). Markt groß, aber hart umkämpft. |
| Produkt & Funktionsumfang | **8/10** | Außergewöhnlich tief für das Alter, nahe an echten Abläufen im Anlagenbau. |
| UX | **6/10** | Schnell und aufgeräumt beim Start, dann viele Optionen und Fachbegriffe. Mobile Nutzung eingeschränkt. |
| Code-Reife & Architektur | **4/10** | Monolithische Quelldatei, Build per Text-Patch, keine automatischen Tests, Regeln clientseitig. Server solide und schlank (3.300 Zeilen). |
| Skalierbarkeit & Sicherheit | **4/10** | Docker, Postgres, HTTPS, Datentrennung Stufe 1–2 vorhanden. Pull über alle Mandanten, keine Serverregeln, keine Zertifizierung. |
| Differenzierung / Moat | **7/10** | Fachlogik und Datensouveränität (lokale KI, On-Prem) sind schwer schnell zu kopieren, aber nicht unmöglich. |
| Geschäftsmodell | **5/10** | Freemium, Seats und Dedicated möglich. Preis, Zielkunde und Vertriebsweg sind nicht festgelegt. |
| Traction | **2/10** | Noch keine zahlenden Nutzer bekannt. Testrunden mit Feedback-Funktion sind ein guter Anfang. |
| Team & Tempo | **6/10** | Sehr hohes Liefertempo, guter Produktinstinkt. Busfaktor 1. |
| **Gesamt** | **5,4/10** | |

**Urteil:** Zwei von fünf Investoren wären *mit Bedingung* dabei (Nina, Sasha). Bedingung: Fokus auf eine Nische, drei zahlende Pilotkunden, serverseitige Regeln. Drei sind raus, wegen Traction, Fokus und Wettbewerb.

---

## Phase 4 – First-Principles- und CEO-Review

### Musks 5-Schritte-Algorithmus (simulierte Anwendung)

**1. Anforderungen hinterfragen** (jede Anforderung braucht einen Namen, keine Abteilung):
- 425 Zustandsfelder, 430 Anforderungen, 296 User Stories. Welche davon hat ein *zahlender* Kunde verlangt?
- Fünf Sprachen vor dem ersten Kunden? Fünf Vorgehensmodelle und vier Detailstufen pro Modell?
- Privat, KMU und Konzern gleichzeitig: Das ist die teuerste Anforderung im ganzen Projekt.

**2. Teile und Prozesse streichen** („wenn ihr nicht 10 % wieder hinzufügen müsst, habt ihr zu wenig gestrichen“):
- **Entwurf und echte App zusammenlegen**: Eine Quelle mit Schalter `REAL` statt 203 Text-Patches.
- Wenig genutzte Module (Qualifikationsmatrix, Zertifikate, Rechnungen) standardmäßig **aus**, auf Wunsch an.
- Sprachen außer Deutsch und Englisch einfrieren, bis ein Kunde zahlt.
- Den Reiter „Abwesenheit“ aus „Meine Arbeit“ ins Profil verschieben.

**3. Vereinfachen und optimieren**: Ziel ist, die drei häufigsten Handgriffe zehnmal schneller zu machen.
- *Aufgabe erfassen*: Ein Feld überall, Enter (erledigt), dazu Datum und Person aus dem Text erkennen („morgen“, „@Keller“; die Regeln gibt es schon im Assistenten).
- *Status melden*: Der Wochenstatus kommt fertig per Mail, mit „Passt“ oder „Ändern“.
- *Gate vorbereiten*: ein Klick zu Unterlagen, Einladung und Protokollvorlage (fast vorhanden).

**4. Zykluszeit beschleunigen**:
- Automatische Tests und CI bei jedem Push. Heute hängt jede Änderung am manuellen Selbsttest.
- Schneller Release-Weg: Docker-Image bei jedem Tag automatisch bauen und auf Staging ausrollen.

**5. Automatisieren**, erst jetzt und erst danach:
- Regeln („Wenn Gate bestanden, dann nächste Phase aktivieren und Team benachrichtigen“).
- Mails zu Aufgaben (gibt es teilweise schon), Abgleich mit ERP-Terminen.

### Weitere CEO-Perspektiven (simuliert, nach öffentlich bekannten Denkmustern)

| Person | Leitfrage | Rat an Engineering Cockpit |
|---|---|---|
| **Paul Graham** (Do things that don't scale) | „Wer *liebt* das Produkt heute?“ | 10 Projektleiter persönlich betreuen, wöchentlich mit ihnen sprechen. Nicht 100 lauwarme Nutzer. |
| **Jeff Bezos** (Kundenbesessenheit, Working Backwards) | „Wie lautet die Pressemitteilung?“ | „Projektleiter im Anlagenbau sparen 4 Stunden pro Woche beim Reporting.“ Alles, was das nicht stützt, warten lassen. |
| **Tobi Lütke** (Plattform, Händler zuerst) | „Was können andere *auf* dir bauen?“ | REST und MCP sind der Anfang. Vorlagen-Marktplatz für Gate-Checklisten und Branchenvorlagen (VDMA, Automotive). |
| **Jensen Huang** (beschleunigtes Rechnen, Plattform-Ökosystem) | „Wo ist die KI der Kern, nicht die Beigabe?“ | KI auf eigenen Projektdaten: Prognose von Verzug aus Lessons Learned und Historie. Lokale Modelle auf GPU als Premium für Firmen. |
| **Sam Altman** (Tempo, KI-native Produkte) | „Was wäre, wenn die KI 80 % der Verwaltung übernimmt?“ | Statusbericht, Protokoll, Mail-Antwort und Risikoliste als *Agent* mit Freigabe statt als Formular. |

---

## Abschluss – Priorisierte Roadmap

### 1. Quick Wins (Tage, hoher Nutzen)

| # | Maßnahme | Wo im Code |
|---|---|---|
| Q1 | **Pull im SQL filtern** statt über alle Mandanten: `WHERE projekt IN (meine) OR besitzer = ? OR empfaenger = ? …` und Index auf `(projekt, version)` | `server/store.py`, `pull()`; `server/db.py` (Index) |
| Q2 | **Test-Suite ins Repo und in CI**: die Postgres- und KI-Tests aus der Umstellung als `server/tests/` mit GitHub Action bei jedem Push | neu `server/tests/`, `.github/workflows/test.yml` |
| Q3 | **E-Mail-Versand (SMTP)** für Einladung, Passwort vergessen, Freigaben | `server/main.py` (`passwort-vergessen`, `einladungen`), neu `server/mail.py` |
| Q4 | **Anmeldung drosseln** (Rate Limit bei `anmelden`, `registrieren`, `passwort-vergessen`) | `server/main.py` |
| Q5 | **Konfliktschutz beim Speichern**: Client schickt bekannte `version` mit, Server lehnt veraltete Stände ab (optimistic locking) | `server/store.py`, `push()`; `entwurf/real/sync.js` |
| Q6 | **Komprimierung** ohne Caddy (lokaler Betrieb): `GZipMiddleware`; 1,47 MB → ca. 300 KB | `server/main.py` |
| Q7 | **Test für firmenübergreifende Sichtbarkeit** (zwei Firmen, ein gemeinsames Projekt) | `server/store.py`, `sichtbar()` und `kreis()` |
| Q8 | **Fachbegriffe als Tooltip und Klartext** (QG, AKV, Stacey, LPA) | `entwurf/Main.dc.html` (Beschriftungen) |
| Q9 | Raw-String-Warnung im Build beheben | `entwurf/build_real.py:533` |

### 2. Architektur- und UX-Umbauten (Wochen bis Monate)

1. **Eine Quelle statt Entwurf + 203 Patches**: `Main.dc.html` in Module bzw. Komponenten aufteilen (Projekt, Gantt, Berichte, Meine Arbeit …). Der Unterschied „Entwurf vs. echt“ wird ein Schalter im Code statt Textersetzung. Danach ein moderner Build (z. B. Vite) mit Code-Splitting.
2. **Geschäftsregeln auf den Server**: Aufgaben, Termine, Gates, Freigaben und Rechnungen bekommen serverseitige Prüfungen (Schema je `typ`, Regeln für Verschieben, Freigabe, AKV-Grenzen). Der Browser zeigt sie nur noch an.
3. **Mandanten-Spalte und Row-Level-Security in PostgreSQL** (`bereich_id` laut Plattform-Konzept). Die Datenbank selbst verhindert, dass Firma A Daten von Firma B liest.
4. **Daten als JSONB mit Indizes** statt Text, Kernfelder (Status, Fälligkeit, Verantwortlich, Projekt) als echte Spalten → schnelle Berichte und Filter.
5. **Benachrichtigungs-Zentrale**: je Ereignis wählbar (Glocke, Mail, Teams), Wochenzusammenfassung.
6. **Rollenbasierte Oberfläche**: Instandhaltung, Projektleitung, Geschäftsführung mit eigenem Start und weniger Optionen; „einfache Sprache“ als Profil-Einstellung.
7. **Echtzeit-Updates** (WebSocket/Server-Sent Events) statt Abfrage im Intervall.

### 3. Strategische Erweiterungen (Monate)

1. **Zielgruppe schärfen**: Start im Sondermaschinen- und Anlagenbau (KMU 50–500 MA), danach Automotive-Zulieferer (LPA, TISAX) und Konzerne als Dedicated-Instanz.
2. **Importe und Integrationen**: MS Project (XML), Jira, Excel-Vorlagen; Teams und Slack; GitHub/GitLab; ERP-Termine (SAP) und PLM-Freigaben als Konnektoren; ausgehende Webhooks.
3. **Automatisierungen ohne Code**: Auslöser → Bedingung → Aktion, mit Vorlagen für Gates, Freigaben und Eskalationen.
4. **Enterprise-Paket**: SAML, SCIM, Audit-Export, Datenhaltung in der EU, ISO 27001 bzw. TISAX, Verfügbarkeitszusage (SLA), Dedicated-Instanz pro Konzern (der Docker-Aufbau macht das heute schon möglich).
5. **KI als Agent auf eigenen Daten**: Verzugsprognose aus Historie und Lessons Learned, Statusbericht und Gate-Unterlagen als Entwurf zur Freigabe, MCP für externe Assistenten. Lokale GPU-KI als Premium-Option.
6. **Vorlagen-Marktplatz**: Gate-Checklisten, Projektvorlagen und Berichtsvorlagen je Branche, auch von Kunden geteilt.
7. **Mobile App** (zuerst Instandhaltung und Freigaben, offline-fähig).
8. **Preismodell festlegen** (Vorschlag zum Prüfen): Privat kostenlos (bis 3 Projekte), Team ca. 8–12 €/Nutzer/Monat, Business mit SSO und KI ca. 15–20 €, Enterprise und Dedicated auf Anfrage.
