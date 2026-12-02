"""Benachrichtigungen per Mail: neue Nachrichten (Zuweisung, Erwähnung, Freigabe …) gehen auch an das Postfach.

Einstellungen der Person (Profil › Benachrichtigungen, gespeichert als pref '<id>:notif'):
  mail  = Mails überhaupt (Standard an)
  quiet = Ruhezeit 18:00–7:00 und am Wochenende: sammeln und um 7:00 als eine Mail schicken (Standard an)
Ohne SMTP passiert nichts.
"""
import datetime as dt
import json
import sys

import db
import mail
from config import CFG

try:
    from zoneinfo import ZoneInfo
    TZ = ZoneInfo(CFG.get('zeitzone') or 'Europe/Berlin')
except Exception:  # ohne Zeitzonendaten: Serverzeit
    TZ = None


def _jetzt():
    return dt.datetime.now(TZ) if TZ else dt.datetime.now()


def ruhezeit(t=None):
    t = t or _jetzt()
    return t.weekday() >= 5 or t.hour >= 18 or t.hour < 7


def _einstellungen(cur, uid):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'pref' AND id = ? AND privat = 1 AND geloescht = 0", uid + ':notif').fetchone()
    try:
        d = json.loads(r[0]) if r and r[0] else {}
    except ValueError:
        d = {}
    return {'mail': d.get('mail', True) is not False, 'quiet': d.get('quiet', True) is not False}


def _text(d, absender):
    t = (d.get('titel') or 'Neue Nachricht').strip()
    body = (d.get('text') or '').strip()
    ctx = (d.get('ctx') or '').strip()
    return t, (('Von ' + absender + (' · ' + ctx if ctx else '') + '\n\n') + (body + '\n\n' if body else '')
               + 'Im Cockpit öffnen: ' + mail.basis_url() + '/')


def neue_nachrichten(liste):
    """liste: [(empfaenger_id, daten, absender_id)] – nach dem Speichern aufrufen."""
    if not mail.aktiv() or not liste:
        return 0
    n = 0
    try:
        with db.tx() as cur:
            for an, d, von in liste:
                if not an or an == von or not isinstance(d, dict):
                    continue
                u = db.rows(cur.execute('SELECT email, name, aktiv FROM benutzer WHERE id = ?', an))
                if not u or not u[0]['aktiv']:
                    continue
                e = _einstellungen(cur, an)
                if not e['mail']:
                    continue
                vn = cur.execute('SELECT name FROM benutzer WHERE id = ?', von).fetchone()
                betreff, text = _text(d, vn[0] if vn else 'Engineering Cockpit')
                if e['quiet'] and ruhezeit():
                    cur.execute('INSERT INTO mail_warteschlange (an, betreff, text) VALUES (?, ?, ?)', an, betreff[:300], text[:8000])
                else:
                    mail.senden(u[0]['email'], betreff + ' – Engineering Cockpit', 'Hallo ' + u[0]['name'] + ',\n\n' + text)
                n += 1
    except Exception as ex:  # Benachrichtigung darf das Speichern nie stören
        print('Benachrichtigung fehlgeschlagen:', str(ex)[:200], file=sys.stderr)
    return n


def warteschlange_senden(erzwingen=False):
    """Gesammelte Nachrichten je Person als eine Mail (läuft regelmäßig; außerhalb der Ruhezeit)."""
    if not mail.aktiv() or (ruhezeit() and not erzwingen):
        return 0
    with db.tx() as cur:
        rs = db.rows(cur.execute('SELECT w.nr, w.an, w.betreff, w.text, b.email, b.name FROM mail_warteschlange w JOIN benutzer b ON b.id = w.an WHERE b.aktiv = 1 ORDER BY w.nr'))
        cur.execute('DELETE FROM mail_warteschlange WHERE nr <= ?', max([r['nr'] for r in rs] or [0]))
    je = {}
    for r in rs:
        je.setdefault((r['email'], r['name']), []).append(r)
    for (email, name), L in je.items():
        teile = ['■ ' + r['betreff'] + '\n' + r['text'] for r in L]
        mail.senden(email, '%d neue Nachricht%s – Engineering Cockpit' % (len(L), '' if len(L) == 1 else 'en'),
                    'Hallo ' + name + ',\n\nwährend der Ruhezeit ist Folgendes eingegangen:\n\n' + '\n\n'.join(teile))
    return len(je)
