"""Anmeldung über Google/Microsoft/Facebook mit Einladungscode.
Fehler, der hier abgesichert wird: Hat die Person schon ein Konto, ging der Einladungscode beim SSO-Umweg verloren (er lag nur im signierten
SSO-Zustand und wurde nur beim Anlegen eines NEUEN Kontos eingelöst). Jetzt reicht der Server ihn an die Seite weiter (#sso-ok&einladung=…),
und die App löst ihn wie nach der Passwort-Anmeldung ein: Bestätigung, dann POST /einladungen/<code>/annehmen mit denselben Prüfungen
(an die Adresse gebunden, einmalig, Ablauf)."""
import base64
import json
import time
import urllib.parse
import uuid

import pytest
from fastapi.testclient import TestClient

import auth
import db
import main
import sso
import store
from conftest import neuer_nutzer


@pytest.fixture
def google(monkeypatch):
    """Google-Anmeldung mit Ersatz für den Anbieter: das ID-Token entsteht aus den Angaben in 'wer'."""
    alt = db.get_setting('sso', '')
    sso.speichern({'basis_url': 'http://localhost', 'google': {'aktiv': True, 'client_id': 'cid-test', 'secret': 'geheim'}})
    wer = {}

    def b64(d):
        return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')

    def http(url, data=None, headers=None):
        cl = {'aud': 'cid-test', 'exp': time.time() + 300, 'iss': 'https://accounts.google.com', 'sub': wer['sub'], 'email': wer['email'],
              'email_verified': wer.get('ok', True), 'name': wer.get('name', 'Test Person'), 'nonce': wer['nonce']}
        return {'id_token': b64({'alg': 'none'}) + '.' + b64(cl) + '.x'}
    monkeypatch.setattr(sso, '_http', http)
    yield wer
    db.set_setting('sso', alt)


def sso_anmelden(wer, einladung=None, sub=None, email=None, ok=True):
    """Ganzer Umweg wie im Browser: start -> Anbieter -> rueckruf. -> (Client, Weiterleitungsadresse)."""
    b = TestClient(main.app)
    wer.update(sub=sub or 'g-' + uuid.uuid4().hex[:8], email=email, ok=ok)
    r = b.get('/api/v1/auth/sso/google/start' + ('?einladung=' + urllib.parse.quote(einladung) if einladung else ''), follow_redirects=False)
    assert r.status_code == 303, r.text
    q = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers['location']).query)
    wer['nonce'] = q['nonce'][0]
    r = b.get('/api/v1/auth/sso/google/rueckruf', params={'state': q['state'][0], 'code': 'abc'}, follow_redirects=False)
    assert r.status_code == 303, r.text
    return b, r.headers['location']


def projekt_mit_leitung():
    c, u = neuer_nutzer('Leitung')
    pk = 'SE' + uuid.uuid4().hex[:8]
    assert c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk}}]}).json()['abgelehnt'] == 0
    return c, u, pk


def einladen(c, pk, email, rolle='Bearbeiter'):
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': rolle, 'emails': [email]})
    assert r.status_code == 200, r.text
    return r.json()['code']


def rolle(pk, uid):
    with db.tx() as cur:
        return store.rolle_im_projekt(cur, pk, uid)


def konto(email, name='Vorhanden'):
    c = TestClient(main.app)
    r = c.post('/api/v1/auth/registrieren', json={'email': email, 'name': name, 'passwort': 'Geheim123!x', 'zustimmung': True})
    assert r.status_code == 200, r.text
    return r.json()['benutzer']


def test_bestehendes_konto_behaelt_den_code_und_loest_ihn_wie_beim_passwort_ein(google):
    c, u, pk = projekt_mit_leitung()
    email = 'sso-%s@test.de' % uuid.uuid4().hex[:8]
    b0 = konto(email)
    code = einladen(c, pk, email)
    b, ziel = sso_anmelden(google, code, email=email)
    # der Code geht nicht verloren: die Seite bekommt ihn zurück (und fragt wie bei der Passwort-Anmeldung vor dem Beitritt nach)
    assert ziel.startswith('/#sso-ok') and 'einladung=' + code in ziel
    assert rolle(pk, b0['id']) is None  # beigetreten wird erst nach der Bestätigung in der App
    # Bestätigung -> dieselbe Annahme wie nach der Passwort-Anmeldung
    r = b.post('/api/v1/einladungen/%s/annehmen' % code)
    assert r.status_code == 200 and r.json()['projekt'] == {'key': pk, 'rolle': 'Bearbeiter'}
    assert rolle(pk, b0['id']) == 'Bearbeiter'
    # einmalig: ein zweites Mal geht es nicht
    assert b.post('/api/v1/einladungen/%s/annehmen' % code).status_code == 403
    assert auth.get_invite(code)['genutzt'] == 1


def test_schon_verknuepftes_konto_zweiter_login_behaelt_den_code(google):
    c, u, pk = projekt_mit_leitung()
    email = 'sso-%s@test.de' % uuid.uuid4().hex[:8]
    b0 = konto(email)
    sub = 'g-' + uuid.uuid4().hex[:8]
    sso_anmelden(google, None, sub=sub, email=email)  # erster Login verknüpft das Konto
    code = einladen(c, pk, email, 'Leser')
    b, ziel = sso_anmelden(google, code, sub=sub, email=email)
    assert 'einladung=' + code in ziel
    assert b.post('/api/v1/einladungen/%s/annehmen' % code).status_code == 200
    assert rolle(pk, b0['id']) == 'Leser'


def test_code_fuer_andere_adresse_wird_nicht_eingeloest(google):
    c, u, pk = projekt_mit_leitung()
    email = 'sso-%s@test.de' % uuid.uuid4().hex[:8]
    b0 = konto(email)
    code = einladen(c, pk, 'jemand-anders-%s@test.de' % uuid.uuid4().hex[:6])
    b, ziel = sso_anmelden(google, code, email=email)
    assert 'einladung=' + code in ziel  # die App zeigt dieselbe Meldung wie nach der Passwort-Anmeldung
    r = b.post('/api/v1/einladungen/%s/annehmen' % code)
    assert r.status_code == 403 and 'gilt nur für die Adresse' in r.json()['fehler' if 'fehler' in r.json() else 'detail']
    assert rolle(pk, b0['id']) is None


def test_abgelaufen_und_benutzt_wird_nicht_eingeloest(google):
    c, u, pk = projekt_mit_leitung()
    email = 'sso-%s@test.de' % uuid.uuid4().hex[:8]
    b0 = konto(email)
    code = einladen(c, pk, email)
    with db.tx() as cur:
        cur.execute("UPDATE einladungen SET ablauf = jetzt_utc() - INTERVAL '1 day' WHERE code = ?", code)
    b, ziel = sso_anmelden(google, code, email=email)
    assert b.post('/api/v1/einladungen/%s/annehmen' % code).status_code == 403
    code2 = einladen(c, pk, email)
    assert auth.use_invite(code2)
    b, ziel = sso_anmelden(google, code2, email=email)
    assert b.post('/api/v1/einladungen/%s/annehmen' % code2).status_code == 403
    assert rolle(pk, b0['id']) is None


def test_neues_konto_ueber_sso_tritt_weiter_direkt_bei(google):
    c, u, pk = projekt_mit_leitung()
    email = 'neu-%s@test.de' % uuid.uuid4().hex[:8]
    code = einladen(c, pk, email)
    b, ziel = sso_anmelden(google, code, email=email)
    assert ziel.startswith('/#sso-ok=' + urllib.parse.quote(pk + ':Bearbeiter')) and 'einladung=' not in ziel  # schon eingelöst, nicht noch einmal
    me = auth.find_user(email=email)
    assert rolle(pk, me['id']) == 'Bearbeiter' and auth.get_invite(code)['genutzt'] == 1


def test_ohne_code_oder_mit_fremdem_text_bleibt_die_weiterleitung_sauber(google):
    email = 'sso-%s@test.de' % uuid.uuid4().hex[:8]
    konto(email)
    assert sso_anmelden(google, None, email=email)[1] == '/#sso-ok'
    assert sso_anmelden(google, 'ec-gibtesnicht', email=email)[1] == '/#sso-ok'  # unbekannter Code wird nicht weitergereicht
    assert sso_anmelden(google, '"><script>alert(1)</script>', email=email)[1] == '/#sso-ok'

