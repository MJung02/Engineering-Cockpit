"""Abwesenheiten aus dem Google Kalender: Google wird nachgestellt (kein Netz)."""
import urllib.parse

from fastapi.testclient import TestClient

import db
import kalender
import main
import sso
from conftest import neuer_nutzer


def test_art_aus_titel():
    assert kalender.art_aus_titel('Urlaub Mallorca') == 'Urlaub'
    assert kalender.art_aus_titel('krank') == 'Krank'
    assert kalender.art_aus_titel('Schulung TIA Portal') == 'Schulung'
    assert kalender.art_aus_titel('Dienstreise Kunde') == 'Dienstreise'
    assert kalender.art_aus_titel('Out of office') == 'Urlaub'


def test_ohne_einrichtung_fehler_statt_absturz():
    c, u = neuer_nutzer()
    assert c.get('/api/v1/kalender/status').json() == {'google': {'eingerichtet': False, 'verbunden': False}}
    r = c.get('/api/v1/kalender/google/start', follow_redirects=False)
    assert r.status_code == 303 and 'kalender-fehler' in r.headers['location'] and 'eingerichtet' in urllib.parse.unquote(r.headers['location'])
    assert c.get('/api/v1/kalender/google/abwesenheiten').status_code == 409


def test_abwesenheiten_lesen(monkeypatch):
    c, u = neuer_nutzer()
    db.set_setting('gcal_' + u['id'], kalender._fernet().encrypt(b'refresh-xyz').decode())
    monkeypatch.setattr(kalender, 'eingerichtet', lambda: True)
    monkeypatch.setattr(kalender, '_google', lambda: ({}, {'client_id': 'id', 'secret': 'geheim'}))
    gesendet = []

    def http(url, data=None, headers=None):
        gesendet.append((url, data, headers))
        if url == kalender.TOKEN:
            assert data['refresh_token'] == 'refresh-xyz'
            return {'access_token': 'AT'}
        assert headers == {'Authorization': 'Bearer AT'}
        if 'eventTypes=outOfOffice' in url:
            return {'items': [{'eventType': 'outOfOffice', 'summary': 'Abwesend', 'start': {'dateTime': '2026-12-21T00:00:00+01:00'}, 'end': {'dateTime': '2026-12-23T23:59:00+01:00'}}]}
        return {'items': [{'summary': 'Urlaub', 'start': {'date': '2026-12-28'}, 'end': {'date': '2027-01-02'}},
                          {'summary': 'Schulung SPS', 'start': {'date': '2027-01-12'}, 'end': {'date': '2027-01-13'}},
                          {'summary': 'Geburtstag Oma', 'start': {'date': '2027-01-05'}, 'end': {'date': '2027-01-06'}},
                          {'summary': 'Abwesend', 'eventType': 'outOfOffice', 'start': {'dateTime': '2026-12-21T00:00:00+01:00'}, 'end': {'dateTime': '2026-12-23T23:59:00+01:00'}},
                          {'summary': 'Krank', 'status': 'cancelled', 'start': {'date': '2027-01-20'}, 'end': {'date': '2027-01-21'}}]}
    monkeypatch.setattr(sso, '_http', http)
    r = c.get('/api/v1/kalender/google/abwesenheiten')
    assert r.status_code == 200, r.text
    a = r.json()['abwesenheiten']
    assert [(x['von'], x['bis'], x['art']) for x in a] == [('2026-12-21', '2026-12-23', 'Urlaub'), ('2026-12-28', '2027-01-01', 'Urlaub'), ('2027-01-12', '2027-01-12', 'Schulung')]
    assert c.get('/api/v1/kalender/status').json()['google'] == {'eingerichtet': True, 'verbunden': True}
    assert c.delete('/api/v1/kalender/google').json()['ok'] and not kalender.verbunden(u['id'])


def test_rueckruf_prueft_zustand(monkeypatch):
    c, u = neuer_nutzer()
    monkeypatch.setattr(kalender, '_google', lambda: ({'basis_url': 'http://testserver'}, {'client_id': 'id', 'secret': 'geheim'}))
    r = c.get('/api/v1/kalender/google/start', follow_redirects=False)
    assert r.status_code == 303 and r.headers['location'].startswith(kalender.AUTH) and 'calendar.events.readonly' in urllib.parse.unquote(r.headers['location'])
    state = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers['location']).query)['state'][0]
    # falscher Zustand → abgelehnt
    r2 = c.get('/api/v1/kalender/google/rueckruf?code=x&state=falsch', follow_redirects=False)
    assert 'kalender-fehler' in r2.headers['location']
    r = c.get('/api/v1/kalender/google/start', follow_redirects=False)
    state = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers['location']).query)['state'][0]
    monkeypatch.setattr(sso, '_http', lambda url, data=None, headers=None: {'refresh_token': 'RT', 'scope': kalender.SCOPE, 'access_token': 'AT'})
    r3 = c.get('/api/v1/kalender/google/rueckruf?code=x&state=' + state, follow_redirects=False)
    assert r3.headers['location'] == '/#kalender-ok=google' and kalender.verbunden(u['id'])
    assert db.get_setting('gcal_' + u['id']) != 'RT'   # verschlüsselt gespeichert


def test_konto_loeschen_entfernt_zugang():
    c, u = neuer_nutzer()
    db.set_setting('gcal_' + u['id'], 'x')
    assert c.post('/api/v1/ich/loeschen', json={'bestaetigung': u['email']}).status_code == 200
    assert not db.get_setting('gcal_' + u['id'])


