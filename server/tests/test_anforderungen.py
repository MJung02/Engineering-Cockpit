"""Anforderungen und Testfälle mit Nachverfolgbarkeit: Rechte, eindeutige Kennung, Längenlimits (server/anforderungen.py, server/regeln.py)."""
import pytest

from conftest import neuer_nutzer

PK = 'PANF'


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def alle(c, typ):
    return {o['id']: o['daten'] for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if o['typ'] == typ and not o.get('geloescht') and o.get('daten', {}).get('proj') == PK}


def zaehler(c):
    for o in c.get('/api/v1/sync?seit=0').json()['objekte']:
        if o['typ'] == 'st_anfNr' and o['id'] == PK and not o.get('geloescht'):
            return o['daten']
    return None


def anf(von, nr_, titel='Die Station muss 12 Teile pro Minute schaffen', k=None, **mehr):
    nr = nr_
    d = {'k': k or 'qa%05d' % nr, 'proj': PK, 'id': 'REQ-%03d' % nr, 'nr': nr, 'titel': titel, 'text': 'Taktzeit 5 s', 'art': 'funktional', 'prio': 'muss', 'quelle': 'Lastenheft 3.1',
         'status': 'entwurf', 'ebene': '', 'eltern': '', 'aufgaben': [], 'von': von['kuerzel'], 'at': '2026-12-23T10:00:00.000Z', 'hist': []}
    d.update(mehr)
    return d


def tf(von, nr_, titel='Dauerlauf 30 Minuten', k=None, **mehr):
    nr = nr_
    d = {'k': k or 'qt%05d' % nr, 'proj': PK, 'id': 'TF-%03d' % nr, 'nr': nr, 'titel': titel, 'schritte': 'Anlage starten', 'erwartet': '12 Teile/min', 'ebene': '', 'anf': [],
         'ergebnis': 'offen', 'datum': '', 'notiz': '', 'von': von['kuerzel'], 'at': '2026-12-23T10:00:00.000Z', 'hist': []}
    d.update(mehr)
    return d


def li(typ, oid, daten):
    return {'typ': typ, 'id': oid, 'projekt': PK, 'daten': daten}


@pytest.fixture(scope='module')
def team():
    a, ua = neuer_nutzer('Anita Leitung')
    sync(a, {'typ': 'proj', 'id': PK, 'daten': {'name': 'Prüfstand Anforderungen', 'pl': ua['kuerzel'], 'model': 'V-Modell'}},
         {'typ': 'pmem', 'id': PK, 'daten': [[ua['kuerzel'], 'Owner']]})
    leute = {'a': (a, ua)}
    for k, rolle, name in (('b', 'Bearbeiter', 'Bruno Bearbeiter'), ('c', 'Mitwirkender', 'Carla Mitwirkend'), ('l', 'Leser', 'Lena Leser'), ('g', 'Gast', 'Gero Gast')):
        code = a.post('/api/v1/einladungen', json={'projekt': PK, 'projektRolle': rolle, 'tage': 7, 'max': 1}).json()['code']
        leute[k] = neuer_nutzer(name, einladung=code)
    leute['x'] = neuer_nutzer('Xenia Fremd')
    return leute


def test_schreiben_duerfen_leitung_bearbeiter_mitwirkende(team):
    for i, k in enumerate(('a', 'b', 'c'), start=1):
        c, u = team[k]
        assert sync(c, li('li_anf', 'A-' + k, anf(u, i)))['abgelehnt'] == 0, k
        assert sync(c, li('li_tf', 'T-' + k, tf(u, i)))['abgelehnt'] == 0, k
    assert set(alle(team['a'][0], 'li_anf')) == {'A-a', 'A-b', 'A-c'}


def test_leser_und_gast_schreiben_nicht(team):
    c, u = team['l']
    r = sync(c, li('li_anf', 'A-l', anf(u, 9)))
    assert r['abgelehnt'] == 1 and 'Mitwirkende' in r['gruende'][0]
    assert sync(c, li('li_tf', 'T-l', tf(u, 9)))['abgelehnt'] == 1
    assert 'A-l' not in alle(team['a'][0], 'li_anf')
    g, ug = team['g']
    sync(g, li('li_anf', 'A-g', anf(ug, 9)))
    assert 'A-g' not in alle(team['a'][0], 'li_anf')
    # ändern geht für sie ebenfalls nicht
    r = sync(c, li('li_anf', 'A-a', anf(team['a'][1], 1, titel='gefälscht')))
    assert r['abgelehnt'] == 1
    assert alle(team['a'][0], 'li_anf')['A-a']['titel'] != 'gefälscht'


def test_lesen_alle_mitglieder_keine_fremden(team):
    assert 'A-a' in alle(team['l'][0], 'li_anf')
    assert 'A-a' in alle(team['c'][0], 'li_tf') or 'T-a' in alle(team['c'][0], 'li_tf')
    assert alle(team['x'][0], 'li_anf') == {}
    c, u = team['x']
    assert sync(c, li('li_anf', 'A-x', anf(u, 9)))['abgelehnt'] == 1


def test_kennung_je_projekt_eindeutig_bei_gleichzeitigem_anlegen(team):
    """Zwei Personen legen gleichzeitig „REQ-005“ an: beide Einträge bleiben, die Nummern unterscheiden sich."""
    b, ub = team['b']
    c, uc = team['c']
    sync(b, li('li_anf', 'A-g1', anf(ub, 5, titel='Von Bruno', k='kbruno1')))
    sync(c, li('li_anf', 'A-g2', anf(uc, 5, titel='Von Carla', k='kcarla1')))
    liste = alle(team['a'][0], 'li_anf')
    assert liste['A-g1']['titel'] == 'Von Bruno' and liste['A-g2']['titel'] == 'Von Carla'
    nrs = [d['nr'] for d in liste.values()]
    assert len(nrs) == len(set(nrs)), nrs
    assert liste['A-g1']['id'] == 'REQ-005' and liste['A-g2']['id'] != 'REQ-005'
    assert liste['A-g2']['id'] == 'REQ-%03d' % liste['A-g2']['nr']
    ids = [d['id'] for d in liste.values()]
    assert len(ids) == len(set(ids))


def test_nummer_wird_nach_dem_loeschen_nicht_neu_vergeben(team):
    a, ua = team['a']
    b, ub = team['b']
    hoechste = max(d['nr'] for d in alle(a, 'li_anf').values())
    sync(b, li('li_anf', 'A-del', anf(ub, hoechste + 1, k='kdel0001')))
    assert alle(a, 'li_anf')['A-del']['nr'] == hoechste + 1
    assert sync(a, li('li_anf', 'A-del', None))['abgelehnt'] == 0
    assert 'A-del' not in alle(a, 'li_anf')
    # derselbe Wunsch noch einmal: die Nummer ist vergeben gewesen
    sync(b, li('li_anf', 'A-neu', anf(ub, hoechste + 1, k='kneu0001')))
    assert alle(a, 'li_anf')['A-neu']['nr'] == hoechste + 2
    assert zaehler(a)['anf'] == hoechste + 2


def test_server_vergibt_nummer_auch_ohne_wunsch_im_zaehler(team):
    """Testfälle zählen getrennt von Anforderungen."""
    b, ub = team['b']
    sync(b, li('li_tf', 'T-n1', tf(ub, 1, titel='gleiche Nummer', k='ktn00001')))
    d = alle(team['a'][0], 'li_tf')['T-n1']
    assert d['id'].startswith('TF-') and d['nr'] != 1
    assert zaehler(team['a'][0])['tf'] >= d['nr']


def test_aendern_behaelt_kennung_verfasser_und_schluessel(team):
    a, ua = team['a']
    c, uc = team['c']
    alt = alle(a, 'li_anf')['A-c']
    neu = dict(alt, titel='Mitwirkende ändert den Titel', status='abgestimmt')
    assert sync(c, li('li_anf', 'A-c', neu))['abgelehnt'] == 0
    assert alle(a, 'li_anf')['A-c']['id'] == alt['id']
    # Leitung darf jede bearbeiten, Verfasser und Schlüssel bleiben aber
    assert sync(a, li('li_anf', 'A-c', dict(neu, status='umgesetzt')))['abgelehnt'] == 0
    r = sync(a, li('li_anf', 'A-c', dict(neu, von=ua['kuerzel'])))
    assert r['abgelehnt'] == 1 and 'bleiben' in r['gruende'][0]
    assert sync(a, li('li_anf', 'A-c', dict(neu, k='kanderer1')))['abgelehnt'] == 1
    assert sync(a, li('li_anf', 'A-c', dict(neu, proj='ANDERES')))['abgelehnt'] == 1


def test_nicht_unter_fremdem_namen(team):
    b, ub = team['b']
    r = sync(b, li('li_anf', 'A-fremd', anf(team['c'][1], 20)))
    assert r['abgelehnt'] == 1 and 'eigenen Namen' in r['gruende'][0]


def test_loeschen_leitung_und_bearbeiter_nicht_mitwirkende(team):
    a, b, c = team['a'][0], team['b'][0], team['c'][0]
    r = sync(c, li('li_tf', 'T-c', None))
    assert r['abgelehnt'] == 1 and 'Projektleitung und Bearbeiter' in r['gruende'][0]
    assert 'T-c' in alle(a, 'li_tf')
    assert sync(b, li('li_tf', 'T-c', None))['abgelehnt'] == 0
    assert sync(a, li('li_tf', 'T-b', None))['abgelehnt'] == 0
    l = team['l'][0]
    assert sync(l, li('li_tf', 'T-a', None))['abgelehnt'] == 1
    assert 'T-a' in alle(a, 'li_tf')


def test_laengenlimits_und_ungueltige_werte(team):
    b, ub = team['b']
    for feld, wert in (('titel', 'x' * 201), ('text', 'x' * 5001), ('quelle', 'x' * 201), ('art', 'sonstig'), ('prio', 'egal'), ('status', 'fertig'), ('aufgaben', 'kaputt'),
                       ('aufgaben', ['t'] * 201), ('titel', ''), ('titel', 7), ('hist', 'x'), ('nr', '3')):
        n = 50 + len(feld)
        r = sync(b, li('li_anf', 'A-bad', anf(ub, n, **{feld: wert})))
        assert r['abgelehnt'] == 1, (feld, wert if not isinstance(wert, str) else wert[:10])
    ok = anf(ub, 60, titel='x' * 200, text='x' * 5000, quelle='x' * 200, k='kgrenze01')
    assert sync(b, li('li_anf', 'A-grenze', ok))['abgelehnt'] == 0
    for feld, wert in (('schritte', 'x' * 5001), ('erwartet', 'x' * 5001), ('notiz', 'x' * 2001), ('ergebnis', 'ok'), ('anf', ['q'] * 501), ('datum', '2026-12-23T10:00:00')):
        r = sync(b, li('li_tf', 'T-bad', tf(ub, 70, **{feld: wert})))
        assert r['abgelehnt'] == 1, feld
    # Kennung muss zur Nummer passen
    assert sync(b, li('li_anf', 'A-id', anf(ub, 61, id='REQ-999')))['abgelehnt'] == 1
    assert sync(b, li('li_tf', 'T-id', tf(ub, 62, id='REQ-062')))['abgelehnt'] == 1


def test_projektleitung_darf_immer_alles_auch_ohne_rolle_in_der_liste(team):
    a, ua = team['a']
    assert sync(a, li('li_anf', 'A-pl', anf(ua, 80, k='kpl00001')))['abgelehnt'] == 0
    assert sync(a, li('li_anf', 'A-pl', None))['abgelehnt'] == 0


def test_zaehler_schreibt_nur_der_server(team):
    a, ua = team['a']
    r = sync(a, {'typ': 'st_anfNr', 'id': PK, 'projekt': PK, 'daten': {'anf': 1, 'tf': 1}})
    assert r['abgelehnt'] == 1 and 'Server' in r['gruende'][0]
    assert zaehler(a)['anf'] > 1


def test_verknuepfung_ueber_schluessel_bleibt_bei_neuer_nummer(team):
    """Testfall verweist auf den Schlüssel der Anforderung, nicht auf deren Nummer: wird die Nummer beim Anlegen geändert, bleibt die Verknüpfung heil."""
    b, ub = team['b']
    c, uc = team['c']
    a = team['a'][0]
    sync(b, li('li_anf', 'A-v1', anf(ub, 200, titel='Erste', k='kverkn001')))
    sync(c, li('li_anf', 'A-v2', anf(uc, 200, titel='Zweite', k='kverkn002')))
    d = alle(a, 'li_anf')
    assert d['A-v1']['nr'] != d['A-v2']['nr']
    assert sync(c, li('li_tf', 'T-v', tf(uc, 90, anf=['kverkn001', 'kverkn002'], k='ktverkn01')))['abgelehnt'] == 0
    assert alle(a, 'li_tf')['T-v']['anf'] == ['kverkn001', 'kverkn002']


def test_nummer_echt_gleichzeitig_nie_doppelt():
    """Zwei Transaktionen vergeben gleichzeitig eine Nummer im selben Projekt: die zweite wartet auf die erste und bekommt die nächste."""
    import threading
    import time
    import db
    import anforderungen
    pk, ergebnisse, fehler = 'PANF_PAR', {}, []
    erste_hat_nummer = threading.Event()

    def anlegen(name, warten):
        try:
            with db.tx() as cur:
                if not warten:
                    erste_hat_nummer.wait(5)
                d = anforderungen.nummer_vergeben(cur, 'li_anf', pk, 'A-' + name, {'k': 'k' + name, 'proj': pk, 'nr': 1, 'titel': name}, None, {'id': 'u-test'})
                ergebnisse[name] = d['nr']
                if warten:
                    erste_hat_nummer.set()
                    time.sleep(0.5)  # Transaktion offen halten: ohne Sperre würde die zweite jetzt denselben Zählerstand lesen
        except Exception as e:  # pragma: no cover - Fehler sichtbar machen
            fehler.append(e)

    t1 = threading.Thread(target=anlegen, args=('eins', True))
    t2 = threading.Thread(target=anlegen, args=('zwei', False))
    t1.start(); t2.start(); t1.join(10); t2.join(10)
    assert not fehler, fehler
    assert sorted(ergebnisse.values()) == [1, 2], ergebnisse
