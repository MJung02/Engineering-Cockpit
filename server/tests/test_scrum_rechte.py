"""Scrum-Rechte am Server (REQ-SCRUM-014): PO, Entwicklungsteam und Scrum Master dürfen nur ihre Schritte."""
import copy

import pytest

from conftest import neuer_nutzer


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def lesen(c, typ, oid):
    for o in c.get('/api/v1/sync?seit=0').json()['objekte']:
        if o['typ'] == typ and o['id'] == oid and not o.get('geloescht'):
            return o['daten']
    return None


@pytest.fixture(scope='module')
def team():
    a, ua = neuer_nutzer('Paula Productowner')
    leute = {'po': (a, ua)}
    sync(a, {'typ': 'proj', 'id': 'PSCR', 'daten': {'name': 'Scrumprojekt', 'pl': ua['kuerzel'], 'tree': []}},
         {'typ': 'pmem', 'id': 'PSCR', 'daten': [[ua['kuerzel'], 'Owner']]})
    for k, name in (('dev', 'Dora Developer'), ('sm', 'Sami Scrummaster')):
        code = a.post('/api/v1/einladungen', json={'projekt': 'PSCR', 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer(name, einladung=code)
    kz = {k: v[1]['kuerzel'] for k, v in leute.items()}
    proj = {'name': 'Scrumprojekt', 'pl': kz['po'], 'tree': [], 'tiefe': 100, 'members': [kz['po'], kz['dev'], kz['sm']],
            'scrum': {'ziel': '', 'len': 14, 'rollen': {'po': kz['po'], 'sm': kz['sm']}, 'sprints': []}}
    r = sync(a, {'typ': 'proj', 'id': 'PSCR', 'daten': proj},
             {'typ': 'task', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': {'title': 'Story', 'us': True, 'sp': None, 'sprint': None, 'ak': []}})
    assert r['abgelehnt'] == 0, r
    return leute


def story(**neu):
    d = {'title': 'Story', 'us': True, 'sp': None, 'sprint': None, 'ak': []}
    d.update(neu)
    return {'typ': 'task', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': d}


def test_akzeptanzkriterien_nur_po(team):
    r = sync(team['dev'][0], story(ak=[{'t': 'Zeigt Nm', 'ok': False}]))
    assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
    assert sync(team['po'][0], story(ak=[{'t': 'Zeigt Nm', 'ok': False}]))['abgelehnt'] == 0


def test_schaetzen_nur_entwicklungsteam(team):
    aktuell = lesen(team['po'][0], 'task', 'TSTORY')
    r = sync(team['po'][0], story(ak=aktuell['ak'], sp=5))
    assert r['abgelehnt'] == 1 and 'Entwicklungsteam' in r['gruende'][0]
    assert sync(team['dev'][0], story(ak=aktuell['ak'], sp=5))['abgelehnt'] == 0


def test_tasks_einer_story_nur_entwicklungsteam(team):
    t = {'typ': 'task', 'id': 'TSUB1', 'projekt': 'PSCR', 'daten': {'title': 'SPS anbinden', 'usOf': 'TSTORY', 'owner': 'Team'}}
    r = sync(team['sm'][0], t)
    assert r['abgelehnt'] == 1 and 'Entwicklungsteam' in r['gruende'][0]
    assert sync(team['dev'][0], t)['abgelehnt'] == 0
    # Fälligkeit nachziehen (Sprint Planning des PO) bleibt erlaubt, Übernehmen nicht
    assert sync(team['po'][0], dict(t, daten=dict(t['daten'], due='2026-12-20')))['abgelehnt'] == 0
    r = sync(team['po'][0], dict(t, daten=dict(t['daten'], due='2026-12-20', owner=team['po'][1]['kuerzel'])))
    assert r['abgelehnt'] == 1
    assert sync(team['sm'][0], {'typ': 'st_done', 'id': 'TSUB1', 'projekt': 'PSCR', 'daten': True})['abgelehnt'] == 1
    assert sync(team['dev'][0], {'typ': 'st_done', 'id': 'TSUB1', 'projekt': 'PSCR', 'daten': True})['abgelehnt'] == 0


def test_sprint_planning_nicht_durch_scrum_master(team):
    aktuell = lesen(team['po'][0], 'task', 'TSTORY')
    neu = dict(aktuell, sprint='sp1')
    r = sync(team['sm'][0], {'typ': 'task', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': neu})
    assert r['abgelehnt'] == 1 and 'Sprint Planning' in r['gruende'][0]
    p = copy.deepcopy(lesen(team['po'][0], 'proj', 'PSCR'))
    p['scrum']['sprints'] = [{'id': 'sp1', 'nr': 1, 'start': '2026-12-08', 'end': '2026-12-21', 'status': 'laufend'}]
    assert sync(team['sm'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 1
    assert sync(team['dev'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 0
    assert sync(team['dev'][0], {'typ': 'task', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': neu})['abgelehnt'] == 0


def test_abnahme_nur_po(team):
    r = sync(team['dev'][0], {'typ': 'st_done', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': True})
    assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
    assert sync(team['po'][0], {'typ': 'st_done', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': True})['abgelehnt'] == 0


def test_rollen_und_methodentreue_nicht_selbst_umstellen(team):
    p = copy.deepcopy(lesen(team['po'][0], 'proj', 'PSCR'))
    p['scrum']['rollen']['po'] = team['dev'][1]['kuerzel']
    r = sync(team['dev'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})
    assert r['abgelehnt'] == 1 and 'Rollen' in r['gruende'][0]
    p = copy.deepcopy(lesen(team['po'][0], 'proj', 'PSCR'))
    p['tiefe'] = 50
    assert sync(team['dev'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 1
    p = copy.deepcopy(lesen(team['po'][0], 'proj', 'PSCR'))
    p['scrum']['ziel'] = 'Prüfstand läuft'
    assert sync(team['dev'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 1
    assert sync(team['po'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 0


def test_ohne_lehrbuch_stufe_keine_rollenpruefung(team):
    p = copy.deepcopy(lesen(team['po'][0], 'proj', 'PSCR'))
    p['tiefe'] = 50
    assert sync(team['po'][0], {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 0
    aktuell = lesen(team['po'][0], 'task', 'TSTORY')
    assert sync(team['sm'][0], {'typ': 'task', 'id': 'TSTORY', 'projekt': 'PSCR', 'daten': dict(aktuell, sp=8)})['abgelehnt'] == 0


def test_backlog_reihenfolge_nur_po(team):
    po, dev = team['po'][0], team['dev'][0]
    p = copy.deepcopy(lesen(po, 'proj', 'PSCR'))
    p['tiefe'] = 100
    assert sync(po, {'typ': 'proj', 'id': 'PSCR', 'daten': p})['abgelehnt'] == 0
    t = {'typ': 'task', 'id': 'TRANG', 'projekt': 'PSCR', 'daten': {'title': 'Zweite Story', 'us': True, 'sprint': None}}
    assert sync(dev, t)['abgelehnt'] == 0                                              # anlegen: frei
    assert sync(dev, dict(t, daten=dict(t['daten'], rank=2)))['abgelehnt'] == 0         # erster Rang: frei
    r = sync(dev, dict(t, daten=dict(t['daten'], rank=1)))
    assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
    assert sync(po, dict(t, daten=dict(t['daten'], rank=1)))['abgelehnt'] == 0
    # zurück aus dem Sprint (Sprint-Ende): neuer Rang oben, darf jeder aus dem Team
    assert sync(po, dict(t, daten=dict(t['daten'], rank=1, sprint='sp9')))['abgelehnt'] == 0
    assert sync(dev, dict(t, daten=dict(t['daten'], rank=-1, sprint=None)))['abgelehnt'] == 0
