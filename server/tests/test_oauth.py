"""OAuth für MCP: claude.ai, ChatGPT & Co. verbinden sich mit Anmeldung und Zustimmung statt kopiertem Schlüssel."""
import base64
import hashlib
import re
import secrets
import urllib.parse

from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer

RU = 'https://claude.ai/api/mcp/auth_callback'


def pkce():
    v = secrets.token_urlsafe(48)
    return v, base64.urlsafe_b64encode(hashlib.sha256(v.encode()).digest()).rstrip(b'=').decode()


def registrieren(x, name='Claude'):
    r = x.post('/oauth/register', json={'client_name': name, 'redirect_uris': [RU]})
    assert r.status_code == 201, r.text
    return r.json()['client_id']


def zustimmen(c, cid, challenge, rechte='schreiben', aktion='ja', state='abc'):
    q = {'response_type': 'code', 'client_id': cid, 'redirect_uri': RU, 'code_challenge': challenge, 'code_challenge_method': 'S256',
         'state': state, 'resource': 'http://testserver/mcp'}
    seite = c.get('/oauth/authorize?' + urllib.parse.urlencode(q), follow_redirects=False)
    assert seite.status_code == 200, seite.text
    assert 'Zugriff erlauben' in seite.text
    form = dict(re.findall(r'<input type="hidden" name="([^"]+)" value="([^"]*)"', seite.text))
    form = {k: v.replace('&amp;', '&') for k, v in form.items()}
    form.update(rechte=rechte, aktion=aktion)
    r = c.post('/oauth/authorize', data=form, follow_redirects=False)
    assert r.status_code == 303, r.text
    ziel = urllib.parse.urlsplit(r.headers['location'])
    assert ziel.scheme + '://' + ziel.netloc + ziel.path == RU
    return dict(urllib.parse.parse_qsl(ziel.query))


def token(x, cid, code, verifier):
    return x.post('/oauth/token', data={'grant_type': 'authorization_code', 'code': code, 'client_id': cid, 'redirect_uri': RU,
                                        'code_verifier': verifier, 'resource': 'http://testserver/mcp'})


def test_metadaten_und_401_mit_hinweis():
    x = TestClient(main.app)
    r = x.post('/mcp', json={'jsonrpc': '2.0', 'id': 1, 'method': 'initialize'})
    assert r.status_code == 401
    assert r.headers['www-authenticate'] == 'Bearer resource_metadata="http://testserver/.well-known/oauth-protected-resource"'
    pr = x.get('/.well-known/oauth-protected-resource').json()
    assert pr['resource'] == 'http://testserver/mcp' and pr['authorization_servers'] == ['http://testserver']
    assert x.get('/.well-known/oauth-protected-resource/mcp').json() == pr
    asm = x.get('/.well-known/oauth-authorization-server').json()
    assert asm['code_challenge_methods_supported'] == ['S256'] and asm['registration_endpoint'].endswith('/oauth/register')
    assert x.post('/oauth/register', json={'redirect_uris': ['http://boese.example/cb']}).status_code == 400


def test_ganzer_ablauf_bis_mcp():
    c, _ = neuer_nutzer()
    x = TestClient(main.app)
    cid = registrieren(x)
    # ohne Anmeldung: weiter zur App, die nach dem Anmelden zurückkehrt
    v, ch = pkce()
    q = {'response_type': 'code', 'client_id': cid, 'redirect_uri': RU, 'code_challenge': ch, 'code_challenge_method': 'S256', 'state': 's'}
    r = x.get('/oauth/authorize?' + urllib.parse.urlencode(q), follow_redirects=False)
    assert r.status_code == 303 and r.headers['location'].startswith('/#oauth-weiter=%2Foauth%2Fauthorize%3F')
    # falscher PKCE-Prüfwert: abgelehnt, und der Code ist danach verbraucht
    a = zustimmen(c, cid, ch)
    assert a['state'] == 'abc' and a['code'] and a['iss'] == 'http://testserver'
    falsch = token(x, cid, a['code'], 'falsch' * 8)
    assert falsch.status_code == 400 and falsch.json()['error'] == 'invalid_grant'
    assert token(x, cid, a['code'], v).status_code == 400
    # richtig: Token ist ein API-Schlüssel, MCP geht damit
    a = zustimmen(c, cid, ch)
    t = token(x, cid, a['code'], v)
    assert t.status_code == 200, t.text
    tok = t.json()['access_token']
    assert t.json()['token_type'] == 'Bearer' and tok.startswith('ec_')
    assert token(x, cid, a['code'], v).status_code == 400  # Code nur einmal
    h = {'Authorization': 'Bearer ' + tok}
    namen = {w['name'] for w in x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}).json()['result']['tools']}
    assert 'projekt_anlegen' in namen
    liste = [k for k in c.get('/api/v1/schluessel').json() if k['name'] == 'KI-Verbindung: Claude']
    assert len(liste) == 1
    # neue Verbindung desselben Assistenten ersetzt die alte
    v2, ch2 = pkce()
    a2 = zustimmen(c, cid, ch2, rechte='lesen')
    t2 = token(x, cid, a2['code'], v2)
    assert t2.status_code == 200 and t2.json()['scope'] == 'lesen'
    assert x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}).status_code == 401
    liste = [k for k in c.get('/api/v1/schluessel').json() if k['name'] == 'KI-Verbindung: Claude']
    assert len(liste) == 1 and liste[0]['rechte'] == 'lesen'


def test_ablehnen_und_gefaelschte_zustimmung():
    c, _ = neuer_nutzer()
    x = TestClient(main.app)
    cid = registrieren(x, 'ChatGPT')
    _, ch = pkce()
    assert zustimmen(c, cid, ch, aktion='nein')['error'] == 'access_denied'
    # ohne PKCE geht es nicht
    q = {'response_type': 'code', 'client_id': cid, 'redirect_uri': RU, 'state': 'z'}
    r = c.get('/oauth/authorize?' + urllib.parse.urlencode(q), follow_redirects=False)
    assert r.status_code == 303 and 'error=invalid_request' in r.headers['location']
    # fremde Rücksprungadresse wird nicht angesprungen
    q = {'response_type': 'code', 'client_id': cid, 'redirect_uri': 'https://boese.example/cb', 'code_challenge': ch, 'code_challenge_method': 'S256'}
    assert c.get('/oauth/authorize?' + urllib.parse.urlencode(q), follow_redirects=False).status_code == 400
    # Formular ohne gültige Unterschrift (z. B. von einer fremden Seite abgeschickt)
    r = c.post('/oauth/authorize', data={'client_id': cid, 'redirect_uri': RU, 'code_challenge': ch, 'state': '', 'resource': '',
                                         'ab': '9999999999', 'sig': 'x', 'aktion': 'ja', 'rechte': 'schreiben'}, follow_redirects=False)
    assert r.status_code == 400
