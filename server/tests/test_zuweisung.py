"""Zuweisung und @-Erwähnung: Person kommt ins Projekt, sieht die Aufgabe, bekommt eine Nachricht (vom Server)."""
import pytest

import firmen
from conftest import neuer_nutzer


def sicht(c):
    return {(o['typ'], o['id']): o['daten'] for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')}


def nachrichten(c, typ):
    return [d for (t, _), d in sicht(c).items() if t == 'msg' and isinstance(d, dict) and d.get('typ') == typ]


def senden(c, *aenderungen):
    return c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)}).json()


@pytest.fixture(scope='module')
def team():
    f = firmen.anlegen('Zuweisung GmbH')
    m, um = neuer_nutzer('Manuel Muster')
    h, uh = neuer_nutzer('Hendrik Hansen')
    x, ux = neuer_nutzer('Fremde Person')
    firmen.zuordnen(um['id'], f['id'], 'admin')
    firmen.zuordnen(uh['id'], f['id'], 'mitglied')
    senden(m, {'typ': 'proj', 'id': 'PZW', 'daten': {'name': 'Was geht ab', 'code': 'WG', 'pl': um['kuerzel']}})
    return dict(m=m, um=um, h=h, uh=uh, x=x, ux=ux)


def test_zuweisung_an_kollegen_ausserhalb_des_projekts(team):
    m, h, uh = team['m'], team['h'], team['uh']
    assert ('task', 'TZW1') not in sicht(h)
    r = senden(m, {'typ': 'task', 'id': 'TZW1', 'projekt': 'PZW', 'daten': {'title': 'essen holen', 'due': '2026-12-04', 'owner': uh['kuerzel']}})
    assert r['abgelehnt'] == 0, r
    assert ('task', 'TZW1') in sicht(h)
    msg = nachrichten(h, 'zuweisung')
    assert len(msg) == 1 and 'essen holen' in msg[0]['titel'] and 'Was geht ab' in msg[0]['text'] and msg[0]['ref'] == {'task': 'TZW1'}
    # erneut speichern ohne Wechsel der zuständigen Person: keine zweite Nachricht
    senden(m, {'typ': 'task', 'id': 'TZW1', 'projekt': 'PZW', 'daten': {'title': 'essen holen (Pizza)', 'due': '2026-12-04', 'owner': uh['kuerzel']}})
    assert len(nachrichten(h, 'zuweisung')) == 1


def test_zuweisung_per_nachname_vorname(team):
    m, h = team['m'], team['h']
    senden(m, {'typ': 'task', 'id': 'TZW2', 'projekt': 'PZW', 'daten': {'title': 'Angebot prüfen', 'owner': 'Hansen, Hendrik'}})
    assert ('task', 'TZW2') in sicht(h) and len(nachrichten(h, 'zuweisung')) == 2


def test_erwaehnung_im_kommentar(team):
    m, h, um, uh = team['m'], team['h'], team['um'], team['uh']
    kommentare = [[um['kuerzel'], '04.12. 10:00', 'Bitte @Hansen, Hendrik kurz drüberschauen']]
    senden(m, {'typ': 'st_comments', 'id': 'TZW1', 'projekt': 'PZW', 'daten': kommentare})
    e = nachrichten(h, 'erwaehnung')
    assert len(e) == 1 and 'essen holen' in e[0]['titel'] and 'drüberschauen' in e[0]['text']
    kommentare = kommentare + [[um['kuerzel'], '04.12. 10:05', 'und @' + uh['kuerzel'] + ' nochmal']]
    senden(m, {'typ': 'st_comments', 'id': 'TZW1', 'projekt': 'PZW', 'daten': kommentare})
    assert len(nachrichten(h, 'erwaehnung')) == 2   # nur der neue Kommentar zählt


def test_fremde_person_bekommt_nichts(team):
    m, x, ux = team['m'], team['x'], team['ux']
    senden(m, {'typ': 'task', 'id': 'TZW3', 'projekt': 'PZW', 'daten': {'title': 'geheim', 'owner': ux['kuerzel']}})
    assert ('task', 'TZW3') not in sicht(x) and not nachrichten(x, 'zuweisung')
