"""SCIM 2.0 (RFC 7643/7644): Benutzerabgleich aus dem Verzeichnis der Firma (Microsoft Entra ID, Okta, JumpCloud …), REQ-INT-009.

Nur für Firmen. Jede Firma hat höchstens einen SCIM-Schlüssel (Bearer-Token, nur als Hash gespeichert); der Schlüssel bestimmt die Firma,
alle Abfragen sehen ausschließlich deren Mitglieder. Unterstützt: /Users (Liste mit Filter „eq“, Lesen, Anlegen, Ersetzen, PATCH, Löschen),
ServiceProviderConfig, ResourceTypes, Schemas. Gruppen sind (noch) nicht dabei: /Groups antwortet leer bzw. 501.

Regeln:
- Angelegt oder übernommen werden nur Adressen aus den Domains der Firma (Firmeneinstellungen › Domains, je Domain nur eine Firma).
  Ein privates Konto mit so einer Adresse wird der Firma zugeordnet (eigene Projekte bleiben privat); ein Konto einer anderen Firma nie.
- active=false sperrt wie ein Admin (Sitzungen und Push-Abos weg, Nachfolge der Projektleitung), active=true entsperrt.
- DELETE sperrt und nimmt die Person aus der Firma (Daten und Projekte bleiben, Löschen nach DSGVO bleibt ein eigener Schritt).
- Der letzte aktive Firmen-Admin wird über SCIM weder gesperrt noch entfernt.
"""
import datetime as dt
import hashlib
import re
import secrets

import auth
import db
import protokoll
import store

S_USER = 'urn:ietf:params:scim:schemas:core:2.0:User'
S_LISTE = 'urn:ietf:params:scim:api:messages:2.0:ListResponse'
S_FEHLER = 'urn:ietf:params:scim:api:messages:2.0:Error'
S_PATCH = 'urn:ietf:params:scim:api:messages:2.0:PatchOp'
MAX_SEITE = 200
PRAEFIX = 'scim_'


class ScimFehler(Exception):
    def __init__(self, status, detail, scim_type=None):
        super().__init__(detail)
        self.status, self.detail, self.scim_type = status, detail, scim_type

    def antwort(self):
        d = {'schemas': [S_FEHLER], 'status': str(self.status), 'detail': self.detail}
        if self.scim_type:
            d['scimType'] = self.scim_type
        return d


def _hash(tok):
    return hashlib.sha256(tok.encode('utf-8')).hexdigest()


# ---------- Schlüssel (Firmen-Admin) ----------

def schluessel_status(fid):
    with db.tx() as cur:
        r = cur.execute('SELECT anfang, erstellt, zuletzt FROM scim_schluessel WHERE firma_id = ?', fid).fetchone()
    if not r:
        return {'aktiv': False}
    return {'aktiv': True, 'anfang': r[0], 'erstellt': _iso(r[1]), 'zuletzt': _iso(r[2])}


def schluessel_neu(fid):
    """Neuer Schlüssel (ersetzt den alten sofort). Der Klartext wird nur hier einmal zurückgegeben."""
    tok = PRAEFIX + secrets.token_urlsafe(32)
    with db.tx() as cur:
        cur.execute('DELETE FROM scim_schluessel WHERE firma_id = ?', fid)
        cur.execute('INSERT INTO scim_schluessel (firma_id, hash, anfang) VALUES (?, ?, ?)', fid, _hash(tok), tok[:12])
    return tok


def schluessel_weg(fid):
    with db.tx() as cur:
        cur.execute('DELETE FROM scim_schluessel WHERE firma_id = ?', fid)


def firma_zum_token(kopf):
    """Authorization: Bearer scim_… -> Firma (dict) oder ScimFehler 401."""
    m = re.match(r'^\s*Bearer\s+(\S+)\s*$', kopf or '', re.I)
    if not m or not m.group(1).startswith(PRAEFIX):
        raise ScimFehler(401, 'Kein gültiger SCIM-Schlüssel (Authorization: Bearer scim_…).')
    import firmen
    with db.tx() as cur:
        r = cur.execute('SELECT firma_id FROM scim_schluessel WHERE hash = ?', _hash(m.group(1))).fetchone()
        if r:
            cur.execute('UPDATE scim_schluessel SET zuletzt = jetzt_utc() WHERE firma_id = ?', r[0])
    f = firmen.hole(r[0]) if r else None
    if not f or not f.get('aktiv'):
        raise ScimFehler(401, 'Kein gültiger SCIM-Schlüssel (Authorization: Bearer scim_…).')
    return f


# ---------- Abbildung Konto <-> SCIM-User ----------

def _domains(f):
    return {x.strip().lower() for x in (f['einstellungen'].get('domains') or '').split(',') if x.strip()}


def _iso(v):
    return (v.isoformat() + 'Z') if isinstance(v, dt.datetime) else None


def _extern(cur, fid, uid):
    r = cur.execute('SELECT extern_id FROM scim_extern WHERE firma_id = ? AND benutzer_id = ?', fid, uid).fetchone()
    return r[0] if r else None


def _als_scim(cur, fid, u, basis):
    name = u['name'] or ''
    vor, _, nach = name.rpartition(' ')
    d = {'schemas': [S_USER], 'id': u['id'], 'userName': u['email'], 'displayName': name,
         'name': {'formatted': name, 'givenName': vor or name, 'familyName': nach if vor else ''},
         'emails': [{'value': u['email'], 'type': 'work', 'primary': True}], 'active': bool(u['aktiv']),
         'meta': {'resourceType': 'User', 'created': _iso(u.get('erstellt')), 'location': basis + '/scim/v2/Users/' + u['id']}}
    ext = _extern(cur, fid, u['id'])
    if ext:
        d['externalId'] = ext
    return d


SPALTEN = 'id, email, name, aktiv, erstellt, firma_id, firma_rolle'


def _hole(cur, fid, uid):
    cur.execute('SELECT ' + SPALTEN + ' FROM benutzer WHERE id = ? AND firma_id = ?', uid, fid)
    rs = db.rows(cur)
    if not rs:
        raise ScimFehler(404, 'Nicht gefunden.')
    return rs[0]


_FILTER = re.compile(r'^\s*(userName|externalId|id|emails(?:\[type eq "work"\])?\.value|emails)\s+eq\s+"((?:[^"\\]|\\.)*)"\s*$', re.I)


def liste(f, basis, filter_=None, start=1, anzahl=100):
    fid = f['id']
    start, anzahl = max(1, int(start or 1)), max(0, min(MAX_SEITE, int(anzahl if anzahl is not None else 100)))
    wo, args = 'firma_id = ?', [fid]
    if filter_:
        m = _FILTER.match(filter_)
        if not m:
            raise ScimFehler(400, 'Nur Filter der Form userName eq "…", externalId eq "…", emails.value eq "…" oder id eq "…".', 'invalidFilter')
        feld, wert = m.group(1).lower(), m.group(2).replace('\\"', '"')
        if feld == 'externalid':
            wo += ' AND id IN (SELECT benutzer_id FROM scim_extern WHERE firma_id = ? AND extern_id = ?)'
            args += [fid, wert]
        elif feld == 'id':
            wo += ' AND id = ?'
            args.append(wert)
        else:
            wo += ' AND LOWER(email) = ?'
            args.append(wert.strip().lower())
    with db.tx() as cur:
        gesamt = cur.execute('SELECT COUNT(*) FROM benutzer WHERE ' + wo, *args).fetchone()[0]
        cur.execute('SELECT ' + SPALTEN + ' FROM benutzer WHERE ' + wo + ' ORDER BY erstellt, id LIMIT ? OFFSET ?', *args, anzahl, start - 1)
        rs = db.rows(cur)
        res = [_als_scim(cur, fid, u, basis) for u in rs]
    return {'schemas': [S_LISTE], 'totalResults': gesamt, 'startIndex': start, 'itemsPerPage': len(res), 'Resources': res}


def lesen(f, uid, basis):
    with db.tx() as cur:
        return _als_scim(cur, f['id'], _hole(cur, f['id'], uid), basis)


# ---------- Schreiben ----------

def _bool(v):
    if isinstance(v, bool):
        return v
    if isinstance(v, str) and v.strip().lower() in ('true', 'false'):
        return v.strip().lower() == 'true'   # Entra ID schickt "True"/"False" als Text
    raise ScimFehler(400, '„active“ muss true oder false sein.', 'invalidValue')


def _email_aus(body):
    mails = body.get('emails') if isinstance(body.get('emails'), list) else []
    prim = [m.get('value') for m in mails if isinstance(m, dict) and m.get('primary') and m.get('value')]
    alle = [m.get('value') for m in mails if isinstance(m, dict) and m.get('value')]
    return str(body.get('userName') or (prim or alle or [''])[0] or '').strip()


def _name_aus(body, alt=''):
    n = body.get('name') if isinstance(body.get('name'), dict) else {}
    teile = ' '.join(x for x in (str(n.get('givenName') or '').strip(), str(n.get('familyName') or '').strip()) if x)
    return (str(body.get('displayName') or '').strip() or str(n.get('formatted') or '').strip() or teile or alt).strip()[:120]


def _email_pruefen(f, email):
    if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email or '') or len(email) > 200:
        raise ScimFehler(400, 'userName muss eine E-Mail-Adresse sein.', 'invalidValue')
    doms = _domains(f)
    if not doms:
        raise ScimFehler(400, 'Für die Firma sind keine Domains eingetragen (Firma › Einstellungen › Domains). Ohne sie legt SCIM keine Konten an.', 'invalidValue')
    if email.split('@')[-1].lower() not in doms:
        raise ScimFehler(400, 'Die Adresse gehört zu keiner Domain der Firma (' + ', '.join(sorted(doms)) + ').', 'invalidValue')


def _letzter_admin(cur, fid, uid):
    r = cur.execute("SELECT COUNT(*) FROM benutzer WHERE firma_id = ? AND firma_rolle = 'admin' AND aktiv = 1 AND id <> ?", fid, uid).fetchone()[0]
    rolle = cur.execute('SELECT firma_rolle, aktiv FROM benutzer WHERE id = ?', uid).fetchone()
    return bool(rolle and rolle[0] == 'admin' and rolle[1] and r == 0)


def _aktiv_setzen(cur, f, u, aktiv, neu_msg):
    if bool(u['aktiv']) == aktiv:
        return
    if not aktiv and _letzter_admin(cur, f['id'], u['id']):
        raise ScimFehler(400, u['name'] + ' ist der letzte aktive Admin der Firma und wird über SCIM nicht gesperrt. Bitte zuerst jemand anderen zum Admin machen.', 'mutability')
    cur.execute('UPDATE benutzer SET aktiv = ? WHERE id = ?', 1 if aktiv else 0, u['id'])
    if not aktiv:
        cur.execute('DELETE FROM sitzungen WHERE benutzer_id = ?', u['id'])
        cur.execute('DELETE FROM push_abo WHERE benutzer_id = ?', u['id'])
        store.nachfolge_fuer_konto(cur, u['id'], neu_msg)
    protokoll.protokoll('mitglied.gesperrt' if not aktiv else 'mitglied.entsperrt', firma=f['id'], ziel_typ='person', ziel_id=u['id'], ziel_name=u['name'],
                        details={'quelle': 'scim'}, cur=cur)
    u['aktiv'] = 1 if aktiv else 0


def _extern_setzen(cur, fid, uid, ext):
    if ext is None:
        return
    ext = str(ext).strip()[:200]
    cur.execute('DELETE FROM scim_extern WHERE firma_id = ? AND benutzer_id = ?', fid, uid)
    if ext:
        cur.execute('INSERT INTO scim_extern (firma_id, benutzer_id, extern_id) VALUES (?, ?, ?)', fid, uid, ext)


def _email_setzen(cur, f, u, email):
    email = (email or '').strip()
    if not email or email.lower() == (u['email'] or '').lower():
        return
    _email_pruefen(f, email)
    if cur.execute('SELECT 1 FROM benutzer WHERE LOWER(email) = ? AND id <> ?', email.lower(), u['id']).fetchone():
        raise ScimFehler(409, 'Die Adresse ' + email + ' hat schon ein anderes Konto.', 'uniqueness')
    cur.execute('UPDATE benutzer SET email = ? WHERE id = ?', email, u['id'])
    u['email'] = email


def anlegen(f, body, basis):
    import firmen
    email = _email_aus(body)
    _email_pruefen(f, email)
    name = _name_aus(body) or email.split('@')[0]
    aktiv = _bool(body['active']) if 'active' in body else True
    vorhanden = auth.find_user(email=email)
    neu_msg = []
    if vorhanden:
        if vorhanden.get('firma_id') == f['id']:
            raise ScimFehler(409, 'Zu ' + email + ' gibt es in der Firma schon ein Konto.', 'uniqueness')
        if vorhanden.get('firma_id'):
            raise ScimFehler(409, 'Zu ' + email + ' gibt es ein Konto einer anderen Firma.', 'uniqueness')
        uid = vorhanden['id']
        firmen.zuordnen(uid, f['id'], 'mitglied')   # privates Konto mit Firmenadresse: wird Mitglied, eigene Projekte bleiben privat
        protokoll.protokoll('mitglied.beigetreten', firma=f['id'], konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=vorhanden['name'], details={'quelle': 'scim'})
    else:
        u0 = auth.create_user(email, name, 'Scim-' + secrets.token_urlsafe(24) + '1!')   # Anmeldung über Firmen-SSO oder „Passwort vergessen“
        uid = u0['id']
        firmen.zuordnen(uid, f['id'], 'mitglied')
        protokoll.protokoll('konto.angelegt', firma=f['id'], konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=name, details={'quelle': 'scim'})
    with db.tx() as cur:
        u = _hole(cur, f['id'], uid)
        _extern_setzen(cur, f['id'], uid, body.get('externalId'))
        _aktiv_setzen(cur, f, u, aktiv, neu_msg)
        res = _als_scim(cur, f['id'], u, basis)
    store.nachrichten_senden(neu_msg)
    return res


def ersetzen(f, uid, body, basis):
    """PUT: Name, Adresse, active, externalId wie geschickt (fehlende Werte bleiben, wo SCIM das zulässt)."""
    neu_msg = []
    with db.tx() as cur:
        u = _hole(cur, f['id'], uid)
        _email_setzen(cur, f, u, _email_aus(body))
        name = _name_aus(body, u['name'])
        if name and name != u['name']:
            cur.execute('UPDATE benutzer SET name = ? WHERE id = ?', name, uid)
            u['name'] = name
        if 'externalId' in body:
            _extern_setzen(cur, f['id'], uid, body.get('externalId') or '')
        if 'active' in body:
            _aktiv_setzen(cur, f, u, _bool(body['active']), neu_msg)
        res = _als_scim(cur, f['id'], u, basis)
    store.nachrichten_senden(neu_msg)
    return res


_PFAD_MAIL = re.compile(r'^emails(\[type eq "work"\])?(\.value)?$', re.I)


def patchen(f, uid, body, basis):
    ops = body.get('Operations') or body.get('operations')
    if not isinstance(ops, list) or not ops:
        raise ScimFehler(400, 'PATCH braucht „Operations“.', 'invalidSyntax')
    neu_msg = []
    with db.tx() as cur:
        u = _hole(cur, f['id'], uid)
        name = {'givenName': None, 'familyName': None, 'formatted': None, 'displayName': None}
        for op in ops:
            if not isinstance(op, dict):
                raise ScimFehler(400, 'Ungültige Operation.', 'invalidSyntax')
            art, pfad, wert = str(op.get('op') or '').lower(), str(op.get('path') or ''), op.get('value')
            if art not in ('add', 'replace', 'remove'):
                raise ScimFehler(400, 'Unbekannte Operation „' + str(op.get('op')) + '“.', 'invalidSyntax')
            if not pfad and isinstance(wert, dict):   # {"op":"replace","value":{"active":false,"name.givenName":"…"}}
                paare = list(wert.items())
            else:
                paare = [(pfad, wert)]
            for p, v in paare:
                pl = p.lower()
                if pl == 'active':
                    if art != 'remove':
                        _aktiv_setzen(cur, f, u, _bool(v), neu_msg)
                elif pl == 'externalid':
                    _extern_setzen(cur, f['id'], uid, '' if art == 'remove' else v)
                elif pl == 'username' or _PFAD_MAIL.match(p):
                    if art != 'remove':
                        mail = v[0].get('value') if isinstance(v, list) and v and isinstance(v[0], dict) else v
                        _email_setzen(cur, f, u, str(mail or ''))
                elif pl in ('displayname', 'name.givenname', 'name.familyname', 'name.formatted'):
                    name[{'displayname': 'displayName', 'name.givenname': 'givenName', 'name.familyname': 'familyName', 'name.formatted': 'formatted'}[pl]] = '' if art == 'remove' else str(v or '')
                elif pl == 'name' and isinstance(v, dict):
                    for k in ('givenName', 'familyName', 'formatted'):
                        if k in v:
                            name[k] = str(v[k] or '')
                # alles andere (title, department, phoneNumbers …) speichert das Cockpit nicht und übergeht es
        if any(x is not None for x in name.values()):
            vor, _, nach = (u['name'] or '').rpartition(' ')
            g = name['givenName'] if name['givenName'] is not None else (vor or u['name'])
            fa = name['familyName'] if name['familyName'] is not None else (nach if vor else '')
            neu = (name['displayName'] or name['formatted'] or ' '.join(x for x in (g.strip(), fa.strip()) if x)).strip()[:120]
            if neu and neu != u['name']:
                cur.execute('UPDATE benutzer SET name = ? WHERE id = ?', neu, uid)
                u['name'] = neu
        res = _als_scim(cur, f['id'], u, basis)
    store.nachrichten_senden(neu_msg)
    return res


def loeschen(f, uid):
    """DELETE: sperren und aus der Firma nehmen; das Konto mit seinen Daten bleibt (Löschen nach DSGVO ist ein eigener Schritt)."""
    import firmen
    neu_msg = []
    with db.tx() as cur:
        u = _hole(cur, f['id'], uid)
        if _letzter_admin(cur, f['id'], uid):
            raise ScimFehler(400, u['name'] + ' ist der letzte aktive Admin der Firma und wird über SCIM nicht entfernt.', 'mutability')
        _aktiv_setzen(cur, f, u, False, neu_msg)
        cur.execute('DELETE FROM scim_extern WHERE firma_id = ? AND benutzer_id = ?', f['id'], uid)
    firmen.zuordnen(uid, None)
    with db.tx() as cur:
        store.firma_verlassen(cur, uid, f['id'], neu_msg)
    protokoll.protokoll('mitglied.entfernt', firma=f['id'], konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=u['name'], details={'quelle': 'scim'})
    store.nachrichten_senden(neu_msg)


# ---------- Beschreibung des Dienstes ----------

def dienst(basis):
    return {'schemas': ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'],
            'patch': {'supported': True}, 'bulk': {'supported': False, 'maxOperations': 0, 'maxPayloadSize': 0},
            'filter': {'supported': True, 'maxResults': MAX_SEITE}, 'changePassword': {'supported': False},
            'sort': {'supported': False}, 'etag': {'supported': False},
            'authenticationSchemes': [{'type': 'oauthbearertoken', 'name': 'Bearer-Token', 'description': 'SCIM-Schlüssel der Firma (Firma › Anmeldung und SCIM)', 'primary': True}]}


def typen(basis):
    return {'schemas': [S_LISTE], 'totalResults': 1, 'startIndex': 1, 'itemsPerPage': 1, 'Resources': [
        {'schemas': ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'], 'id': 'User', 'name': 'User', 'endpoint': '/Users', 'schema': S_USER,
         'meta': {'resourceType': 'ResourceType', 'location': basis + '/scim/v2/ResourceTypes/User'}}]}


def schemata():
    def attr(n, t='string', **x):
        return dict({'name': n, 'type': t, 'multiValued': False, 'required': False, 'mutability': 'readWrite', 'returned': 'default', 'uniqueness': 'none'}, **x)
    return {'schemas': [S_LISTE], 'totalResults': 1, 'startIndex': 1, 'itemsPerPage': 1, 'Resources': [
        {'schemas': ['urn:ietf:params:scim:schemas:core:2.0:Schema'], 'id': S_USER, 'name': 'User', 'attributes': [
            attr('userName', required=True, uniqueness='server'), attr('displayName'), attr('active', 'boolean'), attr('externalId'),
            attr('name', 'complex', subAttributes=[attr('givenName'), attr('familyName'), attr('formatted')]),
            attr('emails', 'complex', multiValued=True, subAttributes=[attr('value'), attr('type'), attr('primary', 'boolean')])]}]}
