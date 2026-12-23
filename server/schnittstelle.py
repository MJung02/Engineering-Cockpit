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
import protokoll
import store

PRAEFIX = 'ec_'
RECHTE = ('lesen', 'schreiben', 'firma')
# 'firma': nur für Firmen-Admins, nur lesen – liefert alles, was die Mitglieder der Firma sehen (Firmenbereich, ihre Projekte,
# Aufgaben ohne Projekt). Nie: private Einträge anderer und Nachrichten zwischen anderen (OP-03). Privatpersonen: nur die eigenen.
MAX_SCHLUESSEL = 10


class SchnittstellenFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def migrieren():
    """Tabelle api_schluessel legt jetzt db.ensure_database() an."""
    return 0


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
        raise SchnittstellenFehler(400, 'Rechte: lesen, schreiben oder firma.')
    if rechte == 'firma' and not _firmen_admin_von(uid):
        raise SchnittstellenFehler(403, 'Schlüssel für die ganze Firma dürfen nur Firmen-Admins anlegen.')
    if len(liste(uid)) >= MAX_SCHLUESSEL:
        raise SchnittstellenFehler(400, 'Höchstens %d Schlüssel je Person. Bitte erst einen alten widerrufen.' % MAX_SCHLUESSEL)
    tok = PRAEFIX + secrets.token_urlsafe(32)
    kid = uuid.uuid4().hex[:16]
    with db.tx() as cur:
        cur.execute('INSERT INTO api_schluessel (id, benutzer_id, name, hash, anfang, rechte) VALUES (?, ?, ?, ?, ?, ?)', kid, uid, name, _h(tok), tok[:10], rechte)
    _protokollieren('schluessel.erstellt', uid, kid, name, rechte)
    return {'id': kid, 'name': name, 'rechte': rechte, 'schluessel': tok}


def _protokollieren(aktion, uid, kid, name, rechte):
    """Änderungsprotokoll: nur Name und Rechte des Schlüssels, nie der Schlüssel selbst. Im Firmenprotokoll steht es, wenn die Person zu einer Firma gehört."""
    try:
        with db.tx() as cur:
            r = cur.execute('SELECT firma_id FROM benutzer WHERE id = ?', uid).fetchone()
        protokoll.protokoll(aktion, akteur=uid, firma=r[0] if r else None, konto=uid, ziel_typ='schluessel', ziel_id=kid, ziel_name=name, details={'rechte': rechte})
    except Exception as e:  # nie die Aktion stören
        print('Protokoll:', str(e)[:200])


def widerrufen(uid, kid):
    with db.tx() as cur:
        k = cur.execute('SELECT name, rechte FROM api_schluessel WHERE id = ? AND benutzer_id = ? AND widerrufen = 0', kid, uid).fetchone()
        cur.execute('UPDATE api_schluessel SET widerrufen = 1 WHERE id = ? AND benutzer_id = ?', kid, uid)
        n = cur.rowcount
    if not n:
        raise SchnittstellenFehler(404, 'Schlüssel nicht gefunden.')
    if k:
        _protokollieren('schluessel.widerrufen', uid, kid, k[0], k[1])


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
        cur.execute('UPDATE api_schluessel SET zuletzt = jetzt_utc() WHERE id = ?', rs[0]['kid'])
    r = rs[0]
    rechte = r.pop('rechte'); r.pop('kid')
    # Firmenumfang nur, solange die Person noch Admin ihrer Firma ist (sonst wie ein normaler Leseschlüssel)
    if rechte == 'firma' and r.get('firma_id') and r.get('firma_rolle') == 'admin':
        r['_firma'] = r['firma_id']
    return r, rechte


def _firmen_admin_von(uid):
    with db.tx() as cur:
        r = cur.execute('SELECT firma_id, firma_rolle FROM benutzer WHERE id = ? AND aktiv = 1', uid).fetchone()
    return r[0] if r and r[0] and r[1] == 'admin' else None


# ---------- Fachliche Funktionen (für REST und MCP gleich) ----------

def _firmenweit(user, typen):
    """Alles, was die aktiven Mitglieder der Firma sehen – ohne private Einträge anderer und ohne Nachrichten zwischen anderen."""
    uid, fid = user['id'], user['_firma']
    with db.tx() as cur:
        leute = [r[0] for r in cur.execute('SELECT id FROM benutzer WHERE firma_id = ? AND aktiv = 1', fid).fetchall()]
        projekte = set()
        for m in leute:
            projekte |= store.projekte_von(cur, m)
        cur.execute('''SELECT typ, id, daten, privat, besitzer, empfaenger, ersteller, projekt, bereich FROM objekte WHERE geloescht = 0 AND typ = ANY(?) AND (
                         (privat = 1 AND besitzer = ?)
                         OR (privat = 0 AND projekt IS NOT NULL AND projekt = ANY(?))
                         OR (privat = 0 AND projekt IS NULL AND empfaenger IS NOT NULL AND (empfaenger = ANY(?) OR ersteller = ANY(?)))
                         OR (privat = 0 AND projekt IS NULL AND empfaenger IS NULL AND bereich = ?))''',
                    list(typen), uid, list(projekte), leute, leute, fid)
        rs = db.rows(cur)
    out = []
    for r in rs:
        if r['privat'] and r['besitzer'] != uid:
            continue
        if r['typ'] == 'msg' and uid not in (r['empfaenger'], r['ersteller']):
            continue
        try:
            r['d'] = json.loads(r['daten']) if r['daten'] else None
        except ValueError:
            continue
        if r['d'] is not None:
            out.append(r)
    return out


def _sichtbare(user, typen):
    if user.get('_firma'):
        return _firmenweit(user, typen)
    uid = user['id']
    with db.tx() as cur:
        meine = store.projekte_von(cur, uid)
        mb = store.bereich_von(cur, uid)
        q = ('SELECT typ, id, daten, privat, besitzer, empfaenger, ersteller, projekt, bereich FROM objekte WHERE geloescht = 0 AND typ = ANY(?) AND '
             + store.SICHTBAR_SQL)
        cur.execute(q, list(typen), uid, list(meine), uid, uid, mb)
        rs = db.rows(cur)
    out = []
    for r in rs:
        if store.sichtbar(r, uid, meine, mb) and r['daten']:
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
    PS = {r['id']: r['d'] for r in _sichtbare(user, ['st_psetBy']) if isinstance(r['d'], dict)}
    out = []
    for r in P:
        d = r['d']
        ps = PS.get(r['id']) or {}
        pst = ps.get('pstatus') if isinstance(ps.get('pstatus'), dict) else None
        if (d.get('archived') or ps.get('archived')) and not archivierte:
            continue
        offen = sum(1 for t in T if t['projekt'] == r['id'] and t['id'] not in done)
        out.append({'id': r['id'], 'name': d.get('name'), 'kuerzel': d.get('code'), 'vorgehen': d.get('model'), 'start': d.get('start'),
                    'projektleitung': d.get('pl'), 'status': pst['s'] if pst else ('archiviert' if (d.get('archived') or ps.get('archived')) else 'laufend'), 'status_grund': pst.get('grund') if pst else None,
                    'budget': d.get('budget') or 0, 'offene_aufgaben': offen})
    return sorted(out, key=lambda x: (x['name'] or '').lower())


# Vorgangstypen (wie in der Oberfläche) und Schweregrad für Bugs
TYPEN = ('aufgabe', 'story', 'bug', 'epic')
SCHWEREGRADE = ('Blocker', 'Kritisch', 'Normal', 'Gering')


def _typ(d):
    return d.get('art') if d.get('art') in TYPEN else 'aufgabe'


def _zurueck(d):
    """Zurückgestellt (wartet auf jemanden / später): Feld „zs“ an der Aufgabe, solange keine Wiedervorlage erreicht ist."""
    zs = d.get('zs')
    return bool(isinstance(zs, dict) and zs)


def _checkliste(ck):
    """Checkliste aus der App (st_chk): Punkte mit Zeit; ohne Zeitangabe zählt ein Punkt 1 h, ausgegliederte Punkte zählen bei ihrer eigenen Aufgabe."""
    L = [z for z in (ck if isinstance(ck, list) else []) if isinstance(z, dict)]
    return [{'nr': i + 1, 'text': z.get('t'), 'erledigt': bool(z.get('d')), 'stunden': z.get('h'), 'eigene_aufgabe': z.get('task') or None} for i, z in enumerate(L)]


def _aufgabe_out(t, done, pnamen, rnamen=None, chk=None):
    d = t['d']
    ck = _checkliste((chk or {}).get(t['id']))
    return {'id': t['id'], 'titel': d.get('title'), 'typ': _typ(d), 'schweregrad': d.get('sev') if _typ(d) == 'bug' else None, 'epic': d.get('epic') or None,
            'version': (rnamen or {}).get(d.get('rel')) if d.get('rel') else None, 'projekt_id': t['projekt'], 'projekt': pnamen.get(t['projekt']) or d.get('proj') or None,
            'kennung': d.get('kid'), 'faellig': d.get('due') or None, 'prioritaet': d.get('prio'), 'verantwortlich': d.get('owner'),
            'spalte': d.get('bucket'), 'beschreibung': d.get('desc') or '', 'erledigt': t['id'] in done, 'erledigt_am': d.get('doneAt') if t['id'] in done else None,
            'zurueckgestellt': _zurueck(d), 'wiedervorlage': (d.get('zs') or {}).get('bis') or None if _zurueck(d) else None,
            'element': d.get('ms') or None, 'schaetzung': d.get('est'), 'checkliste': ck,
            'checkliste_offen_stunden': sum((z['stunden'] or 1) for z in ck if not z['erledigt'] and not z['eigene_aufgabe']) if ck else None, 'kriterien': [{'nr': i + 1, 'text': k.get('t'), 'erfuellt': bool(k.get('ok'))} for i, k in enumerate(d.get('ak') or []) if isinstance(k, dict)]}


def aufgaben(user, projekt=None, nur_offen=True, nur_meine=False, suche=None, limit=200, typ=None, version=None, mit_zurueckgestellt=True):
    done = _erledigt_menge(user)
    pnamen = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    rnamen = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['st_rel']) if isinstance(r['d'], dict)}
    chk = {r['id']: r['d'] for r in _sichtbare(user, ['st_chk'])}
    out = []
    for t in _sichtbare(user, ['task']):
        if projekt and t['projekt'] != projekt and pnamen.get(t['projekt']) != projekt:
            continue
        if nur_offen and t['id'] in done:
            continue
        if nur_meine and t['d'].get('owner') not in (user['kuerzel'], user['name']):
            continue
        if not mit_zurueckgestellt and _zurueck(t['d']):
            continue
        if typ and _typ(t['d']) != typ:
            continue
        if version and version not in (t['d'].get('rel'), rnamen.get(t['d'].get('rel'))):
            continue
        if suche and suche.lower() not in ((t['d'].get('title') or '') + ' ' + (t['d'].get('desc') or '')).lower():
            continue
        out.append(_aufgabe_out(t, done, pnamen, rnamen, chk))
    out.sort(key=lambda a: (a['erledigt'], a['faellig'] or '9999', (a['titel'] or '').lower()))
    return out[:max(1, min(int(limit or 200), 1000))]


# Releases (S4): in der Oberfläche als st_rel gespeichert; Release-Notes wie dort aus den erledigten Vorgängen
REL_GRUPPEN = (('bug', '🐞 Behobene Fehler'), ('story', '📗 Neue Funktionen'), ('epic', '⚡ Epics'), ('aufgabe', '☑ Weitere Änderungen'))


def _de(iso):
    s = str(iso or '')
    return s[8:10] + '.' + s[5:7] + '.' + s[:4] if len(s) >= 10 else ''


def release_notes(r, erledigt):
    md = '## ' + (r.get('name') or 'Release') + (' · ' + _de(r['frei']) if r.get('frei') else '') + '\n'
    if r.get('notiz'):
        md += '\n' + str(r['notiz']).strip() + '\n'
    for k, label in REL_GRUPPEN:
        xs = [a for a in erledigt if a['typ'] == k]
        if xs:
            md += '\n### ' + label + '\n' + '\n'.join('- ' + ((a['kennung'] + ' ') if a.get('kennung') else '') + ' '.join(str(a['titel'] or '').split()) for a in xs) + '\n'
    if not erledigt:
        md += '\nNoch keine erledigten Vorgänge.\n'
    return md


def releases(user, projekt=None):
    done = _erledigt_menge(user)
    pnamen = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    R = [r for r in _sichtbare(user, ['st_rel']) if isinstance(r['d'], dict) and r['d'].get('name')]
    if projekt:
        R = [r for r in R if projekt in (r['d'].get('pk'), pnamen.get(r['d'].get('pk')))]
    rnamen = {r['id']: r['d'].get('name') for r in R}
    tasks = [_aufgabe_out(t, done, pnamen, rnamen) | {'_rel': t['d'].get('rel')} for t in _sichtbare(user, ['task']) if t['d'].get('rel') in rnamen]
    out = []
    for r in R:
        d = r['d']
        tk = [a for a in tasks if a['_rel'] == r['id']]
        erl = [a for a in tk if a['erledigt']]
        frei = d.get('status') == 'frei'
        out.append({'id': r['id'], 'name': d.get('name'), 'projekt_id': d.get('pk'), 'projekt': pnamen.get(d.get('pk')),
                    'status': 'freigegeben' if frei else 'geplant', 'zieldatum': d.get('datum') or None, 'freigegeben_am': d.get('frei') if frei else None,
                    'vorgaenge': len(tk), 'erledigt': len(erl),
                    'release_notes': d.get('notes') if frei and d.get('notes') else release_notes(d, erl)})
    out.sort(key=lambda x: (x['status'] == 'freigegeben', x['zieldatum'] or x['freigegeben_am'] or '9999', x['name'].lower()))
    return out


def _datum(x):
    if not x:
        return None
    try:
        return dt.date.fromisoformat(str(x)[:10]).isoformat()
    except ValueError:
        raise SchnittstellenFehler(400, 'Datum bitte als JJJJ-MM-TT, z. B. 2026-12-01.')


def aufgabe_anlegen(user, titel, projekt=None, faellig=None, prioritaet=None, beschreibung=None, typ=None, schweregrad=None):
    titel = (titel or '').strip()[:300]
    if not titel:
        raise SchnittstellenFehler(400, 'Titel fehlt.')
    if typ and typ not in TYPEN:
        raise SchnittstellenFehler(400, 'Typ bitte als ' + ', '.join(TYPEN) + '.')
    if schweregrad and schweregrad not in SCHWEREGRADE:
        raise SchnittstellenFehler(400, 'Schweregrad bitte als ' + ', '.join(SCHWEREGRADE) + '.')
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
    if typ and typ != 'aufgabe':
        d['art'] = typ
    if typ == 'bug':
        d['sev'] = schweregrad or 'Normal'
    if typ == 'story':
        d['us'] = True  # erscheint im Product Backlog (Scrum)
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
         'typ': {'type': 'string', 'enum': list(TYPEN), 'description': 'Nur Vorgänge dieses Typs'},
         'version': {'type': 'string', 'description': 'Nur Vorgänge dieser Version (Name oder ID aus releases_auflisten)'},
         'limit': {'type': 'integer', 'description': 'Höchstzahl (Standard 200)'}}, 'additionalProperties': False}},
    {'name': 'releases_auflisten', 'description': 'Listet Releases/Versionen mit Status, Fortschritt und Release-Notes (Markdown, nach Bugs/Stories/Aufgaben gruppiert).',
     'inputSchema': {'type': 'object', 'properties': {'projekt': {'type': 'string', 'description': 'Projekt-ID oder Projektname'}}, 'additionalProperties': False}},
    {'name': 'aufgabe_anlegen', 'description': 'Legt eine neue Aufgabe für die Person an, optional in einem Projekt. Braucht einen Schlüssel mit Schreibrecht.',
     'inputSchema': {'type': 'object', 'properties': {
         'titel': {'type': 'string'}, 'projekt': {'type': 'string', 'description': 'Projekt-ID oder Projektname'},
         'faellig': {'type': 'string', 'description': 'JJJJ-MM-TT'}, 'prioritaet': {'type': 'string', 'enum': ['Hoch', 'Mittel', 'Niedrig']},
         'beschreibung': {'type': 'string'}, 'typ': {'type': 'string', 'enum': list(TYPEN), 'description': 'Vorgangstyp (Standard: aufgabe)'},
         'schweregrad': {'type': 'string', 'enum': list(SCHWEREGRADE), 'description': 'Nur für Bugs (Standard: Normal)'},
         'element': {'type': 'string', 'description': 'Phase, Meilenstein oder Spiral-Schritt (ID oder Name aus projekt_details › plan)'},
         'verantwortlich': {'type': 'string', 'description': 'Kürzel, Name eines Projektmitglieds oder „ich“'},
         'schaetzung': {'type': 'number', 'description': 'Aufwand in Stunden'},
         'kriterien': {'type': 'array', 'items': {'type': 'string'}, 'description': 'Akzeptanzkriterien (v. a. für User Stories)'}}, 'required': ['titel'], 'additionalProperties': False}},
    {'name': 'aufgabe_erledigen', 'description': 'Markiert eine Aufgabe als erledigt (oder mit erledigt=false wieder als offen). Braucht einen Schlüssel mit Schreibrecht.',
     'inputSchema': {'type': 'object', 'properties': {'id': {'type': 'string', 'description': 'Aufgaben-ID aus aufgaben_auflisten'}, 'erledigt': {'type': 'boolean'}},
                     'required': ['id'], 'additionalProperties': False}},
]
SCHREIBEND = {'aufgabe_anlegen', 'aufgabe_erledigen'}


def _namen_dazu(res):
    """Kürzel (z. B. „M. Jung (2)“) bleiben für Rückfragen stehen; dazu kommt der Name, den Menschen kennen."""
    kz, felder = set(), ('verantwortlich', 'projektleitung')

    def lauf(x, f):
        if isinstance(x, list):
            for y in x:
                lauf(y, f)
        elif isinstance(x, dict):
            f(x)
            for y in list(x.values()):
                lauf(y, f)

    def sammeln(d):
        kz.update(d[k] for k in felder if isinstance(d.get(k), str) and d[k])
        if 'rolle' in d and isinstance(d.get('kuerzel'), str):
            kz.add(d['kuerzel'])
    lauf(res, sammeln)
    if not kz:
        return res
    with db.tx() as cur:
        cur.execute('SELECT kuerzel, name FROM benutzer WHERE kuerzel = ANY(?)', list(kz))
        nm = {r[0]: r[1] for r in cur.fetchall()}

    def setzen(d):
        for k in felder:
            if isinstance(d.get(k), str) and d[k] in nm:
                d[k + '_name'] = nm[d[k]]
        if 'rolle' in d and d.get('kuerzel') in nm:
            d['name'] = nm[d['kuerzel']]
    lauf(res, setzen)
    return res


ALIAS = {'element_anlegen': {'datum': 'ende'}, 'aufgabe_zurueckstellen': {'aufgabe': 'id'}, 'aufgabe_aendern': {'aufgabe': 'id'}, 'aufgabe_erledigen': {'aufgabe': 'id'}, 'aufgabe_loeschen': {'aufgabe': 'id'}}


def _angaben_pruefen(name, a):
    """Naheliegende Namen annehmen, unbekannte Angaben klar ablehnen statt still zu ignorieren."""
    for alt, neu in ALIAS.get(name, {}).items():
        if alt in a and neu not in a:
            a[neu] = a.pop(alt)
    t = next((t for t in TOOLS if t['name'] == name), None)
    sch = (t or {}).get('inputSchema') or {}
    fremd = sorted(set(a) - set(sch.get('properties') or {}))
    if t and sch.get('additionalProperties') is False and fremd:
        raise SchnittstellenFehler(400, 'Unbekannte Angabe(n) für ' + name + ': ' + ', '.join(fremd) + '. Erlaubt: ' + ', '.join(sch.get('properties') or {}) + '.')
    return a


def werkzeug(user, rechte, name, a):
    return _namen_dazu(_werkzeug(user, rechte, name, _angaben_pruefen(name, dict(a or {}))))


def _werkzeug(user, rechte, name, a):
    if name in SCHREIBEND and rechte != 'schreiben':
        raise SchnittstellenFehler(403, 'Dieser Schlüssel darf nur lesen.')
    if name == 'projekte_auflisten':
        return projekte(user, bool(a.get('archivierte')))
    if name == 'aufgaben_auflisten':
        return aufgaben(user, a.get('projekt'), a.get('nur_offen', True) is not False, bool(a.get('nur_meine')), a.get('suche'), a.get('limit') or 200, a.get('typ'), a.get('version'))
    if name == 'releases_auflisten':
        return releases(user, a.get('projekt'))
    if name == 'aufgabe_anlegen':
        neu = aufgabe_anlegen(user, a.get('titel'), a.get('projekt'), a.get('faellig'), a.get('prioritaet'), a.get('beschreibung'), a.get('typ'), a.get('schweregrad'))
        if any(a.get(k) not in (None, '', []) for k in ('element', 'verantwortlich', 'schaetzung', 'kriterien')):
            return steuerung.aufgabe_aendern(user, neu['id'], element=a.get('element') or None, verantwortlich=a.get('verantwortlich'), schaetzung=a.get('schaetzung'), kriterien=a.get('kriterien'))
        return neu
    if name == 'aufgabe_erledigen':
        return aufgabe_erledigen(user, str(a.get('id') or ''), a.get('erledigt', True) is not False)
    if name in steuerung.SCHREIBEND | steuerung.LESEND:
        return steuerung.ausfuehren(user, name, a)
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
                                   + 'Du kannst Projekte anlegen und führen wie die Person selbst: Plan (Phasen, Meilensteine, Quality Gates, Spiral-Runden), '
                                   + 'Aufgaben und User Stories mit Akzeptanzkriterien, Risiken, Verifikationen im V-Modell. Es gelten ihre Rechte. '
                                   + 'Vor einem neuen Projekt: kurzes Fachinterview (Ziel, messbarer Erfolg, Klarheit der Anforderungen, Neuheit der Technik, '
                                   + 'Nachweispflichten, Endtermin, Team), dann Vorgehen mit Begründung vorschlagen und erst nach Zustimmung anlegen. '
                                   + 'Löschen nur auf ausdrücklichen Wunsch. Erst lesen (projekt_details), dann ändern. '
                                   + ('Lesen und Schreiben erlaubt.' if rechte == 'schreiben' else 'Nur Lesen erlaubt.')
                                   + (' Umfang: ganze Firma (alle Mitglieder, ohne private Einträge und fremde Nachrichten).' if user.get('_firma') else '')})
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


# Steuerung (Projekte, Plan, Aufgaben ändern, Risiken, Verifikationen): eigenes Modul, braucht die Hilfen oben
import steuerung  # noqa: E402

TOOLS.extend(steuerung.TOOLS)
SCHREIBEND |= steuerung.SCHREIBEND
