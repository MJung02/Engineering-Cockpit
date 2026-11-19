# Engineering Cockpit als offene Plattform – Konzept

Stand 19.11.2026 · Grundlage für den Umbau von „ein Server, alle sehen alles“ zu „jeder nutzt es frei, Firmen haben einen eigenen Bereich“.

## Zielbild

```
Plattform (öffentlich, HTTPS)
├── Person 1 … Person n        Privatkonto, kostenlos, sofort nutzbar
├── Firma 1                    Firmenbereich mit 1–300 Mitarbeitern
├── Firma 2                    Firmenbereich mit 1–1000 Mitarbeitern
└── …
```

## Kontoarten

| | Privatperson | Firma |
|---|---|---|
| Anlegen | selbst: E-Mail + Passwort, Google, Apple, Facebook | Firmen-Admin legt den Firmenbereich an; Mitarbeiter per Microsoft-SSO (Entra) oder Einladung |
| Sieht | eigene Aufgaben und Projekte, Projekte, in die er per Link eingeladen ist | dazu alles, was die Firma für ihn freigibt |
| Teams, Organigramm | – | ja, Teams entstehen aus dem Organigramm (Entra) |
| Freigaben durch Chefs, Projektanträge | – | ja |
| Aufgaben an Team / andere Person geben | nur an Projektmitglieder | an Teams und Personen der Firma, mit Annahme bzw. Freigabe |
| „Warten auf“ | nur Personen aus gemeinsamen Projekten | alle der Firma |
| Mail, Kalender | im Desktop-Programm über das eigene Postfach | zentral über Microsoft Graph, von der IT der Firma eingerichtet |
| Verwaltung | Profil | Firmen-Verwaltung: Benutzer, SSO, Organigramm, Freigabewege, Schnittstellen |

Eine Person kann beides sein: ihr Privatbereich bleibt privat, die Firmenprojekte sieht nur die Firma.

## Datentrennung (der eigentliche Umbau)

Heute: Der Server liefert jedem angemeldeten Nutzer alle nicht-privaten Objekte. Für eine offene Plattform ist das ausgeschlossen.

Neu: Jedes Objekt gehört zu genau einem **Bereich** (`bereich_id`: Privatbereich einer Person oder Firmenbereich). Der Server liefert nur, was der Nutzer sehen darf:

1. **Projektdaten** (Aufgaben, Plan, Dokumente, Risiken …): nur an Projektmitglieder.
2. **Persönliches** (To-dos, Aufgaben „ohne Projekt“, Einstellungen): nur an den Besitzer.
3. **Firmendaten** (Teams, Organigramm, Anträge, Freigabewege): nur an Mitglieder dieser Firma.
4. **Nachrichten**: nur an Empfänger und Absender (wie heute).

Die Prüfung macht ausschließlich der Server. Die Oberfläche blendet nur aus, was es für die Kontoart nicht gibt.

## Anmeldung

- **Plattformweit:** E-Mail + Passwort, Google, Apple, Facebook (Zugangsdaten trägt der Plattform-Betreiber ein).
- **Je Firma:** Microsoft-SSO mit dem Firmen-Mandanten. Die IT trägt Client-ID und Geheimnis in der Firmen-Verwaltung ein. Mitarbeiter mit Firmenadresse landen automatisch im Firmenbereich.
- Grundbau dafür ist fertig (`server/sso.py`). Er wird von „ein Satz Einstellungen“ auf „je Firma“ erweitert.

## Mail und Kalender

- **Web:** nur, wenn die Firma die Graph-Schnittstelle bereitstellt (Server liest mit Zustimmung der IT).
- **Desktop-Programm (Electron, .exe):** dieselbe Oberfläche als installierbares Programm. Es meldet sich mit dem eigenen Microsoft-Konto an und liest das eigene Postfach über Graph mit delegierten Rechten. Daraus macht es Aufgaben und Entwürfe, ohne dass der Server Mails sieht. Je nach Firmenrichtlinie braucht auch das eine einmalige Zustimmung der IT.

## Schnittstellen

- **REST-API v1:** gibt es für die eigene Oberfläche. Neu dazu: API-Schlüssel je Firma und Person, fachliche Endpunkte (Projekte, Aufgaben), Begrenzung der Aufrufe, Webhooks.
- **MCP-Server:** neu. KI-Assistenten lesen und schreiben mit den Rechten des Nutzers (baut auf der API auf).
- **KI:** heute regelbasiert im Browser. Neu: KI-Dienst auf dem Server (Anthropic-API, später lokales Modell für Firmen, die keine Cloud wollen), je Firma ein- und ausschaltbar.

## Reihenfolge

| Stufe | Inhalt | Warum zuerst |
|---|---|---|
| 1 ✓ | Datentrennung am Server: Projektdaten nur für Mitglieder, Aufgaben ohne Projekt nur für Ersteller und Verantwortliche, Personenliste nur Projektpartner, eindeutige Kennungen (erledigt 19.11.2026) | Ohne das darf nichts öffentlich gehen |
| 2 ✓ | Kontoart steuert die Oberfläche: Privat ohne Teams, Team-Vergabe, Chef-Freigaben, Team-Kapazität, Vertretung, Anträge; „Warten auf“ nur Projektpartner (erledigt 19.11.2026) | Sichtbarer Unterschied Privat/Firma |
| 3 | Firmenbereich anlegen, Mitarbeiter einladen, Firmen-Verwaltung wie in der Vorlage, SSO je Firma | Firmen können starten |
| 4 | Organigramm → Teams, Freigabewege, Aufgaben an Teams/Personen vergeben | Firmenfunktionen |
| 5 | Betrieb im Internet: HTTPS, Domain, Rate-Limits, Datenschutz (Impressum, AVV), Sicherung | Online stellen |
| 6 | REST-API mit Schlüsseln, MCP-Server, KI-Dienst | Erweiterungen |
| 7 | Desktop-Programm mit Mail | Mail ohne IT-Schnittstelle |
