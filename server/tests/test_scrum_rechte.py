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


# ───────── Hybrid: Scrum-Element mit eigener Rechtetabelle (Rahmen Gantt/V-Modell) ─────────
# Das Element (Plan-Knoten mit arbeit 'scrum') hat eigene Rollen (scrum.rollen), eigene Tabelle (scrum.rechte) und eigene Methodentreue (tiefe).
# Hat es keine Tabelle, gilt die des Projekts, sonst Lehrbuch. Die Projektleitung darf überall alles. Elemente mit anderer Arbeitsweise sind frei.

def bauen_hybrid(pid, el_rechte=None, proj_rechte=None, tiefe=100, mit_po=True):
    lead, ul = neuer_nutzer('Hanna Hybrid ' + pid)
    leute = {'lead': (lead, ul)}
    sync(lead, {'typ': 'proj', 'id': pid, 'daten': {'name': 'Hybrid ' + pid, 'pl': ul['kuerzel'], 'tree': []}},
         {'typ': 'pmem', 'id': pid, 'daten': [[ul['kuerzel'], 'Owner']]})
    for k, name in (('po', 'Paula Productowner'), ('dev', 'Dora Developer'), ('sm', 'Sami Scrummaster'), ('andere', 'Anton Anderer')):
        code = lead.post('/api/v1/einladungen', json={'projekt': pid, 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer(name, einladung=code)
    kz = {k: v[1]['kuerzel'] for k, v in leute.items()}
    sc = {'ziel': '', 'len': 14, 'rollen': {'po': kz['po'] if mit_po else '', 'sm': kz['sm']}, 'sprints': []}
    if el_rechte is not None:
        sc['rechte'] = el_rechte
    tree = [{'id': pid + 'E1', 'type': 'phase', 'name': 'Entwicklung', 'start': '2026-12-01', 'end': '2027-02-28', 'arbeit': 'scrum', 'scrum': sc, 'tiefe': tiefe,
             'children': [{'id': pid + 'E1a', 'type': 'phase', 'name': 'Software', 'start': '2026-12-01', 'end': '2027-01-31', 'children': []}]},
            {'id': pid + 'E2', 'type': 'phase', 'name': 'Aufbau', 'start': '2027-03-01', 'end': '2027-04-30', 'arbeit': 'liste', 'children': []}]
    proj = {'name': 'Hybrid ' + pid, 'pl': kz['lead'], 'model': 'Gantt', 'hybrid': {'rahmen': 'wf'}, 'tiefe': 50, 'members': [kz['po'], kz['dev'], kz['sm']], 'tree': tree}
    if proj_rechte is not None:
        proj['scrum'] = {'rechte': proj_rechte}
    r = sync(lead, {'typ': 'proj', 'id': pid, 'daten': proj},
             {'typ': 'task', 'id': 'S1' + pid, 'projekt': pid, 'daten': {'title': 'Story', 'us': True, 'ms': pid + 'E1', 'sp': None, 'sprint': None, 'ak': []}},
             {'typ': 'task', 'id': 'S2' + pid, 'projekt': pid, 'daten': {'title': 'Story im Unterelement', 'us': True, 'ms': pid + 'E1a', 'sp': None, 'sprint': None, 'ak': []}},
             {'typ': 'task', 'id': 'L1' + pid, 'projekt': pid, 'daten': {'title': 'Aufgabe in der Liste', 'ms': pid + 'E2', 'sp': None, 'ak': []}})
    assert r['abgelehnt'] == 0, r
    leute['kz'], leute['pid'] = kz, pid
    return leute


def neues_hybrid(**kw):
    return bauen_hybrid('PH' + uuid.uuid4().hex[:8], **kw)


def hy_task(t, nr, **neu):
    """Story/Aufgabe des Hybrid-Projekts im gespeicherten Stand plus Änderung."""
    oid = nr + t['pid']
    d = copy.deepcopy(lesen(t['lead'][0], 'task', oid))
    d.update(neu)
    return {'typ': 'task', 'id': oid, 'projekt': t['pid'], 'daten': d}


def hy_proj(t, aendern):
    p = copy.deepcopy(lesen(t['lead'][0], 'proj', t['pid']))
    aendern(p['tree'][0], p)
    return {'typ': 'proj', 'id': t['pid'], 'daten': p}


def test_hybrid_element_lehrbuch_gilt_fuer_story_und_unterelement():
    t = neues_hybrid()
    for nr in ('S1', 'S2'):                                                                         # Element selbst und Unterelement (erbt)
        r = sync(t['sm'][0], hy_task(t, nr, sp=5))
        assert r['abgelehnt'] == 1 and 'Entwicklungsteam' in r['gruende'][0], nr                    # SM schätzt nicht
        assert sync(t['dev'][0], hy_task(t, nr, sp=5))['abgelehnt'] == 0
        r = sync(t['dev'][0], hy_task(t, nr, ak=[{'t': 'x', 'ok': False}]))
        assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
        assert sync(t['po'][0], hy_task(t, nr, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 0
        assert sync(t['andere'][0], hy_task(t, nr, sp=8))['abgelehnt'] == 1                         # übrige Mitglieder: nichts
        assert sync(t['lead'][0], hy_task(t, nr, sp=13, sprint='sp1'))['abgelehnt'] == 0             # Projektleitung darf immer alles
    assert sync(t['dev'][0], hy_task(t, 'S1', sprint='sp1'))['abgelehnt'] == 0                       # Planning: PO und Team


def test_hybrid_abnahme_und_tasks_im_element():
    t = neues_hybrid()
    done = {'typ': 'st_done', 'id': 'S1' + t['pid'], 'projekt': t['pid'], 'daten': True}
    assert sync(t['lead'][0], hy_task(t, 'S1', sprint='sp1'))['abgelehnt'] == 0
    r = sync(t['dev'][0], done)
    assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
    assert sync(t['po'][0], done)['abgelehnt'] == 0
    sub = {'typ': 'task', 'id': 'SUB' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'SPS anbinden', 'usOf': 'S1' + t['pid'], 'owner': 'Team', 'ms': t['pid'] + 'E1'}}
    assert sync(t['sm'][0], sub)['abgelehnt'] == 1                                                   # Tasks: Entwicklungsteam
    assert sync(t['dev'][0], sub)['abgelehnt'] == 0
    ohne_ms = {'typ': 'task', 'id': 'SUB2' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'Test', 'usOf': 'S2' + t['pid'], 'owner': 'Team'}}
    assert sync(t['sm'][0], ohne_ms)['abgelehnt'] == 1                                               # Zugehörigkeit über die Story


def test_hybrid_andere_arbeitsweise_bleibt_frei():
    t = neues_hybrid()
    # Aufgabe im Listen-Element: keine Scrum-Rollen (SM darf schätzen und Kriterien pflegen)
    assert sync(t['sm'][0], hy_task(t, 'L1', sp=3, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 0
    assert sync(t['andere'][0], hy_task(t, 'L1', sp=5))['abgelehnt'] == 0


def test_hybrid_eigene_tabelle_des_elements_und_rueckfall_auf_das_projekt():
    t = neues_hybrid(proj_rechte={'schaetzen': ['po']})                                              # Element ohne Tabelle: die des Projekts
    r = sync(t['dev'][0], hy_task(t, 'S1', sp=5))
    assert r['abgelehnt'] == 1 and 'Product Owner' in r['gruende'][0]
    assert sync(t['po'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 0
    t = neues_hybrid(el_rechte={'schaetzen': ['sm']}, proj_rechte={'schaetzen': ['po']})            # eigene Tabelle schlägt die des Projekts
    assert sync(t['po'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 1
    assert sync(t['sm'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 0
    assert sync(t['dev'][0], hy_task(t, 'S1', sp=5, ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 1  # Aktion fehlt in der Tabelle: Lehrbuch (ak: PO)
    t = neues_hybrid(el_rechte=LOCKER)
    assert sync(t['andere'][0], hy_task(t, 'S1', sp=2, ak=[{'t': 'x', 'ok': False}], sprint='sp1'))['abgelehnt'] == 0


def test_hybrid_ohne_product_owner_oder_ohne_lehrbuchstufe_keine_einschraenkung():
    t = neues_hybrid(mit_po=False)
    assert sync(t['andere'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 0
    t = neues_hybrid(tiefe=50)                                                                       # Methodentreue 50 %, keine gespeicherte Tabelle
    assert sync(t['sm'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 0
    t = neues_hybrid(tiefe=50, el_rechte={'schaetzen': ['po']})                                      # gespeicherte Tabelle gilt auch bei 50 %
    assert sync(t['dev'][0], hy_task(t, 'S1', sp=5))['abgelehnt'] == 1


def test_hybrid_rollen_ziel_sprints_und_tabelle_am_element():
    t = neues_hybrid()
    r = sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum']['rollen'].update(po=t['kz']['dev'])))
    assert r['abgelehnt'] == 1 and 'Rollen' in r['gruende'][0]                                       # sich nicht selbst zum PO machen
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el.update(tiefe=60)))['abgelehnt'] == 1         # Methodentreue des Elements
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum'].update(rechte=LOCKER)))['abgelehnt'] == 1
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum'].update(ziel='Prüfstand läuft')))['abgelehnt'] == 1
    sp = {'id': 'sp1', 'nr': 1, 'start': '2026-12-08', 'end': '2026-12-21', 'status': 'laufend', 'ziel': ''}
    r = sync(t['sm'][0], hy_proj(t, lambda el, p: el['scrum'].update(sprints=[sp])))                 # Sprint Planning: PO und Team
    assert r['abgelehnt'] == 1 and 'Sprint Planning' in r['gruende'][0]
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum'].update(sprints=[sp])))['abgelehnt'] == 0
    ende = dict(sp, status='abgeschlossen')
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum'].update(sprints=[ende])))['abgelehnt'] == 1
    assert sync(t['sm'][0], hy_proj(t, lambda el, p: el['scrum'].update(sprints=[ende])))['abgelehnt'] == 0   # Lehrbuch: PO und SM
    assert sync(t['dev'][0], hy_proj(t, lambda el, p: el['scrum'].update(sprints=[dict(ende, ziel='Neu')])))['abgelehnt'] == 1
    # PO und Projektleitung dürfen
    assert sync(t['po'][0], hy_proj(t, lambda el, p: el['scrum'].update(ziel='Prüfstand läuft')))['abgelehnt'] == 0
    assert sync(t['po'][0], hy_proj(t, lambda el, p: el['scrum'].update(rechte={'ordnen': ['po', 'sm']})))['abgelehnt'] == 0
    assert sync(t['lead'][0], hy_proj(t, lambda el, p: (el.update(tiefe=90), el['scrum']['rollen'].update(po=t['kz']['dev']))))['abgelehnt'] == 0
    # andere Änderungen am Plan (Name, Termine) bleiben für Bearbeiter erlaubt
    assert sync(t['andere'][0], hy_proj(t, lambda el, p: el.update(name='Entwicklung 2')))['abgelehnt'] == 0


def test_hybrid_ungueltige_tabelle_am_element_wird_abgelehnt():
    t = neues_hybrid()
    for schlecht in ({'fliegen': ['po']}, {'ordnen': ['chef']}, {'ordnen': 'po'}, ['po']):
        r = sync(t['lead'][0], hy_proj(t, lambda el, p: el['scrum'].update(rechte=schlecht)))
        assert r['abgelehnt'] == 1 and 'Rechtetabelle' in r['gruende'][0], schlecht
    assert sync(t['lead'][0], hy_proj(t, lambda el, p: el['scrum'].update(rechte={'ordnen': []})))['abgelehnt'] == 0


def test_hybrid_selbst_zum_po_machen_im_gleichen_speichern_gewinnt_nichts():
    t = neues_hybrid()
    p = hy_proj(t, lambda el, p: el['scrum']['rollen'].update(po=t['kz']['andere']))
    assert sync(t['andere'][0], p)['abgelehnt'] == 1
    assert sync(t['andere'][0], hy_task(t, 'S1', ak=[{'t': 'x', 'ok': False}]))['abgelehnt'] == 1


# ───────── Hybrid: Herausschieben aus dem Scrum-Teil braucht dieselben Rechte wie eine Änderung im Scrum-Teil ─────────

def test_hybrid_story_herausschieben_nur_mit_story_recht():
    for ziel in ('E2', None):                                                                        # in ein Listen-Element oder ganz ohne Element
        for nr in ('S1', 'S2'):                                                                      # Element selbst und Unterelement (erbt)
            def raus(t):
                return hy_task(t, nr, ms=(t['pid'] + ziel) if ziel else None)
            t = neues_hybrid()
            for wer in ('sm', 'andere'):                                                             # Lehrbuch: Stories dürfen PO und Entwicklungsteam
                r = sync(t[wer][0], raus(t))
                assert r['abgelehnt'] == 1 and 'herausschieben' in r['gruende'][0] and 'Product Owner' in r['gruende'][0], (wer, ziel, nr)
                assert lesen(t['lead'][0], 'task', nr + t['pid'])['ms'] == t['pid'] + ('E1' if nr == 'S1' else 'E1a')
            for wer in ('po', 'dev', 'lead'):                                                        # PO, Team und Projektleitung dürfen
                t = neues_hybrid()
                assert sync(t[wer][0], raus(t))['abgelehnt'] == 0, (wer, ziel, nr)


def test_hybrid_innerhalb_des_scrum_teils_umhaengen_ist_kein_herausschieben():
    t = neues_hybrid()
    assert sync(t['andere'][0], hy_task(t, 'S1', ms=t['pid'] + 'E1a'))['abgelehnt'] == 0               # Unterelement desselben Scrum-Elements
    assert sync(t['andere'][0], hy_task(t, 'L1', ms=t['pid'] + 'E1'))['abgelehnt'] == 0               # Hineinschieben: bleibt frei wie bisher
    t = neues_hybrid()
    assert sync(t['andere'][0], hy_task(t, 'L1', ms=None))['abgelehnt'] == 0                          # Aufgabe im Listen-Element: keine Scrum-Rolle nötig


def test_hybrid_task_einer_story_herausloesen_nur_entwicklungsteam():
    t = neues_hybrid()
    sub = {'typ': 'task', 'id': 'SUB' + t['pid'], 'projekt': t['pid'], 'daten': {'title': 'SPS anbinden', 'usOf': 'S1' + t['pid'], 'owner': 'Team', 'ms': t['pid'] + 'E1'}}
    assert sync(t['dev'][0], sub)['abgelehnt'] == 0

    def raus(**neu):
        d = copy.deepcopy(sub)
        d['daten'].update(neu)
        return d
    for aend in ({'ms': t['pid'] + 'E2', 'usOf': None}, {'usOf': 'L1' + t['pid'], 'ms': t['pid'] + 'E2'}):   # Zuordnung zur Story lösen / zu einer Story außerhalb
        for wer in ('po', 'sm', 'andere'):
            r = sync(t[wer][0], raus(**aend))
            assert r['abgelehnt'] == 1 and 'Entwicklungsteam' in r['gruende'][0], (wer, aend)
    assert sync(t['dev'][0], raus(ms=t['pid'] + 'E2', usOf=None))['abgelehnt'] == 0
    t = neues_hybrid()
    sub['daten']['ms'] = t['pid'] + 'E1'
    sub['daten']['usOf'] = 'S1' + t['pid']
    sub['id'] = 'SUB' + t['pid']
    sub['projekt'] = t['pid']
    assert sync(t['lead'][0], sub)['abgelehnt'] == 0
    assert sync(t['lead'][0], raus(ms=t['pid'] + 'E2', usOf=None))['abgelehnt'] == 0                  # Projektleitung darf immer


def test_hybrid_ohne_scrum_rechte_ist_herausschieben_frei():
    t = neues_hybrid(el_rechte=LOCKER)                                                               # Tabelle erlaubt allen
    assert sync(t['andere'][0], hy_task(t, 'S1', ms=t['pid'] + 'E2'))['abgelehnt'] == 0
    t = neues_hybrid(mit_po=False)                                                                   # ohne Product Owner keine Einschränkung
    assert sync(t['andere'][0], hy_task(t, 'S1', ms=t['pid'] + 'E2'))['abgelehnt'] == 0


def test_hybrid_element_im_plan_herausschieben_oder_loeschen():
    def unter_liste(el, p):                                                                          # Unterelement unter das Listen-Element ziehen
        p['tree'][1]['children'].append(el['children'].pop())

    def loeschen_unter(el, p):                                                                       # Unterelement des Scrum-Elements löschen
        el['children'].clear()

    def scrum_loeschen(el, p):                                                                       # das Scrum-Element selbst entfernen
        p['tree'].pop(0)
    t = neues_hybrid()
    for aendern, erlaubt, verboten in ((unter_liste, ('po', 'dev', 'lead'), ('sm', 'andere')),
                                       (loeschen_unter, ('po', 'dev', 'lead'), ('sm', 'andere')),
                                       (scrum_loeschen, ('po', 'lead'), ('dev', 'sm', 'andere'))):  # Element selbst: Recht „rollen“ (nur PO)
        for wer in verboten:
            r = sync(t[wer][0], hy_proj(t, aendern))
            assert r['abgelehnt'] == 1 and 'herausschieben' in r['gruende'][0], (aendern.__name__, wer, r)
        for wer in erlaubt:
            t = neues_hybrid()
            assert sync(t[wer][0], hy_proj(t, aendern))['abgelehnt'] == 0, (aendern.__name__, wer)
        t = neues_hybrid()


def test_hybrid_aufgabe_aus_der_elementliste_nehmen():
    t = neues_hybrid()
    sync(t['lead'][0], hy_proj(t, lambda el, p: el.update(tasks=['L1' + t['pid']])))                   # Aufgabe steht in der Aufgabenliste des Scrum-Elements
    def raus(el, p):
        el['tasks'] = []
    for wer in ('sm', 'andere'):
        r = sync(t[wer][0], hy_proj(t, raus))
        assert r['abgelehnt'] == 1 and 'herausschieben' in r['gruende'][0], wer
    assert sync(t['po'][0], hy_proj(t, raus))['abgelehnt'] == 0
