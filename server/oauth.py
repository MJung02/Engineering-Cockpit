"""OAuth 2.1 für die MCP-Schnittstelle, damit sich claude.ai (Browser), ChatGPT und andere KI-Assistenten ohne Kopieren
eines Schlüssels verbinden (MCP-Spezifikation „Authorization“, Stand 2025-11-25):

- 401 von /mcp mit WWW-Authenticate: Bearer resource_metadata=… (RFC 9728)
- /.well-known/oauth-protected-resource[/mcp] und /.well-known/oauth-authorization-server (RFC 8414)
- dynamische Client-Registrierung (RFC 7591), Autorisierungscode mit PKCE S256 (Pflicht), Parameter resource (RFC 8707)

Die Person meldet sich wie gewohnt in der App an und stimmt auf einer Seite zu („nur lesen“ oder „lesen und schreiben“).
Das Zugangstoken ist ein normaler API-Schlüssel (api_schluessel): er gilt nur für diesen Server, steht unter
Einstellungen › API und MCP und lässt sich dort widerrufen; es gelten dieselben Rechte wie in der App.
Eine neue Verbindung desselben Assistenten ersetzt die alte. Tabellen oauth_client und oauth_code legt db.py an.
"""
import base64
import datetime as dt
import hashlib
import hmac
import html
import json
import secrets
import time
import urllib.parse

from fastapi import Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response

import abo
import auth
import db
import schnittstelle as sst
from config import CFG

CODE_MINUTEN = 5
FORM_MINUTEN = 15
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, MCP-Protocol-Version',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'}


def basis(request: Request):
    """Öffentliche Adresse des Servers (hinter Render/Caddy mit X-Forwarded-Proto)."""
    proto = request.url.scheme
    if CFG.get('proxy') == '1' or request.headers.get('x-forwarded-proto') == 'https':
        proto = (request.headers.get('x-forwarded-proto') or proto).split(',')[0].strip() or proto
    host = (request.headers.get('host') or request.url.netloc).split(',')[0].strip()
    return proto + '://' + host


def ressource(request):
    return basis(request) + '/mcp'


def www_authenticate(request):
    return 'Bearer resource_metadata="' + basis(request) + '/.well-known/oauth-protected-resource"'


def _h(x):
    return hashlib.sha256(x.encode('utf-8')).hexdigest()


def _sig(daten):
    return hmac.new(CFG['secret'].encode('utf-8'), daten.encode('utf-8'), hashlib.sha256).hexdigest()


def _jetzt():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def _uri_ok(u):
    p = urllib.parse.urlsplit(u or '')
    if p.fragment or not p.netloc:
        return False
    return p.scheme == 'https' or (p.scheme == 'http' and p.hostname in ('localhost', '127.0.0.1', '::1'))


def _client(cid):
    with db.tx() as cur:
        r = cur.execute('SELECT id, name, redirect_uris FROM oauth_client WHERE id = ?', cid).fetchone()
    return {'id': r[0], 'name': r[1], 'redirect_uris': json.loads(r[2])} if r else None


def _url(redirect_uri, **werte):
    return redirect_uri + ('&' if '?' in redirect_uri else '?') + urllib.parse.urlencode({k: v for k, v in werte.items() if v is not None})


def _zurueck(redirect_uri, **werte):
    return RedirectResponse(_url(redirect_uri, **werte), status_code=303)


def _seite(titel, inhalt, status=200):
    return HTMLResponse(
        '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        '<title>' + html.escape(titel) + ' · Engineering Cockpit</title></head>'
        '<body style="margin: 0; padding: 16px; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #F3F4F6; color: #1F2328">'
        '<main style="max-width: 460px; margin: 16px auto; padding: 24px; background: #FFFFFF; border: 1px solid #D0D7DE; border-radius: 12px; box-sizing: border-box">'
        '<div style="font-size: 13px; font-weight: 700; color: #0F6CBD; margin-bottom: 8px">Engineering Cockpit</div>'
        '<h1 style="margin: 0 0 12px; font-size: 20px">' + html.escape(titel) + '</h1>' + inhalt + '</main></body></html>',
        status_code=status, headers={'Cache-Control': 'no-store'})


def _fehler_seite(text, status=400):
    return _seite('Verbindung nicht möglich', '<p style="font-size: 15px; line-height: 1.5">' + html.escape(text) + '</p>', status)


# ---------- Metadaten ----------

def geschuetzte_ressource(request: Request):
    return JSONResponse({'resource': ressource(request), 'authorization_servers': [basis(request)], 'bearer_methods_supported': ['header'],
                         'scopes_supported': ['lesen', 'schreiben'], 'resource_name': 'Engineering Cockpit'}, headers=CORS)


def autorisierungsserver(request: Request):
    b = basis(request)
    return JSONResponse({'issuer': b, 'authorization_endpoint': b + '/oauth/authorize', 'token_endpoint': b + '/oauth/token',
                         'registration_endpoint': b + '/oauth/register', 'response_types_supported': ['code'],
                         'grant_types_supported': ['authorization_code'], 'code_challenge_methods_supported': ['S256'],
                         'token_endpoint_auth_methods_supported': ['none'], 'scopes_supported': ['lesen', 'schreiben'],
                         'authorization_response_iss_parameter_supported': True}, headers=CORS)


# ---------- Registrierung (RFC 7591) ----------

async def registrieren(request: Request):
    try:
        b = await request.json()
    except Exception:
        b = None
    if not isinstance(b, dict):
        return JSONResponse({'error': 'invalid_client_metadata', 'error_description': 'JSON erwartet.'}, status_code=400, headers=CORS)
    uris = b.get('redirect_uris')
    if not isinstance(uris, list) or not uris or len(uris) > 10 or not all(isinstance(u, str) and len(u) <= 500 and _uri_ok(u) for u in uris):
        return JSONResponse({'error': 'invalid_redirect_uri', 'error_description': 'redirect_uris: 1 bis 10 Adressen mit https (http nur für localhost).'},
                            status_code=400, headers=CORS)
    name = str(b.get('client_name') or 'KI-Assistent').strip()[:120] or 'KI-Assistent'
    cid = 'ecc_' + secrets.token_urlsafe(18)
    with db.tx() as cur:
        cur.execute('INSERT INTO oauth_client (id, name, redirect_uris) VALUES (?, ?, ?)', cid, name, json.dumps(uris))
    return JSONResponse({'client_id': cid, 'client_id_issued_at': int(time.time()), 'client_name': name, 'redirect_uris': uris,
                         'grant_types': ['authorization_code'], 'response_types': ['code'], 'token_endpoint_auth_method': 'none'},
                        status_code=201, headers=CORS)


# ---------- Zustimmung ----------

def _pruefen(q, request):
    """Parameter der Autorisierungsanfrage prüfen -> (client, fehler_antwort)."""
    c = _client(q.get('client_id') or '')
    if not c:
        return None, _fehler_seite('Dieser KI-Assistent ist beim Cockpit nicht registriert. Bitte die Verbindung im Assistenten neu anlegen.')
    ru = q.get('redirect_uri') or ''
    if ru not in c['redirect_uris']:
        return None, _fehler_seite('Die Rücksprungadresse des Assistenten passt nicht zu seiner Registrierung.')
    st = q.get('state')
    if q.get('response_type') != 'code':
        return None, _zurueck(ru, error='unsupported_response_type', state=st)
    if q.get('code_challenge_method') != 'S256' or not 43 <= len(q.get('code_challenge') or '') <= 128:
        return None, _zurueck(ru, error='invalid_request', error_description='PKCE mit S256 ist Pflicht.', state=st)
    res = (q.get('resource') or '').rstrip('/')
    if res and res != ressource(request):
        return None, _zurueck(ru, error='invalid_target', error_description='Unbekannte Ressource.', state=st)
    return c, None


def _felder(q):
    return {k: q.get(k) or '' for k in ('client_id', 'redirect_uri', 'code_challenge', 'state', 'resource')}


def _unterschrift(uid, ab, felder):
    return _sig(uid + '|' + ab + '|' + json.dumps(felder, sort_keys=True))


def autorisieren_seite(request: Request):
    q = dict(request.query_params)
    c, f = _pruefen(q, request)
    if f:
        return f
    u = auth.user_by_token(request.cookies.get(auth.COOKIE))
    if not u:
        # erst anmelden: die App merkt sich die Adresse und kommt nach der Anmeldung hierher zurück
        return RedirectResponse('/#oauth-weiter=' + urllib.parse.quote(request.url.path + '?' + request.url.query, safe=''), status_code=303)
    with db.tx() as cur:
        darf = abo.darf(cur, u['id'], 'integration')
    if not darf:
        return _seite('Erst ab Pro', '<p style="font-size: 15px; line-height: 1.5">' + html.escape(abo.SPERRE['integration']) + '</p>'
                      '<p style="font-size: 15px"><a href="' + html.escape(_url(q['redirect_uri'], error='access_denied', state=q.get('state'))) + '">Zurück zum Assistenten</a></p>')
    felder = _felder(q)
    ab = str(int(time.time()) + FORM_MINUTEN * 60)
    host = urllib.parse.urlsplit(q['redirect_uri']).hostname or ''
    versteckt = ''.join('<input type="hidden" name="' + k + '" value="' + html.escape(v) + '">' for k, v in felder.items())
    wahl = ''.join(
        '<label style="display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid #D0D7DE; border-radius: 8px; cursor: pointer">'
        '<input type="radio" name="rechte" value="' + k + '"' + (' checked' if k == 'schreiben' else '') + ' style="margin-top: 3px; flex: none">'
        '<span><b style="display: block; font-size: 15px">' + t + '</b><span style="font-size: 13px; line-height: 1.4; color: #59636E">' + d + '</span></span></label>'
        for k, t, d in (('schreiben', 'Lesen und Schreiben', 'Projekte anlegen und führen, Aufgaben, Plan, Risiken und Verifikationen ändern, so wie du selbst.'),
                        ('lesen', 'Nur lesen', 'Projekte und Aufgaben ansehen, nichts ändern.')))
    knopf = 'min-height: 44px; padding: 0 16px; border-radius: 8px; font: inherit; font-weight: 700; cursor: pointer; '
    inhalt = (
        '<p style="font-size: 15px; line-height: 1.5; margin: 0 0 8px"><b>„' + html.escape(c['name']) + '“</b> möchte auf dein Cockpit zugreifen.</p>'
        '<p style="font-size: 13px; line-height: 1.4; color: #59636E; margin: 0 0 16px; overflow-wrap: anywhere">Angemeldet als '
        + html.escape(u.get('name') or '') + ' · Rücksprung zu ' + html.escape(host) + '</p>'
        '<form method="post" action="/oauth/authorize" style="display: flex; flex-direction: column; gap: 10px">' + versteckt
        + '<input type="hidden" name="ab" value="' + ab + '"><input type="hidden" name="sig" value="' + _unterschrift(u['id'], ab, felder) + '">' + wahl
        + '<p style="font-size: 13px; line-height: 1.4; color: #59636E; margin: 4px 0">Der Assistent bekommt deine Rechte, nicht mehr. '
        'Widerrufen kannst du jederzeit unter Einstellungen › API und MCP.</p>'
        '<div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end">'
        '<button name="aktion" value="nein" style="' + knopf + 'border: 1px solid #8C959F; background: #FFFFFF; color: #1F2328">Ablehnen</button>'
        '<button name="aktion" value="ja" style="' + knopf + 'border: 0; background: #0F6CBD; color: #FFFFFF">Zugriff erlauben</button>'
        '</div></form>')
    return _seite('Verbindung erlauben?', inhalt)


async def autorisieren_antwort(request: Request):
    f = await request.form()
    q = {k: str(f.get(k) or '') for k in ('client_id', 'redirect_uri', 'code_challenge', 'state', 'resource', 'ab', 'sig', 'aktion', 'rechte')}
    c = _client(q['client_id'])
    if not c or q['redirect_uri'] not in c['redirect_uris']:
        return _fehler_seite('Ungültige Anfrage.')
    u = auth.user_by_token(request.cookies.get(auth.COOKIE))
    if not u or not q['ab'].isdigit() or int(q['ab']) < time.time() or not hmac.compare_digest(q['sig'], _unterschrift(u['id'], q['ab'], _felder(q))):
        return _fehler_seite('Die Anfrage ist abgelaufen oder gehört zu einer anderen Anmeldung. Bitte im Assistenten neu verbinden.')
    st = q['state'] or None
    if q['aktion'] != 'ja':
        return _zurueck(q['redirect_uri'], error='access_denied', state=st)
    rechte = 'lesen' if q['rechte'] == 'lesen' else 'schreiben'
    code = secrets.token_urlsafe(32)
    with db.tx() as cur:
        cur.execute('DELETE FROM oauth_code WHERE ablauf < ?', _jetzt())
        cur.execute('INSERT INTO oauth_code (hash, client_id, benutzer_id, redirect_uri, challenge, rechte, ablauf) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    _h(code), c['id'], u['id'], q['redirect_uri'], q['code_challenge'], rechte, _jetzt() + dt.timedelta(minutes=CODE_MINUTEN))
    return _zurueck(q['redirect_uri'], code=code, state=st, iss=basis(request))


# ---------- Token ----------

def _token_fehler(code, text, status=400):
    return JSONResponse({'error': code, 'error_description': text}, status_code=status, headers=dict(CORS, **{'Cache-Control': 'no-store'}))


async def token(request: Request):
    f = await request.form()
    g = lambda k: str(f.get(k) or '')  # noqa: E731
    if g('grant_type') != 'authorization_code':
        return _token_fehler('unsupported_grant_type', 'Nur authorization_code.')
    res = g('resource').rstrip('/')
    if res and res != ressource(request):
        return _token_fehler('invalid_target', 'Unbekannte Ressource.')
    with db.tx() as cur:
        # Einmal-Code: sofort als benutzt markieren, auch wenn die Prüfung danach scheitert
        r = cur.execute('UPDATE oauth_code SET benutzt = 1 WHERE hash = ? AND benutzt = 0 '
                        'RETURNING client_id, benutzer_id, redirect_uri, challenge, rechte, ablauf', _h(g('code'))).fetchone()
    if not r or r[5] < _jetzt() or r[0] != g('client_id') or r[2] != g('redirect_uri'):
        return _token_fehler('invalid_grant', 'Code ungültig, abgelaufen oder schon benutzt.')
    pruef = base64.urlsafe_b64encode(hashlib.sha256(g('code_verifier').encode('utf-8')).digest()).rstrip(b'=').decode('ascii')
    if not g('code_verifier') or not hmac.compare_digest(pruef, r[3]):
        return _token_fehler('invalid_grant', 'PKCE-Prüfung fehlgeschlagen.')
    c = _client(r[0])
    name = ('KI-Verbindung: ' + (c['name'] if c else 'Assistent'))[:80]
    uid = r[1]
    with db.tx() as cur:
        # neue Verbindung desselben Assistenten ersetzt die alte (sonst sammeln sich Schlüssel an)
        cur.execute('UPDATE api_schluessel SET widerrufen = 1 WHERE benutzer_id = ? AND name = ? AND widerrufen = 0', uid, name)
    try:
        k = sst.erzeugen(uid, name, r[4])
    except sst.SchnittstellenFehler as e:
        return _token_fehler('invalid_request', str(e))
    return JSONResponse({'access_token': k['schluessel'], 'token_type': 'Bearer', 'scope': r[4]},
                        headers=dict(CORS, **{'Cache-Control': 'no-store', 'Pragma': 'no-cache'}))


def _leer(request: Request):
    return Response(status_code=204, headers=CORS)


def einhaengen(app):
    for pfad in ('/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'):
        app.add_api_route(pfad, geschuetzte_ressource, methods=['GET'], include_in_schema=False)
        app.add_api_route(pfad, _leer, methods=['OPTIONS'], include_in_schema=False)
    app.add_api_route('/.well-known/oauth-authorization-server', autorisierungsserver, methods=['GET'], include_in_schema=False)
    app.add_api_route('/.well-known/oauth-authorization-server', _leer, methods=['OPTIONS'], include_in_schema=False)
    app.add_api_route('/oauth/register', registrieren, methods=['POST'], include_in_schema=False)
    app.add_api_route('/oauth/register', _leer, methods=['OPTIONS'], include_in_schema=False)
    app.add_api_route('/oauth/authorize', autorisieren_seite, methods=['GET'], include_in_schema=False)
    app.add_api_route('/oauth/authorize', autorisieren_antwort, methods=['POST'], include_in_schema=False)
    app.add_api_route('/oauth/token', token, methods=['POST'], include_in_schema=False)
    app.add_api_route('/oauth/token', _leer, methods=['OPTIONS'], include_in_schema=False)
