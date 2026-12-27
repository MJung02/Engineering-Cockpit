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
    """liste: [(empfaenger_id, daten, absender_id)] – nach dem Speichern aufrufen. Mail (wenn SMTP) und Push aufs Handy (wenn abonniert);
    in der Ruhezeit kommt kein Push, Mails werden gesammelt. Gibt die Zahl der Mails zurück."""
    if not liste:
        return 0
    import push
    mit_mail, n, pushes = mail.aktiv(), 0, []
    try:
        with db.tx() as cur:
            for an, d, von in liste:
                if not an or an == von or not isinstance(d, dict):
                    continue
                u = db.rows(cur.execute('SELECT email, name, aktiv FROM benutzer WHERE id = ?', an))
                if not u or not u[0]['aktiv']:
                    continue
                e = _einstellungen(cur, an)
                ruhe = e['quiet'] and ruhezeit()
                vn = cur.execute('SELECT name FROM benutzer WHERE id = ?', von).fetchone()
                if not ruhe:
                    ctx = (d.get('ctx') or '').strip()
                    pushes.append((an, (d.get('titel') or 'Neue Nachricht').strip(), (vn[0] if vn else 'Engineering Cockpit') + (' · ' + ctx if ctx else ''), d.get('id')))
                if not mit_mail or not e['mail']:
                    continue
                betreff, text = _text(d, vn[0] if vn else 'Engineering Cockpit')
                if ruhe:
                    cur.execute('INSERT INTO mail_warteschlange (an, betreff, text) VALUES (?, ?, ?)', an, betreff[:300], text[:8000])
                else:
                    mail.senden(u[0]['email'], betreff + ' – Engineering Cockpit', 'Hallo ' + u[0]['name'] + ',\n\n' + text)
                n += 1
    except Exception as ex:  # Benachrichtigung darf das Speichern nie stören
        print('Benachrichtigung fehlgeschlagen:', str(ex)[:200], file=sys.stderr)
    for an, titel, text, tag in pushes:
        try:
            push.senden(an, titel, text, '/', tag)
        except Exception as ex:
            print('Push fehlgeschlagen:', str(ex)[:200], file=sys.stderr)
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


# ---------- Wochenüberblick (Profil › Benachrichtigungen › „Wochenüberblick per E-Mail (montags)“, Standard AUS) ----------

def _pref_notif(uid):
    with db.tx() as cur:
        r = cur.execute("SELECT daten FROM objekte WHERE typ = 'pref' AND id = ? AND privat = 1 AND geloescht = 0", uid + ':notif').fetchone()
    try:
        d = json.loads(r[0]) if r and r[0] else {}
    except ValueError:
        d = {}
    return d if isinstance(d, dict) else {}


def _knoten(liste):
    for n in liste if isinstance(liste, list) else []:
        if isinstance(n, dict):
            yield n
            yield from _knoten(n.get('children'))


def _knoten_erledigt(n, tasks_erledigt):
    if n.get('done'):
        return True
    kids = [k for k in (n.get('children') or []) if isinstance(k, dict)]
    ts = [t for t in (n.get('tasks') or []) if isinstance(t, str)]
    return bool(kids or ts) and all(_knoten_erledigt(k, tasks_erledigt) for k in kids) and all(t in tasks_erledigt for t in ts)


def _projekt_ampel(d, offene_spaet, heute):
    """(stufe, Grund): 2 rot = überfällige Punkte oder Budget überschritten, 1 gelb = Budget zu mindestens 90 % verbraucht, sonst 0 grün.
    Wie die Portfolio-Ampel der Oberfläche, nur ohne die Ressourcenlücke (die braucht die Teamplanung im Browser)."""
    kosten = 0.0
    for c in d.get('costs') or []:
        try:
            kosten += float(c[1])
        except (TypeError, ValueError, IndexError, KeyError):
            pass
    try:
        budget = float(d.get('budget') or 0)
    except (TypeError, ValueError):
        budget = 0.0
    if offene_spaet:
        return 2, '%d überfällig' % offene_spaet
    if budget > 0 and kosten > budget:
        return 2, 'Budget überschritten'
    if budget > 0 and kosten / budget >= 0.9:
        return 1, 'Budget zu %d %% verbraucht' % round(kosten / budget * 100)
    return 0, 'im Plan'


def wochenueberblick_fuer(u, heute=None):
    """Text des Wochenüberblicks für eine Person oder None, wenn nichts anliegt. Inhalt nur aus dem, was die Person in der App sehen darf
    (gleiche Sichtbarkeit wie der Abgleich): ihre Projekte mit Ampel, ihre eigenen überfälligen Aufgaben, Meilensteine der Woche in diesen Projekten.
    Namen anderer Personen kommen nicht vor."""
    import schnittstelle
    heute = heute or _jetzt().date()
    h = heute.isoformat()
    mo = heute - dt.timedelta(days=heute.weekday())
    von, bis = mo.isoformat(), (mo + dt.timedelta(days=6)).isoformat()
    P = [r for r in schnittstelle._sichtbare(u, ['proj']) if isinstance(r['d'], dict)]
    erledigt = schnittstelle._erledigt_menge(u)
    T = schnittstelle._sichtbare(u, ['task'])
    PS = {r['id']: r['d'] for r in schnittstelle._sichtbare(u, ['st_psetBy']) if isinstance(r['d'], dict)}
    projekte, meilensteine = [], []
    for r in P:
        d, ps = r['d'], PS.get(r['id']) or {}
        if d.get('archived') or ps.get('archived'):
            continue
        spaet = sum(1 for t in T if t['projekt'] == r['id'] and t['id'] not in erledigt and (t['d'].get('due') or '9999') < h and not schnittstelle._zurueck(t['d']))
        nodes = [n for n in _knoten(d.get('tree')) if n.get('type') != 'phase']
        spaet += sum(1 for n in nodes if (n.get('end') or '9999') < h and not _knoten_erledigt(n, erledigt))
        stufe, grund = _projekt_ampel(d, spaet, heute)
        pst = ps.get('pstatus') if isinstance(ps.get('pstatus'), dict) else None
        name = (d.get('name') or '(ohne Namen)').strip()
        projekte.append((-stufe, name.lower(), stufe, name + (' (pausiert)' if pst and pst.get('s') == 'pausiert' else ''), grund))
        for n in nodes:
            if n.get('type') in ('gate', 'ms') or n.get('msPoint'):
                if von <= (n.get('end') or '') <= bis and not _knoten_erledigt(n, erledigt):
                    meilensteine.append((n['end'], name, (n.get('name') or '').strip() or 'Meilenstein'))
    projekte.sort()
    meilensteine.sort()
    eigene = [a for a in schnittstelle.aufgaben(u, nur_offen=True, nur_meine=True, limit=1000, mit_zurueckgestellt=False) if a['faellig'] and a['faellig'] < h]
    if not (projekte or eigene or meilensteine):
        return None
    marke = {2: '! ROT ', 1: '▲ GELB', 0: '✓ GRÜN'}
    teile = []
    if projekte:
        zeilen = ['- %s  %s (%s)' % (marke[p[2]], p[3], p[4]) for p in projekte[:20]]
        teile.append('Deine Projekte (%d)\n%s' % (len(projekte), '\n'.join(zeilen) + ('\n- … und %d weitere' % (len(projekte) - 20) if len(projekte) > 20 else '')))
    if eigene:
        zeile = lambda a: '- ' + (a['titel'] or '(ohne Titel)') + (' · ' + a['projekt'] if a['projekt'] else '') + ' (fällig ' + _tag(a['faellig']) + ')'
        teile.append('Deine überfälligen Aufgaben (%d)\n%s' % (len(eigene), '\n'.join(zeile(a) for a in eigene[:15]) + ('\n- … und %d weitere' % (len(eigene) - 15) if len(eigene) > 15 else '')))
    if meilensteine:
        teile.append('Meilensteine in dieser Woche (%d)\n%s' % (len(meilensteine), '\n'.join('- %s · %s (%s)' % (m[1], m[2], _tag(m[0])) for m in meilensteine[:15])))
    rot = sum(1 for p in projekte if p[2] == 2)
    kw = heute.isocalendar()[1]
    betreff = 'Wochenüberblick KW %d: %d %s rot, %d überfällig' % (kw, rot, 'Projekt' if rot == 1 else 'Projekte', len(eigene))
    return (betreff, 'Hallo ' + u['name'] + ',\n\ndein Wochenüberblick im Engineering Cockpit (KW %d, %s–%s):\n\n' % (kw, _tag(von), _tag(bis))
            + '\n\n'.join(teile) + '\n\nIm Cockpit öffnen: ' + mail.basis_url() + '/\n\nAbschalten: Einstellungen › Benachrichtigungen › „Wochenüberblick per E-Mail (montags)“.')


def wochenueberblick(erzwingen=False):
    """Montags ab 7:00, einmal pro Woche, nur an Personen, die „Wochenüberblick“ ausdrücklich eingeschaltet haben (Standard: aus; Gäste nie)."""
    if not mail.aktiv():
        return 0
    t = _jetzt()
    woche = (t.date() - dt.timedelta(days=t.weekday())).isoformat()
    if not erzwingen and (t.weekday() != 0 or t.hour < 7 or db.get_setting('wochenueberblick_am', '') == woche):
        return 0
    db.set_setting('wochenueberblick_am', woche)
    import auth
    n = 0
    for u in auth.all_users():
        if not u.get('aktiv') or u.get('rolle') == 'gast' or not u.get('email') or u['email'].endswith('@invalid'):
            continue
        pref = _pref_notif(u['id'])
        if pref.get('wochen') is not True or pref.get('mail') is False:
            continue
        try:
            inhalt = wochenueberblick_fuer(auth.find_user(uid=u['id']), t.date())
        except Exception as ex:
            print('Wochenüberblick für', u['id'], 'fehlgeschlagen:', str(ex)[:160], file=sys.stderr)
            continue
        if inhalt:
            mail.senden(u['email'], inhalt[0] + ' – Engineering Cockpit', inhalt[1])
            n += 1
    return n
