"""Rückmeldungen (Feedback): anlegen, ähnliche, Stimmen, meine, Admin-Auswertung, Datenschutz."""
import json
import uuid

import db
import feedback
import firmen
from conftest import neuer_nutzer


def _neu(c, was='Der Knopf zum Einladen per Link ist schwer zu finden', **kw):
    r = c.post('/api/v1/feedback', json=dict({'art': 'verb', 'was': was}, **kw))
    assert r.status_code == 200, r.text
    return r.json()['id']


def _firma(admin_client, name, mitglieder):
    f = admin_client.post('/api/v1/admin/firmen', json={'name': name}).json()
    for u in mitglieder:
        firmen.zuordnen(u['id'], f['id'], 'mitglied')
    return f['id']


def _zeile(fid):
    with db.tx() as cur:
        return db.rows(cur.execute('SELECT * FROM feedback WHERE id = ?', fid))[0]


def test_anlegen_und_felder():
    c, u = neuer_nutzer()
    fid = _neu(c, 'Gantt springt beim Zoomen\nzweite Zeile', art='fehler', erwartet='ruhig', passiert='springt', ort='Gantt', geraet='iPhone', version='3.0')
    z = _zeile(fid)
    assert z['titel'] == 'Gantt springt beim Zoomen' and z['art'] == 'fehler' and z['status'] == 'neu' and z['stimmen'] == 1
    assert z['benutzer_id'] == u['id'] and z['firma_id'] is None and z['oeffentlich'] is False and z['prio'] is None
    assert z['passiert'] == 'springt' and z['geraet'] == 'iPhone' and z['version'] == '3.0'
    fid2 = _neu(c, 'egal', art='unbekannt', titel='Eigener Titel')
    z2 = _zeile(fid2)
    assert z2['titel'] == 'Eigener Titel' and z2['art'] == 'verb'
    assert TestClientAnonym().post('/api/v1/feedback', json={'was': 'x'}).status_code == 401


def TestClientAnonym():
    from fastapi.testclient import TestClient
    import main
    return TestClient(main.app)


def test_laengen_und_pflicht():
    c, _ = neuer_nutzer()
    assert c.post('/api/v1/feedback', json={'art': 'lob'}).status_code == 400
    assert c.post('/api/v1/feedback', json={'was': '   '}).status_code == 400
    assert c.post('/api/v1/feedback', json={'was': 'a' * (feedback.LAENGEN['was'] + 1)}).status_code == 400
    assert c.post('/api/v1/feedback', json={'was': 'ok', 'titel': 't' * 121}).status_code == 400
    assert c.post('/api/v1/feedback', json={'was': 'ok genug', 'ort': 'o' * 201}).status_code == 400
    assert c.post('/api/v1/feedback', json={'was': 'a' * feedback.LAENGEN['was']}).status_code == 200


def test_limit_je_stunde():
    c, u = neuer_nutzer()
    for i in range(feedback.LIMIT_STUNDE):
        _neu(c, 'Meldung Nummer %d zum Testen' % i)
    r = c.post('/api/v1/feedback', json={'was': 'eine zu viel'})
    assert r.status_code == 429
    # andere Person ist nicht betroffen
    c2, _ = neuer_nutzer()
    _neu(c2)


def test_aehnlich_nur_eigene_firma_eigene_und_oeffentliche(admin):
    ac, _ = admin
    a, ua = neuer_nutzer(); a2, ua2 = neuer_nutzer(); b, ub = neuer_nutzer(); p, up = neuer_nutzer()
    fa = _firma(ac, 'Aehnlich A GmbH ' + uuid.uuid4().hex[:4], [ua, ua2])
    fb = _firma(ac, 'Aehnlich B GmbH ' + uuid.uuid4().hex[:4], [ub])
    # Nutzer neu laden: firma_id kommt aus der Datenbank bei jeder Anfrage
    t_a = 'Einladen per Link funktioniert nicht Zebrastreifen'
    id_a = _neu(a, t_a)
    id_b = _neu(b, 'Einladen per Link funktioniert nicht Zebrastreifen fuer Firma B')
    id_p = _neu(p, 'Einladen per Link funktioniert nicht Zebrastreifen als Privatperson')
    q = 'Einladen per Link Zebrastreifen'
    ids = lambda cl: {x['id'] for x in cl.get('/api/v1/feedback/aehnlich', params={'q': q}).json()}  # noqa: E731
    assert ids(a2) == {id_a}          # Kollege derselben Firma sieht die Meldung, nicht die der anderen Firma
    assert ids(b) == {id_b}
    assert ids(p) == {id_p}           # Privatperson nur die eigene
    r = a2.get('/api/v1/feedback/aehnlich', params={'q': q}).json()
    assert set(r[0]) == {'id', 'titel', 'art', 'stimmen', 'status', 'eigene', 'gestimmt'}  # keine Absender- oder Firmendaten
    assert r[0]['eigene'] is False and a.get('/api/v1/feedback/aehnlich', params={'q': q}).json()[0]['eigene'] is True
    txt = json.dumps(r)
    assert ua['name'] not in txt and ua['email'] not in txt and fa not in txt
    # öffentlich markiert: auch Fremde sehen sie (nur Titel)
    assert ac.patch('/api/v1/admin/feedback/%d' % id_b, json={'oeffentlich': True}).status_code == 200
    assert ids(a2) == {id_a, id_b} and ids(p) == {id_p, id_b}
    # erledigte oder abgelehnte tauchen nicht mehr auf
    assert ac.patch('/api/v1/admin/feedback/%d' % id_b, json={'status': 'umgesetzt'}).status_code == 200
    assert ids(a2) == {id_a}
    # zu kurze Anfrage
    assert a.get('/api/v1/feedback/aehnlich', params={'q': 'ab'}).json() == []


def test_stimme_einmal_und_nur_sichtbare(admin):
    ac, _ = admin
    a, ua = neuer_nutzer(); a2, ua2 = neuer_nutzer(); b, ub = neuer_nutzer()
    _firma(ac, 'Stimme Firma ' + uuid.uuid4().hex[:4], [ua, ua2])
    fid = _neu(a, 'Stimmentest Wunsch Kalenderexport')
    assert b.post('/api/v1/feedback/%d/stimme' % fid).status_code == 404   # fremde Firma: nicht sichtbar
    r = a2.post('/api/v1/feedback/%d/stimme' % fid).json()
    assert r['neu'] is True and r['stimmen'] == 2
    r = a2.post('/api/v1/feedback/%d/stimme' % fid).json()
    assert r['neu'] is False and r['stimmen'] == 2                          # nur einmal je Nutzer
    assert a.post('/api/v1/feedback/%d/stimme' % fid).json()['stimmen'] == 2  # eigene Meldung zählt schon
    assert a.post('/api/v1/feedback/999999/stimme').status_code == 404
    with db.tx() as cur:
        assert cur.execute('SELECT COUNT(*) FROM feedback_stimme WHERE feedback_id = ?', fid).fetchone()[0] == 2


def test_meine_mit_status_und_antwort(admin):
    ac, _ = admin
    a, ua = neuer_nutzer(); b, _ = neuer_nutzer()
    f1 = _neu(a, 'Erste eigene Meldung mit Text'); _neu(b, 'Fremde Meldung mit Text')
    assert ac.patch('/api/v1/admin/feedback/%d' % f1, json={'status': 'geplant', 'antwort': 'Kommt im Januar.', 'prio': 'P2', 'thema': 'Intern'}).status_code == 200
    m = a.get('/api/v1/feedback/meine').json()
    assert [x['id'] for x in m] == [f1]
    assert m[0]['status'] == 'geplant' and m[0]['antwort'] == 'Kommt im Januar.'
    assert 'prio' not in m[0] and 'thema' not in m[0] and 'benutzer_id' not in m[0]
    # Benachrichtigung in der Glocke
    sync = a.get('/api/v1/sync?seit=0').json()
    msgs = [o for o in sync['objekte'] if o['typ'] == 'msg' and 'Rückmeldung' in (o['daten'] or {}).get('titel', '')]
    assert msgs and 'Kommt im Januar.' in msgs[0]['daten']['text'] and 'Geplant' in msgs[0]['daten']['text']


def test_admin_nur_hauptadmin(admin):
    ac, _ = admin
    n, un = neuer_nutzer(); fa, ufa = neuer_nutzer()
    fid_firma = firmen.anlegen('Rechte Firma ' + uuid.uuid4().hex[:4])['id']
    firmen.zuordnen(ufa['id'], fid_firma, 'admin')
    fid = _neu(n)
    for cl in (n, fa):
        assert cl.get('/api/v1/admin/feedback').status_code == 403
        assert cl.get('/api/v1/admin/feedback/export').status_code == 403
        assert cl.patch('/api/v1/admin/feedback/%d' % fid, json={'status': 'geprueft'}).status_code == 403
        assert cl.post('/api/v1/admin/feedback/sammel', json={'aenderungen': [{'id': fid, 'status': 'geprueft'}]}).status_code == 403
    assert TestClientAnonym().get('/api/v1/admin/feedback').status_code == 401
    r = ac.get('/api/v1/admin/feedback', params={'limit': 5})
    assert r.status_code == 200 and 'gesamt' in r.json()
    # Firmen-Admin-Schlüssel mit Rechten „firma“ hilft nicht
    k = fa.post('/api/v1/schluessel', json={'name': 'x', 'rechte': 'firma'}).json()['schluessel']
    assert TestClientAnonym().get('/api/v1/admin/feedback', headers={'Authorization': 'Bearer ' + k}).status_code == 403


def test_admin_liste_filter_felder(admin):
    ac, _ = admin
    a, ua = neuer_nutzer('Frieda Filter')
    fid_firma = _firma(ac, 'Filter AG ' + uuid.uuid4().hex[:4], [ua])
    f1 = _neu(a, 'Filtertest eins wichtig', art='fehler'); f2 = _neu(a, 'Filtertest zwei lob', art='lob')
    r = ac.get('/api/v1/admin/feedback', params={'firma': fid_firma, 'sort': 'stimmen'}).json()
    assert r['gesamt'] == 2 and {x['id'] for x in r['eintraege']} == {f1, f2}
    e = r['eintraege'][0]
    assert e['absender_name'] == 'Frieda Filter' and e['firma'].startswith('Filter AG') and e['benutzer_id'] == ua['id'] and 'was' in e
    assert [x['id'] for x in ac.get('/api/v1/admin/feedback', params={'firma': fid_firma, 'art': 'lob'}).json()['eintraege']] == [f2]
    assert ac.get('/api/v1/admin/feedback', params={'firma': fid_firma, 'seit': '2999-01-01'}).json()['gesamt'] == 0
    assert ac.get('/api/v1/admin/feedback', params={'seit': 'gestern'}).status_code == 400
    assert ac.get('/api/v1/admin/feedback', params={'firma': fid_firma, 'limit': 1, 'offset': 1}).json()['eintraege'].__len__() == 1


def test_patch_pruefung(admin):
    ac, _ = admin
    a, _ = neuer_nutzer()
    fid = _neu(a)
    p = lambda b: ac.patch('/api/v1/admin/feedback/%d' % fid, json=b)  # noqa: E731
    assert p({'status': 'quatsch'}).status_code == 400
    assert p({'prio': 'P9'}).status_code == 400
    assert p({'doppelt_von': fid}).status_code == 400
    assert p({'doppelt_von': 987654321}).status_code == 400
    assert p({'antwort': 'x' * 2001}).status_code == 400
    assert ac.patch('/api/v1/admin/feedback/987654321', json={'status': 'geprueft'}).status_code == 404
    assert p({'prio': 'P1', 'thema': 'Einladen per Link', 'status': 'geprueft'}).status_code == 200
    z = _zeile(fid)
    assert z['prio'] == 'P1' and z['thema'] == 'Einladen per Link' and z['status'] == 'geprueft'
    assert p({'prio': None}).status_code == 200 and _zeile(fid)['prio'] is None
    # Wechsel ohne Antwort: keine Benachrichtigung
    n = lambda: len([o for o in a.get('/api/v1/sync?seit=0').json()['objekte'] if o['typ'] == 'msg'])  # noqa: E731
    assert n() == 0


def test_sammel_mit_stimmenuebertrag_bei_doppelt(admin):
    ac, _ = admin
    a, _ = neuer_nutzer(); b, _ = neuer_nutzer(); c3, _ = neuer_nutzer()
    orig = _neu(a, 'Original Wunsch Dunkelmodus')
    dup1 = _neu(b, 'Dunkelmodus bitte auch')
    dup2 = _neu(c3, 'Dark Mode waere schoen')
    with db.tx() as cur:  # b stimmt zusätzlich für das Original; Überschneidung darf nicht doppelt zählen
        cur.execute('INSERT INTO feedback_stimme (feedback_id, benutzer_id) SELECT ?, benutzer_id FROM feedback WHERE id = ?', orig, dup1)
        cur.execute('UPDATE feedback SET stimmen = 2 WHERE id = ?', orig)
    r = ac.post('/api/v1/admin/feedback/sammel', json={'aenderungen': [
        {'id': dup1, 'doppelt_von': orig, 'antwort': 'Danke, das gibt es schon als Wunsch.'},
        {'id': dup2, 'doppelt_von': orig, 'thema': 'Design'},
        {'id': orig, 'thema': 'Design', 'prio': 'P2', 'status': 'geplant'},
        {'id': 987654321, 'status': 'geprueft'}, {'id': dup2, 'prio': 'X'}]})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['ok'] == 3 and len(j['fehler']) == 2
    zo, z1, z2 = _zeile(orig), _zeile(dup1), _zeile(dup2)
    assert zo['stimmen'] == 3 and zo['thema'] == 'Design' and zo['prio'] == 'P2' and zo['status'] == 'geplant'   # a, b, c3 (b nur einmal)
    assert z1['status'] == 'doppelt' and z1['doppelt_von'] == orig and z2['status'] == 'doppelt' and z2['doppelt_von'] == orig
    # nochmal anwenden: keine zusätzlichen Stimmen
    ac.post('/api/v1/admin/feedback/sammel', json={'aenderungen': [{'id': dup1, 'doppelt_von': orig}]})
    assert _zeile(orig)['stimmen'] == 3
    # Antwort kommt bei der Person an
    msgs = [o for o in b.get('/api/v1/sync?seit=0').json()['objekte'] if o['typ'] == 'msg']
    assert msgs and 'schon als Wunsch' in msgs[0]['daten']['text'] and 'Doppelt' in msgs[0]['daten']['text']
    # Ketten: Original wird selbst doppelt -> Doppelte zeigen aufs neue Original
    top = _neu(a, 'Oberste Meldung Dunkelmodus')
    assert ac.patch('/api/v1/admin/feedback/%d' % orig, json={'doppelt_von': top}).status_code == 200
    assert _zeile(dup1)['doppelt_von'] == top and _zeile(dup2)['doppelt_von'] == top and _zeile(top)['stimmen'] == 3
    assert ac.patch('/api/v1/admin/feedback/%d' % top, json={'doppelt_von': dup1}).status_code == 400   # Kreis
    # Grenzen
    assert ac.post('/api/v1/admin/feedback/sammel', json={'aenderungen': []}).status_code == 400
    assert ac.post('/api/v1/admin/feedback/sammel', json={'aenderungen': [{'id': 1}] * (feedback.MAX_SAMMEL + 1)}).status_code == 400


def test_export_ohne_personendaten(admin):
    ac, _ = admin
    a, ua = neuer_nutzer('Egon Export')
    fid_firma = _firma(ac, 'Export Werke ' + uuid.uuid4().hex[:4], [ua])
    fid = _neu(a, 'Exportfall Beispiel, melde dich unter egon.privat@beispiel.de', erwartet='mehr', passiert='weniger', ort='Liste', geraet='SECRETGERAET', version='9.9')
    erledigt = _neu(a, 'Erledigter Exportfall')
    ac.patch('/api/v1/admin/feedback/%d' % erledigt, json={'status': 'umgesetzt'})
    r = ac.get('/api/v1/admin/feedback/export')
    assert r.status_code == 200
    liste = r.json()
    ids = {x['id'] for x in liste}
    assert fid in ids and erledigt not in ids
    e = [x for x in liste if x['id'] == fid][0]
    assert {'id', 'art', 'titel', 'was', 'erwartet', 'passiert', 'ort', 'stimmen', 'erstellt'} <= set(e)
    txt = json.dumps(liste)
    for geheim in (ua['email'], ua['name'], ua['id'], fid_firma, 'Export Werke', 'SECRETGERAET', 'egon.privat@beispiel.de'):
        assert geheim not in txt
    assert 'benutzer_id' not in e and 'firma_id' not in e and 'absender_name' not in e


def test_api_schluessel_des_hauptadmins(admin):
    ac, _ = admin
    a, _ = neuer_nutzer()
    fid = _neu(a, 'Schluesseltest Meldung offen')
    lesen = ac.post('/api/v1/schluessel', json={'name': 'Agent lesen', 'rechte': 'lesen'}).json()['schluessel']
    schreiben = ac.post('/api/v1/schluessel', json={'name': 'Agent schreiben', 'rechte': 'schreiben'}).json()['schluessel']
    anon = TestClientAnonym()
    h = lambda k: {'Authorization': 'Bearer ' + k}  # noqa: E731
    assert anon.get('/api/v1/admin/feedback/export', headers=h(lesen)).status_code == 200
    assert anon.get('/api/v1/admin/feedback', headers=h(lesen)).status_code == 200
    assert anon.patch('/api/v1/admin/feedback/%d' % fid, json={'status': 'geprueft'}, headers=h(lesen)).status_code == 403
    assert anon.patch('/api/v1/admin/feedback/%d' % fid, json={'status': 'geprueft'}, headers=h(schreiben)).status_code == 200
    r = anon.post('/api/v1/admin/feedback/sammel', json={'aenderungen': [{'id': fid, 'thema': 'Agent'}]}, headers=h(schreiben))
    assert r.status_code == 200 and r.json()['ok'] == 1
    assert anon.get('/api/v1/admin/feedback', headers=h('ec_falsch')).status_code == 401
    # Schlüssel einer normalen Person: kein Zugriff
    n, _ = neuer_nutzer()
    kn = n.post('/api/v1/schluessel', json={'name': 'n', 'rechte': 'schreiben'}).json()['schluessel']
    assert anon.get('/api/v1/admin/feedback/export', headers=h(kn)).status_code == 403


def test_datenschutz_export_und_loeschen(admin):
    ac, _ = admin
    a, ua = neuer_nutzer('Lena Loeschen'); b, _ = neuer_nutzer()
    fid_firma = _firma(ac, 'Loesch Firma ' + uuid.uuid4().hex[:4], [ua])
    fid = _neu(a, 'Meldung bleibt anonym nach Loeschung')
    fremd = _neu(b, 'Fremde Meldung mit Stimme von Lena')
    ac.patch('/api/v1/admin/feedback/%d' % fremd, json={'oeffentlich': True})
    assert a.post('/api/v1/feedback/%d/stimme' % fremd).json()['stimmen'] == 2
    d = a.get('/api/v1/ich/export').json()
    assert [x['id'] for x in d['rueckmeldungen']] == [fid] and d['rueckmeldungen'][0]['was'].startswith('Meldung bleibt')
    assert fremd not in [x['id'] for x in d['rueckmeldungen']]
    assert a.post('/api/v1/ich/loeschen', json={'bestaetigung': ua['email']}).status_code == 200
    z = _zeile(fid)
    assert z['benutzer_id'] is None and z['firma_id'] is None and z['was'].startswith('Meldung bleibt')
    with db.tx() as cur:
        assert cur.execute('SELECT COUNT(*) FROM feedback_stimme WHERE benutzer_id = ?', ua['id']).fetchone()[0] == 0
    e = [x for x in ac.get('/api/v1/admin/feedback', params={'limit': 500}).json()['eintraege'] if x['id'] == fid][0]
    assert e['absender_name'] is None and e['firma'] is None
    assert fid_firma not in json.dumps(ac.get('/api/v1/admin/feedback/export').json())


def test_aehnlichkeit_funktion():
    assert feedback.aehnlichkeit('Einladen per Link', 'Einladung per Link geht nicht') > 0.3
    assert feedback.aehnlichkeit('Einladen per Link', 'Gantt Zoom springt') < 0.2
