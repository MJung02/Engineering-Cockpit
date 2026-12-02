"""Geschäftsregeln am Server: Termin-Toleranz, Anträge, Gate-Entscheidungen, Mitglieder, Projektplan."""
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
    a, ua = neuer_nutzer('Olga Owner')
    baum = [{'id': 'RPH1', 'type': 'phase', 'start': '2026-12-01', 'end': '2026-12-31',
             'children': [{'id': 'RMS1', 'type': 'ms', 'start': '2026-12-20', 'end': '2026-12-20', 'children': []}]}]
    sync(a, {'typ': 'proj', 'id': 'PREG', 'daten': {'name': 'Regelprojekt', 'pl': ua['kuerzel'], 'tree': baum}},
         {'typ': 'pmem', 'id': 'PREG', 'daten': [[ua['kuerzel'], 'Owner']]},
         {'typ': 'task', 'id': 'TREG', 'projekt': 'PREG', 'daten': {'title': 'Pumpe', 'due': '2026-12-10', 'ms': 'RMS1'}})
    leute = {'a': (a, ua)}
    for k, rolle in (('b', 'Bearbeiter'), ('c', 'Mitwirkender')):
        code = a.post('/api/v1/einladungen', json={'projekt': 'PREG', 'projektRolle': rolle, 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer({'b': 'Bert Bearbeiter', 'c': 'Mia Mitwirkend'}[k], einladung=code)
    return leute


def aufgabe(due):
    return {'typ': 'task', 'id': 'TREG', 'projekt': 'PREG', 'daten': {'title': 'Pumpe', 'due': due, 'ms': 'RMS1'}}


def test_beitritt_steht_in_der_mitgliederliste(projekt):
    liste = lesen(projekt['a'][0], 'pmem', 'PREG')
    kz = [m[0] for m in liste]
    assert projekt['b'][1]['kuerzel'] in kz and projekt['c'][1]['kuerzel'] in kz


def test_toleranz_und_meilenstein(projekt):
    b = projekt['b'][0]
    assert sync(b, aufgabe('2026-12-12'))['abgelehnt'] == 0                     # +2 Tage: frei
    r = sync(b, aufgabe('2026-12-17'))                                           # +5 Tage: zu viel
    assert r['abgelehnt'] == 1 and 'Freigabe' in r['gruende'][0] and r['zurueck'][0]['daten']['due'] == '2026-12-12'
    r = sync(b, aufgabe('2026-12-14'))                                           # +2: wieder frei
    assert r['abgelehnt'] == 0
    r = sync(b, aufgabe('2026-12-22'))                                           # hinter den Meilenstein (20.12.)
    assert r['abgelehnt'] == 1 and 'Meilenstein' in r['gruende'][0]
    assert sync(b, aufgabe('2026-12-05'))['abgelehnt'] == 0                     # früher geht immer
    assert lesen(projekt['a'][0], 'task', 'TREG')['due'] == '2026-12-05'


def test_projektleitung_darf_alles(projekt):
    a = projekt['a'][0]
    assert sync(a, aufgabe('2026-12-28'))['abgelehnt'] == 0
    assert sync(a, aufgabe('2026-12-08'))['abgelehnt'] == 0


def test_antrag_nur_leitung_entscheidet(projekt):
    a, b = projekt['a'][0], projekt['b'][0]
    antrag = {'from': '2026-12-08', 'to': '2026-12-30', 'st': 'offen', 'why': 'Lieferverzug'}
    assert sync(b, {'typ': 'st_dueReq', 'id': 'TREG', 'projekt': 'PREG', 'daten': antrag})['abgelehnt'] == 0
    r = sync(b, {'typ': 'st_dueReq', 'id': 'TREG', 'projekt': 'PREG', 'daten': dict(antrag, st='genehmigt')})
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    assert sync(a, {'typ': 'st_dueReq', 'id': 'TREG', 'projekt': 'PREG', 'daten': dict(antrag, st='genehmigt')})['abgelehnt'] == 0
    assert sync(b, aufgabe('2026-12-30'))['abgelehnt'] == 0                     # genehmigt: auch hinter den Meilenstein


def test_toleranz_einstellen_nur_leitung(projekt):
    a, b = projekt['a'][0], projekt['b'][0]
    assert sync(b, {'typ': 'st_dueTol', 'id': 'PREG', 'projekt': 'PREG', 'daten': 30})['abgelehnt'] == 1
    assert sync(a, aufgabe('2026-12-01'))['abgelehnt'] == 0
    assert sync(a, {'typ': 'st_dueTol', 'id': 'PREG', 'projekt': 'PREG', 'daten': 10})['abgelehnt'] == 0
    assert sync(b, aufgabe('2026-12-09'))['abgelehnt'] == 0                     # +8 bei Toleranz 10


def test_gate_entscheidung_nur_leitung(projekt):
    a, b = projekt['a'][0], projekt['b'][0]
    r = sync(b, {'typ': 'st_upGate', 'id': 'RMS1', 'projekt': 'PREG', 'daten': 'bestanden'})
    assert r['abgelehnt'] == 1 and 'Gate' in r['gruende'][0] and r['zurueck'][0].get('geloescht')
    assert sync(a, {'typ': 'st_upGate', 'id': 'RMS1', 'projekt': 'PREG', 'daten': 'auflage'})['abgelehnt'] == 0


def test_mitglieder_nur_leitung(projekt):
    a, ua = projekt['a']; b, ub = projekt['b']
    liste = lesen(a, 'pmem', 'PREG')
    befoerdert = [[m[0], 'Owner' if m[0] == ub['kuerzel'] else m[1]] for m in liste]
    r = sync(b, {'typ': 'pmem', 'id': 'PREG', 'daten': befoerdert})
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    import db
    with db.tx() as cur:
        assert cur.execute("SELECT rolle FROM projekt_mitglied WHERE projekt = 'PREG' AND benutzer_id = ?", ub['id']).fetchone()[0] == 'Bearbeiter'


def test_projektplan_rollen(projekt):
    a, ua = projekt['a']; b, ub = projekt['b']; c, uc = projekt['c']
    p = lesen(a, 'proj', 'PREG')
    r = sync(c, {'typ': 'proj', 'id': 'PREG', 'daten': dict(p, name='Umbenannt von Mia')})
    assert r['abgelehnt'] == 1 and 'Bearbeiter' in r['gruende'][0]
    assert sync(b, {'typ': 'proj', 'id': 'PREG', 'daten': dict(p, name='Regelprojekt (Rev. 2)')})['abgelehnt'] == 0
    p = lesen(a, 'proj', 'PREG')
    r = sync(b, {'typ': 'proj', 'id': 'PREG', 'daten': dict(p, pl=ub['kuerzel'])})
    assert r['abgelehnt'] == 1 and lesen(a, 'proj', 'PREG')['pl'] == ua['kuerzel']
    assert sync(c, {'typ': 'proj', 'id': 'PREG', 'daten': None})['abgelehnt'] == 1  # löschen nur Leitung
    # Mitwirkende arbeiten an Aufgaben weiter
    assert sync(c, {'typ': 'task', 'id': 'TREG2', 'projekt': 'PREG', 'daten': {'title': 'Messung', 'due': '2026-12-11'}})['abgelehnt'] == 0
