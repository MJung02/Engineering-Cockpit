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

# Englische Fassung (Website-Prüfung von Paddle): Wege /en/pricing, /en/terms, /en/refund, /en/privacy, /en/imprint, /en/dpa.
# Jede deutsche Seite hat ihr Gegenstück und umgekehrt; der Sprachumschalter oben und die hreflang-Links nutzen diese Zuordnung.
PAARE = (('preise', 'en/pricing'), ('nutzungsbedingungen', 'en/terms'), ('widerruf', 'en/refund'),
         ('datenschutz', 'en/privacy'), ('impressum', 'en/imprint'), ('avv', 'en/dpa'))
GEGENSTUECK = {**dict(PAARE), **{en: de for de, en in PAARE}}
SEITEN_EN = (('en/pricing', 'Pricing'), ('en/terms', 'Terms of Service'), ('en/refund', 'Refund Policy and Right of Withdrawal'),
             ('en/privacy', 'Privacy Policy'), ('en/imprint', 'Legal Notice (Imprint)'), ('en/dpa', 'Data Processing Agreement (DPA)'))
ENTWURF_TITEL_EN = 'Draft – legal review required before publication'


def platzhalter(text):
    """Alle noch offenen Platzhalter eines Textes (Namen ohne Klammern, ohne Doppelte, in Reihenfolge)."""
    return list(dict.fromkeys(PLATZHALTER.findall(text or '')))


def fuellen(text, einstellungen):
    """Ersetzt [[NAME]] durch den Wert aus den Einstellungen (Mapping mit Schlüsseln wie 'betreiber_name'); Leeres bleibt stehen."""
    def ersatz(m):
        wert = str((einstellungen or {}).get(PLATZHALTER_EINSTELLUNG.get(m.group(1), ''), '') or '').strip()
        return wert or m.group(0)
    return PLATZHALTER.sub(ersatz, text or '')


def hinweis_entwurf(offen, sprache='de'):
    """Sichtbarer Hinweis über dem Rechtstext, solange noch Platzhalter offen sind."""
    if not offen:
        return ''
    if sprache == 'en':
        return ('<p class="entwurf" role="note"><b>' + ENTWURF_TITEL_EN + '.</b> This text is a draft by the operator. '
                'Open details are highlighted in yellow: ' + ', '.join('<mark>[[' + html.escape(x) + ']]</mark>' for x in offen) + '.</p>')
    return ('<p class="entwurf" role="note"><b>' + ENTWURF_TITEL + '.</b> Dieser Text ist ein Entwurf des Betreibers. '
            'Offene Angaben sind gelb markiert: ' + ', '.join('<mark>[[' + html.escape(x) + ']]</mark>' for x in offen) + '.</p>')


def href(ziel, name, sprache='de'):
    """Adresse einer Seite. sprache = Sprache der Seite, auf der der Link steht: Die statische Vorschau legt die englischen Seiten
    in den Unterordner en/ (relative Links, auch per file:// ansehbar), der Server nutzt absolute Wege."""
    pfad = ziel.basis + name + ziel.endung
    if sprache == 'en' and not ziel.basis:
        return pfad[3:] if name.startswith('en/') else '../' + pfad
    return pfad


def ziel_fuer(ziel, sprache='de'):
    """Ziel für Start, Symbol und Anmelden; englische Seiten der statischen Vorschau liegen einen Ordner tiefer."""
    if sprache == 'en' and not ziel.basis:
        return Ziel(ziel.basis, ziel.endung, '../' + ziel.start, '../' + ziel.icon, '../' + ziel.anmelden)
    return ziel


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
.sprache{display:flex;align-items:center;gap:2px;font-size:15px}.sprache a,.sprache b{padding:8px 6px;text-decoration:none}.sprache b{color:var(--t)}.sprache a:hover{text-decoration:underline}.sprache i{font-style:normal;color:var(--m)}
.uebersetzung{padding:12px 14px;border-radius:8px;background:var(--soft);border:1px solid var(--b);font-size:15px;margin:0 0 16px}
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


def sprachumschalter(ziel, name, sprache):
    """„Deutsch | English“ oben auf jeder Seite, die es in beiden Sprachen gibt; die aktuelle Sprache ist nicht verlinkt."""
    if name not in GEGENSTUECK:
        return ''
    de, en = (name, GEGENSTUECK[name]) if sprache == 'de' else (GEGENSTUECK[name], name)
    teil = lambda lang, ziel_name, text: ('<b lang="' + lang + '" aria-current="page">' + text + '</b>' if lang == sprache else
                                          '<a lang="' + lang + '" hreflang="' + lang + '" href="' + href(ziel, ziel_name, sprache) + '">' + text + '</a>')
    return ('<div class="sprache" role="group" aria-label="' + ('Sprache' if sprache == 'de' else 'Language') + '">'
            + teil('de', de, 'Deutsch') + '<i aria-hidden="true">|</i>' + teil('en', en, 'English') + '</div>')


def seite(titel, inhalt, ziel=SERVER, beschreibung='', text=True, sprache='de', name=None, basis_url=''):
    """Vollständige Seite mit Kopf (Logo, Preise, Anmelden, Sprachumschalter) und Fuß mit allen Rechtslinks. text=True: schmale Lesespalte.
    sprache 'de' oder 'en' (setzt <html lang>, Kopf und Fuß); name = Seitenname (z. B. 'preise' oder 'en/pricing'): Wenn es das Gegenstück
    in der anderen Sprache gibt, folgen Sprachumschalter und hreflang-Links. basis_url (z. B. https://cockpit.example) macht die hreflang-Adressen absolut."""
    en = sprache == 'en'
    ziel_seite = ziel_fuer(ziel, sprache)
    fuss = ''.join('<a href="' + href(ziel, n, sprache) + '">' + t + '</a>' for n, t in (SEITEN_EN if en else SEITEN))
    alt = ''
    if name in GEGENSTUECK:
        de, enn = (GEGENSTUECK[name], name) if en else (name, GEGENSTUECK[name])
        if ziel.basis:   # Server: absolute Wege, mit basis_url vollständige Adressen
            pre = (basis_url or '').rstrip('/')
            u = lambda n: pre + href(ziel, n)
        else:            # statische Vorschau: relativ zur aktuellen Seite
            u = lambda n: href(ziel, n, sprache)
        alt = ('<link rel="alternate" hreflang="de" href="' + u(de) + '"><link rel="alternate" hreflang="en" href="' + u(enn) + '">'
               '<link rel="alternate" hreflang="x-default" href="' + u(de) + '">')
    return ('<!doctype html><html lang="' + sprache + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>' + html.escape(titel) + ' – Engineering Cockpit</title>'
            + ('<meta name="description" content="' + html.escape(beschreibung, quote=True) + '">' if beschreibung else '') + alt
            + '<link rel="icon" type="image/png" href="' + ziel_seite.icon + '"><style>' + CSS + '</style></head><body><div class="w">'
            '<header class="top"><a class="logo" href="' + ziel_seite.start + '"><img src="' + ziel_seite.icon + '" alt="">Engineering Cockpit</a>'
            '<nav aria-label="' + ('Main menu' if en else 'Hauptmenü') + '"><a href="' + href(ziel, 'en/pricing' if en else 'preise', sprache) + '">' + ('Pricing' if en else 'Preise')
            + '</a><a href="' + ziel_seite.anmelden + '">' + ('Create account' if en else 'Konto erstellen') + '</a>'
            '<a href="' + ziel_seite.start + '">' + ('Sign in' if en else 'Anmelden') + '</a></nav>' + sprachumschalter(ziel, name, sprache) + '</header>'
            '<main' + (' class="text"' if text else '') + '>' + inhalt + '</main>'
            '<footer><nav aria-label="' + ('Legal and pricing' if en else 'Rechtliches und Preise') + '">' + fuss + '</nav>'
            + ('<p>Paid plans are sold by our reseller and Merchant of Record Paddle.com Market Ltd. '
               'Details about the operator are in the <a href="' + href(ziel, 'en/imprint', sprache) + '">Legal Notice</a>.</p>' if en else
               '<p>Bezahlte Tarife verkauft unser Wiederverkäufer und Merchant of Record Paddle.com Market Ltd. '
               'Angaben zum Betreiber stehen im <a href="' + href(ziel, 'impressum') + '">Impressum</a>.</p>')
            + '</footer></div></body></html>')


# ---------- Preise ----------

def _zahl(n, sprache='de'):
    """3 -> '3', 2.5 -> '2,50' (englisch '2.50')."""
    if float(n) == int(n):
        return '%d' % n
    t = '%.2f' % n
    return t if sprache == 'en' else t.replace('.', ',')


def _euro(n, sprache='de'):
    return _zahl(n, sprache) + '\xa0€'


def _speicher(b):
    # Anzeige in dezimalen GB wie in den Tarifen (5000 MB = 5 GB, 10000 MB = 10 GB); unter 1 GB in MB
    return '%d\xa0GB' % (b // (1000 * tarife.MB)) if b >= 1000 * tarife.MB else '%d\xa0MB' % (b // tarife.MB)


def tarif_zeilen(testtage=None, sprache='de'):
    """Alle Tarife der Preisseite als Daten; Preise, Ersparnis und Grenzen werden aus tarife.py berechnet."""
    g, e, m = tarife.GRENZEN, tarife.EURO, tarife.JAHR_MONATE
    testtage = testtage or tarife.TESTTAGE
    if sprache == 'en':
        gemeinsam = 'Tasks, Kanban, Gantt, reports'
        out = [{'id': 'frei', 'name': 'Free', 'wer': 'To try it out and for working alone', 'monat': 0, 'jahr': None, 'ersparnis': 0,
                'personen': 'Just you', 'projekte': 'Up to %d own projects' % g['frei']['projekte'], 'speicher': _speicher(g['frei']['speicher']),
                'funktionen': [gemeinsam, 'No AI assistant', 'No Git, API and webhooks']}]
        reihe = (('pro', 'Pro', 'You and one more person, e.g. you and a colleague or a customer',
                  'You + %d person (%d in total). The invited person pays nothing.' % (g['pro']['personen'], g['pro']['personen'] + 1), []),
                 ('proplus', 'Pro Plus', 'Small team without a company account: club, student project, workshop',
                  'You + up to %d people (%d in total) for one price. Invited people pay nothing.' % (g['proplus']['personen'], g['proplus']['personen'] + 1), []),
                 ('business', 'Business', 'Companies that manage accounts centrally',
                  'Any number of people, billed per user. Guests from other companies too.',
                  ['Company admin manages accounts and rights', 'Sign-in with company account (SSO)', 'Org chart', '%d days free trial' % testtage]))
        rest = ('Unlimited projects', ' per seat, shared by the company', ['AI assistant', 'Git, API keys, webhooks'], ' for all your projects')
    else:
        gemeinsam = 'Aufgaben, Kanban, Gantt, Berichte'
        out = [{'id': 'frei', 'name': 'Free', 'wer': 'Zum Ausprobieren und für die Arbeit allein', 'monat': 0, 'jahr': None, 'ersparnis': 0,
                'personen': 'Nur du', 'projekte': 'Bis zu %d eigene Projekte' % g['frei']['projekte'], 'speicher': _speicher(g['frei']['speicher']),
                'funktionen': [gemeinsam, 'Ohne KI-Assistent', 'Ohne Git, API und Webhooks']}]
        reihe = (('pro', 'Pro', 'Du und eine weitere Person, z. B. ein Kollege oder ein Kunde',
                  'Du + %d Person (zusammen %d). Die eingeladene Person zahlt nichts.' % (g['pro']['personen'], g['pro']['personen'] + 1), []),
                 ('proplus', 'Pro Plus', 'Kleines Team ohne Firmenkonto: Verein, Studienprojekt, Werkstatt',
                  'Du + bis zu %d Personen (zusammen %d) zum Festpreis. Eingeladene zahlen nichts.' % (g['proplus']['personen'], g['proplus']['personen'] + 1), []),
                 ('business', 'Business', 'Firmen, die Konten zentral verwalten',
                  'Beliebig viele Personen, abgerechnet je Nutzer. Auch Gäste aus anderen Firmen.',
                  ['Firmen-Admin verwaltet Konten und Rechte', 'Anmeldung mit Firmenkonto (SSO)', 'Organigramm', '%d Tage kostenlos testen' % testtage]))
        rest = ('Unbegrenzt Projekte', ' je Platz, gemeinsam für die Firma', ['KI-Assistent', 'Git, API-Schlüssel, Webhooks'], ' für alle deine Projekte')
    for t, name, wer, personen, extra in reihe:
        out.append({'id': t, 'name': name, 'wer': wer, 'monat': e[t], 'jahr': e[t] * m, 'ersparnis': e[t] * (12 - m), 'prozent': round(100 * (12 - m) / 12),
                    'monat_im_jahr': e[t] * m / 12, 'personen': personen, 'projekte': rest[0],
                    'speicher': _speicher(g[t]['speicher']) + (rest[1] if t == 'business' else rest[3]),
                    'funktionen': [gemeinsam] + rest[2] + extra, 'firma': t == 'business', 'hervor': t == 'pro'})
    return out


def _ratgeber(sprache='de'):
    """Zwei Kästen unter der Tariftabelle: Welcher Tarif passt (mit Rechenbeispiel) und wie der Speicher zählt. Zahlen aus tarife.py."""
    g, e = tarife.GRENZEN, tarife.EURO
    pro_n, plus_n = g['pro']['personen'] + 1, g['proplus']['personen'] + 1
    biz = e['business'] * plus_n
    gb = lambda t: _speicher(g[t]['speicher'])
    if sprache == 'en':
        return (
            '<div class="kasten"><h2>Which plan fits?</h2><ul>'
            '<li><b>Alone:</b> Free. Take Pro if you want the AI assistant, Git and the API.</li>'
            '<li><b>Two of you</b> (you and a colleague, a customer or a supplier): Pro for ' + _euro(e['pro'], 'en') + ' a month.</li>'
            '<li><b>3 to ' + str(plus_n) + ' people without a company account</b> (club, student project, small workshop): Pro Plus for '
            + _euro(e['proplus'], 'en') + ' a month for everyone together. Pro is only enough for ' + str(pro_n) + ' people. The same team on Business would cost '
            + _euro(biz, 'en') + ' a month (' + str(plus_n) + ' × ' + _euro(e['business'], 'en') + ').</li>'
            '<li><b>Company:</b> Business, as soon as a company wants to manage accounts and rights centrally (company admin, sign-in with the company account, '
            'org chart, approval workflows) or more than ' + str(plus_n) + ' people work together.</li></ul>'
            '<p class="klein">Only the person who owns a project needs the plan. Everyone invited works in it for free.</p></div>'
            '<div class="kasten"><h2>How storage is counted</h2><ul>'
            '<li><b>What counts:</b> uploaded files (attachments, documents, templates). Tasks, texts, comments and plans do not count.</li>'
            '<li><b>Files in a project</b> count towards the project owner, who pays for the plan, no matter who uploads them. Invited people use none of their own storage.</li>'
            '<li><b>Files without a project</b> count towards the person who uploads them.</li>'
            '<li><b>Business:</b> one shared storage for the whole company, ' + gb('business') + ' per booked seat (10 seats = ' + _speicher(10 * g['business']['speicher']) + ').</li>'
            '<li><b>Per file:</b> up to 50 MB.</li>'
            '<li><b>When it is full,</b> nothing is deleted. New uploads are refused with a note until there is more space (higher plan). '
            'You see how much is used under Profile › Subscription.</li></ul></div>')
    return (
        '<div class="kasten"><h2>Welcher Tarif passt?</h2><ul>'
        '<li><b>Allein:</b> Free. Pro, wenn du den KI-Assistenten, Git und die API willst.</li>'
        '<li><b>Zu zweit</b> (du und ein Kollege, ein Kunde oder ein Lieferant): Pro für ' + _euro(e['pro']) + ' im Monat.</li>'
        '<li><b>3 bis ' + str(plus_n) + ' Personen ohne Firmenkonto</b> (Verein, Studienprojekt, kleine Werkstatt): Pro Plus für '
        + _euro(e['proplus']) + ' im Monat für alle zusammen. Pro reicht nur für ' + str(pro_n) + ' Personen. Dasselbe Team kostet mit Business '
        + _euro(biz) + ' im Monat (' + str(plus_n) + ' × ' + _euro(e['business']) + ').</li>'
        '<li><b>Firma:</b> Business, sobald eine Firma Konten und Rechte zentral verwalten will (Firmen-Admin, Anmeldung mit dem Firmenkonto, '
        'Organigramm, Freigabewege) oder mehr als ' + str(plus_n) + ' Personen zusammenarbeiten.</li></ul>'
        '<p class="klein">Den Tarif braucht nur, wem das Projekt gehört. Alle Eingeladenen arbeiten darin kostenlos mit.</p></div>'
        '<div class="kasten"><h2>So zählt der Speicher</h2><ul>'
        '<li><b>Was zählt:</b> hochgeladene Dateien (Anhänge, Dokumente, Vorlagen). Aufgaben, Texte, Kommentare und Pläne zählen nicht.</li>'
        '<li><b>Dateien in einem Projekt</b> zählen bei der Person, der das Projekt gehört und die den Tarif bezahlt, egal wer sie hochlädt. '
        'Eingeladene verbrauchen nichts von ihrem eigenen Speicher.</li>'
        '<li><b>Dateien ohne Projekt</b> zählen bei der Person, die sie hochlädt.</li>'
        '<li><b>Business:</b> ein gemeinsamer Speicher für die ganze Firma, ' + gb('business') + ' je gebuchtem Platz (10 Plätze = ' + _speicher(10 * g['business']['speicher']) + ').</li>'
        '<li><b>Je Datei:</b> bis 50 MB.</li>'
        '<li><b>Ist er voll,</b> wird nichts gelöscht. Neue Uploads lehnt das Cockpit mit Hinweis ab, bis wieder Platz da ist (höherer Tarif). '
        'Wie viel belegt ist, siehst du unter Profil › Abo.</li></ul></div>')


def preise_inhalt(ziel=SERVER, testtage=None, sprache='de'):
    en = sprache == 'en'
    zeilen = ''
    for t in tarif_zeilen(testtage, sprache):
        if en:
            je = ' per user' if t.get('firma') else ''
            steuer = 'excl. VAT' if t.get('firma') else 'incl. VAT'
        else:
            je = ' je Nutzer' if t.get('firma') else ''
            steuer = 'zzgl. USt.' if t.get('firma') else 'inkl. USt.'
        if t['monat']:
            if en:
                monat = ('<span class="preis">' + _euro(t['monat'], sprache) + '</span><span class="zus">per month' + je + ' · ' + steuer + '</span>')
                jahr = ('<span class="preis">' + _euro(t['jahr'], sprache) + '</span><span class="zus">per year' + je + ' · ' + steuer + ' · equals '
                        + _euro(t['monat_im_jahr'], sprache) + ' per month</span>'
                        '<span class="spar">You save ' + _euro(t['ersparnis'], sprache) + je + ' (2 months free, −' + str(t['prozent']) + '\xa0%)</span>')
            else:
                monat = ('<span class="preis">' + _euro(t['monat']) + '</span><span class="zus">je Monat' + je + ' · ' + steuer + '</span>')
                jahr = ('<span class="preis">' + _euro(t['jahr']) + '</span><span class="zus">je Jahr' + je + ' · ' + steuer + ' · entspricht '
                        + _euro(t['monat_im_jahr']) + ' je Monat</span>'
                        '<span class="spar">Du sparst ' + _euro(t['ersparnis']) + je + ' (2 Monate geschenkt, −' + str(t['prozent']) + '\xa0%)</span>')
        else:
            monat = '<span class="preis">0\xa0€</span><span class="zus">' + ('free forever' if en else 'dauerhaft kostenlos') + '</span>'
            jahr = '<span class="zus">' + ('not needed' if en else 'nicht nötig') + '</span>'
        l = (('Monthly', 'Pay yearly', 'Collaboration', 'Projects', 'Storage', 'Features', 'Popular') if en else
             ('Monatlich', 'Jährlich bezahlen', 'Zusammenarbeit', 'Projekte', 'Speicher', 'Funktionen', 'Beliebt'))
        zeilen += ('<tr' + (' class="hervor"' if t.get('hervor') else '') + '><th scope="row">' + t['name']
                   + ('<span class="tag">' + l[6] + '</span>' if t.get('hervor') else '') + '<small>' + t['wer'] + '</small></th>'
                   '<td data-l="' + l[0] + '">' + monat + '</td><td data-l="' + l[1] + '">' + jahr + '</td>'
                   '<td data-l="' + l[2] + '">' + t['personen'] + '</td><td data-l="' + l[3] + '">' + t['projekte'] + '</td>'
                   '<td data-l="' + l[4] + '">' + t['speicher'] + '</td>'
                   '<td data-l="' + l[5] + '"><ul>' + ''.join('<li>' + x + '</li>' for x in t['funktionen']) + '</ul></td></tr>')
    pct = round(100 * (12 - tarife.JAHR_MONATE) / 12)
    testtage = testtage or tarife.TESTTAGE
    if en:
        z = ziel_fuer(ziel, sprache)
        return (
            '<h1>Pricing</h1>'
            '<p class="lead">Engineering Cockpit is a web app for project management in engineering. You buy a subscription (software as a service): '
            'access to the features of your plan for the booked term. Free costs nothing and has no time limit.</p>'
            '<p class="ersparnis"><b>Annual billing saves ' + str(12 - tarife.JAHR_MONATE) + ' months (−' + str(pct) + '\xa0%):</b> '
            'You pay ' + str(tarife.JAHR_MONATE) + ' instead of 12 monthly payments.</p>'
            '<table class="pt"><thead><tr><th>Plan</th><th>Monthly</th><th>Pay yearly</th><th>Collaboration</th><th>Projects</th>'
            '<th>Storage</th><th>Features</th></tr></thead><tbody>' + zeilen + '</tbody></table>'
            '<p class="klein">All prices in euros (EUR). Free, Pro and Pro Plus for private individuals include statutory VAT, '
            'Business is for companies only and excludes VAT. VAT depends on your country; the checkout shows the exact total before payment.</p>'
            '<p><a class="knopf" href="' + z.anmelden + '">Start for free</a></p>'
            + _ratgeber('en') +
            '<div class="kasten"><h2>Sales and invoicing</h2>'
            '<p>You buy paid plans from <strong>Paddle.com Market Ltd</strong>, our reseller (Merchant of Record). '
            'Paddle issues the invoice, collects the payment (card, PayPal and other payment methods) and remits the VAT. '
            'Billing is in advance for the chosen period; a change of plan or number of seats is charged pro rata immediately. '
            'In addition, Paddle\'s terms for buyers apply to the purchase; the checkout shows them to you before payment.</p></div>'
            '<h2>Trial, cancellation and withdrawal</h2>'
            '<p>Every new company can <strong>try Business free for ' + str(testtage) + ' days</strong>; nothing is charged automatically afterwards. '
            'You cancel subscriptions in the Cockpit under Profile › Subscription, at any time to the end of the paid term. '
            'As a consumer in the EU you have a <strong>14-day right of withdrawal</strong>: you can withdraw from Pro or Pro Plus within 14 days '
            'and get your money back. Details are in the <a href="' + href(ziel, 'en/refund', sprache) + '">Refund Policy and Right of Withdrawal</a> and the '
            '<a href="' + href(ziel, 'en/terms', sprache) + '">Terms of Service</a>. '
            'When a subscription expires, projects shared with others remain readable and exportable but read-only.</p>'
            '<p class="klein">These plan limits do not apply on a company\'s own servers.</p>')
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
        + _ratgeber() +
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
