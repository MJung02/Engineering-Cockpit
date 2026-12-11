"""Scrum-Rechte am Server (REQ-SCRUM-014): Rechtetabelle je Rolle (Vorgabe Lehrbuch), die Projektleitung darf immer alles."""
import copy
import uuid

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


def bauen(pid, sid='TSTORY', tiefe=100, rechte=None, mit_po=True):
    """Projekt mit eigener Projektleitung (nicht PO), Product Owner, Entwickler:in, Scrum Master und einer Person,
    die nur Mitglied ist (nicht in der Scrum-Teamliste)."""
    lead, ul = neuer_nutzer('Lena Leitung ' + pid)
    leute = {'lead': (lead, ul)}
    sync(lead, {'typ': 'proj', 'id': pid, 'daten': {'name': 'Scrumprojekt ' + pid, 'pl': ul['kuerzel'], 'tree': []}},
         {'typ': 'pmem', 'id': pid, 'daten': [[ul['kuerzel'], 'Owner']]})
    for k, name in (('po', 'Paula Productowner'), ('dev', 'Dora Developer'), ('sm', 'Sami Scrummaster'), ('andere', 'Anton Anderer')):
        code = lead.post('/api/v1/einladungen', json={'projekt': pid, 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer(name, einladung=code)
    kz = {k: v[1]['kuerzel'] for k, v in leute.items()}
    sc = {'ziel': '', 'len': 14, 'rollen': {'po': kz['po'] if mit_po else '', 'sm': kz['sm']}, 'sprints': []}
    if rechte is not None:
        sc['rechte'] = rechte
    proj = {'name': 'Scrumprojekt ' + pid, 'pl': kz['lead'], 'tree': [], 'tiefe': tiefe, 'members': [kz['po'], kz['dev'], kz['sm']], 'scrum': sc}
    r = sync(lead, {'typ': 'proj', 'id': pid, 'daten': proj},
             {'typ': 'task', 'id': sid, 'projekt': pid, 'daten': {'title': 'Story', 'us': True, 'sp': None, 'sprint': None, 'ak': []}})
    assert r['abgelehnt'] == 0, r
    leute['kz'] = kz
    leute['pid'], leute['sid'] = pid, sid
    return leute


@pytest.fixture(scope='module')
def team():
    return bauen('PSCR')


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


# ───────── Rechtetabelle „Rechte nach Rolle“ ─────────
ALLE = ['po', 'sm', 'dev', 'andere']
LOCKER = {k: list(ALLE) for k in ('ordnen', 'story', 'ak', 'schaetzen', 'tasks', 'planen', 'ziel', 'abnehmen', 'beenden', 'rollen')}


def projekt_mit(t, **scrum):
    p = copy.deepcopy(lesen(t['lead'][0], 'proj', t['pid']))
    p['scrum'].update(scrum)
    return {'typ': 'proj', 'id': t['pid'], 'daten': p}


def aufgabe(t, **neu):
    d = {'title': 'Story', 'us': True, 'sp': None, 'sprint': None, 'ak': []}
    d.update(neu)
    return {'typ': 'task', 'id': t['sid'], 'projekt': t['pid'], 'daten': d}


def neues_team():
    return bauen('PT' + uuid.uuid4().hex[:8], 'TS' + uuid.uuid4().hex[:8])


def test_projektleitung_darf_immer_alles():
    t = neues_team()
    lead, po, dev = t['lead'][0], t['po'][0], t['dev'][0]
    # Projektleitung ist nicht PO – darf trotzdem ordnen, Akzeptanzkriterien pflegen, schätzen, einplanen und abnehmen
    z = {'typ': 'task', 'id': 'ZWEI' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Zweite', 'us': True, 'sprint': None, 'rank': 2}}
    assert sync(po, z)['abgelehnt'] == 0
    assert sync(lead, dict(z, daten=dict(z['daten'], rank=1)))['abgelehnt'] == 0
    assert sync(dev, dict(z, daten=dict(z['daten'], rank=2)))['abgelehnt'] == 1                     # Gegenprobe: Dev darf nicht ordnen
    assert sync(lead, aufgabe(t, ak=[{'t': 'Zeigt Nm', 'ok': False}], sp=5))['abgelehnt'] == 0
    assert sync(lead, aufgabe(t, ak=[{'t': 'Zeigt Nm', 'ok': False}], sp=5, sprint='sp1'))['abgelehnt'] == 0
    assert sync(lead, {'typ': 'st_done', 'id': t['sid'], 'projekt': t['pid'], 'daten': True})['abgelehnt'] == 0
    p = projekt_mit(t, ziel='Prüfstand läuft')
    assert sync(lead, p)['abgelehnt'] == 0
    p['daten']['scrum']['rollen'] = {'po': t['kz']['dev'], 'sm': t['kz']['sm']}
    p['daten']['tiefe'] = 90
    assert sync(lead, p)['abgelehnt'] == 0                                                           # Rollen wechseln: nur Leitung/PO


def test_ohne_tabelle_gilt_lehrbuch():
    t = neues_team()
    assert sync(t['sm'][0], aufgabe(t, sp=3))['abgelehnt'] == 1                                      # SM schätzt nicht
    assert sync(t['dev'][0], aufgabe(t, sp=3))['abgelehnt'] == 0
    assert sync(t['andere'][0], aufgabe(t, sp=3, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 1    # übrige: nichts
    assert sync(t['po'][0], aufgabe(t, sp=3, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 0


def test_eigene_tabelle_wirkt():
    t = neues_team()
    rechte = {'ordnen': ['sm'], 'schaetzen': ['po', 'dev']}
    assert sync(t['lead'][0], projekt_mit(t, rechte=rechte))['abgelehnt'] == 0
    z = {'typ': 'task', 'id': 'ORD' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Zweite', 'us': True, 'sprint': None, 'rank': 2}}
    assert sync(t['dev'][0], z)['abgelehnt'] == 0
    r = sync(t['po'][0], dict(z, daten=dict(z['daten'], rank=1)))                                    # PO darf hier nicht mehr ordnen
    assert r['abgelehnt'] == 1 and 'Scrum Master' in r['gruende'][0]
    assert sync(t['sm'][0], dict(z, daten=dict(z['daten'], rank=1)))['abgelehnt'] == 0                # SM schon
    assert sync(t['po'][0], aufgabe(t, sp=8))['abgelehnt'] == 0                                      # PO darf hier schätzen
    # Aktionen, die in der Tabelle fehlen, gelten wie im Lehrbuch (ak: nur PO)
    assert sync(t['dev'][0], aufgabe(t, sp=8, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 1


def test_tabelle_aendern_nur_mit_recht_rollen():
    t = neues_team()
    assert sync(t['lead'][0], projekt_mit(t, rechte={'ordnen': ['po']}))['abgelehnt'] == 0
    r = sync(t['dev'][0], projekt_mit(t, rechte=LOCKER))
    assert r['abgelehnt'] == 1 and 'Rechte' in r['gruende'][0]
    assert sync(t['sm'][0], projekt_mit(t, rechte=LOCKER))['abgelehnt'] == 1
    assert sync(t['po'][0], projekt_mit(t, rechte={'ordnen': ['po', 'sm'], 'rollen': ['po', 'sm']}))['abgelehnt'] == 0
    assert sync(t['sm'][0], projekt_mit(t, rechte={'ordnen': ['sm']}))['abgelehnt'] == 0            # SM hat jetzt „rollen“


def test_locker_erlaubt_allen_mitgliedern():
    t = neues_team()
    assert sync(t['lead'][0], projekt_mit(t, rechte=LOCKER))['abgelehnt'] == 0
    z = {'typ': 'task', 'id': 'LOK' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Zweite', 'us': True, 'sprint': None, 'rank': 2}}
    assert sync(t['andere'][0], z)['abgelehnt'] == 0
    for k, rang in (('andere', 5), ('sm', 4), ('dev', 3), ('po', 1)):
        assert sync(t[k][0], dict(z, daten=dict(z['daten'], rank=rang)))['abgelehnt'] == 0, k
    assert sync(t['andere'][0], aufgabe(t, ak=[{'t': 'x', 'ok': False}], sp=2, sprint='sp1'))['abgelehnt'] == 0
    assert sync(t['andere'][0], {'typ': 'st_done', 'id': t['sid'], 'projekt': t['pid'], 'daten': True})['abgelehnt'] == 0
    assert sync(t['sm'][0], {'typ': 'task', 'id': 'SUB' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Task', 'usOf': t['sid'], 'owner': 'Team'}})['abgelehnt'] == 0


def test_stories_und_sprint_beenden_nach_tabelle():
    t = neues_team()
    neu_story = {'typ': 'task', 'id': 'NS' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Neu', 'us': True, 'sprint': None}}
    r = sync(t['sm'][0], neu_story)
    assert r['abgelehnt'] == 1 and 'Stories' in r['gruende'][0]
    assert sync(t['dev'][0], neu_story)['abgelehnt'] == 0
    assert sync(t['dev'][0], dict(neu_story, daten={'title': 'Neu umbenannt', 'us': True, 'sprint': None}))['abgelehnt'] == 0
    assert sync(t['sm'][0], dict(neu_story, daten={'title': 'Anders', 'us': True, 'sprint': None}))['abgelehnt'] == 1
    sp = {'id': 'sp1', 'nr': 1, 'start': '2026-12-08', 'end': '2026-12-21', 'status': 'laufend', 'ziel': ''}
    assert sync(t['po'][0], projekt_mit(t, sprints=[sp]))['abgelehnt'] == 0
    ende = dict(sp, status='abgeschlossen')
    r = sync(t['dev'][0], projekt_mit(t, sprints=[ende]))
    assert r['abgelehnt'] == 1 and 'Sprint' in r['gruende'][0]
    assert sync(t['sm'][0], projekt_mit(t, sprints=[ende]))['abgelehnt'] == 0                         # Lehrbuch: PO und SM
    # Sprintziel eines bestehenden Sprints: nur „ziel“
    assert sync(t['dev'][0], projekt_mit(t, sprints=[dict(ende, ziel='Neues Ziel')]))['abgelehnt'] == 1
    assert sync(t['po'][0], projekt_mit(t, sprints=[dict(ende, ziel='Neues Ziel')]))['abgelehnt'] == 0


def test_ungueltige_tabelle_wird_abgelehnt():
    t = neues_team()
    for schlecht in ({'fliegen': ['po']}, {'ordnen': ['chef']}, {'ordnen': 'po'}, ['po']):
        r = sync(t['lead'][0], projekt_mit(t, rechte=schlecht))
        assert r['abgelehnt'] == 1 and 'Rechtetabelle' in r['gruende'][0], schlecht
    assert sync(t['lead'][0], projekt_mit(t, rechte={'ordnen': []}))['abgelehnt'] == 0                # leere Liste ist gültig: nur Projektleitung


def test_ohne_product_owner_keine_einschraenkung():
    t = bauen('PO0' + uuid.uuid4().hex[:6], 'TO0' + uuid.uuid4().hex[:6], tiefe=100, rechte={'ordnen': ['po'], 'schaetzen': ['po']}, mit_po=False)
    assert sync(t['andere'][0], aufgabe(t, sp=5))['abgelehnt'] == 0
    assert sync(t['dev'][0], {'typ': 'st_done', 'id': t['sid'], 'projekt': t['pid'], 'daten': True})['abgelehnt'] == 0


def test_gespeicherte_tabelle_gilt_auch_ohne_hohe_methodentreue():
    t = neues_team()
    assert sync(t['lead'][0], projekt_mit(t, rechte={'schaetzen': ['po']}))['abgelehnt'] == 0
    p = projekt_mit(t)
    p['daten']['tiefe'] = 50
    assert sync(t['lead'][0], p)['abgelehnt'] == 0
    assert sync(t['dev'][0], aufgabe(t, sp=5))['abgelehnt'] == 1                                      # Tabelle gespeichert: gilt trotz 50 %
    assert sync(t['po'][0], aufgabe(t, sp=5))['abgelehnt'] == 0
