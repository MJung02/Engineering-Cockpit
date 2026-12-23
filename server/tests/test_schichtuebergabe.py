"""Schichtübergabe im Kanban-Projekt: Wer darf Übergaben schreiben, ändern, löschen und lesen (server/regeln.py)."""
import pytest

from conftest import neuer_nutzer


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def lesen(c, oid):
    for o in c.get('/api/v1/sync?seit=0').json()['objekte']:
        if o['typ'] == 'li_uebergaben' and o['id'] == oid and not o.get('geloescht'):
            return o['daten']
    return None


def uebergabe(von, text='Presse 2 läuft nur mit halbem Druck.', **mehr):
    d = {'proj': 'PSCH', 'von': von['kuerzel'], 'at': '2026-12-23T14:05:00.000Z', 'seit': '2026-12-23T06:00:00.000Z', 'schicht': 'Früh', 'an': '', 'text': text,
         'erledigt': [{'id': 't1', 'title': 'Ölwechsel'}], 'begonnen': [], 'stoer': [{'id': 't2', 'title': 'Hydraulikdruck', 'anlage': 'PR-02'}], 'offen': [{'id': 't3', 'title': 'Lager', 'note': 'Ersatz in C4'}]}
    d.update(mehr)
    return d


def eintrag(oid, daten):
    return {'typ': 'li_uebergaben', 'id': oid, 'projekt': 'PSCH', 'daten': daten}


@pytest.fixture(scope='module')
def team():
    a, ua = neuer_nutzer('Olga Leitung')
    sync(a, {'typ': 'proj', 'id': 'PSCH', 'daten': {'name': 'Wartung Halle 3', 'pl': ua['kuerzel'], 'model': 'Kanban mit WIP-Limits'}},
         {'typ': 'pmem', 'id': 'PSCH', 'daten': [[ua['kuerzel'], 'Owner']]})
    leute = {'a': (a, ua)}
    for k, rolle, name in (('b', 'Bearbeiter', 'Bert Bearbeiter'), ('c', 'Mitwirkender', 'Mia Mitwirkend'), ('l', 'Leser', 'Lena Leser'), ('g', 'Gast', 'Gero Gast')):
        code = a.post('/api/v1/einladungen', json={'projekt': 'PSCH', 'projektRolle': rolle, 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer(name, einladung=code)
    leute['x'] = neuer_nutzer('Xaver Fremd')
    return leute


def test_schreiben_duerfen_leitung_bearbeiter_mitwirkende(team):
    for k in ('a', 'b', 'c'):
        c, u = team[k]
        assert sync(c, eintrag('U-' + k, uebergabe(u)))['abgelehnt'] == 0, k
    assert lesen(team['a'][0], 'U-b')['text'].startswith('Presse 2')


def test_leser_und_gast_schreiben_nicht(team):
    c, u = team['l']
    r = sync(c, eintrag('U-l', uebergabe(u)))
    assert r['abgelehnt'] == 1 and 'Mitwirkende' in r['gruende'][0]
    assert lesen(team['a'][0], 'U-l') is None
    # Gäste (externe Konten) speichert der Server grundsätzlich nichts; die Übergabe darf auf keinen Fall ankommen
    c, u = team['g']
    sync(c, eintrag('U-g', uebergabe(u)))
    assert lesen(team['a'][0], 'U-g') is None


def test_fremde_ausserhalb_des_projekts_schreiben_nicht(team):
    c, u = team['x']
    assert sync(c, eintrag('U-x', uebergabe(u)))['abgelehnt'] == 1
    assert lesen(team['a'][0], 'U-x') is None


def test_nicht_unter_fremdem_namen(team):
    b, ub = team['b']
    r = sync(b, eintrag('U-fremd', uebergabe(team['c'][1])))
    assert r['abgelehnt'] == 1 and 'eigenen Namen' in r['gruende'][0]
    assert sync(b, eintrag('U-fremd2', {k: v for k, v in uebergabe(ub).items() if k != 'von'}))['abgelehnt'] == 1


def test_lesen_alle_mitglieder_keine_fremden(team):
    assert lesen(team['l'][0], 'U-b') is not None      # Leser sieht die Übergabe
    assert lesen(team['g'][0], 'U-b') is not None
    assert lesen(team['x'][0], 'U-b') is None          # Fremde nicht


def test_aendern_nur_verfasser_und_leitung(team):
    a, b, c = team['a'][0], team['b'][0], team['c'][0]
    ub = team['b'][1]
    r = sync(c, eintrag('U-b', uebergabe(ub, text='gefälscht')))
    assert r['abgelehnt'] == 1 and 'geschrieben hat' in r['gruende'][0]
    assert lesen(a, 'U-b')['text'].startswith('Presse 2')
    assert sync(b, eintrag('U-b', uebergabe(ub, text='Ergänzt: Dichtung bestellt.')))['abgelehnt'] == 0
    assert sync(a, eintrag('U-b', uebergabe(ub, text='Von der Leitung bearbeitet.')))['abgelehnt'] == 0


def test_loeschen_nur_leitung(team):
    a, b = team['a'][0], team['b'][0]
    r = sync(b, {'typ': 'li_uebergaben', 'id': 'U-b', 'projekt': 'PSCH', 'daten': None})
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    assert lesen(a, 'U-b') is not None
    assert sync(a, {'typ': 'li_uebergaben', 'id': 'U-b', 'projekt': 'PSCH', 'daten': None})['abgelehnt'] == 0
    assert lesen(a, 'U-b') is None


def test_ungueltige_uebergabe(team):
    b, ub = team['b']
    assert sync(b, eintrag('U-lang', uebergabe(ub, text='x' * 5001)))['abgelehnt'] == 1
    assert sync(b, eintrag('U-liste', uebergabe(ub, offen='kaputt')))['abgelehnt'] == 1
    assert sync(b, eintrag('U-text', uebergabe(ub, text=7)))['abgelehnt'] == 1
    assert sync(b, eintrag('U-ok', uebergabe(ub, text='x' * 5000)))['abgelehnt'] == 0


def test_verfasser_bleibt_beim_aendern(team):
    """Auch wer die eigene Übergabe ändert, kann den Namen darunter nicht auf eine andere Person umschreiben."""
    c, u = team['b']
    assert sync(c, eintrag('U-vb', uebergabe(u)))['abgelehnt'] == 0
    r = sync(c, eintrag('U-vb', uebergabe(team['c'][1], text='umgeschrieben')))
    assert r['abgelehnt'] == 1 and 'Name' in r['gruende'][0]
    assert lesen(team['a'][0], 'U-vb')['von'] == u['kuerzel']
    assert sync(c, eintrag('U-vb', uebergabe(u, text='Nachtrag: Presse 2 wieder ok.')))['abgelehnt'] == 0
