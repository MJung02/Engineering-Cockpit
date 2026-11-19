"""Objektspeicher: Änderungen schreiben (push) und seit einer Version lesen (pull)."""
import json
import sys

import db

MAX_PULL = 5000
TYP_OK = set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-')


def _valid_typ(t):
    return isinstance(t, str) and 0 < len(t) <= 40 and set(t) <= TYP_OK


def push(user, changes):
    """changes: [{typ, id, daten (dict|list|str|None=gelöscht), projekt?, privat?}] -> {version, n}"""
    n = 0
    last = None
    with db.tx() as cur:
        for ch in changes:
            typ, oid = ch.get('typ'), ch.get('id')
            if not _valid_typ(typ) or not isinstance(oid, str) or not 0 < len(oid) <= 200:
                print('Sync: Änderung abgelehnt (Typ/Kennung ungültig):', repr(typ)[:60], repr(oid)[:60], file=sys.stderr)
                continue
            daten = ch.get('daten')
            gel = daten is None
            privat = 1 if ch.get('privat') else 0
            cur.execute('SELECT besitzer, privat, empfaenger, ersteller FROM objekte WHERE typ = ? AND id = ?', typ, oid)
            cur_row = cur.fetchone()
            # private Objekte darf nur der Besitzer ändern
            if cur_row and cur_row[1] and cur_row[0] and cur_row[0] != user['id']:
                continue
            # Nachrichten: nur Empfänger (z. B. gelesen/erledigt) und Ersteller dürfen ändern
            if cur_row and cur_row[2] and user['id'] not in (cur_row[2], cur_row[3]):
                continue
            an = ch.get('an') if isinstance(ch.get('an'), str) and len(ch.get('an')) <= 40 else None
            if cur_row and cur_row[2]:
                an = cur_row[2]
            besitzer = user['id'] if privat else (cur_row[0] if cur_row else user['id'])
            ver = cur.execute('SELECT NEXT VALUE FOR seq_version').fetchone()[0]
            txt = None if gel else json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
            projekt = ch.get('projekt') if isinstance(ch.get('projekt'), str) else None
            if cur_row:
                cur.execute('UPDATE objekte SET daten = ?, geloescht = ?, privat = ?, besitzer = ?, projekt = ?, version = ?, geaendert = SYSUTCDATETIME(), geaendert_von = ?, empfaenger = ? WHERE typ = ? AND id = ?',
                            txt, 1 if gel else 0, privat, besitzer, projekt, ver, user['id'], an, typ, oid)
            else:
                if gel:
                    continue
                cur.execute('INSERT INTO objekte (typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert_von, empfaenger, ersteller) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
                            typ, oid, projekt, besitzer, privat, txt, ver, user['id'], an, user['id'])
            cur.execute('INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, ?, ?, ?)',
                        typ, oid, ver, 'loeschen' if gel else ('neu' if not cur_row else 'aendern'), user['id'], txt)
            n += 1
            last = ver
    return {'version': last, 'n': n}


def pull(user, seit=0):
    with db.tx() as cur:
        cur.execute('SELECT TOP (?) typ, id, daten, geloescht, privat, besitzer, empfaenger, ersteller, geaendert_von, geaendert, version FROM objekte WHERE version > ? ORDER BY version', MAX_PULL, int(seit or 0))
        rs = db.rows(cur)
        maxv = cur.execute('SELECT ISNULL(MAX(version), 0) FROM objekte').fetchone()[0]
    out = []
    for r in rs:
        hidden = (r['privat'] and r['besitzer'] != user['id']) or (r['empfaenger'] and user['id'] not in (r['empfaenger'], r['ersteller']))
        if r['geloescht'] or hidden:
            out.append({'typ': r['typ'], 'id': r['id'], 'geloescht': True, 'version': r['version']})
        else:
            out.append({'typ': r['typ'], 'id': r['id'], 'daten': json.loads(r['daten']) if r['daten'] else None, 'version': r['version'], 'von': r['geaendert_von'], 'zeit': r['geaendert'].isoformat() + 'Z' if r['geaendert'] else None})
    last = rs[-1]['version'] if rs else maxv
    return {'version': last, 'mehr': len(rs) == MAX_PULL, 'objekte': out}


def export_all():
    with db.tx() as cur:
        cur.execute('SELECT typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert, geaendert_von FROM objekte')
        rs = db.rows(cur)
    for r in rs:
        r['geaendert'] = r['geaendert'].isoformat() if r['geaendert'] else None
    return rs
