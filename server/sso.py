"""Anmeldung über Microsoft (Entra ID / EJOT-SSO), Google, Apple und Facebook.

Ablauf (OAuth 2.0 Authorization Code, bei Microsoft/Google mit PKCE):
  /auth/sso/<anbieter>/start  ->  Anbieter  ->  /auth/sso/<anbieter>/rueckruf  ->  Sitzung + zurück ins Cockpit
Die Zugangsdaten (Client-ID, Geheimnis …) trägt ein Admin in der Verwaltung ein; sie liegen in der Tabelle einstellungen.
Das ID-Token kommt direkt vom Token-Endpunkt des Anbieters über HTTPS (Zertifikat wird geprüft); geprüft werden
Herausgeber, Empfänger (Client-ID), Ablauf und Nonce (OpenID Connect Core 3.1.3.7).
"""
import base64
import hashlib
import hmac
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

from config import CFG
import db

ANBIETER = {
    'microsoft': {'label': 'Microsoft (Firmenkonto)', 'felder': ['client_id', 'secret', 'tenant']},
    'google': {'label': 'Google', 'felder': ['client_id', 'secret']},
    'apple': {'label': 'Apple', 'felder': ['client_id', 'team_id', 'key_id', 'private_key']},
    'facebook': {'label': 'Facebook', 'felder': ['client_id', 'secret']},
}
GEHEIM = {'secret', 'private_key'}
STATE_MIN = 10


class SsoFehler(Exception):
    pass


# ---------- Einstellungen ----------

FIRMEN_ANBIETER = ['microsoft']  # je Firma: Microsoft Entra ID (Firmen-SSO, nur über die E-Mail-Domain)
PLATTFORM_ANBIETER = ['google', 'apple', 'facebook']  # für alle Nutzer, richtet der Haupt-Admin ein


def _lade(key):
    try:
        return json.loads(db.get_setting(key, '') or '{}')
    except ValueError:
        return {}


def einstellungen(fid=None):
    """Plattform-Einstellungen (fid=None) oder die einer Firma (nur Microsoft; Adresse von der Plattform)."""
    e = _lade('sso_f_' + fid if fid else 'sso')
    if fid:
        e = {k: e.get(k, {}) for k in FIRMEN_ANBIETER}
        e['basis_url'] = _lade('sso').get('basis_url', '')
        e['auto_anlegen'] = True
        e['domains'] = ''
    e.setdefault('basis_url', '')
    e.setdefault('auto_anlegen', False)
    e.setdefault('domains', '')
    for k in (FIRMEN_ANBIETER if fid else PLATTFORM_ANBIETER):
        e.setdefault(k, {})
        e[k].setdefault('aktiv', False)
    return e


def apple_moeglich():
    try:
        import cryptography  # noqa: F401
        return True
    except ImportError:
        return False


def fertig(k, e=None):
    """Anbieter eingeschaltet und vollständig eingerichtet?"""
    e = e or einstellungen()
    c = e.get(k) or {}
    if not c.get('aktiv') or not (e.get('basis_url') or CFG.get('basis_url')):
        return False
    if k == 'apple' and not apple_moeglich():
        return False
    # Firmen-SSO nur mit festem Mandanten – sonst käme jedes Microsoft-Konto als Mitarbeiter herein
    if k == 'microsoft' and (c.get('tenant') or '').strip().lower() in ('', 'common', 'organizations', 'consumers'):
        return False
    return all((c.get(f) or '').strip() for f in ANBIETER[k]['felder'] if f != 'tenant')


def aktive():
    e = einstellungen()
    return [{'id': k, 'label': ANBIETER[k]['label']} for k in PLATTFORM_ANBIETER if fertig(k, e)]


def alle():
    """Für die Anmeldeseite: alle Anbieter, mit Kennzeichen, ob eingerichtet."""
    e = einstellungen()
    return [{'id': k, 'label': ANBIETER[k]['label'], 'bereit': fertig(k, e)} for k in PLATTFORM_ANBIETER]


def fuer_admin(fid=None):
    """Einstellungen für die Verwaltung; Geheimnisse nur maskiert."""
    e = einstellungen(fid)
    out = {'basis_url': e['basis_url'], 'auto_anlegen': bool(e['auto_anlegen']), 'domains': e['domains'], 'apple_moeglich': apple_moeglich(), 'anbieter': {}, 'firma': bool(fid)}
    for k, v in ANBIETER.items():
        if (fid and k not in FIRMEN_ANBIETER) or (not fid and k not in PLATTFORM_ANBIETER):
            continue
        c = e.get(k) or {}
        row = {'label': v['label'], 'aktiv': bool(c.get('aktiv')), 'fertig': fertig(k, e), 'rueckruf': rueckruf_url(k, e)}
        for f in v['felder']:
            val = (c.get(f) or '')
            row[f] = ('•••• gesetzt (' + str(len(val)) + ' Zeichen)') if (f in GEHEIM and val) else val
            if f in GEHEIM:
                row[f + '_gesetzt'] = bool(val)
        out['anbieter'][k] = row
    return out


def speichern(body, fid=None):
    e = einstellungen(fid)
    if fid:
        body = {k: v for k, v in body.items() if k in FIRMEN_ANBIETER}
    if 'basis_url' in body:
        b = str(body['basis_url'] or '').strip().rstrip('/')
        if b and not (b.startswith('https://') or b.startswith('http://localhost') or b.startswith('http://127.0.0.1')):
            raise SsoFehler('Die öffentliche Adresse muss mit https:// beginnen (nur zum Testen ist http://localhost erlaubt).')
        e['basis_url'] = b[:300]
    if 'auto_anlegen' in body:
        e['auto_anlegen'] = bool(body['auto_anlegen'])
    if 'domains' in body:
        e['domains'] = ', '.join(x.strip().lower().lstrip('@') for x in str(body['domains'] or '').replace(';', ',').split(',') if x.strip())[:500]
    for k, v in ANBIETER.items():
        c = body.get(k)
        if not isinstance(c, dict) or (fid and k not in FIRMEN_ANBIETER) or (not fid and k not in PLATTFORM_ANBIETER):
            continue
        cur = e.get(k) or {}
        if 'aktiv' in c:
            cur['aktiv'] = bool(c['aktiv'])
        for f in v['felder']:
            if f in c and c[f] is not None:
                val = str(c[f]).strip()
                if f in GEHEIM and (val.startswith('••••') or val == ''):
                    if c.get(f + '_loeschen'):
                        cur[f] = ''
                    continue
                cur[f] = val[:8000]
        e[k] = cur
    if fid:
        db.set_setting('sso_f_' + fid, json.dumps({k: e[k] for k in FIRMEN_ANBIETER}, ensure_ascii=False))
    else:
        db.set_setting('sso', json.dumps(e, ensure_ascii=False))
    return fuer_admin(fid)


def firma_zur_email(email):
    """Firma, der die Domain der Adresse gehört (aktiv), oder None – auch ohne eingerichtetes SSO."""
    import firmen
    dom = (email or '').split('@')[-1].strip().lower() if '@' in (email or '') else ''
    if not dom:
        return None
    for f in firmen.alle():
        doms = [x.strip() for x in (f['einstellungen'].get('domains') or '').split(',') if x.strip()]
        if f['aktiv'] and dom in doms:
            return f
    return None


def fuer_email(email):
    """Firmen-SSO zur E-Mail-Domain: (firma, anbieter) oder (None, None)."""
    f = firma_zur_email(email)
    if f:
        e = einstellungen(f['id'])
        for k in FIRMEN_ANBIETER:
            if fertig(k, e):
                return f, k
    return None, None


def rueckruf_url(k, e=None):
    e = e or einstellungen()
    return ((e.get('basis_url') or CFG.get('basis_url')) or 'https://<öffentliche-adresse>') + '/api/v1/auth/sso/' + k + '/rueckruf'


# ---------- signierter Zustand (Cookie) ----------

def _sign(data: dict) -> str:
    raw = base64.urlsafe_b64encode(json.dumps(data, separators=(',', ':')).encode()).decode().rstrip('=')
    sig = hmac.new(CFG['secret'].encode(), raw.encode(), hashlib.sha256).hexdigest()[:40]
    return raw + '.' + sig


def _unsign(tok: str) -> dict:
    try:
        raw, sig = tok.rsplit('.', 1)
        if not hmac.compare_digest(sig, hmac.new(CFG['secret'].encode(), raw.encode(), hashlib.sha256).hexdigest()[:40]):
            raise ValueError
        d = json.loads(base64.urlsafe_b64decode(raw + '=' * (-len(raw) % 4)))
        if d.get('t', 0) < time.time() - STATE_MIN * 60:
            raise ValueError
        return d
    except Exception:
        raise SsoFehler('Die Anmeldung hat zu lange gedauert oder wurde unterbrochen. Bitte noch einmal versuchen.')


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip('=')


# ---------- HTTP zu den Anbietern ----------

def _http(url, data=None, headers=None):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data is not None else None, headers=dict({'Accept': 'application/json', 'User-Agent': 'EngineeringCockpit'}, **(headers or {})))
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as ex:
        try:
            j = json.loads(ex.read().decode('utf-8'))
            err = j.get('error')
            msg = j.get('error_description') or (err.get('message') if isinstance(err, dict) else err) or str(ex)
        except Exception:
            msg = str(ex)
        raise SsoFehler('Der Anbieter hat die Anmeldung abgelehnt: ' + str(msg)[:200])
    except urllib.error.URLError as ex:
        raise SsoFehler('Der Anbieter ist vom Server aus nicht erreichbar (' + str(ex.reason)[:120] + '). Proxy oder Firewall prüfen.')


def _jwt_claims(tok: str) -> dict:
    try:
        p = tok.split('.')[1]
        return json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))
    except Exception:
        raise SsoFehler('Antwort des Anbieters unvollständig (kein ID-Token).')


def _endpunkte(k, c):
    if k == 'microsoft':
        t = (c.get('tenant') or 'organizations').strip()
        base = 'https://login.microsoftonline.com/' + urllib.parse.quote(t) + '/oauth2/v2.0/'
        return base + 'authorize', base + 'token', 'openid profile email'
    if k == 'google':
        return 'https://accounts.google.com/o/oauth2/v2/auth', 'https://oauth2.googleapis.com/token', 'openid email profile'
    if k == 'apple':
        return 'https://appleid.apple.com/auth/authorize', 'https://appleid.apple.com/auth/token', 'name email'
    if k == 'facebook':
        return 'https://www.facebook.com/v19.0/dialog/oauth', 'https://graph.facebook.com/v19.0/oauth/access_token', 'email public_profile'
    raise SsoFehler('Unbekannter Anbieter.')


def _apple_secret(c):
    """Client-Geheimnis für Apple: kurzlebiges JWT, signiert mit dem privaten Schlüssel (ES256)."""
    import jwt  # PyJWT, braucht dafür das Paket cryptography
    now = int(time.time())
    return jwt.encode({'iss': c['team_id'], 'iat': now, 'exp': now + 300, 'aud': 'https://appleid.apple.com', 'sub': c['client_id']},
                      c['private_key'].replace('\\n', '\n'), algorithm='ES256', headers={'kid': c['key_id']})


# ---------- Ablauf ----------

def start_url(k, einladung=None, fid=None, bleiben=False):
    e = einstellungen(fid)
    if k not in (FIRMEN_ANBIETER if fid else PLATTFORM_ANBIETER):
        raise SsoFehler('Mit Microsoft meldest du dich über das SSO deiner Firma an: E-Mail-Adresse eingeben, dann „Weiter mit Microsoft“.' if k == 'microsoft' else 'Unbekannte Anmeldeart.')
    if not fertig(k, e):
        raise SsoFehler('Diese Anmeldeart ist nicht eingerichtet.')
    c = e[k]
    auth_url, _, scope = _endpunkte(k, c)
    state, nonce, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(24), secrets.token_urlsafe(48)
    q = {'client_id': c['client_id'], 'redirect_uri': rueckruf_url(k, e), 'response_type': 'code', 'scope': scope, 'state': state}
    if k in ('microsoft', 'google'):
        q.update({'nonce': nonce, 'code_challenge': _b64(hashlib.sha256(verifier.encode()).digest()), 'code_challenge_method': 'S256'})
        q['prompt'] = 'select_account'
    if k == 'apple':
        q.update({'response_mode': 'form_post', 'nonce': nonce})
    cookie = _sign({'k': k, 's': state, 'n': nonce, 'v': verifier, 'i': (einladung or '')[:80], 'f': fid or '', 'b': 1 if bleiben else 0, 't': int(time.time())})
    return auth_url + '?' + urllib.parse.urlencode(q), cookie


def rueckruf(k, params: dict, cookie: str):
    """-> dict(anbieter, sub, email, email_ok, name, einladung)"""
    if params.get('error'):
        raise SsoFehler('Anmeldung abgebrochen: ' + str(params.get('error_description') or params.get('error'))[:200])
    st = _unsign(cookie or '')
    if st.get('k') != k or not hmac.compare_digest(str(params.get('state') or ''), st.get('s', '')):
        raise SsoFehler('Die Anmeldung passt nicht zu diesem Browser. Bitte noch einmal versuchen.')
    code = params.get('code')
    if not code:
        raise SsoFehler('Der Anbieter hat keinen Anmeldecode geschickt.')
    e = einstellungen(st.get('f') or None); c = e[k]
    _, token_url, _ = _endpunkte(k, c)
    data = {'grant_type': 'authorization_code', 'code': code, 'redirect_uri': rueckruf_url(k, e), 'client_id': c['client_id']}
    if k in ('microsoft', 'google'):
        data.update({'client_secret': c['secret'], 'code_verifier': st['v']})
    elif k == 'apple':
        data['client_secret'] = _apple_secret(c)
    elif k == 'facebook':
        data['client_secret'] = c['secret']
    tok = _http(token_url, data)
    if k == 'facebook':
        me = _http('https://graph.facebook.com/me?' + urllib.parse.urlencode({'fields': 'id,name,email', 'access_token': tok.get('access_token', '')}))
        return {'anbieter': k, 'sub': str(me.get('id') or ''), 'email': (me.get('email') or '').lower(), 'email_ok': False, 'name': me.get('name') or '', 'einladung': st.get('i'), 'bleiben': bool(st.get('b')), 'firma': st.get('f') or None}
    cl = _jwt_claims(tok.get('id_token') or '')
    now = time.time()
    if cl.get('aud') != c['client_id'] and c['client_id'] not in (cl.get('aud') or []):
        raise SsoFehler('Das Anmelde-Token ist nicht für dieses Cockpit ausgestellt.')
    if float(cl.get('exp', 0)) < now - 60:
        raise SsoFehler('Das Anmelde-Token ist abgelaufen. Bitte noch einmal versuchen.')
    if k in ('microsoft', 'google', 'apple') and cl.get('nonce') and not hmac.compare_digest(str(cl.get('nonce')), st.get('n', '')):
        raise SsoFehler('Das Anmelde-Token passt nicht zu dieser Anmeldung.')
    iss = str(cl.get('iss') or '')
    if k == 'microsoft':
        if not iss.startswith('https://login.microsoftonline.com/'):
            raise SsoFehler('Unerwarteter Herausgeber des Tokens.')
        t = (c.get('tenant') or '').strip().lower()
        if t and t not in ('common', 'organizations', 'consumers') and str(cl.get('tid', '')).lower() != t and not iss.lower().startswith('https://login.microsoftonline.com/' + t):
            raise SsoFehler('Dieses Microsoft-Konto gehört nicht zur eingerichteten Firma.')
        email = (cl.get('email') or cl.get('preferred_username') or '').lower()
        if st.get('f'):
            import firmen
            fr = firmen.hole(st['f'])
            doms = [x.strip() for x in ((fr or {}).get('einstellungen', {}).get('domains') or '').split(',') if x.strip()]
            if not fr or email.split('@')[-1] not in doms:
                raise SsoFehler('Diese Adresse (' + email + ') gehört nicht zu den Domains der Firma.')
        # Firmenkonto aus dem eingerichteten Mandanten: Adresse gilt als bestätigt
        ok = bool(t and t not in ('common', 'organizations', 'consumers'))
        return {'anbieter': k, 'sub': str(cl.get('oid') or cl.get('sub')), 'email': email, 'email_ok': ok, 'name': cl.get('name') or '', 'einladung': st.get('i'), 'bleiben': bool(st.get('b')), 'firma': st.get('f') or None}
    if k == 'google':
        if iss not in ('https://accounts.google.com', 'accounts.google.com'):
            raise SsoFehler('Unerwarteter Herausgeber des Tokens.')
        return {'anbieter': k, 'sub': str(cl.get('sub')), 'email': (cl.get('email') or '').lower(), 'email_ok': cl.get('email_verified') in (True, 'true'), 'name': cl.get('name') or '', 'einladung': st.get('i'), 'bleiben': bool(st.get('b')), 'firma': st.get('f') or None}
    if k == 'apple':
        if iss != 'https://appleid.apple.com':
            raise SsoFehler('Unerwarteter Herausgeber des Tokens.')
        nm = ''
        try:
            u = json.loads(params.get('user') or '{}').get('name') or {}
            nm = ((u.get('firstName') or '') + ' ' + (u.get('lastName') or '')).strip()
        except ValueError:
            pass
        return {'anbieter': k, 'sub': str(cl.get('sub')), 'email': (cl.get('email') or '').lower(), 'email_ok': cl.get('email_verified') in (True, 'true'), 'name': nm, 'einladung': st.get('i'), 'bleiben': bool(st.get('b')), 'firma': st.get('f') or None}
    raise SsoFehler('Unbekannter Anbieter.')


def domain_ok(email):
    d = [x.strip() for x in (einstellungen().get('domains') or '').split(',') if x.strip()]
    return not d or (email.split('@')[-1].lower() in d)
