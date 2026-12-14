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


# ---------- Tagesübersicht (Profil › Benachrichtigungen › „Tagesübersicht um 7:00“) ----------

def _tag(iso):
    return iso[8:10] + '.' + iso[5:7] + '.' if iso else ''


def tagesuebersicht_fuer(u, heute=None):
    """Text der Tagesübersicht für eine Person oder None, wenn nichts ansteht."""
    import schnittstelle
    heute = heute or _jetzt().date()
    h, bis = heute.isoformat(), (heute + dt.timedelta(days=5)).isoformat()
    offen = [a for a in schnittstelle.aufgaben(u, nur_offen=True, nur_meine=True, limit=1000, mit_zurueckgestellt=False) if a['faellig']]
    ueber = [a for a in offen if a['faellig'] < h]
    heut = [a for a in offen if a['faellig'] == h]
    bald = [a for a in offen if h < a['faellig'] <= bis]
    if not (ueber or heut or bald):
        return None
    zeile = lambda a: '- ' + (a['titel'] or '(ohne Titel)') + (' · ' + a['projekt'] if a['projekt'] else '') + ' (' + _tag(a['faellig']) + ')'
    teile = []
    for titel, liste in (('Überfällig', ueber), ('Heute fällig', heut), ('Die nächsten Tage', bald)):
        if liste:
            teile.append('%s (%d)\n%s' % (titel, len(liste), '\n'.join(zeile(a) for a in liste[:15]) + ('\n- … und %d weitere' % (len(liste) - 15) if len(liste) > 15 else '')))
    return ('%d überfällig, %d heute' % (len(ueber), len(heut)),
            'Hallo ' + u['name'] + ',\n\ndein Tag im Engineering Cockpit:\n\n' + '\n\n'.join(teile) + '\n\nIm Cockpit öffnen: ' + mail.basis_url() + '/')


def tagesuebersicht(erzwingen=False):
    """Einmal pro Werktag ab 7:00 an alle, die „Tagesübersicht“ eingeschaltet haben (Standard: an)."""
    if not mail.aktiv():
        return 0
    t = _jetzt()
    if not erzwingen and (t.weekday() >= 5 or t.hour < 7 or db.get_setting('tagesuebersicht_am', '') == t.date().isoformat()):
        return 0
    db.set_setting('tagesuebersicht_am', t.date().isoformat())
    import auth
    n = 0
    for u in auth.all_users():
        if not u.get('aktiv') or not u.get('email') or u['email'].endswith('@invalid'):
            continue
        with db.tx() as cur:
            r = cur.execute("SELECT daten FROM objekte WHERE typ = 'pref' AND id = ? AND privat = 1 AND geloescht = 0", u['id'] + ':notif').fetchone()
        try:
            pref = json.loads(r[0]) if r and r[0] else {}
        except ValueError:
            pref = {}
        if pref.get('mail') is False or pref.get('digest') is False:
            continue
        try:
            inhalt = tagesuebersicht_fuer(auth.find_user(uid=u['id']), t.date())
        except Exception as ex:
            print('Tagesübersicht für', u['id'], 'fehlgeschlagen:', str(ex)[:160], file=sys.stderr)
            continue
        if inhalt:
            mail.senden(u['email'], 'Dein Tag: ' + inhalt[0] + ' – Engineering Cockpit', inhalt[1])
            n += 1
    return n
