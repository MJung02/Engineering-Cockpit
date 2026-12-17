"""KI über den Dienst (OpenAI-kompatibel) und die Firmen-Sperre."""
from conftest import neuer_nutzer
import firmen
import ki


def test_status_und_auftrag(ki_stub):
    c, _ = neuer_nutzer()
    st = c.get('/api/v1/ki/status').json()
    assert st['backend'] == 'dienst' and st['verfuegbar'] and st['modell'] == 'test-modell.gguf' and st['parallel'] == 3
    r = c.post('/api/v1/ki/text', json={'aufgabe': 'mailantwort', 'eingabe': 'Betreff: Vorwärmung\n\nWann ist der Termin?'})
    assert r.status_code == 200 and '[bitte ergänzen]' in r.json()['text']
    pfad, auftrag, auth = ki_stub['auftraege'][-1]
    assert pfad == '/v1/chat/completions' and 'Erfinde keine Termine' in auftrag['messages'][1]['content'] and auth == 'Bearer test-schluessel'


def test_modell_laedt_noch(ki_stub):
    c, _ = neuer_nutzer()
    ki_stub['code'] = 503
    assert c.get('/api/v1/ki/status').json().get('laedt')
    r = c.post('/api/v1/ki/text', json={'aufgabe': 'antwort', 'eingabe': 'x'})
    assert r.status_code == 503 and 'lädt' in r.json()['fehler']


def test_firma_schaltet_ki_aus(admin, ki_stub):
    a, _ = admin
    c, u = neuer_nutzer()
    f = a.post('/api/v1/admin/firmen', json={'name': 'Vorsicht KG'}).json()
    firmen.zuordnen(u['id'], f['id'], 'admin')
    assert c.post('/api/v1/firma', json={'einstellungen': {'ki': False}}).json()['einstellungen']['ki'] is False
    assert c.post('/api/v1/ki/text', json={'aufgabe': 'antwort', 'eingabe': 'x'}).status_code == 403
    assert c.get('/api/v1/ki/status').json().get('firma_aus')
    c.post('/api/v1/firma', json={'einstellungen': {'ki': True}})
    assert c.post('/api/v1/ki/text', json={'aufgabe': 'antwort', 'eingabe': 'x'}).status_code == 200


def test_dienst_nicht_erreichbar(ki_stub, monkeypatch):
    c, _ = neuer_nutzer()
    monkeypatch.setattr(ki, 'KI_URL', 'http://127.0.0.1:1')
    r = c.post('/api/v1/ki/text', json={'aufgabe': 'antwort', 'eingabe': 'x'})
    assert r.status_code == 503 and 'nicht erreichbar' in r.json()['fehler']


PLAN = """Hier ist der Plan:
P: Konzept | 3 | G1 Konzeptfreigabe
P: Konstruktion | 6 | G2 Konstruktionsfreigabe
- P: Inbetriebnahme | 2 | leer
A: Lastenheft prüfen | 1
A: Greifer konstruieren | 2
A: SPS programmieren | 9
R: Lieferzeit Kamera | Früh bestellen | 4 | 3
D: Risikobeurteilung | 2
Unsinn ohne Format"""


def test_plan_lesen_ohne_server():
    p = ki.plan_lesen(PLAN)
    assert [x['name'] for x in p['phasen']] == ['Konzept', 'Konstruktion', 'Inbetriebnahme']
    assert p['phasen'][0] == {'name': 'Konzept', 'wochen': 3, 'ms': 'G1 Konzeptfreigabe'} and p['phasen'][2]['ms'] == ''
    assert [a['ph'] for a in p['aufgaben']] == [0, 1, 2]  # Phase 9 gibt es nicht → letzte Phase
    assert p['risiken'] == [{'t': 'Lieferzeit Kamera', 'm': 'Früh bestellen', 'w': 4, 'a': 3}]
    assert p['doku'] == [{'t': 'Risikobeurteilung', 'ph': 1}]
    v = ki.plan_lesen(PLAN, n_vorgabe=2)
    assert v['phasen'] == [] and max(a['ph'] for a in v['aufgaben']) == 1


def test_plan_endpunkt(ki_stub):
    c, _ = neuer_nutzer()
    ki_stub['antwort'] = PLAN
    r = c.post('/api/v1/ki/plan', json={'interview': 'Ziel: Roboterzelle mit Kamera', 'modell': 'Gantt (Wasserfall)'})
    assert r.status_code == 200 and len(r.json()['phasen']) == 3 and r.json()['risiken'][0]['w'] == 4
    _, auftrag, _ = ki_stub['auftraege'][-1]
    assert 'Roboterzelle' in auftrag['messages'][1]['content'] and 'P: <Phase>' in auftrag['messages'][1]['content']
    r = c.post('/api/v1/ki/plan', json={'interview': 'Ziel: Not-Halt', 'modell': 'V-Modell', 'phasen': ['Anforderungen', 'Entwurf']})
    assert r.status_code == 200 and r.json()['phasen'] == [] and 'genau diese Nummern' in ki_stub['auftraege'][-1][1]['messages'][1]['content']
    ki_stub['antwort'] = 'Dazu kann ich nichts sagen.'
    r = c.post('/api/v1/ki/plan', json={'interview': 'x', 'modell': 'Scrum'})
    assert r.status_code == 503 and 'keinen verwertbaren Plan' in r.json()['fehler']
