"""Schnittstellen für andere Programme: API-Schlüssel, REST (/api/v1/ext/…) und MCP (/mcp).

Jede Person erzeugt eigene Schlüssel. Ein Schlüssel sieht und darf genau das, was die Person
in der App sieht und darf (gleiche Sichtbarkeitsregeln wie beim Abgleich, store.sichtbar / store.push).
Gespeichert wird nur der SHA-256 des Schlüssels; der Klartext wird einmal beim Erzeugen gezeigt.
"""
import datetime as dt
import hashlib
import json
import secrets
import uuid

import auth
import db
import store

PRAEFIX = 'ec_'
RECHTE = ('lesen', 'schreiben')
MAX_SCHLUESSEL = 10


class SchnittstellenFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def migrieren():
    with db.tx() as cur:
        cur.execute("""IF OBJECT_ID('api_schluessel') IS NULL CREATE TABLE api_schluessel (
            id NVARCHAR(40) NOT NULL PRIMARY KEY,
            benutzer_id NVARCHAR(40) NOT NULL,
            name NVARCHAR(80) NOT NULL,
            hash CHAR(64) NOT NULL,
            anfang NVARCHAR(16) NOT NULL,
            rechte NVARCHAR(20) NOT NULL,
            erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
            zuletzt DATETIME2 NULL,
            widerrufen BIT NOT NULL DEFAULT 0)""")
        cur.execute("""IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'ix_api_schluessel_hash')
            CREATE UNIQUE INDEX ix_api_schluessel_hash ON api_schluessel(hash)""")


def _h(tok):
    return hashlib.sha256(tok.encode('utf-8')).hexdigest()


# ---------- Schlüssel verwalten (angemeldet in der App) ----------

def liste(uid):
    with db.tx() as cur:
        cur.execute('SELECT id, name, anfang, rechte, erstellt, zuletzt FROM api_schluessel WHERE benutzer_id = ? AND widerrufen = 0 ORDER BY erstellt DESC', uid)
        rs = db.rows(cur)
    iso = lambda d: d.isoformat() + 'Z' if d else None  # noqa: E731
    return [{'id': r['id'], 'name': r['name'], 'anfang': r['anfang'], 'rechte': r['rechte'], 'erstellt': iso(r['erstellt']), 'zuletzt': iso(r['zuletzt'])} for r in rs]


def erzeugen(uid, name, rechte):
    name = (name or '').strip()[:80]
    if not name:
        raise SchnittstellenFehler(400, 'Bitte einen Namen angeben, z. B. „Excel-Auswertung“ oder „Claude Desktop“.')
    if rechte not in RECHTE:
        raise SchnittstellenFehler(400, 'Rechte: lesen oder schreiben.')
    if len(liste(uid)) >= MAX_SCHLUESSEL:
        raise SchnittstellenFehler(400, 'Höchstens %d Schlüssel je Person. Bitte erst einen alten widerrufen.' % MAX_SCHLUESSEL)
    tok = PRAEFIX + secrets.token_urlsafe(32)
    kid = uuid.uuid4().hex[:16]
    with db.tx() as cur:
        cur.execute('INSERT INTO api_schluessel (id, benutzer_id, name, hash, anfang, rechte) VALUES (?, ?, ?, ?, ?, ?)', kid, uid, name, _h(tok), tok[:10], rechte)
    return {'id': kid, 'name': name, 'rechte': rechte, 'schluessel': tok}


def widerrufen(uid, kid):
    with db.tx() as cur:
        cur.execute('UPDATE api_schluessel SET widerrufen = 1 WHERE id = ? AND benutzer_id = ?', kid, uid)
        n = cur.rowcount
    if not n:
        raise SchnittstellenFehler(404, 'Schlüssel nicht gefunden.')


def alle_widerrufen(uid):
    """Beim Sperren eines Kontos: alle Schlüssel ungültig."""
    with db.tx() as cur:
        cur.execute('UPDATE api_schluessel SET widerrufen = 1 WHERE benutzer_id = ?', uid)


# ---------- Anmeldung mit Schlüssel ----------

def nutzer_zum_schluessel(header):
    """Authorization: Bearer ec_… → (benutzer, rechte) oder Fehler."""
    h = (header or '').strip()
    tok = h[7:].strip() if h.lower().startswith('bearer ') else ''
    if not tok.startswith(PRAEFIX):
        raise SchnittstellenFehler(401, 'API-Schlüssel fehlt. Header: Authorization: Bearer ec_…')
    with db.tx() as cur:
        cur.execute('SELECT k.id AS kid, k.rechte, b.* FROM api_schluessel k JOIN benutzer b ON b.id = k.benutzer_id WHERE k.hash = ? AND k.widerrufen = 0', _h(tok))
        rs = db.rows(cur)
        if not rs or not rs[0]['aktiv']:
            raise SchnittstellenFehler(401, 'API-Schlüssel ungültig oder widerrufen.')
        cur.execute('UPDATE api_schluessel SET zuletzt = SYSUTCDATETIME() WHERE id = ?', rs[0]['kid'])
    r = rs[0]
    rechte = r.pop('rechte'); r.pop('kid')
    return r, rechte


# ---------- Fachliche Funktionen (für REST und MCP gleich) ----------

def _sichtbare(user, typen):
    uid = user['id']
    with db.tx() as cur:
        meine = store.projekte_von(cur, uid)
        kr = store.kreis(cur, uid)
        q = 'SELECT typ, id, daten, privat, besitzer, empfaenger, ersteller, projekt FROM objekte WHERE geloescht = 0 AND typ IN (' + ','.join('?' * len(typen)) + ')'
        cur.execute(q, *typen)
        rs = db.rows(cur)
    out = []
    for r in rs:
        if store.sichtbar(r, uid, meine, kr) and r['daten']:
            try:
                r['d'] = json.loads(r['daten'])
            except ValueError:
                continue
            out.append(r)
    return out


def _erledigt_menge(user):
    return {r['id'] for r in _sichtbare(user, ['st_done']) if r['d'] is True}


def projekte(user, archivierte=False):
    P = [r for r in _sichtbare(user, ['proj'])]
    T = _sichtbare(user, ['task'])
    done = _erledigt_menge(user)
    out = []
    for r in P:
        d = r['d']
        if d.get('archived') and not archivierte:
            continue
        offen = sum(1 for t in T if t['projekt'] == r['id'] and t['id'] not in done)
        out.append({'id': r['id'], 'name': d.get('name'), 'kuerzel': d.get('code'), 'vorgehen': d.get('model'), 'start': d.get('start'),
                    'projektleitung': d.get('pl'), 'status': d.get('pst') or ('archiviert' if d.get('archived') else 'laufend'),
                    'budget': d.get('budget') or 0, 'offene_aufgaben': offen})
    return sorted(out, key=lambda x: (x['name'] or '').lower())


def _aufgabe_out(t, done, pnamen):
    d = t['d']
    return {'id': t['id'], 'titel': d.get('title'), 'projekt_id': t['projekt'], 'projekt': pnamen.get(t['projekt']) or d.get('proj') or None,
            'kennung': d.get('kid'), 'faellig': d.get('due') or None, 'prioritaet': d.get('prio'), 'verantwortlich': d.get('owner'),
            'spalte': d.get('bucket'), 'beschreibung': d.get('desc') or '', 'erledigt': t['id'] in done, 'erledigt_am': d.get('doneAt') if t['id'] in done else None}


def aufgaben(user, projekt=None, nur_offen=True, nur_meine=False, suche=None, limit=200):
    done = _erledigt_menge(user)
    pnamen = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    out = []
    for t in _sichtbare(user, ['task']):
        if projekt and t['projekt'] != projekt and pnamen.get(t['projekt']) != projekt:
            continue
        if nur_offen and t['id'] in done:
            continue
        if nur_meine and t['d'].get('owner') not in (user['kuerzel'], user['name']):
            continue
        if suche and suche.lower() not in ((t['d'].get('title') or '') + ' ' + (t['d'].get('desc') or '')).lower():
            continue
        out.append(_aufgabe_out(t, done, pnamen))
    out.sort(key=lambda a: (a['erledigt'], a['faellig'] or '9999', (a['titel'] or '').lower()))
    return out[:max(1, min(int(limit or 200), 1000))]


def _datum(x):
    if not x:
        return None
    try:
        return dt.date.fromisoformat(str(x)[:10]).isoformat()
    except ValueError:
        raise SchnittstellenFehler(400, 'Datum bitte als JJJJ-MM-TT, z. B. 2026-12-01.')


def aufgabe_anlegen(user, titel, projekt=None, faellig=None, prioritaet=None, beschreibung=None):
    titel = (titel or '').strip()[:300]
    if not titel:
        raise SchnittstellenFehler(400, 'Titel fehlt.')
    prio = prioritaet if prioritaet in ('Hoch', 'Mittel', 'Niedrig') else 'Mittel'
    pk, pname = None, ''
    if projekt:
        P = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
        pk = projekt if projekt in P else next((k for k, n in P.items() if (n or '').lower() == str(projekt).lower()), None)
        if not pk:
            raise SchnittstellenFehler(404, 'Projekt nicht gefunden (oder du bist kein Mitglied): ' + str(projekt))
        pname = P[pk]
    tid = 'api' + uuid.uuid4().hex[:12]
    d = {'id': tid, 'title': titel, 'proj': pname, 'due': _datum(faellig) or '', 'bucket': 'Backlog', 'prio': prio, 'owner': user['kuerzel'],
         'mine': True, 'desc': (beschreibung or '').strip()[:4000] or 'Angelegt über die Schnittstelle.', 'est': 1, 'co': []}
    r = store.push(user, [{'typ': 'task', 'id': tid, 'daten': d, 'projekt': pk, 'an': None if pk else user['id']}])
    if not r['n']:
        raise SchnittstellenFehler(403, 'Die Aufgabe durfte nicht angelegt werden.')
    return _aufgabe_out({'id': tid, 'projekt': pk, 'd': d}, set(), {pk: pname} if pk else {})


def aufgabe_erledigen(user, tid, erledigt=True):
    T = {t['id']: t for t in _sichtbare(user, ['task'])}
    t = T.get(tid)
    if not t:
        raise SchnittstellenFehler(404, 'Aufgabe nicht gefunden: ' + str(tid))
    d = dict(t['d'])
    if erledigt:
        d['doneAt'] = dt.date.today().isoformat()
    else:
        d.pop('doneAt', None)
    ch = [{'typ': 'st_done', 'id': tid, 'daten': bool(erledigt), 'projekt': t['projekt']},
          {'typ': 'task', 'id': tid, 'daten': d, 'projekt': t['projekt'], 'privat': bool(t['privat']), 'an': t['empfaenger']}]
    r = store.push(user, ch)
    if r['n'] < 2:
        raise SchnittstellenFehler(403, 'Die Aufgabe durfte nicht geändert werden.')
    pn = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    return _aufgabe_out({'id': tid, 'projekt': t['projekt'], 'd': d}, _erledigt_menge(user), pn)


# ---------- MCP (Model Context Protocol, JSON-RPC über HTTP) ----------

MCP_VERSIONEN = ('2025-06-18', '2025-03-26', '2024-11-05')

TOOLS = [
    {'name': 'projekte_auflisten', 'description': 'Listet die Projekte, in denen die Person Mitglied ist, mit Status und Zahl der offenen Aufgaben.',
     'inputSchema': {'type': 'object', 'properties': {'archivierte': {'type': 'boolean', 'description': 'Auch archivierte Projekte zeigen'}}, 'additionalProperties': False}},
    {'name': 'aufgaben_auflisten', 'description': 'Listet Aufgaben. Standard: nur offene Aufgaben aus allen sichtbaren Projekten, sortiert nach Fälligkeit.',
     'inputSchema': {'type': 'object', 'properties': {
         'projekt': {'type': 'string', 'description': 'Projekt-ID oder Projektname'},
         'nur_offen': {'type': 'boolean', 'description': 'Nur offene Aufgaben (Standard: true)'},
         'nur_meine': {'type': 'boolean', 'description': 'Nur Aufgaben, für die die Person verantwortlich ist'},
         'suche': {'type': 'string', 'description': 'Text im Titel oder in der Beschreibung'},
         'limit': {'type': 'integer', 'description': 'Höchstzahl (Standard 200)'}}, 'additionalProperties': False}},
    {'name': 'aufgabe_anlegen', 'description': 'Legt eine neue Aufgabe für die Person an, optional in einem Projekt. Braucht einen Schlüssel mit Schreibrecht.',
     'inputSchema': {'type': 'object', 'properties': {
         'titel': {'type': 'string'}, 'projekt': {'type': 'string', 'description': 'Projekt-ID oder Projektname'},
         'faellig': {'type': 'string', 'description': 'JJJJ-MM-TT'}, 'prioritaet': {'type': 'string', 'enum': ['Hoch', 'Mittel', 'Niedrig']},
         'beschreibung': {'type': 'string'}}, 'required': ['titel'], 'additionalProperties': False}},
    {'name': 'aufgabe_erledigen', 'description': 'Markiert eine Aufgabe als erledigt (oder mit erledigt=false wieder als offen). Braucht einen Schlüssel mit Schreibrecht.',
     'inputSchema': {'type': 'object', 'properties': {'id': {'type': 'string', 'description': 'Aufgaben-ID aus aufgaben_auflisten'}, 'erledigt': {'type': 'boolean'}},
                     'required': ['id'], 'additionalProperties': False}},
]
SCHREIBEND = {'aufgabe_anlegen', 'aufgabe_erledigen'}


def werkzeug(user, rechte, name, a):
    a = a or {}
    if name in SCHREIBEND and rechte != 'schreiben':
        raise SchnittstellenFehler(403, 'Dieser Schlüssel darf nur lesen.')
    if name == 'projekte_auflisten':
        return projekte(user, bool(a.get('archivierte')))
    if name == 'aufgaben_auflisten':
        return aufgaben(user, a.get('projekt'), a.get('nur_offen', True) is not False, bool(a.get('nur_meine')), a.get('suche'), a.get('limit') or 200)
    if name == 'aufgabe_anlegen':
        return aufgabe_anlegen(user, a.get('titel'), a.get('projekt'), a.get('faellig'), a.get('prioritaet'), a.get('beschreibung'))
    if name == 'aufgabe_erledigen':
        return aufgabe_erledigen(user, str(a.get('id') or ''), a.get('erledigt', True) is not False)
    raise SchnittstellenFehler(404, 'Unbekanntes Werkzeug: ' + str(name))


def mcp(user, rechte, msg):
    """Eine JSON-RPC-Nachricht beantworten; None bei Benachrichtigungen (keine Antwort)."""
    if not isinstance(msg, dict) or msg.get('jsonrpc') != '2.0':
        return {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32600, 'message': 'Ungültige Anfrage'}}
    mid, meth, p = msg.get('id'), msg.get('method'), msg.get('params') or {}
    if mid is None:
        return None  # Benachrichtigung, z. B. notifications/initialized
    ok = lambda res: {'jsonrpc': '2.0', 'id': mid, 'result': res}  # noqa: E731
    if meth == 'initialize':
        v = p.get('protocolVersion')
        return ok({'protocolVersion': v if v in MCP_VERSIONEN else MCP_VERSIONEN[0],
                   'capabilities': {'tools': {'listChanged': False}},
                   'serverInfo': {'name': 'engineering-cockpit', 'title': 'Engineering Cockpit', 'version': '3.0'},
                   'instructions': 'Projekte und Aufgaben aus dem Engineering Cockpit von ' + user['name'] + '. Daten auf Deutsch. '
                                   + ('Lesen und Schreiben erlaubt.' if rechte == 'schreiben' else 'Nur Lesen erlaubt.')})
    if meth == 'ping':
        return ok({})
    if meth == 'tools/list':
        return ok({'tools': [t for t in TOOLS if rechte == 'schreiben' or t['name'] not in SCHREIBEND]})
    if meth == 'tools/call':
        try:
            res = werkzeug(user, rechte, p.get('name'), p.get('arguments'))
            txt = json.dumps(res, ensure_ascii=False, indent=1)
            return ok({'content': [{'type': 'text', 'text': txt}], 'structuredContent': {'ergebnis': res}, 'isError': False})
        except SchnittstellenFehler as e:
            return ok({'content': [{'type': 'text', 'text': str(e)}], 'isError': True})
    return {'jsonrpc': '2.0', 'id': mid, 'error': {'code': -32601, 'message': 'Unbekannte Methode: ' + str(meth)}}
