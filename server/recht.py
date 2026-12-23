"""Rechtstexte: Impressum, Datenschutzerklärung, Nutzungsbedingungen (AGB), Widerruf und Rückerstattung, AVV.

Vom Plattform-Admin gepflegt, öffentlich unter /impressum, /datenschutz, /nutzungsbedingungen, /widerruf und /avv.
Text-Format: Leerzeile = neuer Absatz, Zeile mit „# “ = Überschrift, „## “ = Unterüberschrift, „- “ = Aufzählung.
Die Vorlagen sind ein Startpunkt mit Platzhaltern der Form [[NAME]] und ersetzen keine Rechtsberatung. Betreiberangaben
(BETREIBER_NAME, KONTAKT_EMAIL …) setzt der Betreiber in den Einstellungen (COCKPIT_BETREIBER_NAME usw.); sie füllen die Platzhalter
in allen Texten. Solange irgendwo ein [[Platzhalter]] steht, trägt die Seite den Hinweis „Entwurf – vor Veröffentlichung rechtlich prüfen“.
Ohne Datenbank nutzbar (db wird erst beim Lesen und Speichern geladen), damit entwurf/build_pages.py dieselben Seiten statisch erzeugt.

Englische Fassung (/en/terms, /en/refund, /en/privacy, /en/imprint, /en/dpa; Texte in recht_en.py): Sie hat eigene Felder in der Verwaltung
(Einstellungen recht_*_en). Ist dort nichts gespeichert, gilt die fest eingebaute englische Vorlage. Damit eine veraltete englische Fassung nie
unbemerkt neben einem gepflegten deutschen Text steht, merkt sich der Server beim Speichern der englischen Fassung einen Fingerabdruck des
gerade gültigen deutschen Textes (recht_*_en_stand). Weicht der gepflegte deutsche Text davon ab, zeigt die englische Seite den Hinweis
„The German version was updated; see the German version for the current text“ mit Link auf die deutsche Seite.
"""
import hashlib
import html

import oeffentlich
import recht_en

VORLAGE_IMPRESSUM = """# Impressum

Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)

[[BETREIBER_NAME]]
[[BETREIBER_STRASSE]]
[[BETREIBER_PLZ_ORT]]
[[BETREIBER_LAND]]

## Kontakt
E-Mail: [[KONTAKT_EMAIL]]
Telefon: [[KONTAKT_TELEFON]]

## Vertreten durch
[[VERTRETEN_DURCH]]

## Registereintrag
[[REGISTER_EINTRAG]]

## Umsatzsteuer-ID
[[UST_IDNR]]

## Verantwortlich für den Inhalt
[[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]]

## Verbraucherstreitbeilegung
Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
"""

VORLAGE_DATENSCHUTZ = """# Datenschutzerklärung

## Auf einen Blick
- Wir speichern, was du für deine Arbeit im Cockpit brauchst: dein Konto und die Inhalte, die du anlegst. Mehr nicht.
- Keine Werbung, kein Tracking, keine Analyse-Cookies, kein Verkauf von Daten.
- Server und Datenbank stehen in der EU (Frankfurt am Main bzw. EU-Rechenzentrum).
- Die KI-Funktionen laufen auf unserem eigenen Server. Deine Inhalte trainieren kein KI-Modell.
- Privatkonto: Wir sind für deine Daten verantwortlich. Firmenkonto: Deine Firma ist für die Arbeitsinhalte verantwortlich, wir verarbeiten sie in ihrem Auftrag (Auftragsverarbeitungsvertrag unter /avv).
- Deine Daten lädst du jederzeit unter Profil › Meine Daten herunter; dort löschst du auch dein Konto.

## 1. Wer verantwortlich ist
Anbieter des Engineering Cockpit ist [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], E-Mail [[KONTAKT_EMAIL]] (siehe Impressum).
Datenschutzbeauftragter, falls benannt: [[DATENSCHUTZBEAUFTRAGTER]]

Wer für welche Daten verantwortlich ist, hängt davon ab, wie du das Cockpit nutzt:
- Privatkonto (Free, Pro, Pro Plus, ohne Firma): Wir sind Verantwortlicher im Sinne der DSGVO für alle Daten deines Kontos und deiner Projekte.
- Firmenkonto (Business, Testphase und jede Firma im Cockpit): Für die Arbeitsinhalte – Projekte, Aufgaben, Kommentare, Dateien, Abwesenheiten, Zeiten – ist deine Firma verantwortlich. Wir verarbeiten sie nur nach ihren Weisungen als Auftragsverarbeiter (Art. 28 DSGVO). Fragen zu diesen Daten richtest du am besten an deine Firma; erreichen sie uns, leiten wir sie weiter.
- Unabhängig vom Tarif sind wir selbst verantwortlich für die Daten, die wir für Betrieb und Vertrag brauchen: Anmeldedaten, Abrechnung, Support-Anfragen, Sicherheitsprotokolle und diese Website.

## 2. Welche Daten wir verarbeiten
### Was du uns gibst
- Konto und Profil: Name, E-Mail-Adresse, Passwort (nur als sicherer Hash, nie im Klartext), Kürzel, Profilbild (freiwillig), Profilangaben wie Rolle, Standort, Wochenarbeitszeit, Fähigkeiten und Einstellungen.
- Inhalte: Projekte, Aufgaben, Termine, Kommentare, Dateien, Nachrichten, Abwesenheiten und alles, was du sonst im Cockpit anlegst.
- Zustimmung: Zeitpunkt, zu dem du dieser Erklärung und den Nutzungsbedingungen zugestimmt hast.
- Support und Feedback: was du uns schreibst, und deine Kontaktdaten für die Antwort.
- Abrechnung (nur bei bezahlten Tarifen): Tarif, Zahl der Plätze (Business), Laufzeit, Zahlungsstatus sowie Kunden- und Abo-Nummer bei Paddle. Rechnungsadresse, USt-IdNr. und Zahlungsdaten (Karte, PayPal) erfasst Paddle selbst; Zahlungsdaten sehen wir nie.

### Was automatisch anfällt
- Anmeldung: ein Sitzungs-Cookie. Ohne „Angemeldet bleiben“ endet die Sitzung mit dem Browser, spätestens nach 12 Stunden; mit Häkchen nach 14 Tagen. Beim Abmelden wird sie sofort ungültig.
- Schutz vor Missbrauch: die IP-Adresse bei Anmelde-, Registrier- und Passwortanfragen, nur im Arbeitsspeicher des Servers und höchstens eine Stunde lang.
- Technische Protokolle: Zeitpunkt, aufgerufene Schnittstelle und Fehlermeldungen, um Störungen zu beheben ([[LOG_TAGE]] Tage).
- Verlauf: Änderungen an Aufgaben und Projekten mit Zeitpunkt und Person, damit dein Team nachvollziehen kann, wer was geändert hat.
- Änderungsprotokoll: Wer in einer Firma wann was verwaltet hat (Mitarbeiter, Rollen, Einstellungen, Projektleitung, Archivieren oder Löschen von Projekten, API-Schlüssel, Datenexport, Austritte), mit Zeitpunkt, Person und Name des Objekts, ohne Inhalte von Aufgaben oder Projekten und ohne IP-Adressen. Zweck sind Nachvollziehbarkeit und Sicherheit; nur Firmen-Admins der eigenen Firma sehen es. Aufbewahrung: 365 Tage.
- Meine Kontoaktivität: Deine Anmeldungen (mit Anmeldeweg), API-Schlüssel, Datenexporte, Passwortänderungen und Änderungen deiner Firmenzugehörigkeit, damit du Missbrauch an deinem Konto erkennst. Das siehst nur du, auch Privatkonten ohne Admin. Aufbewahrung: 365 Tage.

### Was wir von anderen erhalten
- Andere Nutzer: Wer dich einlädt oder dir eine Aufgabe zuweist, gibt uns deinen Namen und deine E-Mail-Adresse bzw. dein Kürzel.
- Anmeldung mit Google, Apple, Facebook oder Microsoft (nur wenn du das wählst): Kennung, Name und E-Mail-Adresse beim jeweiligen Anbieter.
- Verknüpfte Dienste (nur wenn du oder dein Admin sie einrichtet):
- Git-Dienste (GitHub, GitLab): Commits, Branches und Pull Requests, die eine Aufgaben-Kennung enthalten.
- Google Kalender: Lesezugriff, um Abwesenheiten zu übernehmen. Wir speichern einen verschlüsselten Zugangsschlüssel und übernehmen nur Zeitraum und Art von Terminen, die nach Abwesenheit aussehen. Die Verbindung trennst du jederzeit. Die Nutzung und Weitergabe von Informationen, die wir über Google-APIs erhalten, hält sich an die Google API Services User Data Policy einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use): Wir verwenden diese Daten nur für die beschriebene Abwesenheitsübernahme, geben sie nicht weiter, nutzen sie nicht für Werbung und nicht zum Training von KI-Modellen.
- Desktop-App: liest Termine und – nur wenn du „KI-Hilfe mit Outlook“ einschaltest – ungelesene Mails aus Outlook sowie Abwesenheiten aus Outlook oder dem Apple Kalender auf deinem Rechner. An uns geht nur, was du übernimmst oder wofür du einen Entwurf anforderst.

## 3. Wofür und auf welcher Rechtsgrundlage
- Dienst bereitstellen, Konto führen, Inhalte speichern und mit deinem Team abgleichen, Benachrichtigungen schicken, Support leisten, Tarif abrechnen: Vertrag (Art. 6 Abs. 1 lit. b DSGVO).
- Sicherheit, Schutz vor Missbrauch, Fehlerbehebung, Nachweis von Zustimmungen, Verbesserung des Dienstes anhand von Fehlerprotokollen: berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).
- Verknüpfte Dienste (Kalender, Outlook-Mails, Anmeldung über Drittanbieter): deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), widerrufbar durch Trennen der Verbindung.
- Rechnungen aufbewahren, Anfragen von Behörden beantworten: rechtliche Pflicht (Art. 6 Abs. 1 lit. c DSGVO).
- Für Firmenkonten verarbeiten wir die Arbeitsinhalte auf Weisung deiner Firma (Art. 28 DSGVO); deren Rechtsgrundlage legt deine Firma fest.
Werbung per E-Mail schicken wir nur mit deiner ausdrücklichen Einwilligung.

## 4. Firmenkonten: was deine Firma sieht und steuert
- Du wirst Mitglied einer Firma, wenn dich ihr Admin einlädt oder du dich über die Firmenanmeldung (z. B. Microsoft mit Firmen-Domain) anmeldest.
- Firmen-Admins sehen Mitgliederliste, Rollen, Teams, Abwesenheiten und die Projekte der Firma. Sie legen u. a. fest, wer Freigaben erteilt, ob Abwesenheiten eingetragen werden und ob die KI genutzt wird, und sie können Mitglieder aus der Firma entfernen.
- Deine als privat markierten Aufgaben sieht niemand außer dir – auch kein Admin. Kollegen und Vorgesetzte sehen dort nur „privat“ und die Dauer.
- Verlässt du die Firma, bleiben deine Beiträge in den Firmenprojekten erhalten; dein privates Konto bleibt bestehen.

## 5. KI-Funktionen
Zusammenfassungen, Protokolle, Vorschläge und Antwortentwürfe erstellt ein Sprachmodell auf unserem eigenen Server. Inhalte gehen dafür nicht an fremde KI-Anbieter und werden nicht zum Training eines Modells verwendet. Firmen können die KI für ihre Mitarbeitenden abschalten. KI-Ergebnisse sind Vorschläge: Du entscheidest, was übernommen oder versendet wird.

## 6. An wen Daten gehen
- Andere Nutzer: Mitglieder deiner Projekte und deiner Firma sehen deinen Namen, dein Kürzel, dein Profilbild (falls du eins hochlädst) und deine Beiträge dort. Wen du einlädst, entscheidest du.
- Dienstleister (Auftragsverarbeiter nach Art. 28 DSGVO):
- Render Services, Inc. – Betrieb der Anwendung, Rechenzentrum Frankfurt am Main.
- Neon Inc. – Datenbank, Rechenzentrum in der EU.
- [[EMAIL_DIENST]] – Versand von Einladungen, Passwort-Links und Benachrichtigungen.
- GitHub, Inc. – Bereitstellung der Installationsdateien der Desktop-App (ohne Kontodaten).
Neue Dienstleister kündigen wir Firmenkunden mindestens 30 Tage vorher an (siehe AVV).
- Paddle.com Market Ltd, London (Vereinigtes Königreich, mit Angemessenheitsbeschluss der EU-Kommission): Bezahlte Tarife verkauft Paddle als unser Wiederverkäufer (Merchant of Record). Paddle ist für Bestellung, Zahlung, Rechnung und Umsatzsteuer selbst verantwortlich und erhebt dafür Name, E-Mail-Adresse, Rechnungsadresse, USt-IdNr. und Zahlungsdaten; es gilt die Datenschutzerklärung von Paddle. Wir übermitteln Paddle nur die Kennung deines Kontos bzw. deiner Firma, damit die Buchung zugeordnet wird.
- Von euch angebundene Dienste: Richtet eine Projektleitung Benachrichtigungen an Microsoft Teams, Slack, Discord, Google Chat oder einen eigenen Webhook ein, schicken wir dorthin die gewählten Ereignisse (z. B. Aufgabentitel, Kennung, Kommentartext, Name der handelnden Person, Release-Notes). Diese Weitergabe veranlasst ihr selbst; für den Zieldienst gelten dessen Bedingungen.
- Behörden: nur, wenn ein Gesetz uns dazu verpflichtet. Firmenkunden informieren wir darüber, soweit das erlaubt ist.
- Unternehmensübergang: Bei Verkauf oder Fusion gehen Daten nur unter Wahrung dieser Erklärung über; wir informieren dich vorher.
Wir verkaufen keine Daten und geben sie nicht für Werbung weiter.

## 7. Übermittlung außerhalb der EU
Unsere Dienstleister Render, Neon und GitHub haben ihren Sitz in den USA. Die Daten liegen in der EU, ein Zugriff aus den USA ist aber nicht ausgeschlossen. Wir stützen uns auf das EU-US Data Privacy Framework (Art. 45 DSGVO) und ergänzend auf die EU-Standardvertragsklauseln (Art. 46 DSGVO).

## 8. Sicherheit
Verbindungen sind verschlüsselt (HTTPS). Passwörter speichern wir nur als Hash, Zugangsschlüssel zu verknüpften Diensten verschlüsselt. Welche Daten jemand sehen und ändern darf, prüft der Server bei jeder Anfrage anhand von Projektrolle und Firma. Anmeldungen sind gegen Durchprobieren geschützt. Einzelheiten stehen in den technischen und organisatorischen Maßnahmen (Anlage 2 des AVV). Absolute Sicherheit kann im Internet niemand garantieren; Sicherheitsvorfälle melden wir nach den gesetzlichen Fristen.

## 9. Wie lange wir Daten speichern
- Konto und Inhalte (Privatkonto): solange dein Konto besteht. Löschst du es, entfernen wir deine privaten Daten sofort. Was du mit anderen geteilt hast, bleibt deren Projekt erhalten; dein Name wird dort durch „Gelöschte Person“ ersetzt.
- Bezahlte Tarife (Pro, Pro Plus, Business): Nach Vertragsende bleiben mit anderen geteilte Projekte 30 Tage lesbar und exportierbar; danach können wir sie löschen. Abrechnungsdaten bewahrt Paddle nach den Aufbewahrungspflichten des Handels- und Steuerrechts auf.
- Datensicherungen: werden nach [[BACKUP_TAGE]] Tagen überschrieben; bis dahin sind gelöschte Daten dort noch enthalten, aber nicht mehr in Benutzung.
- Gelöschte Aufgaben und Projekte: liegen [[PAPIERKORB_TAGE]] Tage im Papierkorb und lassen sich wiederherstellen, danach werden sie endgültig gelöscht.
- Rechnungen und Buchungsbelege: 10 Jahre (§ 147 AO, § 257 HGB).
- IP-Adressen zum Missbrauchsschutz: höchstens 1 Stunde; technische Protokolle: [[LOG_TAGE]] Tage.
- Änderungsprotokoll und Kontoaktivität: 365 Tage, danach löschen wir sie automatisch. Löschst du dein Konto, löschen wir deine Kontoaktivität sofort; im Änderungsprotokoll deiner Firma steht dein Name dann als „Gelöschte Person“.

## 10. Deine Rechte und Wahlmöglichkeiten
Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO).
- Selbst erledigen: Unter Profil › Meine Daten lädst du alle deine Daten als Datei herunter und löschst dein Konto. Verknüpfte Dienste trennst du dort, wo du sie verbunden hast.
- Einwilligungen widerrufst du jederzeit mit Wirkung für die Zukunft.
- Gegen Verarbeitungen aus berechtigtem Interesse kannst du aus Gründen deiner besonderen Situation widersprechen.
- Bei Firmenkonten entscheidet deine Firma über die Arbeitsinhalte; wende dich zuerst an sie. Wir unterstützen sie dabei.
- Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. [[AUFSICHTSBEHOERDE]].
Wir antworten innerhalb eines Monats. Rechte anderer Personen können eine Auskunft im Einzelfall einschränken.

## 11. Cookies
Wir setzen nur technisch notwendige Cookies: die Anmeldung (Sitzung) und während einer Anmeldung über Drittanbieter oder der Kalender-Verbindung einen kurzlebigen Prüfwert. Es gibt keine Werbe-, Analyse- oder Tracking-Cookies, deshalb fragen wir dich auch nicht nach einer Cookie-Einwilligung.

## 12. Kinder
Das Cockpit richtet sich an Personen ab 16 Jahren. Erfahren wir, dass ein jüngeres Kind ein Konto angelegt hat, löschen wir es.

## 13. Änderungen dieser Erklärung
Wesentliche Änderungen teilen wir dir vorher per E-Mail oder in der App mit. Die jeweils gültige Fassung steht unter /datenschutz.

## 14. Kontakt
Fragen zum Datenschutz und zur Ausübung deiner Rechte: [[DATENSCHUTZ_EMAIL]]

Stand: [[STAND_DATUM]]
"""

VORLAGE_NUTZUNG = """# Nutzungsbedingungen (AGB)

## 1. Anbieter und Geltung
Anbieter des Engineering Cockpit ist [[BETREIBER_NAME]] (siehe Impressum). Diese Bedingungen gelten für Privatpersonen (Verbraucher) und Firmen (Unternehmer), die das Cockpit im Browser oder als Desktop-App nutzen. Für Firmen gilt zusätzlich der Auftragsverarbeitungsvertrag (/avv).

## 2. Leistung
- Das Cockpit ist ein Werkzeug für Projekte, Aufgaben, Termine und Zusammenarbeit, auch über Firmengrenzen hinweg.
- Wir entwickeln das Cockpit weiter. Funktionen können sich ändern; wesentliche Einschränkungen bezahlter Funktionen kündigen wir mindestens 4 Wochen vorher an.

## 3. Tarife
- Free (0 €): für Privatpersonen; allein arbeiten, Umfang laut Preisseite (derzeit bis 3 eigene Projekte, 100 MB). Ohne Gewähr einer bestimmten Verfügbarkeit.
- Pro (3 € im Monat) und Pro Plus (6 € im Monat): für Privatpersonen und Selbstständige. Pro mit einer weiteren Person in deinen Projekten, Pro Plus mit einem Team aus bis zu 5 eingeladenen Personen, die dafür nichts zahlen. Weitere Leistungen laut Preisseite.
- Business (10 € je Nutzer und Monat): nur für Firmen (Unternehmer im Sinne von § 14 BGB). Beliebig viele Personen, auch aus anderen Firmen, dazu Anmeldung über das Firmenkonto (SSO). Ein Platz ist eine Person der Firma.
- Jahresabos kosten 10 Monatsbeiträge. Preise für Free, Pro und Pro Plus einschließlich, für Business zuzüglich gesetzlicher Umsatzsteuer.
- Testphase: Jede neue Firma kann Business 30 Tage kostenlos testen. Die Testphase endet automatisch und wird nur zu einem bezahlten Tarif, wenn ein Firmen-Admin ausdrücklich bestellt.
- Bestellung und Abrechnung: Bezahlte Tarife kaufst du bei Paddle.com Market Ltd (Paddle), unserem Wiederverkäufer und Merchant of Record. Paddle ist beim Kauf dein Verkäufer: Paddle stellt die Rechnung, zieht die Zahlung ein, führt die Umsatzsteuer ab und wickelt Erstattungen ab. Wir erbringen den Dienst. Für den Kauf gelten zusätzlich die Bedingungen von Paddle für Käufer, die dir die Kasse vor der Zahlung anzeigt. Abrechnung im Voraus für den gewählten Zeitraum; Wechsel des Tarifs oder der Zahl der Plätze wird anteilig sofort verrechnet.
- Reicht ein Tarif nicht mehr (z. B. nach Ablauf), bleiben mit anderen geteilte Projekte lesbar und exportierbar, aber schreibgeschützt, bis wieder gebucht oder Personen entfernt werden.

## 4. Konto
- Du brauchst ein Konto mit echter E-Mail-Adresse. Halte dein Passwort geheim und nutze „Angemeldet bleiben“ nicht an fremden oder geteilten Rechnern. Für Handlungen über dein Konto bist du verantwortlich.
- Firmen-Admins verwalten die Konten ihrer Firma und sind für Einladungen und Rechte in ihrer Firma verantwortlich.

## 5. Deine Inhalte
- Was du anlegst, bleibt deins bzw. das deiner Firma. Du räumst uns nur die Rechte ein, die wir brauchen, um es zu speichern, abzugleichen und den Personen zu zeigen, mit denen du es teilst.
- Wir nutzen deine Inhalte nicht zum Training von KI-Modellen und nicht für Werbung.
- Keine rechtswidrigen Inhalte, keine Schadsoftware, kein Ausspähen fremder Konten, kein automatisiertes Überlasten des Dienstes.
- Du kannst deine Daten jederzeit unter Profil › Meine Daten herunterladen.

## 6. Verbraucher: Widerrufsrecht
Bestellst du Pro oder Pro Plus als Verbraucher, kannst du den Vertrag innerhalb von 14 Tagen ohne Angabe von Gründen widerrufen. Der Widerruf und die Erstattung laufen über Paddle als Verkäufer. Die vollständige Widerrufsbelehrung, das Muster-Widerrufsformular und unsere Regeln zur Rückerstattung stehen unter /widerruf. Business ist nur für Unternehmer; dafür gilt kein gesetzliches Widerrufsrecht.

## 7. Laufzeit, Kündigung und Daten nach Vertragsende
- Free: Du beendest die Nutzung jederzeit, indem du dein Konto löschst.
- Pro, Pro Plus und Business: Monatsabos sind zum Ende des Monats, Jahresabos zum Ende des Vertragsjahres kündbar; ohne Kündigung verlängern sie sich um denselben Zeitraum. Verbraucher können nach der ersten Laufzeit jederzeit mit einer Frist von einem Monat kündigen. Kündigen geht im Cockpit unter Profil › Abo › „Rechnungen, Zahlungsart, Kündigen“.
- Nach Vertragsende gilt Free bzw. für die Firma der eigene Tarif ihrer Personen. Mit anderen geteilte Projekte bleiben 30 Tage lesbar und exportierbar, aber schreibgeschützt; danach können wir sie löschen. Eigene Projekte bleiben.
- Wir können Konten bei schwerem Verstoß gegen diese Bedingungen sperren oder kündigen; im Regelfall nach vorheriger Warnung.

## 8. Haftung
Wir haften unbeschränkt bei Vorsatz, grober Fahrlässigkeit und Verletzung von Leben, Körper oder Gesundheit sowie nach dem Produkthaftungsgesetz. Bei leichter Fahrlässigkeit haften wir nur für die Verletzung wesentlicher Vertragspflichten, begrenzt auf den vorhersehbaren, vertragstypischen Schaden; gegenüber Unternehmern zusätzlich begrenzt auf die Entgelte der letzten 12 Monate. Sichere wichtige Daten zusätzlich über den Export.

## 9. Datenschutz
Wie wir mit Daten umgehen, steht in der Datenschutzerklärung (/datenschutz), für Firmen zusätzlich im Auftragsverarbeitungsvertrag (/avv).

## 10. Schluss
Es gilt deutsches Recht; zwingende Verbraucherschutzvorschriften deines Wohnsitzlandes bleiben unberührt. Gerichtsstand für Unternehmer ist [[GERICHTSSTAND_ORT]]. Änderungen dieser Bedingungen teilen wir mindestens 4 Wochen vorher per E-Mail mit. Wesentliche Änderungen (z. B. an Preis oder Leistungsumfang) gelten nur mit deiner Zustimmung; stimmst du nicht zu, kannst du zum Änderungszeitpunkt kündigen.

Stand: [[STAND_DATUM]]
"""

VORLAGE_WIDERRUF = """# Widerruf und Rückerstattung

Stand: [[STAND_DATUM]]

## Auf einen Blick
- Als Verbraucher in der EU kannst du Pro oder Pro Plus innerhalb von 14 Tagen nach dem Kauf ohne Angabe von Gründen widerrufen.
- Wir erstatten den gezahlten Preis innerhalb von 14 Tagen nach Zugang deines Widerrufs, auf demselben Zahlungsweg. Die Erstattung läuft über Paddle, unseren Wiederverkäufer.
- Free ist kostenlos und braucht keinen Widerruf. Die Testphase für Firmen kostet nichts und endet von selbst.
- Kündigen kannst du jederzeit unter Profil › Abo. Das beendet das Abo zum Ende der bezahlten Laufzeit.

## 1. Wer verkauft
Bezahlte Tarife kaufst du bei Paddle.com Market Ltd (Paddle). Paddle ist Wiederverkäufer und Merchant of Record: Paddle schließt den Kaufvertrag mit dir, zieht die Zahlung ein, stellt die Rechnung und zahlt Erstattungen aus. Den Dienst selbst (Engineering Cockpit) erbringt [[BETREIBER_NAME]]. Kontaktdaten von Paddle stehen in deiner Bestellbestätigung und Rechnung sowie unter paddle.net.

## 2. Widerrufsrecht für Verbraucher
Verbraucher ist, wer den Tarif zu Zwecken kauft, die überwiegend weder seiner gewerblichen noch seiner selbstständigen beruflichen Tätigkeit zugerechnet werden können. Das betrifft vor allem Pro und Pro Plus.

### Widerrufsbelehrung
Du hast das Recht, binnen 14 Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt 14 Tage ab dem Tag des Vertragsabschlusses, also ab dem Kauf.

Um dein Widerrufsrecht auszuüben, musst du uns oder Paddle mit einer eindeutigen Erklärung (z. B. ein Brief oder eine E-Mail) über deinen Entschluss, diesen Vertrag zu widerrufen, informieren:
- Per E-Mail an [[KONTAKT_EMAIL]]. Wir leiten deinen Widerruf an Paddle weiter und bestätigen dir den Eingang.
- Oder direkt bei Paddle über paddle.net, mit der Bestellnummer aus deiner Rechnung.
- Oder per Post an [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], [[BETREIBER_LAND]].
Du kannst das Muster-Widerrufsformular unten verwenden, das aber nicht vorgeschrieben ist. Zur Wahrung der Widerrufsfrist reicht es aus, dass du die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absendest.

### Folgen des Widerrufs
Wenn du diesen Vertrag widerrufst, erstatten wir dir alle Zahlungen, die wir von dir erhalten haben, unverzüglich und spätestens binnen 14 Tagen ab dem Tag, an dem die Mitteilung über deinen Widerruf eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das du bei der ursprünglichen Transaktion eingesetzt hast; dir werden wegen dieser Rückzahlung keine Entgelte berechnet. Die Rückzahlung veranlasst Paddle.

Hast du verlangt, dass die Leistung während der Widerrufsfrist beginnen soll, so hast du uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem du uns von der Ausübung des Widerrufsrechts unterrichtest, bereits erbrachten Leistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Leistungen entspricht. Der Betrag wird von der Erstattung abgezogen.

Das gilt nur, wenn du ausdrücklich verlangt hast, dass wir vor Ablauf der Widerrufsfrist mit der Leistung beginnen. Sonst bekommst du den vollen Preis zurück.

### Muster-Widerrufsformular
Wenn du den Vertrag widerrufen willst, kannst du dieses Formular ausfüllen und zurücksenden:
- An: [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], E-Mail [[KONTAKT_EMAIL]]
- Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Dienstleistung: Abonnement Engineering Cockpit, Tarif (Pro / Pro Plus), Bestellnummer
- Bestellt am (*)
- Name des/der Verbraucher(s)
- Anschrift des/der Verbraucher(s)
- Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)
- Datum
(*) Unzutreffendes streichen.

## 3. Rückerstattung im Überblick
- Monatsabo und Jahresabo, Verbraucher: Widerruf binnen 14 Tagen nach dem ersten Kauf, Erstattung wie oben. Das gilt auch für den ersten Kauf eines Jahresabos.
- Verlängerungen: Dein Abo verlängert sich um denselben Zeitraum, wenn du nicht vorher kündigst. Eine laufende Laufzeit erstatten wir nicht anteilig, wenn du mitten im Zeitraum kündigst; du nutzt das Abo bis zum Ende der bezahlten Laufzeit weiter.
- Tarifwechsel und zusätzliche Plätze: Der Aufpreis wird anteilig sofort verrechnet (siehe Nutzungsbedingungen).
- Doppelte oder fehlerhafte Abbuchung: Schreib uns oder Paddle; zu viel gezahlte Beträge erstatten wir immer.
- Business (nur für Unternehmer): Es gibt kein gesetzliches Widerrufsrecht. Gekündigte Abos laufen bis zum Ende der bezahlten Laufzeit. Erstattungen sind eine Kulanz im Einzelfall: [[KULANZ_ERSTATTUNG_UNTERNEHMER]]
- Testphase (Firmen): kostenlos, wird nie automatisch zu einem bezahlten Tarif. Es gibt nichts zu erstatten.

## 4. Was nach der Erstattung passiert
Nach Widerruf oder Erstattung endet das bezahlte Abo, und dein Konto wechselt zu Free. Eigene Projekte bleiben. Mit anderen geteilte Projekte bleiben 30 Tage lesbar und exportierbar, aber schreibgeschützt (siehe Nutzungsbedingungen). Deine Daten exportierst du jederzeit unter Profil › Meine Daten.

## 5. Kontakt
Fragen zu Widerruf und Erstattung: [[KONTAKT_EMAIL]]. Fragen zu Zahlung und Rechnung beantwortet auch Paddle (paddle.net).
"""

VORLAGE_AVV = """# Auftragsverarbeitungsvertrag (AVV)

nach Art. 28 DSGVO zwischen der Firma, die das Engineering Cockpit nutzt (Verantwortlicher, „Kunde“), und [[BETREIBER_NAME]] (Auftragsverarbeiter, „Anbieter“).

Der Vertrag gilt für jede Firma im Cockpit und ist Teil der Nutzungsbedingungen. Er wird mit dem Anlegen der Firma bzw. der Bestellung eines Tarifs geschlossen. Auf Wunsch stellen wir eine unterschriebene Fassung bereit: [[KONTAKT_EMAIL]].

## 1. Gegenstand und Dauer
Der Anbieter verarbeitet personenbezogene Daten, die der Kunde und seine Nutzer im Cockpit speichern, ausschließlich zur Bereitstellung des Cockpits. Der Vertrag läuft so lange, wie der Kunde das Cockpit nutzt, einschließlich der Exportfrist nach Vertragsende (Nr. 8).

## 2. Weisungen
Der Anbieter verarbeitet die Daten nur auf dokumentierte Weisung des Kunden. Weisungen sind dieser Vertrag, die Nutzungsbedingungen und die Einstellungen, die der Kunde im Cockpit vornimmt (z. B. Rechte, KI an oder aus, Löschen). Hält der Anbieter eine Weisung für rechtswidrig, teilt er das unverzüglich mit. Eine Verarbeitung zu eigenen Zwecken – etwa Werbung oder das Training von KI-Modellen – findet nicht statt.

## 3. Vertraulichkeit
Personen, die beim Anbieter Zugriff auf Kundendaten haben, sind zur Vertraulichkeit verpflichtet. Zugriff erhalten nur Personen, die ihn für Betrieb oder Support brauchen, und nur so weit wie nötig.

## 4. Sicherheit
Der Anbieter trifft die technischen und organisatorischen Maßnahmen nach Anlage 2 und passt sie dem Stand der Technik an. Änderungen dürfen das Schutzniveau nicht senken.

## 5. Unterauftragsverarbeiter
Der Kunde stimmt den Unterauftragsverarbeitern in Anlage 3 zu. Neue Unterauftragsverarbeiter kündigt der Anbieter mindestens 30 Tage vorher per E-Mail an die Firmen-Admins an. Der Kunde kann in dieser Frist aus wichtigem datenschutzrechtlichem Grund widersprechen; finden die Parteien keine Lösung, kann der Kunde den betroffenen Tarif zum Wechsel außerordentlich kündigen. Der Anbieter verpflichtet jeden Unterauftragsverarbeiter vertraglich auf dieselben Datenschutzpflichten.

## 6. Unterstützung
Der Anbieter unterstützt den Kunden bei Anfragen betroffener Personen (Auskunft, Berichtigung, Löschung, Export), bei Datenschutz-Folgenabschätzungen und bei Anfragen der Aufsichtsbehörde. Viele Anfragen erledigt der Kunde selbst über die Admin- und Exportfunktionen. Erreicht eine Anfrage einer betroffenen Person oder Behörde den Anbieter, leitet er sie an den Kunden weiter, soweit gesetzlich erlaubt.

## 7. Datenpannen
Der Anbieter meldet dem Kunden eine Verletzung des Schutzes personenbezogener Daten unverzüglich, spätestens innerhalb von 48 Stunden, nachdem er sie bemerkt hat, mit den Angaben, die der Kunde für seine eigene Meldung (72 Stunden, Art. 33 DSGVO) braucht. Er ergreift sofort Maßnahmen zur Eindämmung und Aufklärung.

## 8. Löschung und Rückgabe
Während der Laufzeit kann der Kunde seine Daten jederzeit im Cockpit exportieren und löschen. Nach Vertragsende bleiben die Daten 30 Tage zum Export verfügbar und werden danach gelöscht. Datensicherungen werden innerhalb von [[BACKUP_TAGE]] Tagen überschrieben. Daten, die der Anbieter gesetzlich aufbewahren muss, sperrt er und verarbeitet sie nicht weiter.

## 9. Nachweise und Kontrollen
Der Anbieter stellt die zur Prüfung nötigen Informationen bereit (insbesondere Anlage 2 und auf Anfrage weitere Auskünfte). Vor-Ort-Prüfungen sind nach Absprache mit angemessener Vorankündigung (in der Regel 30 Tage) und höchstens einmal im Jahr möglich, außer nach einer Datenpanne oder auf Anordnung einer Behörde. Der Kunde trägt seine eigenen Kosten.

## 10. Ort der Verarbeitung
Die Daten werden in Rechenzentren in der EU gespeichert. Eine Übermittlung in Drittländer, auch durch Zugriff, erfolgt nur nach Art. 44 ff. DSGVO (Angemessenheitsbeschluss, insbesondere EU-US Data Privacy Framework, oder EU-Standardvertragsklauseln).

## 11. Haftung und Schluss
Es gilt Art. 82 DSGVO; im Übrigen die Haftungsregeln der Nutzungsbedingungen. Bei Widersprüchen geht dieser Vertrag den Nutzungsbedingungen vor, soweit es um den Schutz personenbezogener Daten geht. Es gilt deutsches Recht.

## Anlage 1: Beschreibung der Verarbeitung
- Betroffene Personen: Nutzer des Kunden (Mitarbeitende, Externe, Gäste) sowie Personen, deren Daten Nutzer im Cockpit erfassen (z. B. Kunden- und Lieferantenkontakte, Stakeholder).
- Datenarten: Name, E-Mail-Adresse, Kürzel, Rolle, Team, Profilangaben (z. B. Wochenarbeitszeit, Fähigkeiten), Abwesenheiten, Zeiten, Projekte, Aufgaben, Kommentare, Dateien, Nachrichten, Verlauf von Änderungen, Änderungsprotokoll der Firma (Zeitpunkt, Person, Aktion, Objektname; 365 Tage), Verknüpfungen zu Git-Diensten.
- Besondere Kategorien (Art. 9 DSGVO): sind nicht vorgesehen. Abwesenheiten werden nur als Art (z. B. „Krank“) ohne Diagnose erfasst. Der Kunde stellt sicher, dass Nutzer keine Gesundheitsdaten oder andere besondere Kategorien in Freitexte schreiben, soweit das nicht erlaubt ist.
- Art und Zweck: Speichern, Abgleichen, Anzeigen, Benachrichtigen, Auswerten (z. B. Auslastung), KI-Zusammenfassungen auf dem eigenen Server, Export und Löschen – zur Bereitstellung des Cockpits.
- Häufigkeit: laufend.

## Anlage 2: Technische und organisatorische Maßnahmen
- Zutritt und physische Sicherheit: Betrieb in zertifizierten Rechenzentren der Dienstleister (Anlage 3).
- Zugang: Anmeldung mit Passwort (gespeichert als Hash) oder Firmenanmeldung (SSO); Schutz gegen Durchprobieren; Sitzungen laufen ab und enden beim Abmelden sofort; Admin-Zugang nur für benannte Personen.
- Zugriff: Rechteprüfung auf dem Server bei jeder Anfrage nach Firma, Projektrolle und Freigaben; private Aufgaben nur für die eigene Person sichtbar; Datentrennung zwischen Firmen.
- Weitergabe: Transportverschlüsselung (HTTPS/TLS); Zugangsschlüssel zu verknüpften Diensten verschlüsselt gespeichert; keine Weitergabe an fremde KI-Anbieter.
- Eingabekontrolle: Verlauf aller Änderungen mit Zeitpunkt und Person; Änderungsprotokoll der Firma für ihre Firmen-Admins (Verwaltungsvorgänge, ohne Inhalte, 365 Tage).
- Verfügbarkeit: regelmäßige Datensicherungen; Wiederherstellung getestet [[WIEDERHERSTELLUNG_TEST_INTERVALL]].
- Trennung: Daten verschiedener Firmen sind logisch getrennt (Mandantenkennung, serverseitig geprüft).
- Überprüfung: automatische Tests für Rechte, Mandantentrennung und Anmeldung bei jeder Änderung der Software; Überprüfung dieser Maßnahmen mindestens jährlich.

## Anlage 3: Unterauftragsverarbeiter
- Render Services, Inc., San Francisco (USA) – Betrieb der Anwendung – Rechenzentrum Frankfurt am Main (EU)
- Neon Inc., San Francisco (USA) – Datenbank (PostgreSQL) – Rechenzentrum in der EU
- [[EMAIL_DIENST]] – Versand von Benachrichtigungen – [[EMAIL_DIENST_ORT]]

Stand: [[STAND_DATUM]]
"""

SCHLUESSEL = {'impressum': 'recht_impressum', 'datenschutz': 'recht_datenschutz', 'nutzungsbedingungen': 'recht_nutzung', 'widerruf': 'recht_widerruf', 'avv': 'recht_avv'}
VORLAGEN = {'impressum': VORLAGE_IMPRESSUM, 'datenschutz': VORLAGE_DATENSCHUTZ, 'nutzungsbedingungen': VORLAGE_NUTZUNG, 'widerruf': VORLAGE_WIDERRUF, 'avv': VORLAGE_AVV}
TITEL = {'impressum': 'Impressum', 'datenschutz': 'Datenschutzerklärung', 'nutzungsbedingungen': 'Nutzungsbedingungen (AGB)',
         'widerruf': 'Widerruf und Rückerstattung', 'avv': 'Auftragsverarbeitungsvertrag'}


def lesen(art, sprache='de'):
    import db
    return db.get_setting(SCHLUESSEL[art] + ('_en' if sprache == 'en' else ''), '') or ''


def speichern(art, text):
    import db
    db.set_setting(SCHLUESSEL[art], (text or '').strip()[:60000])


def _fingerabdruck(text):
    return hashlib.sha256((text or '').strip().encode('utf-8')).hexdigest()[:20]


def de_gepflegt(art):
    """Gepflegter deutscher Text, der von der eingebauten Vorlage abweicht; sonst ''."""
    t = lesen(art).strip()
    return '' if t == VORLAGEN[art].strip() else t


def en_veraltet(art):
    """True, wenn der deutsche Text gepflegt wurde, die englische Fassung aber nicht zu diesem Stand gespeichert wurde."""
    import db
    de = de_gepflegt(art)
    if not de:
        return False
    return not (lesen(art, 'en') and db.get_setting(SCHLUESSEL[art] + '_en_stand', '') == _fingerabdruck(de))


def speichern_en(art, text):
    """Englische Fassung speichern und den deutschen Stand dazu merken. Leer oder gleich der Vorlage (und deutsch ungepflegt) = Vorlage gilt."""
    import db
    t = (text or '').strip()[:60000]
    de = de_gepflegt(art)
    if not t or (t == recht_en.VORLAGEN[art].strip() and not de):
        t = ''
    db.set_setting(SCHLUESSEL[art] + '_en', t)
    db.set_setting(SCHLUESSEL[art] + '_en_stand', _fingerabdruck(de) if t else '')


def _absaetze(text):
    out, liste = [], []

    def markiert(z):  # noch offene [[PLATZHALTER]] gelb hervorheben
        return oeffentlich.PLATZHALTER.sub(lambda m: '<mark>' + m.group(0) + '</mark>', html.escape(z.strip()))

    def liste_zu():
        if liste:
            out.append('<ul>' + ''.join('<li>' + x + '</li>' for x in liste) + '</ul>')
            liste.clear()
    for block in text.replace('\r\n', '\n').split('\n\n'):
        absatz = []
        for z in [z for z in block.split('\n') if z.strip()]:
            e = markiert(z)
            if z.startswith('### '):
                liste_zu(); out.append('<h3>' + e[4:] + '</h3>')
            elif z.startswith('## '):
                liste_zu(); out.append('<h2>' + e[3:] + '</h2>')
            elif z.startswith('# '):
                liste_zu(); out.append('<h1>' + e[2:] + '</h1>')
            elif z.lstrip().startswith('- '):
                liste.append(e[2:])
            else:
                liste_zu(); absatz.append(e)
        liste_zu()
        if absatz:
            out.append('<p>' + '<br>'.join(absatz) + '</p>')
    return '\n'.join(out)


def einstellungen():
    """Betreiberangaben aus den Einstellungen (COCKPIT_BETREIBER_NAME usw.)."""
    from config import CFG
    return CFG


def wirksamer_text(art, einstell=None, text=None, sprache='de'):
    """Text einer Seite mit eingesetzten Betreiberangaben: der gespeicherte Text, sonst die Vorlage (der jeweiligen Sprache)."""
    vorlagen = recht_en.VORLAGEN if sprache == 'en' else VORLAGEN
    t = text if text is not None else (lesen(art, sprache) or vorlagen[art])
    return oeffentlich.fuellen(t, einstell if einstell is not None else einstellungen())


def offene_platzhalter(art, einstell=None, text=None, sprache='de'):
    return oeffentlich.platzhalter(wirksamer_text(art, einstell, text, sprache))


def hinweis_veraltet(ziel, art):
    """Hinweis über der englischen Seite, wenn nur der deutsche Text gepflegt wurde."""
    link = '<a lang="de" hreflang="de" href="' + oeffentlich.href(ziel, art, 'en') + '">' + recht_en.VERALTET_LINK + '</a>'
    return '<p class="entwurf" role="note">' + recht_en.VERALTET.format(link=link) + '</p>'


def seite(art, ziel=oeffentlich.SERVER, einstell=None, text=None, sprache='de', veraltet=None, basis_url=''):
    """Öffentliche Seite. Solange noch [[Platzhalter]] offen sind, steht oben „Entwurf – vor Veröffentlichung rechtlich prüfen“
    („Draft – legal review required before publication“ auf Englisch). Englische Seiten tragen zusätzlich ganz oben den Übersetzungshinweis
    und, wenn nur der deutsche Text gepflegt wurde (veraltet), den Hinweis auf die deutsche Fassung.
    ziel/einstell/text/veraltet: für die statische Vorschau (build_pages.py), im Server nicht nötig."""
    en = sprache == 'en'
    t = wirksamer_text(art, einstell, text, sprache)
    kopf = ''
    if en:
        if veraltet is None:
            veraltet = text is None and en_veraltet(art)
        kopf = '<p class="uebersetzung" role="note">' + html.escape(recht_en.HINWEIS_UEBERSETZUNG) + '</p>' + (hinweis_veraltet(ziel, art) if veraltet else '')
    inhalt = kopf + oeffentlich.hinweis_entwurf(oeffentlich.platzhalter(t), sprache) + _absaetze(t)
    return oeffentlich.seite((recht_en.TITEL if en else TITEL)[art], inhalt, ziel, sprache=sprache,
                             name=oeffentlich.GEGENSTUECK[art] if en else art, basis_url=basis_url)
