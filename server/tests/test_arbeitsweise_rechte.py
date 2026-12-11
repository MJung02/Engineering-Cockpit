"""Arbeitsweise je Plan-Element (Liste, Kanban, Scrum, Spirale): nur die Projektleitung legt sie fest, Bearbeiter nicht."""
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
def projekt():
    a, ua = neuer_nutzer('Paula Projektleitung')
    baum = [{'id': 'AP1', 'type': 'phase', 'name': 'Konstruktion', 'start': '2027-01-01', 'end': '2027-01-31', 'children': []},
            {'id': 'AP2', 'type': 'phase', 'name': 'Umsetzung', 'start': '2027-02-01', 'end': '2027-02-28', 'arbeit': 'liste', 'children': []}]
    sync(a, {'typ': 'proj', 'id': 'PARB', 'daten': {'name': 'Arbeitsweise', 'pl': ua['kuerzel'], 'tree': baum}},
         {'typ': 'pmem', 'id': 'PARB', 'daten': [[ua['kuerzel'], 'Owner']]})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PARB', 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
    return {'pl': (a, ua), 'bearb': neuer_nutzer('Bert Bearbeiter', einladung=code)}


def mit_arbeit(proj, nid, wert):
    p = copy.deepcopy(proj)
    for n in p['tree']:
        if n['id'] == nid:
            if wert is None:
                n.pop('arbeit', None)
            else:
                n['arbeit'] = wert
    return {'typ': 'proj', 'id': 'PARB', 'daten': p}


def test_bearbeiter_darf_arbeitsweise_nicht_setzen(projekt):
    plan = lesen(projekt['pl'][0], 'proj', 'PARB')
    r = sync(projekt['bearb'][0], mit_arbeit(plan, 'AP1', 'scrum'))
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    assert 'arbeit' not in lesen(projekt['pl'][0], 'proj', 'PARB')['tree'][0]


def test_bearbeiter_darf_arbeitsweise_nicht_wechseln_oder_entfernen(projekt):
    plan = lesen(projekt['pl'][0], 'proj', 'PARB')
    assert sync(projekt['bearb'][0], mit_arbeit(plan, 'AP2', 'kanban'))['abgelehnt'] == 1
    assert sync(projekt['bearb'][0], mit_arbeit(plan, 'AP2', None))['abgelehnt'] == 1
    assert lesen(projekt['pl'][0], 'proj', 'PARB')['tree'][1]['arbeit'] == 'liste'


def test_bearbeiter_darf_neues_element_nicht_mit_arbeitsweise_anlegen(projekt):
    plan = lesen(projekt['pl'][0], 'proj', 'PARB')
    neu = copy.deepcopy(plan)
    neu['tree'].append({'id': 'AP3', 'type': 'phase', 'name': 'Test', 'start': '2027-03-01', 'end': '2027-03-31', 'arbeit': 'spirale', 'children': []})
    assert sync(projekt['bearb'][0], {'typ': 'proj', 'id': 'PARB', 'daten': neu})['abgelehnt'] == 1
    neu['tree'][-1].pop('arbeit')
    assert sync(projekt['bearb'][0], {'typ': 'proj', 'id': 'PARB', 'daten': neu})['abgelehnt'] == 0   # ohne Arbeitsweise: normale Planänderung


def test_bearbeiter_plant_weiter_ohne_arbeitsweise_zu_aendern(projekt):
    plan = lesen(projekt['pl'][0], 'proj', 'PARB')
    plan = copy.deepcopy(plan)
    plan['tree'][0]['end'] = '2027-01-29'                       # Termin schieben: weiter erlaubt
    assert sync(projekt['bearb'][0], {'typ': 'proj', 'id': 'PARB', 'daten': plan})['abgelehnt'] == 0


def test_projektleitung_darf_arbeitsweise_setzen_und_wechseln(projekt):
    pl = projekt['pl'][0]
    plan = lesen(pl, 'proj', 'PARB')
    assert sync(pl, mit_arbeit(plan, 'AP1', 'scrum'))['abgelehnt'] == 0
    plan = lesen(pl, 'proj', 'PARB')
    assert plan['tree'][0]['arbeit'] == 'scrum'
    assert sync(pl, mit_arbeit(plan, 'AP1', 'spirale'))['abgelehnt'] == 0
    assert lesen(pl, 'proj', 'PARB')['tree'][0]['arbeit'] == 'spirale'


def test_alter_wert_wasserfall_zaehlt_als_nicht_gesetzt(projekt):
    pl, bearb = projekt['pl'][0], projekt['bearb'][0]
    plan = lesen(pl, 'proj', 'PARB')
    assert sync(pl, mit_arbeit(plan, 'AP2', 'wasserfall'))['abgelehnt'] == 0     # darf nicht abstürzen
    plan = lesen(pl, 'proj', 'PARB')
    assert sync(bearb, mit_arbeit(plan, 'AP2', None))['abgelehnt'] == 0           # „wasserfall“ → nicht gesetzt: keine Änderung für die Regel
