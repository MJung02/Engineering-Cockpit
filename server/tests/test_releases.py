"""Releases/Versionen (S4): Schnittstelle liefert Releases mit Release-Notes und filtert Aufgaben nach Version."""
from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer


def senden(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text


def test_releases_und_notes():
    c, u = neuer_nutzer('Rita Release')
    senden(c, {'typ': 'proj', 'id': 'PREL', 'projekt': 'PREL', 'daten': {'name': 'Steuerung', 'code': 'ST', 'pl': u['kuerzel']}})
    senden(c,
           {'typ': 'st_rel', 'id': 'relA', 'projekt': 'PREL', 'daten': {'id': 'relA', 'pk': 'PREL', 'name': 'v1.0', 'status': 'geplant', 'datum': '2027-01-15', 'notiz': 'Erste Auslieferung'}},
           {'typ': 'st_rel', 'id': 'relB', 'projekt': 'PREL', 'daten': {'id': 'relB', 'pk': 'PREL', 'name': 'v0.9', 'status': 'frei', 'frei': '2026-12-01', 'notes': '## v0.9 · 01.12.2026\n\n- eingefroren\n'}},
           {'typ': 'task', 'id': 'tr1', 'projekt': 'PREL', 'daten': {'title': 'Not-Halt prüft  doppelt', 'proj': 'Steuerung', 'art': 'bug', 'sev': 'Kritisch', 'rel': 'relA', 'kid': 'ST-1'}},
           {'typ': 'task', 'id': 'tr2', 'projekt': 'PREL', 'daten': {'title': 'Bediener quittiert am HMI', 'proj': 'Steuerung', 'art': 'story', 'rel': 'relA', 'kid': 'ST-2'}},
           {'typ': 'task', 'id': 'tr3', 'projekt': 'PREL', 'daten': {'title': 'Doku anpassen', 'proj': 'Steuerung', 'rel': 'relA', 'kid': 'ST-3'}},
           {'typ': 'task', 'id': 'tr4', 'projekt': 'PREL', 'daten': {'title': 'Ohne Version', 'proj': 'Steuerung'}},
           {'typ': 'st_done', 'id': 'tr1', 'projekt': 'PREL', 'daten': True},
           {'typ': 'st_done', 'id': 'tr2', 'projekt': 'PREL', 'daten': True})
    tok = c.post('/api/v1/schluessel', json={'name': 'Rel', 'rechte': 'lesen'}).json()['schluessel']
    x, h = TestClient(main.app), {'Authorization': 'Bearer ' + tok}

    rs = x.get('/api/v1/ext/releases?projekt=Steuerung', headers=h).json()
    assert [r['name'] for r in rs] == ['v1.0', 'v0.9']  # geplante zuerst
    a = rs[0]
    assert a['status'] == 'geplant' and a['vorgaenge'] == 3 and a['erledigt'] == 2 and a['zieldatum'] == '2027-01-15'
    n = a['release_notes']
    assert n.startswith('## v1.0\n') and 'Erste Auslieferung' in n
    assert '### 🐞 Behobene Fehler\n- ST-1 Not-Halt prüft doppelt' in n
    assert '### 📗 Neue Funktionen\n- ST-2 Bediener quittiert am HMI' in n
    assert 'Doku anpassen' not in n  # noch offen
    assert n.index('Behobene Fehler') < n.index('Neue Funktionen')
    b = rs[1]
    assert b['status'] == 'freigegeben' and b['freigegeben_am'] == '2026-12-01' and 'eingefroren' in b['release_notes']

    alle = {t['titel']: t for t in x.get('/api/v1/ext/aufgaben?nur_offen=false', headers=h).json()}
    assert alle['Doku anpassen']['version'] == 'v1.0' and alle['Ohne Version']['version'] is None
    v = x.get('/api/v1/ext/aufgaben?nur_offen=false&version=v1.0', headers=h).json()
    assert sorted(t['titel'] for t in v) == ['Bediener quittiert am HMI', 'Doku anpassen', 'Not-Halt prüft  doppelt']

    # MCP-Werkzeug
    r = x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': 'releases_auflisten', 'arguments': {}}}).json()
    assert r['result']['isError'] is False and 'v1.0' in r['result']['content'][0]['text']


def test_releases_fremde_sehen_nichts():
    c, u = neuer_nutzer('Fritz Fremd')
    tok = c.post('/api/v1/schluessel', json={'name': 'Rel', 'rechte': 'lesen'}).json()['schluessel']
    rs = TestClient(main.app).get('/api/v1/ext/releases', headers={'Authorization': 'Bearer ' + tok}).json()
    assert all(r['projekt_id'] != 'PREL' for r in rs)


JIRA = '''Summary,Issue key,Issue Type,Status,Priority,Project name,Fix Version/s
Lichtgitter löst falsch aus,LG-1,Bug,Done,High,Lichtgitter,1.2
Quittieren per HMI,LG-2,Story,To Do,Medium,Lichtgitter,1.3
Kabel bestellen,LG-3,Task,To Do,Low,Lichtgitter,
'''


def test_jira_fix_version_wird_release():
    c, u = neuer_nutzer('Jana Jira')
    r = c.post('/api/v1/import/projekt', files={'datei': ('jira.csv', JIRA.encode(), 'text/csv')})
    assert r.status_code == 200, r.text
    assert any('Releases' in h for h in r.json()['hinweise'])
    pk = r.json()['projekt']['key']
    objs = [o for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')]
    rel = {o['daten']['name']: o for o in objs if o['typ'] == 'st_rel'}
    assert set(rel) == {'1.2', '1.3'} and rel['1.2']['daten']['pk'] == pk
    t = {o['daten']['title']: o['daten'] for o in objs if o['typ'] == 'task'}
    assert t['Lichtgitter löst falsch aus']['rel'] == rel['1.2']['id'] and 'rel' not in t['Kabel bestellen']
