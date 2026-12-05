"""Vorgangstypen Bug / Story / Aufgabe / Epic: Schnittstelle (REST) und Jira-Import."""
from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer


def schluessel(c):
    tok = c.post('/api/v1/schluessel', json={'name': 'Typen', 'rechte': 'schreiben'}).json()['schluessel']
    return TestClient(main.app), {'Authorization': 'Bearer ' + tok}


def test_rest_typ_und_schweregrad():
    c, u = neuer_nutzer()
    x, h = schluessel(c)
    r = x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'Not-Halt reagiert verzögert', 'typ': 'bug', 'schweregrad': 'Kritisch'})
    assert r.status_code == 200, r.text
    assert r.json()['typ'] == 'bug' and r.json()['schweregrad'] == 'Kritisch'
    r = x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'Bediener sieht Zykluszeit', 'typ': 'story'})
    assert r.json()['typ'] == 'story' and r.json()['schweregrad'] is None
    x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'Ohne Typ'})
    alle = x.get('/api/v1/ext/aufgaben', headers=h).json()
    assert {a['titel']: a['typ'] for a in alle}['Ohne Typ'] == 'aufgabe'
    bugs = x.get('/api/v1/ext/aufgaben?typ=bug', headers=h).json()
    assert [a['titel'] for a in bugs] == ['Not-Halt reagiert verzögert']
    # Bug ohne Schweregrad bekommt „Normal“
    assert x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'B2', 'typ': 'bug'}).json()['schweregrad'] == 'Normal'


def test_rest_falscher_typ():
    c, u = neuer_nutzer()
    x, h = schluessel(c)
    assert x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'X', 'typ': 'feature'}).status_code == 400
    assert x.post('/api/v1/ext/aufgaben', headers=h, json={'titel': 'X', 'typ': 'bug', 'schweregrad': 'sehr schlimm'}).status_code == 400


JIRA = '''Summary,Issue key,Issue Type,Status,Priority,Project name
Lichtgitter löst falsch aus,LG-1,Bug,To Do,Highest,Lichtgitter
Quittieren per HMI,LG-2,Story,To Do,Medium,Lichtgitter
Kabel bestellen,LG-3,Task,To Do,Low,Lichtgitter
'''


def test_jira_typen():
    c, u = neuer_nutzer()
    r = c.post('/api/v1/import/projekt', files={'datei': ('jira.csv', JIRA.encode(), 'text/csv')})
    assert r.status_code == 200, r.text
    o = {x['daten']['title']: x['daten'] for x in c.get('/api/v1/sync?seit=0').json()['objekte'] if x['typ'] == 'task'}
    assert o['Lichtgitter löst falsch aus']['art'] == 'bug' and o['Lichtgitter löst falsch aus']['sev'] == 'Blocker'
    assert o['Quittieren per HMI']['art'] == 'story' and 'sev' not in o['Quittieren per HMI']
    assert 'art' not in o['Kabel bestellen']
