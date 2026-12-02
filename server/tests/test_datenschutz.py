"""DSGVO: Export der eigenen Daten, Konto löschen."""
from fastapi.testclient import TestClient

import db
import firmen
import main
from conftest import neuer_nutzer


def test_export_enthaelt_eigenes_nicht_fremdes():
    a, ua = neuer_nutzer('Exa Export'); b, ub = neuer_nutzer()
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TEXP1', 'privat': True, 'daten': {'title': 'mein privates'}},
                                                  {'typ': 'wissen', 'id': 'WEXP1', 'daten': {'titel': 'meine Notiz'}}]})
    b.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TEXP2', 'privat': True, 'daten': {'title': 'fremd'}}]})
    r = a.get('/api/v1/ich/export')
    assert r.status_code == 200 and 'attachment' in r.headers['content-disposition']
    d = r.json()
    ids = {e['id'] for e in d['eintraege']}
    assert d['konto']['email'] == ua['email'] and {'TEXP1', 'WEXP1'} <= ids and 'TEXP2' not in ids


def test_loeschen_mit_bestaetigung():
    a, ua = neuer_nutzer('Lia Loesch'); b, ub = neuer_nutzer('Bob Bleibt')
    a.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'proj', 'id': 'PALLEIN', 'daten': {'name': 'nur Lia'}}, {'typ': 'task', 'id': 'TALLEIN', 'projekt': 'PALLEIN', 'daten': {'title': 'x'}},
        {'typ': 'proj', 'id': 'PTEAM', 'daten': {'name': 'Team'}}, {'typ': 'task', 'id': 'TTEAM', 'projekt': 'PTEAM', 'daten': {'title': 'Teamarbeit'}},
        {'typ': 'task', 'id': 'TPRIV', 'privat': True, 'daten': {'title': 'privat'}}]})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PTEAM', 'tage': 7, 'max': 1}).json()['code']
    assert b.post('/api/v1/einladungen/%s/annehmen' % code).status_code == 200
    assert a.post('/api/v1/ich/loeschen', json={'bestaetigung': 'falsch@test.de'}).status_code == 400
    r = a.post('/api/v1/ich/loeschen', json={'bestaetigung': ua['email'].upper()})
    assert r.status_code == 200 and r.json()['projekte_entfernt'] == 1
    assert a.get('/api/v1/auth/ich').status_code == 401
    assert TestClient(main.app).post('/api/v1/auth/anmelden', json={'email': ua['email'], 'passwort': 'Geheim123!x'}).status_code == 401
    with db.tx() as cur:
        assert cur.execute("SELECT COUNT(*) FROM objekte WHERE id IN ('PALLEIN', 'TALLEIN', 'TPRIV')").fetchone()[0] == 0
        n, mail, aktiv = cur.execute('SELECT name, email, aktiv FROM benutzer WHERE id = ?', ua['id']).fetchone()
    assert n == 'Gelöschte Person' and mail.endswith('@invalid') and aktiv == 0
    sicht = {o['id'] for o in b.get('/api/v1/sync?seit=0').json()['objekte']}
    assert 'TTEAM' in sicht  # Teamarbeit bleibt


def test_letzter_firmenadmin_und_hauptadmin_geschuetzt(admin):
    a, ua = admin
    assert a.post('/api/v1/ich/loeschen', json={'bestaetigung': ua['email']}).status_code == 400
    c, uc = neuer_nutzer()
    f = a.post('/api/v1/admin/firmen', json={'name': 'Einzel GmbH'}).json()
    firmen.zuordnen(uc['id'], f['id'], 'admin')
    r = c.post('/api/v1/ich/loeschen', json={'bestaetigung': uc['email']})
    assert r.status_code == 400 and 'einzige Admin' in r.json()['fehler']
