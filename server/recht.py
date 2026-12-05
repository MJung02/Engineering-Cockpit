"""Impressum und Datenschutzerklärung: vom Plattform-Admin gepflegt, öffentlich unter /impressum und /datenschutz.

Text-Format: Leerzeile = neuer Absatz, Zeile mit „# “ = Überschrift, „## “ = Unterüberschrift, „- “ = Aufzählung.
Die Vorlagen sind ein Startpunkt mit [Platzhaltern] und ersetzen keine Rechtsberatung.
"""
import html

import db

VORLAGE_IMPRESSUM = """# Impressum

Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)

[Vorname Nachname bzw. Firmenname mit Rechtsform]
[Straße Hausnummer]
[PLZ Ort]
[Land]

## Kontakt
E-Mail: [kontakt@beispiel.de]
Telefon: [optional]

## Vertreten durch
[bei Firmen: Geschäftsführung]

## Registereintrag
[Registergericht, Registernummer – falls vorhanden]

## Umsatzsteuer-ID
[USt-IdNr. nach § 27a UStG – falls vorhanden]

## Verantwortlich für den Inhalt
[Name, Anschrift]

## Verbraucherstreitbeilegung
Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
"""

VORLAGE_DATENSCHUTZ = """# Datenschutzerklärung

## 1. Verantwortlicher
[Name bzw. Firma, Anschrift, E-Mail] – siehe Impressum.
[Datenschutzbeauftragter, falls benannt: Name, Kontakt]

## 2. Was das Engineering Cockpit verarbeitet
- Konto: Name, E-Mail-Adresse, Passwort (nur als sicherer Hash), Kürzel, Firmenzugehörigkeit, Zeitpunkt der letzten Anmeldung.
- Inhalte, die du anlegst: Projekte, Aufgaben, Termine, Kommentare, Dateien, Nachrichten.
- Technisch notwendige Daten: IP-Adresse (kurzzeitig zum Schutz vor Missbrauch), Protokolle zu Fehlern.
- Anmeldung über Google, Apple, Facebook oder Microsoft (nur wenn du das wählst): Kennung und E-Mail-Adresse beim jeweiligen Anbieter.
- Abwesenheiten aus deinem Kalender (nur wenn du das wählst): Bei Google verbindest du deinen Kalender mit Lesezugriff; wir speichern einen verschlüsselten Zugangsschlüssel und lesen nur Termine, die nach Abwesenheit aussehen (Urlaub, krank, Dienstreise …), und übernehmen davon Zeitraum und Art. Bei Outlook und Apple Kalender liest die Desktop-App auf deinem Rechner. Mails werden dafür nicht gelesen. Die Verbindung kannst du jederzeit trennen.

## 3. Zwecke und Rechtsgrundlagen
- Bereitstellung des Dienstes und deines Kontos: Art. 6 Abs. 1 lit. b DSGVO (Vertrag).
- Sicherheit, Schutz vor Missbrauch, Fehlerbehebung: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse).
- Für Firmenkonten verarbeiten wir Daten im Auftrag deines Arbeitgebers (Art. 28 DSGVO, Auftragsverarbeitungsvertrag).

## 4. Cookies
Wir setzen nur ein technisch notwendiges Cookie für die Anmeldung (Sitzung). Es gibt keine Werbe- oder Analyse-Cookies und kein Tracking.

## 5. KI-Funktionen
Zusammenfassungen, Protokolle und Antwortentwürfe erstellt ein Sprachmodell auf unserem eigenen Server. Texte werden dafür nicht an fremde KI-Anbieter übermittelt und nicht zum Training verwendet. Firmen können die KI für ihre Mitarbeiter abschalten.
Die Desktop-App liest Termine und – nur wenn du „KI-Hilfe mit Outlook“ einschaltest – ungelesene Mails aus deinem Outlook. Für einen Antwortentwurf geht der Mailtext an unseren Server; gesendet wird nur, was du selbst in Outlook abschickst.

## 6. Empfänger
- Hosting der Anwendung: Render Services, Inc. (USA), Rechenzentrum in Frankfurt am Main.
- Datenbank: Neon Inc. (USA), Rechenzentrum in der EU.
- E-Mail-Versand: [Name des Mail-Dienstes, sobald eingerichtet] (Einladungen, Passwort-Links, Benachrichtigungen).
Mit den Dienstleistern bestehen Verträge zur Auftragsverarbeitung (Art. 28 DSGVO). Da die Anbieter ihren Sitz in den USA haben, ist ein Zugriff aus den USA nicht ausgeschlossen; die Übermittlung stützt sich auf das EU-US Data Privacy Framework bzw. die EU-Standardvertragsklauseln (Art. 45, 46 DSGVO).

## 7. Speicherdauer
Daten bleiben gespeichert, solange dein Konto besteht. Nach dem Löschen deines Kontos entfernen wir deine privaten Daten sofort; Datensicherungen werden nach [14] Tagen überschrieben. Gemeinsame Projektarbeit bleibt dem Projektteam erhalten, dein Name wird dort durch „Gelöschte Person“ ersetzt.

## 8. Privatkunden und Firmenkonten
- Nutzt du das Cockpit privat (ohne Firma), sind wir für deine Daten verantwortlich. Projekte, die du mit anderen teilst, sehen nur die Personen, die du einlädst.
- Gehörst du zu einer Firma, ist deine Firma verantwortlich und wir verarbeiten in ihrem Auftrag. Der Firmen-Admin sieht Mitgliederliste, Rollen und Abwesenheiten, nicht aber deine privaten Aufgaben.
- Bei Registrierung speichern wir den Zeitpunkt, zu dem du dieser Erklärung und den Nutzungsbedingungen zugestimmt hast.
- Zahlungsdaten (bei kostenpflichtigen Tarifen) verarbeitet ausschließlich [Zahlungsdienstleister]; wir sehen nur Tarif, Rechnungsadresse und Zahlungsstatus.
- Das Cockpit richtet sich an Personen ab 16 Jahren.

## 9. Deine Rechte
Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO).
Unter Profil › Meine Daten lädst du deine Daten selbst herunter und löschst dein Konto.
Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen, z. B. indem du dein Konto löschst.
Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. [zuständige Landesbehörde].

Stand: [Datum]
"""

VORLAGE_NUTZUNG = """# Nutzungsbedingungen

## 1. Anbieter und Geltung
Anbieter des Engineering Cockpit ist [Name bzw. Firma] (siehe Impressum). Diese Bedingungen gelten für Privatpersonen und Firmen, die das Cockpit im Browser oder als Desktop-App nutzen.

## 2. Leistung
- Das Cockpit ist ein Werkzeug für Projekte, Aufgaben, Termine und Zusammenarbeit. Der kostenlose Tarif ist ohne Gewähr einer bestimmten Verfügbarkeit.
- Kostenpflichtige Tarife, Preise und Laufzeiten stehen auf der Preisseite; sie gelten erst nach ausdrücklicher Bestellung.
- Wir entwickeln das Cockpit weiter. Funktionen können sich ändern; wesentliche Einschränkungen kündigen wir vorher an.

## 3. Konto
- Du brauchst ein Konto mit echter E-Mail-Adresse. Halte dein Passwort geheim; für Handlungen über dein Konto bist du verantwortlich.
- Firmen-Admins verwalten die Konten ihrer Firma und sind für Einladungen und Rechte in ihrer Firma verantwortlich.

## 4. Deine Inhalte
- Was du anlegst, bleibt deins. Du räumst uns nur die Rechte ein, die wir brauchen, um es zu speichern, zu synchronisieren und den Personen zu zeigen, mit denen du es teilst.
- Keine rechtswidrigen Inhalte, keine Schadsoftware, kein Ausspähen fremder Konten, kein automatisiertes Überlasten des Dienstes.
- Du kannst deine Daten jederzeit unter Profil › Meine Daten herunterladen und dein Konto löschen.

## 5. Verbraucher: Widerrufsrecht
Schließt du als Verbraucher einen kostenpflichtigen Tarif ab, kannst du ihn innerhalb von 14 Tagen ohne Angabe von Gründen widerrufen. [Widerrufsbelehrung und Muster-Widerrufsformular einfügen.]

## 6. Kündigung
Den kostenlosen Tarif beendest du jederzeit, indem du dein Konto löschst. Kostenpflichtige Tarife sind [monatlich] kündbar. Wir können Konten bei schwerem Verstoß gegen diese Bedingungen sperren.

## 7. Haftung
Wir haften unbeschränkt bei Vorsatz, grober Fahrlässigkeit und Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit nur für die Verletzung wesentlicher Pflichten, begrenzt auf den vorhersehbaren, typischen Schaden. Sichere wichtige Daten zusätzlich über den Export.

## 8. Datenschutz
Wie wir mit deinen Daten umgehen, steht in der Datenschutzerklärung.

## 9. Schluss
Es gilt deutsches Recht; zwingende Verbraucherschutzvorschriften deines Wohnsitzlandes bleiben unberührt. Änderungen dieser Bedingungen teilen wir mindestens 4 Wochen vorher per E-Mail mit.

Stand: [Datum]
"""

SCHLUESSEL = {'impressum': 'recht_impressum', 'datenschutz': 'recht_datenschutz', 'nutzungsbedingungen': 'recht_nutzung'}
VORLAGEN = {'impressum': VORLAGE_IMPRESSUM, 'datenschutz': VORLAGE_DATENSCHUTZ, 'nutzungsbedingungen': VORLAGE_NUTZUNG}
TITEL = {'impressum': 'Impressum', 'datenschutz': 'Datenschutzerklärung', 'nutzungsbedingungen': 'Nutzungsbedingungen'}


def lesen(art):
    return db.get_setting(SCHLUESSEL[art], '') or ''


def speichern(art, text):
    db.set_setting(SCHLUESSEL[art], (text or '').strip()[:60000])


def _absaetze(text):
    out, liste = [], []

    def liste_zu():
        if liste:
            out.append('<ul>' + ''.join('<li>' + x + '</li>' for x in liste) + '</ul>')
            liste.clear()
    for block in text.replace('\r\n', '\n').split('\n\n'):
        absatz = []
        for z in [z for z in block.split('\n') if z.strip()]:
            e = html.escape(z.strip())
            if z.startswith('## '):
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


ENTWURF = ('<p style="padding:10px 14px;border-radius:8px;background:#FFF4CE;color:#5C4400;border:1px solid #E5C54C">'
           '<b>Entwurf:</b> Der Betreiber hat diesen Text noch nicht abschließend geprüft und freigegeben. Angaben in [eckigen Klammern] werden noch ergänzt.</p>')


def seite(art):
    text = lesen(art)
    if text:
        inhalt = _absaetze(text)
    elif art == 'impressum':
        inhalt = '<h1>' + TITEL[art] + '</h1><p>Der Betreiber hat diese Seite noch nicht ausgefüllt.</p>'
    else:  # bis zur Freigabe gilt die Vorlage, deutlich als Entwurf gekennzeichnet
        inhalt = ENTWURF + _absaetze(VORLAGEN[art])
    return ('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>' + TITEL[art] + ' – Engineering Cockpit</title><link rel="icon" type="image/png" href="/favicon.png">'
            '<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;max-width:760px;margin:0 auto;padding:32px 20px 64px;line-height:1.55;color:#1b1b1b}'
            'h1{font-size:26px}h2{font-size:18px;margin-top:28px}a{color:#0F6CBD}nav{margin-bottom:24px;font-size:14px}'
            '@media (prefers-color-scheme: dark){body{background:#1b1b1b;color:#eee}a{color:#6cb8f6}}</style></head><body>'
            '<nav><a href="/">← Engineering Cockpit</a> · <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a> · <a href="/nutzungsbedingungen">Nutzungsbedingungen</a></nav>'
            + inhalt + '</body></html>')
