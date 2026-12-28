# Engineering Cockpit 3 – Betrieb

## Aufbau

| Teil | Ort | Zweck |
|---|---|---|
| Server | `server/` (Python, FastAPI) | Anmeldung, REST-API `/api/v1`, Abgleich, Dateien, Sicherung |
| Oberfläche | `web/` (gebaut aus `entwurf/Main.dc.html` mit `python entwurf\build_real.py`) | läuft im Browser, keine Installation beim Nutzer |
| Datenbank | PostgreSQL (ab 30.11.2026, vorher MS SQL Server), Datenbank `cockpit` | alle Daten als Objekte (`objekte`), Verlauf (`verlauf`), Benutzer, Sitzungen, Einladungen |
| Dateien, Sicherungen, Protokoll | `data_dir` (Standard `%LOCALAPPDATA%\EngineeringCockpit3\daten`) | Anhänge, tägliche JSON-Sicherung (30 Stück), `server.log` |
| Einstellungen | `server/cockpit.ini` (nicht im Repository, enthält Geheimschlüssel) | Datenbank, Port, Datenpfad, v2.0-Quelle |

Alles, was sich je Rechner unterscheidet, steht in `server/cockpit.ini` oder in Umgebungsvariablen `COCKPIT_<NAME>`. Nichts hängt am Benutzerprofil oder an einem lokalen Outlook.

## Betrieb mit Docker (eigener oder Cloud-Server)

Voraussetzung: Linux-Server mit Docker und Docker Compose.

```
cp .env.example .env        # POSTGRES_PASSWORD und COCKPIT_SECRET eintragen
docker compose up -d --build
```

- Drei Container: `db` (PostgreSQL 17), `cockpit` (Server + Oberfläche) und `caddy` (HTTPS auf Port 80/443, Zertifikat automatisch für `COCKPIT_DOMAIN`).
- Daten liegen in den Volumes `pgdaten` (Datenbank) und `cockpitdaten` (Anhänge, tägliche JSON-Sicherung, Protokoll).
- Update: `docker compose pull && docker compose up -d` (fertiges Image `ghcr.io/mjung02/engineering-cockpit`, baut GitHub nach jedem erfolgreichen Testlauf). Feste Version: `COCKPIT_VERSION=1.2.0` in `.env`. Das Schema wird beim Start ergänzt.
- Sicherung: Der Container `sicherung` schreibt täglich `cockpit_<Datum>.sql.gz` ins Volume `dbsicherungen` (14 Tage). Wiederherstellen: `gunzip -c cockpit_<Datum>.sql.gz | docker compose exec -T db psql -U cockpit cockpit`.
- Mail: `SMTP_*` in `.env` setzen. Dann gehen Passwort-Links direkt an die Person, Einladungen lassen sich per Mail verschicken, und neue Nachrichten (Zuweisung, Erwähnung, Freigabe) kommen auch per Mail (Ruhezeit 18–7 Uhr und Wochenende: morgens gesammelt).
- Datenschutz: Jede Person lädt unter Profil › Meine Daten ihre Daten herunter und löscht ihr Konto selbst. Daten von Firmen und Privatkunden sind getrennt (Bereich je Firma bzw. Person).
- Sicherung zusätzlich: `docker compose exec db pg_dump -U cockpit cockpit > cockpit.sql`.
- Die Domain muss per DNS auf den Server zeigen, Port 80 und 443 offen. Das Sitzungs-Cookie ist im Docker-Betrieb auf `secure` gestellt.
- **KI:** Container `ki` (llama.cpp-Server, offizielles Image). Er lädt das Modell beim ersten Start von Hugging Face ins Volume `kimodelle` (Standard Phi-3.5-mini, 2,4 GB; einstellbar mit `KI_MODELL_HF`). Keine Daten verlassen den Server.
  - RAM: ca. 4 GB für Phi-3.5-mini, ca. 8 GB für ein 7B-Modell. Auf CPU dauert ein Entwurf 10–40 s; `KI_PARALLEL` Aufträge laufen gleichzeitig.
  - Mehr Last: den KI-Dienst auf einen eigenen Rechner mit GPU legen und im Cockpit `KI_URL` darauf zeigen lassen. Jeder OpenAI-kompatible Dienst geht (`KI_API_KEY`, `KI_MODELL_NAME`).
  - Firmen schalten die KI für ihre Mitarbeiter in der Verwaltung aus (Meine Firma › Urlaub, KI und Feiertage). Dann gehen keine Texte an die KI und die Desktop-App liest keine Mails.
  - Ohne KI starten: `docker compose up -d db cockpit caddy`.
- Ohne Docker: PostgreSQL installieren und die Werte `db_host`, `db_port`, `db_name`, `db_user`, `db_password` in `server/cockpit.ini` setzen.
- Übernahme aus v2.0 (MS SQL Server) bleibt möglich: `pip install pyodbc`, ODBC-Treiber, `v2_db_server` in `cockpit.ini`.

## Heute: auf einem Arbeitsplatz-PC

- Start: `START_COCKPIT.bat` (mit Fenster) oder `START_COCKPIT_LEISE.vbs` (Autostart, unsichtbar).
- Aufruf: `http://localhost:8080`, im Netz `http://<Rechnername>:8080` – braucht eine Firewall-Regel (eingehend TCP 8080, Domänennetz), die die IT setzt.

## Später: auf einem Server

1. Ordner kopieren (Repository), Python 3.12+ und *ODBC Driver 18 for SQL Server* installieren, `pip install -r server/requirements.txt`.
2. `server/cockpit.ini` anpassen:
   - `db_server`, `db_name`; statt Windows-Anmeldung ein Dienstkonto oder SQL-Login (`db_user`, `db_password`).
   - `data_dir` auf ein gesichertes Laufwerk.
   - `host = 0.0.0.0`, `port` nach Vorgabe der IT.
3. Als Dienst betreiben (z. B. NSSM oder Aufgabenplanung „beim Start“), davor ein Reverse Proxy mit HTTPS (IIS/ARR oder nginx) und internem Zertifikat. Erst mit HTTPS das Sitzungs-Cookie auf `secure` stellen.
4. Daten umziehen: Datenbank sichern/wiederherstellen und `data_dir\dateien` kopieren.
5. Sicherung: zusätzlich zur täglichen JSON-Sicherung eine SQL-Server-Sicherung der Datenbank einplanen.

## Outlook, Kalender, Mail (Release 1.3): nur über Microsoft Graph auf dem Server

- Kein Outlook-COM, kein Zugriff auf das lokale Outlook eines Nutzers – das funktioniert auf einem Server nicht.
- Die IT legt in Entra ID eine **App-Registrierung** an (Mandant, Client-ID, Zertifikat oder Geheimnis). Rechte je nach Funktion, z. B. `Calendars.ReadWrite`, `Mail.Send`, `User.Read.All` – delegiert (im Namen des angemeldeten Nutzers) oder als Anwendung mit Einschränkung auf bestimmte Postfächer.
- Der Server ruft Graph auf; die Oberfläche spricht nur mit dem Server. Zugangsdaten stehen ausschließlich in `cockpit.ini` (bzw. einem Secret-Store), nie im Browser.
- Gleiches Prinzip für Entra-ID-Anmeldung (SSO) später: OpenID Connect über dieselbe App-Registrierung.

## KI (Release 1.3)

- Lokales Modell (GGUF, z. B. Phi-3.5) läuft **auf dem Server** (llama.cpp), nicht im Browser. Pfad in `cockpit.ini`. Keine Daten verlassen das Firmennetz.

## Rechte und Datenschutz

- Private Aufgaben und To-dos sieht nur der Besitzer (Server prüft), auch Admins nicht (OP-03).
- Nachrichten (Posteingang, Glocke) sieht nur Empfänger und Absender (Server prüft).
- Jede Änderung steht mit Benutzer und Zeit in `verlauf`.

## App (PWA), offline und Push

- **Installierbar** über `manifest.json` und Service Worker `sw.js` (nur über https oder localhost). Der Service Worker hält die Oberfläche vor (Netz zuerst, sonst Zwischenspeicher); API-Aufrufe speichert er nie. Daten für den Start ohne Netz und noch nicht gesendete Änderungen liegen im Browser (IndexedDB `ec-offline`) und werden beim Abmelden gelöscht. Jede neue Version tauscht den Speicher aus (Name enthält die Version).
- **Push-Schlüssel (VAPID):** Ohne Einstellung erzeugt der Server beim ersten Bedarf einen Schlüssel und legt ihn in der Datenbank ab (Einstellung `vapid_privat`). Bleibt die Datenbank, bleiben die Abos gültig. Eigenen Schlüssel setzen: `COCKPIT_VAPID_PRIVAT` (PEM, P-256). Wird der Schlüssel gewechselt, müssen alle Geräte Mitteilungen neu einschalten.
- Abos stehen in der Tabelle `push_abo`. Antwortet der Push-Dienst 404/410 oder fünfmal mit Fehler, wird das Abo gelöscht. Erlaubte Dienste: `fcm.googleapis.com`, `push.services.mozilla.com`, `notify.windows.com`, `push.apple.com` (Schutz gegen Anfragen an beliebige Adressen).
- **iPhone/iPad:** Push erst ab iOS 16.4 und nur, wenn das Cockpit über „Zum Home-Bildschirm“ installiert ist.

## Benutzerabgleich (SCIM 2.0)

- Je Firma ein Schlüssel (Tabelle `scim_schluessel`, nur SHA-256-Hash und Anfang zur Wiedererkennung). Erzeugen, ersetzen und abschalten: Firmen-Admin unter Verwaltung › Meine Firma › Benutzerabgleich (braucht den SSO-Tarif). Jede Änderung steht im Protokoll (`firma.scim`), Sperren mit Quelle `scim`.
- Endpunkte unter `<öffentliche Adresse>/scim/v2`: `ServiceProviderConfig`, `ResourceTypes`, `Schemas`, `Users` (GET mit `filter=userName eq "…"`, POST, PUT, PATCH, DELETE). `Groups` liefert eine leere Liste. Anmeldung mit `Authorization: Bearer <Token>`.
- **Entra ID:** Unternehmensanwendungen › Neue Anwendung › Eigene Anwendung (nicht im Katalog) › Bereitstellung „Automatisch“. Mandanten-URL und geheimes Token eintragen, „Verbindung testen“. Zuordnung: `userPrincipalName` oder `mail` → `userName`, `Active` → `active`, `objectId` → `externalId`. Gruppen-Bereitstellung ausschalten. Entra gleicht etwa alle 40 Minuten ab.
- Die Domains der Firma müssen eingetragen sein (Urlaub, KI und Feiertage › Domains), sonst nimmt der Abgleich keine Adresse an.

## Überwachung (Fehler und Ausfälle)

- **Fehler** aus Server (HTTP 500) und Oberfläche landen in der Tabelle `fehler` (`server/ueberwachung.py`), gleiche zusammengefasst mit Anzahl. Ansicht: Verwaltung › Betrieb und Sicherung, dort „Erledigt“ bzw. „Alle als erledigt markieren“. Kommt ein erledigter Fehler wieder, wird er erneut gemeldet.
- **Alarm-Mail** bei neuen Fehlern an die Haupt-Adresse der Plattform und an `COCKPIT_ALARM_MAIL` (mehrere mit Komma). Je Fehler höchstens alle 6 Stunden, insgesamt höchstens 10 je Stunde, ohne Namen oder Adressen der Betroffenen. Braucht SMTP.
- **Ausfall von außen:** `GET /api/v1/gesund` mit einem Dienst wie UptimeRobot oder Better Stack prüfen. 503 = Datenbank weg. `"hintergrund":false` = die Hintergrundschleife (Mails, Automatisierungen, Erinnerungen) hat seit über 20 Minuten kein Lebenszeichen gegeben; Server neu starten. Auf dem kostenlosen Render-Tarif hält der Prüfaufruf den Dienst zugleich wach.

## Abo (Paddle)

Tarife: **Free** 0 €, **Pro** 3 €, **Pro Plus** 6 € (je Person), **Business** 10 € je Nutzer und Monat (Firma); jährlich = 10 Monate. Preise und Grenzen stehen in `server/tarife.py` (`EURO`, `GRENZEN`; `abo.py` liest von dort). Jede neue Firma testet Business 30 Tage, ohne automatische Umstellung. Reicht ein Tarif nicht mehr, sind geteilte Projekte schreibgeschützt (lesen und exportieren geht). Auf eigenen Servern bleibt `abo = 0`: dann gilt nichts davon.

Einrichten (erst Sandbox, dann live):
1. Paddle-Konto anlegen (sandbox-vendors.paddle.com), unter *Catalog* ein Produkt „Engineering Cockpit“ mit sechs Preisen: Pro 3 €/30 €, Pro Plus 6 €/60 € (Steuer „inklusive“, Privatkunden), Business 10 €/100 € je Platz (Steuer „exklusiv“), jeweils monatlich/jährlich.
2. *Developer tools › Authentication*: API-Schlüssel (Rechte: Transaktionen, Abos, Kunden, Kundenportal) und Client-Token anlegen.
3. *Checkout › Checkout settings*: Standard-Zahlungsadresse `https://<server>/abo/kasse`; die Domain unter *Website approval* freigeben lassen.
4. *Developer tools › Notifications*: Ziel `https://<server>/api/v1/abo/paddle`, Ereignisse `subscription.*`; das Geheimnis kopieren.
5. In Render setzen: `COCKPIT_PADDLE_API_KEY`, `COCKPIT_PADDLE_CLIENT_TOKEN`, `COCKPIT_PADDLE_WEBHOOK_SECRET`, `COCKPIT_PADDLE_PREISE` (`pro_monat=pri_…, pro_jahr=pri_…, proplus_monat=pri_…, proplus_jahr=pri_…, business_monat=pri_…, business_jahr=pri_…`), dann `COCKPIT_ABO=1`.
6. Test mit Paddle-Testkarte `4242 4242 4242 4242`. Für live: `COCKPIT_PADDLE_UMGEBUNG=live` und die Live-Schlüssel und -Preise eintragen.

Bestehende Firmen bekommen beim ersten Start nach dem Update eine Testphase von 30 Tagen.

### Paddle-Freigabe (Website-Prüfung)

Paddle prüft vor der Freischaltung als Merchant of Record die Website des Betreibers. Diese Seiten gibt es ohne Anmeldung und sie sind im Fuß jeder öffentlichen Seite und auf der Anmeldeseite (Startseite) verlinkt:

| Seite | Adresse | Inhalt |
|---|---|---|
| Preise | `/preise` | alle Tarife mit Preis in Euro, Monats- und Jahrespreis, **Ersparnis im Jahresabo** (2 Monate geschenkt, −17 %), Leistungsumfang; Handy: Karten untereinander |
| Nutzungsbedingungen (AGB) | `/nutzungsbedingungen` (auch `/agb`, `/terms`) | nennt Paddle als Wiederverkäufer und Merchant of Record |
| Widerruf und Rückerstattung | `/widerruf` (auch `/refund`) | 14 Tage Widerruf für Verbraucher, Widerrufsbelehrung, Muster-Widerrufsformular, Erstattung über Paddle |
| Datenschutz | `/datenschutz` | nennt Paddle als Zahlungsabwickler |
| Impressum | `/impressum` | Betreiberangaben |
| AVV für Firmen | `/avv` | Auftragsverarbeitung |

**Englische Fassung** (für die Prüfung durch Paddle und Kunden außerhalb des deutschen Sprachraums): dieselben sechs Seiten auf Englisch, jede mit Sprachumschalter „Deutsch | English“ oben, `<html lang>`, hreflang-Links und englischer Fußzeile.

| Seite | Adresse (Kurzweg) | Deutsches Gegenstück |
|---|---|---|
| Pricing | `/en/pricing` (`/pricing`) | `/preise` |
| Terms of Service | `/en/terms` (`/terms`) | `/nutzungsbedingungen` |
| Refund Policy and Right of Withdrawal | `/en/refund` (`/refund`) | `/widerruf` |
| Privacy Policy | `/en/privacy` (`/privacy`) | `/datenschutz` |
| Legal Notice (Imprint) | `/en/imprint` (`/imprint`) | `/impressum` |
| Data Processing Agreement (DPA) | `/en/dpa` (`/dpa`) | `/avv` |

Die englischen Rechtstexte (`server/recht_en.py`) sind Übersetzungen der deutschen Entwürfe mit **demselben Satz Platzhalter** `[[…]]`; die Betreiberangaben aus `COCKPIT_BETREIBER_NAME` usw. füllen sie genauso. Jede englische Rechtsseite sagt oben: „This English version is provided for convenience. In case of discrepancies the German version prevails.“ Offene Platzhalter zeigen dort „Draft – legal review required before publication“. Preise kommen auch hier nur aus `server/tarife.py`.

Pflege: Verwaltung › Impressum und Datenschutz hat unter den deutschen Feldern eigene **englische Felder** (Einstellungen `recht_*_en`; leer = eingebaute Vorlage). Die englischen Platzhalter, die nicht aus den Servereinstellungen kommen (`STAND_DATUM`, `GERICHTSSTAND_ORT`, `AUFSICHTSBEHOERDE`, `EMAIL_DIENST` …), müssen dort **zusätzlich** ausgefüllt werden. Pflegt man nur den deutschen Text, zeigt die englische Seite „The German version was updated; see the German version for the current text“ mit Link, bis die englische Fassung nachgezogen und gespeichert ist (Häkchen „Englische Fassung entspricht dem deutschen Stand“ bestätigt unveränderte Felder). Die englischen Texte rechtlich prüfen lassen wie die deutschen.

Die Preise stehen nur in `server/tarife.py` (`EURO`, `GRENZEN`; `abo.py` und die Preisseite lesen von dort). Ändert sich ein Preis, ändert man ihn dort **und** in Paddle (Preis-IDs in `COCKPIT_PADDLE_PREISE`). Die Vorschau (GitHub Pages) erzeugt dieselben Seiten statisch, auch die englischen unter `en/` (`en/pricing.html` usw.): `python entwurf/build_pages.py .`

**Checkliste**

Erledigt (im Code):
- [x] Öffentliche Preisseite mit Preis, Währung, Intervall, Leistungsumfang und Jahresersparnis
- [x] AGB mit Paddle als Wiederverkäufer/Merchant of Record
- [x] Widerrufs- und Rückerstattungsseite (EU, 14 Tage), Muster-Widerrufsformular
- [x] Datenschutzerklärung nennt Paddle
- [x] Impressum-Vorlage (erscheint jetzt auch ohne gespeicherten Text, mit Entwurfs-Hinweis)
- [x] Fußzeile mit allen Links auf Preise, AGB, Widerruf, Datenschutz, Impressum, AVV auf jeder öffentlichen Seite (Anmeldeseite, Preise, Rechtstexte, Desktop-App, Von-Jira-Seite, Kasse)
- [x] Produktbeschreibung („Was ist das Engineering Cockpit?“, „Was wird verkauft?“) auf der Anmeldeseite
- [x] Englische Fassung aller sechs Seiten (`/en/…`) mit Sprachumschalter, hreflang und englischer Fußzeile
- [x] Der Build warnt vor offenen `[[…]]`-Platzhaltern; jede Seite mit offenem Platzhalter zeigt oben „Entwurf – vor Veröffentlichung rechtlich prüfen“ (gelb markierte Stellen)

Vom Betreiber zu erledigen:
- [ ] **Betreiberangaben** in Render setzen (füllen die Platzhalter in allen Rechtstexten): `COCKPIT_BETREIBER_NAME`, `COCKPIT_BETREIBER_STRASSE`, `COCKPIT_BETREIBER_PLZ_ORT`, `COCKPIT_BETREIBER_LAND`, `COCKPIT_KONTAKT_EMAIL`, `COCKPIT_KONTAKT_TELEFON` (oder Zeile im Impressum streichen), `COCKPIT_VERTRETEN_DURCH` (nur bei Firmen), `COCKPIT_REGISTER_EINTRAG` (falls vorhanden), `COCKPIT_UST_IDNR` (falls vorhanden), `COCKPIT_DATENSCHUTZ_EMAIL`
- [ ] **Übrige Platzhalter** in der Verwaltung › Rechtstexte ausfüllen: `STAND_DATUM`, `GERICHTSSTAND_ORT`, `AUFSICHTSBEHOERDE` (zuständige Datenschutzbehörde), `DATENSCHUTZBEAUFTRAGTER` (Zeile streichen, wenn keiner benannt ist), `EMAIL_DIENST`, `EMAIL_DIENST_ORT`, `LOG_TAGE` (Vorschlag 14), `BACKUP_TAGE` (Vorschlag 7), `PAPIERKORB_TAGE` (Vorschlag 30), `WIEDERHERSTELLUNG_TEST_INTERVALL`, `KULANZ_ERSTATTUNG_UNTERNEHMER` (Kulanzregel für Business, z. B. „Auf Anfrage binnen 14 Tagen nach dem ersten Kauf“)
- [ ] Die **englischen** Platzhalter in der Verwaltung ausfüllen (eigene englische Felder, siehe oben) – oder im englischen Text streichen
- [ ] Alle Rechtstexte **rechtlich prüfen lassen**, deutsch und englisch (AGB, Widerrufsbelehrung inkl. Wertersatz bei sofortigem Leistungsbeginn, Datenschutz, Impressum). Erst danach ist der Entwurfs-Hinweis weg.
- [ ] Prüfen, dass im Impressum zusätzlich zur E-Mail ein zweiter schneller Kontaktweg steht (Telefon oder Kontaktformular).
- [ ] Preise in Paddle (Catalog) stimmen mit `tarife.py` überein; Steuer „inklusive“ für Pro/Pro Plus, „exklusiv“ für Business.
- [ ] Domain unter Paddle › *Website approval* eintragen und prüfen lassen; Seiten vorher selbst öffnen: `/preise`, `/nutzungsbedingungen`, `/widerruf`, `/datenschutz`, `/impressum` (kein „Entwurf“-Hinweis, keine gelben `[[…]]`).
- [ ] Nach der Freigabe `COCKPIT_PADDLE_UMGEBUNG=live` und `COCKPIT_ABO=1` setzen (siehe oben).

## Passwort vergessen

Solange kein Mailversand angebunden ist (kommt mit Microsoft Graph), läuft es über die Admins:

1. Auf der Anmeldeseite „Passwort vergessen?“ und die E-Mail eingeben. Die Antwort ist immer gleich, auch für unbekannte Adressen.
2. Alle Admins bekommen eine Nachricht in die Glocke. In der Verwaltung steht die Anfrage unter „Passwort-Anfragen“.
3. „Link erzeugen“ macht einen Link, der 24 Stunden und nur einmal gilt. Ein neuer Link macht ältere ungültig. Der Admin schickt ihn persönlich (z. B. per Teams) und kennt das neue Passwort nie.
4. Mit dem Link setzt die Person ihr Passwort selbst. Alle bisherigen Anmeldungen dieser Person enden.

**Notfall, wenn der einzige Admin sein Passwort vergessen hat:** auf dem Server-Rechner

```
python server\passwort_link.py vorname.nachname@firma.de
```

Das Skript gibt den Link direkt aus.

## Feedback auswerten

Rückmeldungen der Nutzer landen in der Tabelle `feedback`. Auswerten darf nur der Haupt-Admin der Plattform, in der Verwaltung unter „Rückmeldungen“ oder über die Schnittstelle (damit Claude große Mengen bündeln kann).

1. **Schlüssel anlegen:** als Haupt-Admin unter Profil › Schnittstellen einen API-Schlüssel mit Recht „schreiben“ erzeugen (nur lesen reicht für den Export). Header: `Authorization: Bearer ec_…`.
2. **Export holen:** `GET /api/v1/admin/feedback/export` liefert alle offenen Meldungen (Status neu, geprüft, geplant) als JSON: `id, art, titel, was, erwartet, passiert, ort, stimmen, erstellt` sowie `status, prio, thema, doppelt_von`. Ohne Personen- und Firmendaten; E-Mail-Adressen im Freitext sind geschwärzt.
3. **Bündeln und bewerten:** den Export an Claude geben, mit der Bitte: gleiche Anliegen zu Themen bündeln, Doppelte benennen (welche Nummer ist das Original), Priorität P1 bis P3 vorschlagen, Antworttext für erledigte oder abgelehnte Meldungen entwerfen.
4. **Zurückschreiben:** `POST /api/v1/admin/feedback/sammel` mit
   ```json
   {"aenderungen": [
     {"id": 12, "thema": "Einladen per Link", "prio": "P2", "status": "geplant"},
     {"id": 15, "doppelt_von": 12, "antwort": "Das gibt es schon als Wunsch, danke!"}
   ]}
   ```
   Höchstens 200 Änderungen je Aufruf. Möglich sind `status` (neu, geprueft, geplant, umgesetzt, abgelehnt, doppelt), `prio` (P1, P2, P3 oder null), `thema`, `doppelt_von`, `antwort`, `oeffentlich`. Bei `doppelt_von` gehen die Stimmen auf das Original über, der Status wird „doppelt“. Die Antwort enthält `ok` (Anzahl) und `fehler` (je Eintrag). Einzeln: `PATCH /api/v1/admin/feedback/{id}`.
5. **Absender erfahren es:** Hat eine Meldung eine `antwort` und ändert sich Status oder Antwort, bekommt die Person eine Nachricht in die Glocke und sieht sie unter „Meine Rückmeldungen“.
6. **Öffentlich:** Mit `oeffentlich: true` erscheint eine Meldung (nur Titel, Art, Stimmen, Status) als Vorschlag bei allen Nutzern, auch anderer Firmen. Vorher prüfen, dass im Titel keine Firmeninterna stehen.

Datenschutz: Meldungen sind für andere Nutzer nur in der eigenen Firma (oder öffentlich markiert) sichtbar, nie mit Absender. Bei Kontolöschung bleibt der Text anonym.
