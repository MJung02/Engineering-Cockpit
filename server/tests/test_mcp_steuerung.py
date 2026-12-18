"""MCP-Steuerung: eine angebundene KI (Claude, ChatGPT …) legt Projekte an und führt sie, mit den Rechten der Person."""
import json

from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer


def mcp_client(c, rechte='schreiben'):
    tok = c.post('/api/v1/schluessel', json={'name': 'KI', 'rechte': rechte}).json()['schluessel']
    x, h = TestClient(main.app), {'Authorization': 'Bearer ' + tok}

    def ruf(werkzeug, /, **args):
        r = x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': werkzeug, 'arguments': args}}).json()['result']
        return (json.loads(r['content'][0]['text']) if not r['isError'] else None), r
    return ruf, x, h


def test_werkzeuge_und_lesen_nur_lesend():
    c, _ = neuer_nutzer()
    ruf, x, h = mcp_client(c)
    namen = {t['name'] for t in x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}).json()['result']['tools']}
    assert {'projekt_anlegen', 'element_anlegen', 'aufgabe_aendern', 'verifikation_setzen', 'projekt_details'} <= namen
    init = x.post('/mcp', headers=h, json={'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {}}).json()['result']
    assert 'Fachinterview' in init['instructions']
    lies, x2, h2 = mcp_client(c, 'lesen')
    namen2 = {t['name'] for t in x2.post('/mcp', headers=h2, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}).json()['result']['tools']}
    assert 'projekt_details' in namen2 and 'projekt_anlegen' not in namen2
    _, r = lies('projekt_anlegen', name='Darf nicht')
    assert r['isError'] and 'nur lesen' in r['content'][0]['text']


def test_projekt_mit_plan_aufgaben_risiken_anlegen_und_fuehren():
    c, u = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    p, r = ruf('projekt_anlegen', name='Roboterzelle Linie 3', vorgehen='wasserfall', start='2027-01-04',
               steckbrief={'auftrag': 'Zelle mit Kamera', 'ziel': 'Taktzeit 12 s', 'nutzen': 'Weniger Umrüsten'},
               phasen=[{'name': 'Konzept', 'ende': '2027-01-22', 'meilenstein': 'G1 Konzeptfreigabe'}, {'name': 'Bau', 'ende': '2027-03-12', 'meilenstein': 'G2 FAT'}])
    assert p, r
    assert p['projektleitung'] == u['kuerzel'] and p['kuerzel'] == 'RL' and p['steckbrief']['ziel'] == 'Taktzeit 12 s'
    assert [(e['name'], e['art']) for e in p['plan']] == [('Konzept', 'Phase'), ('G1 Konzeptfreigabe', 'Quality Gate'), ('Bau', 'Phase'), ('G2 FAT', 'Quality Gate')]
    assert p['plan'][2]['start'] == '2027-01-23' and p['mitglieder'] == [{'kuerzel': u['kuerzel'], 'rolle': 'Owner', 'name': u['name']}]
    # im Browser sichtbar: Projekt und Mitgliederliste kommen beim Abgleich an
    obj = {(o['typ'], o['id']) for o in c.get('/api/v1/sync?seit=0').json()['objekte']}
    assert ('proj', p['id']) in obj and ('pmem', p['id']) in obj
    # Meilenstein ohne Angabe der Phase landet in der Phase, in die sein Datum fällt
    ms, _ = ruf('element_anlegen', projekt='Roboterzelle Linie 3', name='Kamera geliefert', art='meilenstein', ende='2027-02-15')
    d, _ = ruf('projekt_details', projekt=p['id'])
    assert next(e for e in d['plan'] if e['id'] == ms['id'])['innerhalb'] == p['plan'][2]['id']
    # Aufgabe in der Phase, mit Verantwortung und Kriterien; dann ändern und Kriterium abhaken
    a, r = ruf('aufgabe_anlegen', titel='Greifer konstruieren', projekt=p['id'], element='Bau', verantwortlich='ich', schaetzung=16, kriterien=['Zeichnung freigegeben', 'Prüfprotokoll'])
    assert a, r
    assert a['element'] == p['plan'][2]['id'] and a['verantwortlich'] == u['kuerzel'] and len(a['kriterien']) == 2
    a2, _ = ruf('aufgabe_aendern', id=a['id'], faellig='2027-02-20', prioritaet='Hoch', kriterium_erfuellt=1)
    assert a2['faellig'] == '2027-02-20' and a2['prioritaet'] == 'Hoch' and a2['kriterien'][0]['erfuellt'] is True
    _, r = ruf('aufgabe_aendern', id=a['id'], verantwortlich='Unbekannte Person')
    assert r['isError'] and 'kein Mitglied' in r['content'][0]['text']
    # Risiken und Steckbrief
    rk, _ = ruf('risiko_anlegen', projekt=p['id'], titel='Kamera kommt spät', massnahme='Früh bestellen', wahrscheinlichkeit=4, auswirkung=3)
    assert rk['bewertung'] == 12
    d, _ = ruf('projekt_aendern', projekt=p['id'], steckbrief={'ziel': 'Taktzeit 11 s'}, status='Pausiert: wartet auf Budget')
    assert d['steckbrief'] == {'auftrag': 'Zelle mit Kamera', 'ziel': 'Taktzeit 11 s', 'nutzen': 'Weniger Umrüsten'} and d['risiken'][0]['titel'] == 'Kamera kommt spät'
    assert ruf('risiko_entfernen', projekt=p['id'], nr=1)[0]['entfernt'] == 'Kamera kommt spät'
    # Element umbenennen, löschen; Aufgabe löschen
    assert ruf('element_aendern', projekt=p['id'], element=ms['id'], name='Kamera da')[0]['name'] == 'Kamera da'
    assert ruf('element_loeschen', projekt=p['id'], element='Kamera da')[0]['geloescht'] == 'Kamera da'
    assert ruf('aufgabe_loeschen', id=a['id'])[0]['geloescht'] == 'Greifer konstruieren'
    assert ruf('projekt_details', projekt=p['id'])[0]['aufgaben_offen'] == 0
    # gleicher Name geht nicht
    _, r = ruf('projekt_anlegen', name='roboterzelle linie 3')
    assert r['isError'] and 'gibt es schon' in r['content'][0]['text']


def test_v_modell_verifikation_und_spirale_und_scrum():
    c, _ = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    v, _ = ruf('projekt_anlegen', name='Not-Halt Prüfstand', vorgehen='v-modell', start='2027-01-04')
    assert len([e for e in v['plan'] if e['art'] == 'Phase']) == 9
    assert len(v['verifikationen']) == 4 and all(x['status'] == 'offen' for x in v['verifikationen'])
    e, _ = ruf('verifikation_setzen', projekt=v['id'], pruefung='Systemtest', gegen='Systementwurf', status='bestanden', notiz='Protokoll 7')
    sys_id = next(x['id'] for x in v['plan'] if x['name'] == 'Systemtest')
    assert (sys_id, 'bestanden') in {(x['pruefung'], x['status']) for x in e['verifikationen']} and len(e['verifikationen']) == 4  # automatische Paare bleiben
    sp, _ = ruf('projekt_anlegen', name='Neue Fügetechnik', vorgehen='spirale', start='2027-01-04')
    r1 = sp['plan'][0]
    assert r1['art'] == 'Runde' and r1['aktueller_schritt'] == 1 and len(sp['plan']) == 5
    r1b, _ = ruf('element_aendern', projekt=sp['id'], element=r1['id'], ziel_dazu='Haftfestigkeit 20 MPa', risiko_dazu='Kleber härtet zu langsam', risiko_stufe='hoch', naechster_schritt=True)
    assert r1b['ziele'][0]['t'] == 'Haftfestigkeit 20 MPa' and r1b['risiken'][0]['lvl'] == 'hoch' and r1b['aktueller_schritt'] == 2
    r2, _ = ruf('element_anlegen', projekt=sp['id'], art='runde')
    assert r2['name'] == 'Runde 2' and r2['start'] == '2027-02-01'
    _, r = ruf('verifikation_setzen', projekt=sp['id'], pruefung='Runde 1', gegen='Runde 2')
    assert r['isError'] and 'nur im V-Modell' in r['content'][0]['text']
    sc, _ = ruf('projekt_anlegen', name='Bediener-App', vorgehen='scrum')
    assert sc['plan'] == []
    st, _ = ruf('aufgabe_anlegen', titel='Als Bediener will ich Störungen im Klartext sehen', projekt='Bediener-App', typ='story', kriterien=['Text statt Code', 'Deutsch und Englisch'])
    assert st['typ'] == 'story' and len(st['kriterien']) == 2
    _, r = ruf('projekt_anlegen', name='X', vorgehen='scrum', phasen=[{'name': 'P'}])
    assert r['isError'] and 'keine frei wählbaren Phasen' in r['content'][0]['text']


def test_fremdes_projekt_bleibt_tabu():
    a, _ = neuer_nutzer()
    ruf_a, _, _ = mcp_client(a)
    p, _ = ruf_a('projekt_anlegen', name='Geheim A')
    b, _ = neuer_nutzer()
    ruf_b, _, _ = mcp_client(b)
    for name, args in (('projekt_details', {}), ('risiko_anlegen', {'titel': 'X'}), ('element_anlegen', {'name': 'X'})):
        _, r = ruf_b(name, projekt=p['id'], **args)
        assert r['isError'] and 'nicht gefunden' in r['content'][0]['text']


def test_funde_aus_dem_livetest():
    """Live-Test 17.12.: datum statt ende, unbekannte Angaben, Namen statt nur Kürzel, Kriterien sichtbar."""
    c, u = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    p, r = ruf('projekt_anlegen', name='Livetest', vorgehen='v-modell', start='2027-01-04')
    assert p, r
    assert p['projektleitung_name'] == u['name'] and p['mitglieder'][0]['name'] == u['name']
    assert p['verifikationen'][0]['pruefung_name'] == 'Modultest' and p['verifikationen'][0]['gegen_name'] == 'Modulentwurf'
    m, r = ruf('element_anlegen', projekt=p['id'], art='meilenstein', name='Kick-off', datum='2027-01-05')
    assert m and m['ende'] == '2027-01-05', r
    _, r = ruf('aufgaben_auflisten', nur_ich=True)
    assert r['isError'] and 'nur_ich' in r['content'][0]['text'] and 'nur_meine' in r['content'][0]['text']
    a, r = ruf('aufgabe_anlegen', projekt=p['id'], titel='Lastenheft', element='Anforderungsdefinition', schaetzung=5, kriterien=['Abgestimmt', 'Versioniert'])
    assert a and a['kriterien'][1] == {'nr': 2, 'text': 'Versioniert', 'erfuellt': False} and a['schaetzung'] == 5 and a['element'], r
    a, r = ruf('aufgabe_aendern', aufgabe=a['id'], kriterium_erfuellt=1)
    assert a and a['kriterien'][0]['erfuellt'] and a['verantwortlich_name'] == u['name'], r
    liste, _ = ruf('aufgaben_auflisten', projekt=p['id'])
    assert liste[0]['kriterien'][0]['erfuellt']


def test_risiken_und_steckbrief_wie_in_der_app():
    """Die App speichert Risiken und Steckbrief je Projekt in riskBy/briefBy; die KI muss dieselben sehen und dort schreiben."""
    c, u = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    p, r = ruf('projekt_anlegen', name='App-Zustand', steckbrief={'auftrag': 'Alt', 'ziel': 'Z0'})
    assert p, r
    # in der App bearbeitet: Risiko und Steckbrief liegen jetzt in den geteilten Zuständen
    ch = [{'typ': 'st_riskBy', 'id': p['id'], 'projekt': p['id'], 'daten': [{'id': 'r1', 't': 'Aus der App', 'w': 2, 'a': 5, 'm': 'Puffer', 'o': u['kuerzel'], 'st': 'offen'}]},
          {'typ': 'st_briefBy', 'id': p['id'], 'projekt': p['id'], 'daten': {'auf': 'In der App geschrieben', 'ziel': 'Z1', 'nutzen': 'N1'}}]
    assert c.post('/api/v1/sync', json={'aenderungen': ch}).json()['abgelehnt'] == 0
    d, _ = ruf('projekt_details', projekt=p['id'])
    assert d['steckbrief'] == {'auftrag': 'In der App geschrieben', 'ziel': 'Z1', 'nutzen': 'N1'}
    assert [x['titel'] for x in d['risiken']] == ['Aus der App'] and d['risiken'][0]['status'] == 'offen'
    # KI schreibt dazu: landet dort, wo die App liest
    assert ruf('risiko_anlegen', projekt=p['id'], titel='Von der KI', wahrscheinlichkeit=3, auswirkung=3)[0]['nr'] == 2
    d, _ = ruf('projekt_aendern', projekt=p['id'], steckbrief={'ziel': 'Z2'})
    assert d['steckbrief'] == {'auftrag': 'In der App geschrieben', 'ziel': 'Z2', 'nutzen': 'N1'}
    o = {(x['typ'], x['id']): x['daten'] for x in c.get('/api/v1/sync').json()['objekte']}
    assert [x['t'] for x in o[('st_riskBy', p['id'])]] == ['Aus der App', 'Von der KI'] and o[('st_briefBy', p['id'])]['ziel'] == 'Z2'
    assert ruf('risiko_entfernen', projekt=p['id'], nr=1)[0]['entfernt'] == 'Aus der App'


def test_checkliste_sichtbar_und_schaetzung_entfernen():
    c, u = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    p, _ = ruf('projekt_anlegen', name='Checkliste')
    a, _ = ruf('aufgabe_anlegen', projekt=p['id'], titel='Mit Checkliste', schaetzung=4)
    ck = [{'t': 'Teil A', 'd': False, 'h': 2}, {'t': 'Teil B', 'd': True, 'h': 3}, {'t': 'Teil C', 'd': False}]
    assert c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'st_chk', 'id': a['id'], 'projekt': p['id'], 'daten': ck}]}).json()['abgelehnt'] == 0
    x = [t for t in ruf('aufgaben_auflisten', projekt=p['id'])[0] if t['id'] == a['id']][0]
    assert [z['text'] for z in x['checkliste']] == ['Teil A', 'Teil B', 'Teil C'] and x['checkliste_offen_stunden'] == 3 and x['schaetzung'] == 4
    a2, r = ruf('aufgabe_aendern', id=a['id'], schaetzung=0)
    assert a2 and a2['schaetzung'] is None, r


def test_status_archiv_und_zurueckstellen_wie_in_der_app():
    """Status und Archiv liest die App aus psetBy; zurückgestellte Aufgaben tragen zs wie „⏸ Zurückstellen“."""
    c, u = neuer_nutzer()
    ruf, _, _ = mcp_client(c)
    p, _ = ruf('projekt_anlegen', name='Auf Eis')
    d, r = ruf('projekt_aendern', projekt=p['id'], status='pausiert', grund='Elektriker haben keine Zeit')
    assert d and d['status'] == 'pausiert' and d['status_grund'] == 'Elektriker haben keine Zeit', r
    o = {(x['typ'], x['id']): x['daten'] for x in c.get('/api/v1/sync').json()['objekte']}
    assert o[('st_psetBy', p['id'])]['pstatus']['s'] == 'pausiert'
    assert [x['status'] for x in ruf('projekte_auflisten')[0] if x['id'] == p['id']] == ['pausiert']
    _, r = ruf('projekt_aendern', projekt=p['id'], status='pausiert')
    assert r['isError'] and 'Grund' in r['content'][0]['text']
    d, _ = ruf('projekt_aendern', projekt=p['id'], status='laufend')
    assert d['status'] == 'laufend'
    a, _ = ruf('aufgabe_anlegen', projekt=p['id'], titel='Schaltschrank 22105')
    z, r = ruf('aufgabe_zurueckstellen', id=a['id'], wartet_auf='Elektriker', grund='Schaltschrank bauen', wiedervorlage='2027-02-01')
    assert z and z['zurueckgestellt'] and z['wiedervorlage'] == '2027-02-01', r
    z, _ = ruf('aufgabe_zurueckstellen', aufgabe=a['id'], fortsetzen=True)
    assert not z['zurueckgestellt']
    d, _ = ruf('projekt_aendern', projekt=p['id'], archiviert=True)
    o = {(x['typ'], x['id']): x['daten'] for x in c.get('/api/v1/sync').json()['objekte']}
    assert d['archiviert'] and o[('st_psetBy', p['id'])]['archived'] is True
    assert not [x for x in ruf('projekte_auflisten')[0] if x['id'] == p['id']]
