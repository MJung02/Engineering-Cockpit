"""Grundfunktionen gegen PostgreSQL: Anmeldung, Abgleich, Einladung, Schlüssel, Passwort, Verwaltung."""
from conftest import neuer_nutzer, starten
import db
import store
from fastapi.testclient import TestClient
import main


def objekte(c, seit=0):
    r = c.get('/api/v1/sync?seit=%d' % seit)
    assert r.status_code == 200, r.text
    return {(o['typ'], o['id']): o for o in r.json()['objekte']}, r.json()['version']


def test_start_ist_wiederholbar():
    starten(); starten()


def test_anmelden_gross_klein(admin):
    c = TestClient(main.app)
    email = c.get  # noqa
    _, u = admin
    r = c.post('/api/v1/auth/anmelden', json={'email': u['email'].upper(), 'passwort': 'Geheim123!x'})
    assert r.status_code == 200


def test_abgleich_anlegen_aendern_loeschen():
    c, u = neuer_nutzer()
    ch = [{'typ': 'proj', 'id': 'PB1', 'daten': {'name': 'Projekt B1', 'pl': u['kuerzel']}},
          {'typ': 'task', 'id': 'TB1', 'projekt': 'PB1', 'daten': {'title': 'mit % und ? im Text'}},
          {'typ': 'task', 'id': 'TB2', 'privat': True, 'daten': {'title': 'Privat'}}]
    r = c.post('/api/v1/sync', json={'aenderungen': ch}).json()
    assert r['n'] == 3 and r['abgelehnt'] == 0
    c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TB1', 'projekt': 'PB1', 'daten': {'title': 'geändert'}}]})
    o, v = objekte(c)
    assert o[('task', 'TB1')]['daten']['title'] == 'geändert' and o[('task', 'TB1')]['zeit'].endswith('Z')
    assert objekte(c, v)[0] == {}
    c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TB1', 'daten': None}]})
    assert objekte(c)[0][('task', 'TB1')].get('geloescht') is True


def test_einladung_und_fremdes_privates():
    a, ua = neuer_nutzer()
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': 'PE1', 'daten': {'name': 'E'}},
                                                  {'typ': 'task', 'id': 'TE1', 'projekt': 'PE1', 'daten': {'title': 'x'}},
                                                  {'typ': 'task', 'id': 'TE2', 'privat': True, 'daten': {'title': 'geheim'}}]})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PE1', 'tage': 7, 'max': 1}).json()['code']
    b, ub = neuer_nutzer(einladung=code)
    ids = set(objekte(b)[0])
    assert ('task', 'TE1') in ids and ('task', 'TE2') not in ids
    r = b.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TE2', 'privat': True, 'daten': {'title': 'gekapert'}}]}).json()
    assert r['abgelehnt'] == 1 or objekte(a)[0][('task', 'TE2')]['daten']['title'] == 'geheim'
    r = TestClient(main.app).post('/api/v1/auth/registrieren', json={'email': 'zweimal@test.de', 'name': 'Zwei Mal', 'passwort': 'Geheim123!x', 'einladung': code, 'zustimmung': True})
    assert r.status_code == 403


def test_projekt_zuordnen_unterstrich_woertlich():
    c, u = neuer_nutzer()
    c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': 'PZ1', 'daten': {'name': 'Z'}},
                                                  {'typ': 'task', 'id': 'TZ1', 'projekt': 'PZ1', 'daten': {'title': 'z'}}]})
    with db.tx() as cur:
        cur.execute("INSERT INTO objekte (typ, id, version, daten) VALUES ('st_comments', 'TZ1', 0, '{}'), ('stXcomments', 'TZ1', 0, '{}')")
    store.projekt_zuordnen()
    with db.tx() as cur:
        assert cur.execute("SELECT projekt FROM objekte WHERE typ = 'st_comments' AND id = 'TZ1'").fetchone()[0] == 'PZ1'
        assert cur.execute("SELECT projekt FROM objekte WHERE typ = 'stXcomments' AND id = 'TZ1'").fetchone()[0] is None


def test_api_schluessel_und_rest():
    c, u = neuer_nutzer()
    tok = c.post('/api/v1/schluessel', json={'name': 'T', 'rechte': 'schreiben'}).json()['schluessel']
    x = TestClient(main.app)
    assert x.get('/api/v1/ext/ich', headers={'Authorization': 'Bearer ' + tok}).status_code == 200
    assert x.get('/api/v1/ext/aufgaben', headers={'Authorization': 'Bearer ' + tok}).status_code == 200


def test_passwort_zuruecksetzen_und_deaktivieren(admin):
    a, _ = admin
    b, ub = neuer_nutzer()
    assert TestClient(main.app).post('/api/v1/auth/passwort-vergessen', json={'email': ub['email']}).status_code == 200
    anfr = [x for x in a.get('/api/v1/admin/passwort-anfragen').json() if x['benutzer'] == ub['id']]
    assert anfr
    tok = a.post('/api/v1/admin/passwort-link/' + ub['id']).json()['pfad'].split('=', 1)[1]
    assert TestClient(main.app).post('/api/v1/auth/passwort-neu', json={'token': tok, 'passwort': 'NeuesPw123!a'}).status_code == 200
    us = a.get('/api/v1/admin/benutzer').json()
    assert all(isinstance(x['aktiv'], bool) for x in us)
    assert a.post('/api/v1/admin/benutzer/' + ub['id'], json={'aktiv': False}).status_code == 200
    assert b.get('/api/v1/auth/ich').status_code == 401


def test_verwaltung(admin):
    a, _ = admin
    assert a.get('/api/v1/admin/uebersicht').status_code == 200
    assert a.post('/api/v1/admin/sicherung').status_code == 200


def test_gleichzeitig_bearbeiten_fuehrt_zusammen():
    a, ua = neuer_nutzer()
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': 'PKON', 'daten': {'name': 'K'}}]})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PKON', 'tage': 7, 'max': 1}).json()['code']
    b, ub = neuer_nutzer(einladung=code)
    basis = {'title': 'Pumpe auslegen', 'due': '2026-12-10', 'prio': 'Mittel'}
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TKON', 'projekt': 'PKON', 'daten': basis}]})
    # A ändert den Titel, B (vom gleichen Ausgangsstand) den Termin
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TKON', 'projekt': 'PKON', 'daten': dict(basis, title='Pumpe auslegen (Rev. B)'), 'vorher': basis}]})
    r = b.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TKON', 'projekt': 'PKON', 'daten': dict(basis, due='2026-12-12'), 'vorher': basis}]}).json()
    assert r['zusammengefuehrt'] == 1  # 2 Tage später: innerhalb der Toleranz
    t = objekte(a)[0][('task', 'TKON')]['daten']
    assert {k: v for k, v in t.items() if k != 'kid'} == {'title': 'Pumpe auslegen (Rev. B)', 'due': '2026-12-12', 'prio': 'Mittel'}
    assert t['kid'] == 'PR-101'  # Kennung vom Server (Projekt ohne Kürzel → Standard „PR“)


def test_zusammenfuehren_regeln():
    m, z = store.zusammenfuehren({'a': 1, 'b': 1}, {'a': 2, 'b': 1, 'c': 3}, {'a': 1, 'b': 5})
    assert m == {'a': 2, 'b': 5, 'c': 3} and z
    m, z = store.zusammenfuehren({'a': 1, 'x': 1}, {'a': 2, 'x': 1}, {'a': 1})  # x von mir gelöscht
    assert m == {'a': 2} and z
    m, z = store.zusammenfuehren({'a': 1}, {'a': 1}, {'a': 9})  # niemand sonst hat geändert
    assert m == {'a': 9} and not z
    m, z = store.zusammenfuehren([1], [2], [3])  # Listen: mein Stand
    assert m == [3] and not z
