"""Abmelden beendet die Sitzung wirklich: danach kein Zugriff mehr, auch nicht mit dem alten Cookie."""
from fastapi.testclient import TestClient

import auth
import db
import main
from conftest import neuer_nutzer


def test_abmelden_beendet_sitzung():
    c, u = neuer_nutzer()
    alt = c.cookies.get(auth.COOKIE)
    assert alt and c.get('/api/v1/auth/ich').status_code == 200
    r = c.post('/api/v1/auth/abmelden')
    assert r.status_code == 200
    sc = r.headers.get('set-cookie', '')
    assert auth.COOKIE + '=' in sc and ('Max-Age=0' in sc or 'max-age=0' in sc.lower())
    assert c.get('/api/v1/auth/ich').status_code == 401
    # wer das alte Cookie kopiert hat, kommt auch nicht mehr hinein
    x = TestClient(main.app)
    x.cookies.set(auth.COOKIE, alt)
    assert x.get('/api/v1/auth/ich').status_code == 401
    assert x.get('/api/v1/sync?seit=0').status_code == 401


def test_abmelden_ohne_sitzung_ist_harmlos():
    assert TestClient(main.app).post('/api/v1/auth/abmelden').status_code == 200


def test_angemeldet_bleiben_oder_nur_fuer_diese_sitzung():
    c, u = neuer_nutzer()
    c.post('/api/v1/auth/abmelden')
    # ohne Häkchen: Sitzungs-Cookie (endet mit dem Browser), auf dem Server höchstens 12 Stunden
    r = c.post('/api/v1/auth/anmelden', json={'email': u['email'], 'passwort': 'Geheim123!x'})
    sc = r.headers['set-cookie'].lower()
    assert r.status_code == 200 and 'max-age' not in sc and 'expires' not in sc
    with db.tx() as cur:
        h = cur.execute("SELECT EXTRACT(EPOCH FROM (MAX(ablauf) - jetzt_utc())) / 3600 FROM sitzungen WHERE benutzer_id = ?", u['id']).fetchone()[0]
    assert 11 < float(h) <= 12.01
    # mit Häkchen: 14 Tage
    r = c.post('/api/v1/auth/anmelden', json={'email': u['email'], 'passwort': 'Geheim123!x', 'bleiben': True})
    assert 'max-age=1209600' in r.headers['set-cookie'].lower()
