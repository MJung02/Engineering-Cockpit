"""Datentrennung auf der Plattform: zwei Firmen und eine Privatperson, die gemeinsam in einem Projekt arbeiten."""
import pytest
from conftest import neuer_nutzer
import firmen


def sicht(c):
    r = c.get('/api/v1/sync?seit=0')
    assert r.status_code == 200, r.text
    return {(o['typ'], o['id']): o for o in r.json()['objekte'] if not o.get('geloescht')}


@pytest.fixture(scope='module')
def welt(admin):
    a, _ = admin
    fa = a.post('/api/v1/admin/firmen', json={'name': 'Alpha GmbH'}).json()
    fb = a.post('/api/v1/admin/firmen', json={'name': 'Beta AG'}).json()
    a1, ua1 = neuer_nutzer('Alf Alpha'); a2, ua2 = neuer_nutzer('Ada Alpha')
    b1, ub1 = neuer_nutzer('Ben Beta'); p1, up1 = neuer_nutzer('Pia Privat')
    firmen.zuordnen(ua1['id'], fa['id'], 'admin'); firmen.zuordnen(ua2['id'], fa['id'], 'mitglied'); firmen.zuordnen(ub1['id'], fb['id'], 'admin')
    # gemeinsames Projekt von Alpha, mit Beta und der Privatperson
    a1.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': 'PGEM', 'daten': {'name': 'Gemeinsam'}},
                                                   {'typ': 'task', 'id': 'TGEM', 'projekt': 'PGEM', 'daten': {'title': 'gemeinsame Aufgabe'}}]})
    for c in (b1, p1):
        code = a1.post('/api/v1/einladungen', json={'projekt': 'PGEM', 'tage': 7, 'max': 1}).json()['code']
        assert c.post('/api/v1/einladungen/%s/annehmen' % code).status_code == 200
    return dict(a1=a1, a2=a2, b1=b1, p1=p1, ua1=ua1, ua2=ua2, ub1=ub1)


def test_gemeinsames_projekt_sehen_alle(welt):
    for k in ('a1', 'b1', 'p1'):
        assert ('task', 'TGEM') in sicht(welt[k]), k
    assert ('task', 'TGEM') not in sicht(welt['a2'])  # Kollegin, aber nicht im Projekt


def test_gleiche_kennung_in_zwei_firmen_ueberschreibt_nicht(welt):
    welt['a1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_teamsBy', 'id': 'Konstruktion', 'daten': {'von': 'Alpha'}}]})
    r = welt['b1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_teamsBy', 'id': 'Konstruktion', 'daten': {'von': 'Beta'}}]}).json()
    assert r['abgelehnt'] == 0
    assert sicht(welt['a1'])[('st_teamsBy', 'Konstruktion')]['daten'] == {'von': 'Alpha'}
    assert sicht(welt['a2'])[('st_teamsBy', 'Konstruktion')]['daten'] == {'von': 'Alpha'}  # Kollegin sieht Firmendaten
    assert sicht(welt['b1'])[('st_teamsBy', 'Konstruktion')]['daten'] == {'von': 'Beta'}
    assert ('st_teamsBy', 'Konstruktion') not in sicht(welt['p1'])


def test_firmenwissen_nicht_beim_projektpartner(welt):
    welt['a1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'wissen', 'id': 'W-ALPHA-1', 'daten': {'titel': 'Interne Kalkulation'}}]})
    assert ('wissen', 'W-ALPHA-1') in sicht(welt['a2'])
    assert ('wissen', 'W-ALPHA-1') not in sicht(welt['b1'])
    assert ('wissen', 'W-ALPHA-1') not in sicht(welt['p1'])


def test_privatperson_bleibt_privat(welt):
    welt['p1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'wissen', 'id': 'W-PIA', 'daten': {'titel': 'Meine Notiz'}}]})
    assert ('wissen', 'W-PIA') in sicht(welt['p1'])
    for k in ('a1', 'a2', 'b1'):
        assert ('wissen', 'W-PIA') not in sicht(welt[k]), k


def test_loeschen_trifft_nur_eigenen_bereich(welt):
    welt['a1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_rulesBy', 'id': 'R1', 'daten': {'v': 'A'}}]})
    welt['b1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_rulesBy', 'id': 'R1', 'daten': {'v': 'B'}}]})
    welt['b1'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_rulesBy', 'id': 'R1', 'daten': None}]})
    assert sicht(welt['a1'])[('st_rulesBy', 'R1')]['daten'] == {'v': 'A'}
    assert ('st_rulesBy', 'R1') not in sicht(welt['b1'])


def test_projektdaten_ohne_mitgliedschaft_abgelehnt(welt):
    r = welt['a2'].post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TGEM', 'projekt': 'PGEM', 'daten': {'title': 'übernommen'}}]}).json()
    assert r['abgelehnt'] == 1
    assert sicht(welt['a1'])[('task', 'TGEM')]['daten']['title'] == 'gemeinsame Aufgabe'


def test_dateien_ohne_projekt_nur_im_bereich(welt):
    r = welt['a1'].post('/api/v1/dateien', files={'datei': ('intern.txt', b'nur Alpha', 'text/plain')})
    fid = r.json()['id']
    assert welt['a2'].get('/api/v1/dateien/' + fid).status_code == 200
    assert welt['b1'].get('/api/v1/dateien/' + fid).status_code == 404
    assert welt['p1'].get('/api/v1/dateien/' + fid).status_code == 404
    r = welt['a1'].post('/api/v1/dateien?projekt=PGEM', files={'datei': ('plan.txt', b'gemeinsam', 'text/plain')})
    assert welt['b1'].get('/api/v1/dateien/' + r.json()['id']).status_code == 200
    assert welt['a2'].post('/api/v1/dateien?projekt=PGEM', files={'datei': ('x.txt', b'x', 'text/plain')}).status_code == 403


def test_rest_schnittstelle_respektiert_bereich(welt):
    tok = welt['b1'].post('/api/v1/schluessel', json={'name': 'T', 'rechte': 'lesen'}).json()['schluessel']
    from fastapi.testclient import TestClient
    import main
    r = TestClient(main.app).get('/api/v1/ext/aufgaben', headers={'Authorization': 'Bearer ' + tok})
    assert r.status_code == 200 and {t['id'] for t in r.json()} >= {'TGEM'}


def test_firmenschluessel_nur_fuer_firmen_admins_und_ohne_private(welt):
    """Firmen-Admin: Schlüssel „firma“ liest alles der Firma, aber nie Privates anderer und keine fremden Nachrichten.
    Mitglieder und Privatpersonen bekommen keinen; andere Firmen sehen nichts davon."""
    from fastapi.testclient import TestClient
    import main
    import schnittstelle as sst
    a1, a2, b1, p1, u2 = welt['a1'], welt['a2'], welt['b1'], welt['p1'], welt['ua2']
    assert a2.post('/api/v1/schluessel', json={'name': 'Versuch', 'rechte': 'firma'}).status_code == 403   # Mitglied
    assert p1.post('/api/v1/schluessel', json={'name': 'Versuch', 'rechte': 'firma'}).status_code == 403   # Privatperson
    r = a2.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'task', 'id': 'TFA-OFFEN', 'an': u2['id'], 'daten': {'title': 'Angebot prüfen', 'owner': u2['kuerzel']}},
        {'typ': 'task', 'id': 'TFA-PRIV', 'privat': True, 'daten': {'title': 'Arzttermin', 'owner': u2['kuerzel']}},
        {'typ': 'msg', 'id': 'MFA-1', 'an': u2['id'], 'daten': {'titel': 'Nur für Ada', 'an': u2['kuerzel']}}]})
    assert r.status_code == 200 and r.json()['abgelehnt'] == 0, r.text
    c = TestClient(main.app)
    def titel(key):
        r = c.get('/api/v1/ext/aufgaben?nur_offen=false&limit=500', headers={'Authorization': 'Bearer ' + key})
        assert r.status_code == 200, r.text
        return [t['titel'] for t in r.json()]
    fk = a1.post('/api/v1/schluessel', json={'name': 'Firmenauswertung', 'rechte': 'firma'})
    assert fk.status_code == 200, fk.text
    fk = fk.json()['schluessel']
    t = titel(fk)
    assert 'Angebot prüfen' in t and 'gemeinsame Aufgabe' in t and 'Arzttermin' not in t
    user, _ = sst.nutzer_zum_schluessel('Bearer ' + fk)
    assert user.get('_firma') and not [x for x in sst._sichtbare(user, ['msg']) if x['id'] == 'MFA-1']
    assert c.post('/api/v1/ext/aufgaben', headers={'Authorization': 'Bearer ' + fk}, json={'titel': 'x'}).status_code == 403   # nur lesen
    # normaler Schlüssel des Admins: Aufgabe von Ada ohne Projekt nicht sichtbar
    assert 'Angebot prüfen' not in titel(a1.post('/api/v1/schluessel', json={'name': 'Eigen', 'rechte': 'lesen'}).json()['schluessel'])
    # Admin der anderen Firma: nichts von Alpha außerhalb des gemeinsamen Projekts
    tb = titel(b1.post('/api/v1/schluessel', json={'name': 'Beta', 'rechte': 'firma'}).json()['schluessel'])
    assert 'Angebot prüfen' not in tb and 'Arzttermin' not in tb and 'gemeinsame Aufgabe' in tb
