"""Öffentliche Seiten ohne Anmeldung: gemeinsames Gerüst (Kopf, Fuß mit allen Rechtslinks), Preisseite, Platzhalter.

Bewusst ohne Datenbank- und Server-Importe (nur tarife.py): Der Server liefert die Seiten unter /preise, /widerruf usw. aus,
entwurf/build_pages.py erzeugt dieselben Seiten statisch für die Vorschau. Preise und Grenzen kommen aus tarife.py (siehe abo.py).
"""
import html
import re
from collections import namedtuple

import tarife

# Wohin Links zeigen: Server mit absoluten Adressen, statische Vorschau mit relativen Dateien (auch per file:// ansehbar).
Ziel = namedtuple('Ziel', 'basis endung start icon anmelden')
SERVER = Ziel('/', '', '/', '/favicon.png', '/#registrieren')
STATISCH = Ziel('', '.html', 'index.html', 'app/favicon.png', 'app/index.html#registrieren')   # Seiten im Hauptordner der Vorschau
STATISCH_APP = Ziel('', '.html', 'index.html', 'favicon.png', 'index.html#registrieren')        # Seiten in app/ (Links der Anmeldeseite)

# Reihenfolge und Namen der Seiten im Fuß jeder öffentlichen Seite
SEITEN = (('preise', 'Preise'), ('nutzungsbedingungen', 'Nutzungsbedingungen (AGB)'), ('widerruf', 'Widerruf und Rückerstattung'),
          ('datenschutz', 'Datenschutz'), ('impressum', 'Impressum'), ('avv', 'AVV für Firmen'))

# Platzhalter in Rechtstexten: [[NAME]]. Bekannte Betreiberangaben kommen aus den Einstellungen (config.py), der Rest steht im Text.
PLATZHALTER = re.compile(r'\[\[([A-Z0-9_]+)\]\]')
PLATZHALTER_EINSTELLUNG = {
    'BETREIBER_NAME': 'betreiber_name', 'BETREIBER_STRASSE': 'betreiber_strasse', 'BETREIBER_PLZ_ORT': 'betreiber_plz_ort',
    'BETREIBER_LAND': 'betreiber_land', 'KONTAKT_EMAIL': 'kontakt_email', 'KONTAKT_TELEFON': 'kontakt_telefon',
    'VERTRETEN_DURCH': 'vertreten_durch', 'REGISTER_EINTRAG': 'register_eintrag', 'UST_IDNR': 'ust_idnr',
    'DATENSCHUTZ_EMAIL': 'datenschutz_email',
}
ENTWURF_TITEL = 'Entwurf – vor Veröffentlichung rechtlich prüfen'


def platzhalter(text):
    """Alle noch offenen Platzhalter eines Textes (Namen ohne Klammern, ohne Doppelte, in Reihenfolge)."""
    return list(dict.fromkeys(PLATZHALTER.findall(text or '')))


def fuellen(text, einstellungen):
    """Ersetzt [[NAME]] durch den Wert aus den Einstellungen (Mapping mit Schlüsseln wie 'betreiber_name'); Leeres bleibt stehen."""
    def ersatz(m):
        wert = str((einstellungen or {}).get(PLATZHALTER_EINSTELLUNG.get(m.group(1), ''), '') or '').strip()
        return wert or m.group(0)
    return PLATZHALTER.sub(ersatz, text or '')


def hinweis_entwurf(offen):
    """Sichtbarer Hinweis über dem Rechtstext, solange noch Platzhalter offen sind."""
    if not offen:
        return ''
    return ('<p class="entwurf" role="note"><b>' + ENTWURF_TITEL + '.</b> Dieser Text ist ein Entwurf des Betreibers. '
            'Offene Angaben sind gelb markiert: ' + ', '.join('<mark>[[' + html.escape(x) + ']]</mark>' for x in offen) + '.</p>')


def href(ziel, name):
    return ziel.basis + name + ziel.endung


CSS = '''
:root{--a:#0F6CBD;--a2:#0B5294;--t:#1b1b1b;--m:#595959;--b:#d9d7d5;--s:#ffffff;--s2:#f5f5f5;--ok:#0B6A0B;--soft:#EBF3FC;--gelb:#FFF4CE;--gelbt:#5C4400}
@media (prefers-color-scheme:dark){:root{--a:#479EF5;--a2:#62ABF5;--t:#f0f0f0;--m:#b5b5b5;--b:#444;--s:#1b1b1b;--s2:#262626;--ok:#6CCB6C;--soft:#0E2A47;--gelb:#3B2E00;--gelbt:#FFF4CE}}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--t);background:var(--s);line-height:1.6;font-size:16px;overflow-wrap:break-word}
a{color:var(--a)}
.w{max-width:1120px;margin:0 auto;padding:0 20px}
header.top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;padding:16px 0;border-bottom:1px solid var(--b)}
header.top .logo{display:flex;align-items:center;gap:10px;font-weight:700;color:var(--t);text-decoration:none}
header.top .logo img{width:32px;height:32px;border-radius:8px}
header.top nav{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:15px}header.top nav a{color:var(--m);text-decoration:none;padding:8px 0}header.top nav a:hover{color:var(--a)}
main{padding:28px 0 48px}
main.text{max-width:760px}
h1{font-size:clamp(26px,5vw,36px);line-height:1.2;margin:0 0 12px;letter-spacing:-.01em}
h2{font-size:20px;margin:32px 0 8px}h3{font-size:16px;margin:18px 0 4px}
p,li{font-size:16px}
ul{padding-left:22px}li{margin:3px 0}
.lead{color:var(--m);font-size:17px;max-width:760px;margin:0 0 20px}
.klein{color:var(--m);font-size:14px}
.entwurf{padding:12px 14px;border-radius:8px;background:var(--gelb);color:var(--gelbt);border:1px solid #E5C54C;font-size:15px;margin:0 0 24px}
mark{background:#FFE58A;color:#3b2e00;padding:0 4px;border-radius:4px}
.ersparnis{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:12px 14px;border-radius:10px;background:var(--soft);margin:0 0 20px;font-size:16px}
.ersparnis b{color:var(--ok)}
table.pt{width:100%;border-collapse:collapse;font-size:15px}
.pt th,.pt td{text-align:left;padding:14px 12px;border-bottom:1px solid var(--b);vertical-align:top}
.pt thead th{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--m);white-space:nowrap}
.pt tbody th{font-size:18px;min-width:130px}.pt td:last-child{min-width:190px}.pt tbody th small{display:block;font-weight:400;font-size:14px;color:var(--m);margin-top:2px}
.pt .preis{font-size:20px;font-weight:700;display:block}.pt .zus{display:block;font-size:14px;color:var(--m)}
.pt .spar{display:block;font-size:14px;color:var(--ok);font-weight:600;margin-top:4px}
.pt ul{list-style:none;padding:0;margin:0}.pt li{padding:2px 0;font-size:15px}
.pt tr.hervor{background:var(--soft)}
.tag{display:inline-block;background:var(--a);color:#fff;font-size:12px;padding:2px 10px;border-radius:999px;margin-left:6px;vertical-align:middle;font-weight:600}
.knopf{display:inline-flex;align-items:center;min-height:44px;padding:8px 22px;border-radius:10px;font-weight:700;text-decoration:none;background:var(--a);color:#fff;font-size:16px}
.knopf:hover{background:var(--a2)}
@media (prefers-color-scheme:dark){.knopf,.tag{color:#0b0b0b}}
.kasten{border:1px solid var(--b);border-radius:12px;background:var(--s2);padding:16px 18px;margin:20px 0}
.kasten h2,.kasten h3{margin-top:0}
footer{border-top:1px solid var(--b);padding:20px 0 40px;font-size:14px;color:var(--m)}
footer nav{display:flex;flex-wrap:wrap;gap:4px 18px}footer a{color:var(--m);padding:8px 0;display:inline-block}footer a:hover{color:var(--a)}
footer p{font-size:14px;margin:8px 0 0}
@media (max-width:899px){
 .w{padding:0 16px}
 .pt thead{display:none}
 .pt,.pt tbody,.pt tr,.pt td,.pt th{display:block;width:100%}
 .pt tr{border:1px solid var(--b);border-radius:12px;padding:12px 14px;margin:0 0 14px;background:var(--s)}
 .pt tr.hervor{background:var(--soft);border-color:var(--a)}
 .pt th,.pt td{border:0;padding:6px 0}
 .pt tbody th{min-width:0;padding-top:0}
 .pt td::before{content:attr(data-l);display:block;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--m)}
}
'''


def seite(titel, inhalt, ziel=SERVER, beschreibung='', text=True):
    """Vollständige Seite mit Kopf (Logo, Preise, Anmelden) und Fuß mit allen Rechtslinks. text=True: schmale Lesespalte."""
    fuss = ''.join('<a href="' + href(ziel, n) + '">' + t + '</a>' for n, t in SEITEN)
    return ('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>' + html.escape(titel) + ' – Engineering Cockpit</title>'
            + ('<meta name="description" content="' + html.escape(beschreibung, quote=True) + '">' if beschreibung else '')
            + '<link rel="icon" type="image/png" href="' + ziel.icon + '"><style>' + CSS + '</style></head><body><div class="w">'
            '<header class="top"><a class="logo" href="' + ziel.start + '"><img src="' + ziel.icon + '" alt="">Engineering Cockpit</a>'
            '<nav aria-label="Hauptmenü"><a href="' + href(ziel, 'preise') + '">Preise</a><a href="' + ziel.anmelden + '">Konto erstellen</a>'
            '<a href="' + ziel.start + '">Anmelden</a></nav></header>'
            '<main' + (' class="text"' if text else '') + '>' + inhalt + '</main>'
            '<footer><nav aria-label="Rechtliches und Preise">' + fuss + '</nav>'
            '<p>Bezahlte Tarife verkauft unser Wiederverkäufer und Merchant of Record Paddle.com Market Ltd. '
            'Angaben zum Betreiber stehen im <a href="' + href(ziel, 'impressum') + '">Impressum</a>.</p></footer>'
            '</div></body></html>')


# ---------- Preise ----------

def _zahl(n):
    """3 -> '3', 2.5 -> '2,50'."""
    return ('%d' % n) if float(n) == int(n) else ('%.2f' % n).replace('.', ',')


def _euro(n):
    return _zahl(n) + ' €'


def _speicher(b):
    # Anzeige in dezimalen GB wie in den Tarifen (5000 MB = 5 GB, 10000 MB = 10 GB); unter 1 GB in MB
    return '%d GB' % (b // (1000 * tarife.MB)) if b >= 1000 * tarife.MB else '%d MB' % (b // tarife.MB)


def tarif_zeilen(testtage=None):
    """Alle Tarife der Preisseite als Daten; Preise, Ersparnis und Grenzen werden aus tarife.py berechnet."""
    g, e, m = tarife.GRENZEN, tarife.EURO, tarife.JAHR_MONATE
    testtage = testtage or tarife.TESTTAGE
    gemeinsam = 'Aufgaben, Kanban, Gantt, Berichte'
    out = [{'id': 'frei', 'name': 'Free', 'wer': 'Zum Ausprobieren und für die Arbeit allein', 'monat': 0, 'jahr': None, 'ersparnis': 0,
            'personen': 'Nur du', 'projekte': 'Bis zu %d eigene Projekte' % g['frei']['projekte'], 'speicher': _speicher(g['frei']['speicher']),
            'funktionen': [gemeinsam, 'Ohne KI-Assistent', 'Ohne Git, API und Webhooks']}]
    for t, name, wer, personen, extra in (
            ('pro', 'Pro', 'Wenn eine weitere Person mitarbeiten soll', '%d weitere Person in deinen Projekten' % g['pro']['personen'], []),
            ('proplus', 'Pro Plus', 'Für ein kleines Team', 'Bis zu %d eingeladene Personen, die nichts zahlen' % g['proplus']['personen'], []),
            ('business', 'Business', 'Für Firmen', 'Beliebig viele Personen, auch aus anderen Firmen',
             ['Anmeldung mit Firmenkonto (SSO)', 'Organigramm', '%d Tage kostenlos testen' % testtage])):
        out.append({'id': t, 'name': name, 'wer': wer, 'monat': e[t], 'jahr': e[t] * m, 'ersparnis': e[t] * (12 - m), 'prozent': round(100 * (12 - m) / 12),
                    'monat_im_jahr': e[t] * m / 12, 'personen': personen, 'projekte': 'Unbegrenzt Projekte',
                    'speicher': _speicher(g[t]['speicher']) + (' je Platz' if t == 'business' else ''),
                    'funktionen': [gemeinsam, 'KI-Assistent', 'Git, API-Schlüssel, Webhooks'] + extra, 'firma': t == 'business', 'hervor': t == 'pro'})
    return out


def preise_inhalt(ziel=SERVER, testtage=None):
    zeilen = ''
    for t in tarif_zeilen(testtage):
        je = ' je Nutzer' if t.get('firma') else ''
        steuer = 'zzgl. USt.' if t.get('firma') else 'inkl. USt.'
        if t['monat']:
            monat = ('<span class="preis">' + _euro(t['monat']) + '</span><span class="zus">je Monat' + je + ' · ' + steuer + '</span>')
            jahr = ('<span class="preis">' + _euro(t['jahr']) + '</span><span class="zus">je Jahr' + je + ' · ' + steuer + ' · entspricht '
                    + _euro(t['monat_im_jahr']) + ' je Monat</span>'
                    '<span class="spar">Du sparst ' + _euro(t['ersparnis']) + je + ' (2 Monate geschenkt, −' + str(t['prozent']) + ' %)</span>')
        else:
            monat = '<span class="preis">0 €</span><span class="zus">dauerhaft kostenlos</span>'
            jahr = '<span class="zus">nicht nötig</span>'
        zeilen += ('<tr' + (' class="hervor"' if t.get('hervor') else '') + '><th scope="row">' + t['name']
                   + ('<span class="tag">Beliebt</span>' if t.get('hervor') else '') + '<small>' + t['wer'] + '</small></th>'
                   '<td data-l="Monatlich">' + monat + '</td><td data-l="Jährlich bezahlen">' + jahr + '</td>'
                   '<td data-l="Zusammenarbeit">' + t['personen'] + '</td><td data-l="Projekte">' + t['projekte'] + '</td>'
                   '<td data-l="Speicher">' + t['speicher'] + '</td>'
                   '<td data-l="Funktionen"><ul>' + ''.join('<li>' + x + '</li>' for x in t['funktionen']) + '</ul></td></tr>')
    pct = round(100 * (12 - tarife.JAHR_MONATE) / 12)
    return (
        '<h1>Preise</h1>'
        '<p class="lead">Engineering Cockpit ist eine Web-App für Projektmanagement im Engineering. Du kaufst ein Abonnement (Software als Dienst): '
        'Zugriff auf die Funktionen deines Tarifs für die gebuchte Laufzeit. Free kostet nichts und läuft ohne Zeitlimit.</p>'
        '<p class="ersparnis"><b>Jahresabo spart ' + str(12 - tarife.JAHR_MONATE) + ' Monate (−' + str(pct) + ' %):</b> '
        'Du zahlst ' + str(tarife.JAHR_MONATE) + ' statt 12 Monatsbeiträge.</p>'
        '<table class="pt"><thead><tr><th>Tarif</th><th>Monatlich</th><th>Jährlich bezahlen</th><th>Zusammenarbeit</th><th>Projekte</th>'
        '<th>Speicher</th><th>Funktionen</th></tr></thead><tbody>' + zeilen + '</tbody></table>'
        '<p class="klein">Alle Preise in Euro (EUR). Free, Pro und Pro Plus für Privatpersonen inklusive gesetzlicher Umsatzsteuer, '
        'Business nur für Firmen zuzüglich Umsatzsteuer. Die Umsatzsteuer richtet sich nach deinem Land; die genaue Summe zeigt die Kasse vor der Zahlung.</p>'
        '<p><a class="knopf" href="' + ziel.anmelden + '">Kostenlos starten</a></p>'
        '<div class="kasten"><h2>Verkauf und Rechnung</h2>'
        '<p>Bezahlte Tarife kaufst du bei <strong>Paddle.com Market Ltd</strong>, unserem Wiederverkäufer (Merchant of Record). '
        'Paddle stellt die Rechnung, zieht die Zahlung ein (Karte, PayPal und weitere Zahlarten) und führt die Umsatzsteuer ab. '
        'Abrechnung im Voraus für den gewählten Zeitraum; ein Wechsel von Tarif oder Platzzahl wird anteilig sofort verrechnet. '
        'Für den Kauf gelten zusätzlich die Bedingungen von Paddle, die dir die Kasse vor der Zahlung anzeigt.</p></div>'
        '<h2>Testphase, Kündigung und Widerruf</h2>'
        '<p>Jede neue Firma kann <strong>Business ' + str(testtage or tarife.TESTTAGE) + ' Tage kostenlos testen</strong>; danach wird nichts automatisch abgebucht. '
        'Abos kündigst du im Cockpit unter Profil › Abo, jederzeit zum Ende der bezahlten Laufzeit. '
        'Als Verbraucher kannst du Pro oder Pro Plus innerhalb von 14 Tagen widerrufen und bekommst das Geld zurück: '
        'Einzelheiten stehen unter <a href="' + href(ziel, 'widerruf') + '">Widerruf und Rückerstattung</a> und in den '
        '<a href="' + href(ziel, 'nutzungsbedingungen') + '">Nutzungsbedingungen</a>. '
        'Läuft ein Abo aus, bleiben mit anderen geteilte Projekte lesbar und exportierbar, aber schreibgeschützt.</p>'
        '<p class="klein">Auf eigenen Firmenservern gelten diese Tarifgrenzen nicht.</p>')
