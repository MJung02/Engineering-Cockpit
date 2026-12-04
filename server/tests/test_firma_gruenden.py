"""Selbstbedienung: Privatperson legt einen Firmenbereich an, wird Admin, Haupt-Admin wird informiert."""
import db
from conftest import neuer_nutzer


def test_gruenden_und_admin_werden(admin):
    a, ua = admin
    db.set_setting('firmen_selbst', '1')   # Standard: nur der Haupt-Admin legt Firmen an
    c, u = neuer_nutzer('Gina Gründer')
    r = c.post('/api/v1/firma/gruenden', json={'name': 'Gründer Anlagenbau GmbH'})
    assert r.status_code == 200, r.text
    ich = c.get('/api/v1/auth/ich').json()['benutzer']
    assert ich['firma']['name'] == 'Gründer Anlagenbau GmbH' and ich['firma']['rolle'] == 'admin'
    assert c.get('/api/v1/firma').status_code == 200  # Firmen-Verwaltung zugänglich
    msgs = [o for o in a.get('/api/v1/sync?seit=0').json()['objekte'] if o['typ'] == 'msg' and 'Neue Firma' in (o['daten'] or {}).get('titel', '')]
    assert msgs and 'Gründer Anlagenbau GmbH' in msgs[-1]['daten']['titel']
    assert c.post('/api/v1/firma/gruenden', json={'name': 'Zweite'}).status_code == 400


def test_name_pflicht_und_abschaltbar():
    c, u = neuer_nutzer()
    assert c.post('/api/v1/firma/gruenden', json={'name': ' '}).status_code == 400
    db.set_setting('firmen_selbst', '0')
    try:
        assert c.post('/api/v1/firma/gruenden', json={'name': 'Gesperrt GmbH'}).status_code == 403
    finally:
        db.set_setting('firmen_selbst', '0')


def test_standard_nur_hauptadmin():
    c, u = neuer_nutzer('Paula Privat')
    assert c.get('/api/v1/auth/ich').json()['firma_gruenden'] is False
    assert c.post('/api/v1/firma/gruenden', json={'name': 'Privat GmbH'}).status_code == 403
