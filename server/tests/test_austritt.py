"""Austritt mit Übergabe (Offboarding): Der Firmen-Admin sieht die Vorschau (Projektleitungen mit Nachfolge, offene Aufgaben), führt den Austritt in einer
Transaktion durch (Projektleitung, Aufgaben, Projekte, Firma, Sitzungen, Firmenschlüssel) und alles steht im Protokoll. Private Projekte bleiben bei der Person."""
import json
import uuid

import auth
import db
import firmen
import store
from conftest import neuer_nutzer
from test_projektleitung import firma_mit_admin, firmen_mitglied, neues_projekt, nachrichten, pmem, rollen, sync


def aufgabe(c, pk, owner, titel='Aufgabe', erledigt=False, ueber=None):
    tid = 'T' + uuid.uuid4().hex[:10]
    ch = [{'typ': 'task', 'id': tid, 'daten': {'title': titel, 'owner': owner, 'due': '2027-01-15', 'desc': 'Inhalt ' + tid}, 'projekt': pk}]
    if erledigt:
        ch.append({'typ': 'st_done', 'id': tid, 'daten': True, 'projekt': pk})
    if ueber:
        ch.append({'typ': 'st_ownerOv', 'id': tid, 'daten': ueber, 'projekt': pk})
    sync(c, *ch)
    return tid


def task_owner(tid):
    with db.tx() as cur:
        return (store._json_objekt(cur, 'task', tid) or {}).get('owner')


def ueberschreibung(tid):
    with db.tx() as cur:
        return store._json_objekt(cur, 'st_ownerOv', tid)


def szenario():
    """Firma mit Admin A; Person P (zweiter Admin, Projektleitung von pk1, Bearbeiterin in pk2), Kollege Q (Bearbeiter in pk1), B Projektleitung von pk2, privates Projekt von P."""
    f, ac, au = firma_mit_admin('Offboard')
    qc, qu = firmen_mitglied(f, name='Quentin Q')
    bc, bu = firmen_mitglied(f, name='Berta B')
    pc, pu, pk1 = neues_projekt(mitglieder=[(qu, 'Bearbeiter')], firma_von=f['id'])
    # pk2 gehört B (Firmenprojekt), P arbeitet mit
    pk2 = 'PL' + uuid.uuid4().hex[:8]
    kc = bc
    from test_projektleitung import kennen
    kennen(bu, pu)
    sync(bc, {'typ': 'proj', 'id': pk2, 'daten': {'name': 'Projekt zwei', 'pl': bu['kuerzel']}}, {'typ': 'pmem', 'id': pk2, 'daten': [[bu['kuerzel'], 'Owner'], [pu['kuerzel'], 'Bearbeiter']]})
    firmen.zuordnen(bu['id'], f['id'], 'mitglied')
    with db.tx() as cur:
        store.projekt_firma_setzen(cur, pk2, f['id'])
    # privates Projekt von P
    privat = 'PR' + uuid.uuid4().hex[:8]
    sync(pc, {'typ': 'proj', 'id': privat, 'daten': {'name': 'Mein Hausbau', 'art': 'privat'}})
    t_priv = aufgabe(pc, privat, pu['kuerzel'], 'Fliesen')
    ids = dict(
        a1=aufgabe(pc, pk1, pu['kuerzel'], 'P-Aufgabe eins'),
        a2=aufgabe(pc, pk1, pu['kuerzel'], 'P-Aufgabe zwei'),
        fertig=aufgabe(pc, pk1, pu['kuerzel'], 'schon erledigt', erledigt=True),
        q=aufgabe(pc, pk1, qu['kuerzel'], 'Q-Aufgabe'),
        ov=aufgabe(pc, pk1, qu['kuerzel'], 'zugewiesen per App', ueber=pu['kuerzel']),
        b=aufgabe(bc, pk2, pu['kuerzel'], 'P in Projekt zwei'),
        priv=t_priv)
    return dict(f=f, a=(ac, au), q=(qc, qu), b=(bc, bu), p=(pc, pu), pk1=pk1, pk2=pk2, privat=privat, t=ids)


def test_vorschau_zeigt_projektleitung_nachfolge_und_offene_aufgaben():
    s = szenario()
    ac = s['a'][0]
    pu, qu, bu = s['p'][1], s['q'][1], s['b'][1]
    r = ac.get('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt')
    assert r.status_code == 200, r.text
    d = r.json()
    assert d['kann_austreten'] and d['person']['id'] == pu['id'] and d['private_projekte'] >= 1 and 'Private Projekte' in d['privat_hinweis']
    p = {x['projekt']: x for x in d['projekte']}
    assert set(p) == {s['pk1'], s['pk2']}  # das private Projekt taucht nicht auf
    assert p[s['pk1']]['leitung'] and p[s['pk1']]['leitung_wechselt'] and p[s['pk1']]['vorschlag']['id'] == qu['id']
    assert p[s['pk1']]['offene_aufgaben'] == 3  # zwei eigene + die per App zugewiesene; die erledigte zählt nicht
    assert not p[s['pk2']]['leitung'] and p[s['pk2']]['weitere_leitung'] and p[s['pk2']]['vorschlag']['id'] == bu['id'] and p[s['pk2']]['offene_aufgaben'] == 1
    assert d['projekte'][0]['projekt'] == s['pk1']  # Projekte mit nötigem Wechsel zuerst
    ids = {k['id'] for k in d['kandidaten']}
    assert pu['id'] not in ids and {qu['id'], bu['id'], s['a'][1]['id']} <= ids
    assert d['offene_aufgaben'] == 4


def test_austritt_vollstaendiger_ablauf():
    s = szenario()
    ac, au = s['a']
    pc, pu = s['p']
    qc, qu = s['q']
    bc, bu = s['b']
    t = s['t']
    pk1, pk2 = s['pk1'], s['pk2']
    # P hat einen Firmenschlüssel (nur Firmen-Admins) und einen privaten Leseschlüssel
    kf = pc.post('/api/v1/schluessel', json={'name': 'Firmen-Auswertung', 'rechte': 'firma'}).json()
    kl = pc.post('/api/v1/schluessel', json={'name': 'Privat lesen', 'rechte': 'lesen'}).json()
    pc.get('/api/v1/auth/ich').status_code == 200
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {
        pk1: {'nachfolge': qu['id'], 'aufgaben': 'uebergeben'}, pk2: {'aufgaben': 'unzugewiesen'}}})
    assert r.status_code == 200, r.text
    erg = r.json()['ergebnis']
    assert erg['projekte'] == 1 and erg['aufgaben_uebergeben'] == 3 and erg['aufgaben_offen'] == 1 and erg['projekte_verlassen'] == 2 and erg['schluessel'] == 1
    # Projektleitung: Q ist jetzt Projektleitung von pk1, P ist raus; pk2 behält B
    assert rollen(pk1)[qu['id']] == 'Owner' and pu['id'] not in rollen(pk1)
    assert rollen(pk2)[bu['id']] == 'Owner' and pu['id'] not in rollen(pk2)
    assert pu['kuerzel'] not in [m[0] for m in pmem(pk1)] and [m[0] for m in pmem(pk1) if m[1] == 'Owner'] == [qu['kuerzel']]
    with db.tx() as cur:
        assert store._json_objekt(cur, 'proj', pk1)['pl'] == qu['kuerzel']
    # Aufgaben: übergeben an Q (auch die per App zugewiesene), die erledigte bleibt, in pk2 unzugewiesen
    assert task_owner(t['a1']) == qu['kuerzel'] and task_owner(t['a2']) == qu['kuerzel'] and task_owner(t['ov']) == qu['kuerzel']
    assert ueberschreibung(t['ov']) == qu['kuerzel']
    assert task_owner(t['fertig']) == pu['kuerzel']
    assert task_owner(t['q']) == qu['kuerzel']
    assert task_owner(t['b']) == ''
    # Konto bleibt als Privatperson, das private Projekt samt Aufgabe unberührt
    p = auth.find_user(uid=pu['id'])
    assert p['aktiv'] and not p['firma_id'] and not p['firma_rolle']
    assert rollen(s['privat'])[pu['id']] == 'Owner' and task_owner(t['priv']) == pu['kuerzel']
    # Sitzungen beendet, Firmenschlüssel widerrufen, privater Schlüssel bleibt
    assert pc.get('/api/v1/auth/ich').status_code == 401
    with db.tx() as cur:
        assert cur.execute('SELECT widerrufen FROM api_schluessel WHERE id = ?', kf['id']).fetchone()[0] == 1
        assert cur.execute('SELECT widerrufen FROM api_schluessel WHERE id = ?', kl['id']).fetchone()[0] == 0
    # Q wurde benachrichtigt (nur Zahl und Projekt, keine Aufgabentitel)
    msgs = nachrichten(qu['id'])
    txt = json.dumps(msgs, ensure_ascii=False)
    assert 'Projektleitung' in txt and '3 Aufgaben' in txt and 'P-Aufgabe' not in txt
    # Firmenprotokoll und Kontoaktivität
    pe = ac.get('/api/v1/firma/protokoll', params={'pro_seite': 200}).json()['eintraege']
    a = [e['aktion'] for e in pe]
    assert 'mitglied.austritt' in a and 'projekt.leitung_uebergabe' in a
    ein = next(e for e in pe if e['aktion'] == 'mitglied.austritt')
    assert ein['akteur'] == au['name'] and ein['details']['aufgaben_uebergeben'] == 3 and ein['details']['projekte'] == 2 and ein['details']['schluessel'] == 1
    assert 'P-Aufgabe' not in json.dumps(pe, ensure_ascii=False)
    # P meldet sich neu an und sieht den Austritt in der eigenen Kontoaktivität, aber kein Firmenprotokoll mehr
    from fastapi.testclient import TestClient
    import main
    c2 = TestClient(main.app)
    assert c2.post('/api/v1/auth/anmelden', json={'email': pu['email'], 'passwort': 'Geheim123!x'}).status_code == 200
    assert 'mitglied.austritt' in [e['aktion'] for e in c2.get('/api/v1/ich/aktivitaet').json()['eintraege']]
    assert c2.get('/api/v1/firma/protokoll').status_code == 403
    assert c2.get('/api/v1/auth/ich').json()['benutzer']['firma'] is None


def test_ohne_angaben_gilt_der_vorschlag():
    s = szenario()
    ac = s['a'][0]
    pu, qu, bu = s['p'][1], s['q'][1], s['b'][1]
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True})
    assert r.status_code == 200, r.text
    assert rollen(s['pk1'])[qu['id']] == 'Owner'
    assert task_owner(s['t']['a1']) == qu['kuerzel']
    assert task_owner(s['t']['b']) == bu['kuerzel']  # in pk2 gehen die Aufgaben an die bleibende Projektleitung


def test_nachfolge_ausserhalb_des_projekts_wird_bearbeiter_dann_projektleitung():
    s = szenario()
    ac = s['a'][0]
    pu, bu = s['p'][1], s['b'][1]
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {s['pk1']: {'nachfolge': bu['id']}}})
    assert r.status_code == 200, r.text
    assert rollen(s['pk1'])[bu['id']] == 'Owner'
    assert bu['kuerzel'] in [m[0] for m in pmem(s['pk1'])]
    assert task_owner(s['t']['a1']) == bu['kuerzel']


def test_ohne_bestaetigung_passiert_nichts():
    s = szenario()
    ac = s['a'][0]
    pu = s['p'][1]
    assert ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={}).status_code == 400
    assert auth.find_user(uid=pu['id'])['firma_id'] == s['f']['id']


def test_fremdfirma_bekommt_404_normale_mitglieder_und_privat_403():
    s = szenario()
    pu = s['p'][1]
    f2, a2, u2 = firma_mit_admin('Fremd')
    # Normales Mitglied: fehlt das Admin-Recht (403). Admin einer ANDEREN Firma: Person ist für ihn nicht auffindbar (404, wie eine unbekannte Kennung)
    q = s['q'][0]
    assert q.get('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt').status_code == 403
    assert q.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True}).status_code == 403
    r1 = a2.get('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt')
    r2 = a2.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True})
    unbekannt = a2.get('/api/v1/firma/mitglieder/' + 'gibt-es-nicht-' + uuid.uuid4().hex[:8] + '/austritt')
    assert r1.status_code == r2.status_code == unbekannt.status_code == 404
    assert r1.json() == unbekannt.json() == {'fehler': 'Nicht gefunden.'}  # keine Auskunft, ob die Person existiert
    assert a2.post('/api/v1/firma/mitglieder/' + pu['id'], json={'entfernen': True}).status_code == 404
    assert a2.post('/api/v1/firma/mitglieder/' + pu['id'], json={'firma_rolle': 'admin'}).status_code == 404
    privat, _ = neuer_nutzer('Nur Privat')
    assert privat.get('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt').status_code == 403
    assert auth.find_user(uid=pu['id'])['firma_id'] == s['f']['id']
    # Projekte einer anderen Firma lassen sich nicht in die Wahl einschmuggeln
    fremd_pk = 'PL' + uuid.uuid4().hex[:8]
    sync(a2, {'typ': 'proj', 'id': fremd_pk, 'daten': {'name': 'Fremdes Projekt'}})
    r = s['a'][0].post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {fremd_pk: {'aufgaben': 'unzugewiesen'}}})
    assert r.status_code == 404 and r.json() == {'fehler': 'Nicht gefunden.'}
    assert auth.find_user(uid=pu['id'])['firma_id'] == s['f']['id']


def test_gast_als_nachfolge_wird_abgelehnt_und_nichts_aendert_sich():
    s = szenario()
    ac = s['a'][0]
    pu, qu = s['p'][1], s['q'][1]
    gc, gu = firmen_mitglied(s['f'], name='Gast Gustav')
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET rolle = 'gast' WHERE id = ?", gu['id'])
    # Konto-Rolle Gast
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {s['pk1']: {'nachfolge': gu['id']}}})
    assert r.status_code == 400 and 'Gast' in r.json()['fehler']
    # Projektrolle Gast
    with db.tx() as cur:
        cur.execute("UPDATE projekt_mitglied SET rolle = 'Gast' WHERE projekt = ? AND benutzer_id = ?", s['pk1'], qu['id'])
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {s['pk1']: {'nachfolge': qu['id']}}})
    assert r.status_code == 400 and 'Gast' in r.json()['fehler']
    # Alles oder nichts: P ist noch da, Projektleitung und Aufgaben unverändert
    assert auth.find_user(uid=pu['id'])['firma_id'] == s['f']['id']
    assert rollen(s['pk1'])[pu['id']] == 'Owner' and task_owner(s['t']['a1']) == pu['kuerzel']
    # Nachfolge aus einer anderen Firma oder gesperrt
    f2, a2, u2 = firma_mit_admin('Anders')
    assert ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {s['pk1']: {'nachfolge': u2['id']}}}).status_code == 400


def test_alles_oder_nichts_bei_fehler_im_zweiten_projekt():
    s = szenario()
    ac = s['a'][0]
    pu, qu = s['p'][1], s['q'][1]
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {
        s['pk1']: {'nachfolge': qu['id']}, s['pk2']: {'nachfolge': 'gibt-es-nicht', 'aufgaben': 'uebergeben'}}})
    assert r.status_code == 400
    assert rollen(s['pk1'])[pu['id']] == 'Owner' and task_owner(s['t']['a1']) == pu['kuerzel']
    assert auth.find_user(uid=pu['id'])['firma_id'] == s['f']['id']
    assert r.json()['fehler'].startswith('Als Nachfolge')
    r = ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True, 'projekte': {s['pk1']: {'aufgaben': 'irgendwas'}}})
    assert r.status_code == 400


def test_letzter_firmen_admin_kann_nicht_austreten():
    f, ac, au = firma_mit_admin('Allein')
    r = ac.get('/api/v1/firma/mitglieder/' + au['id'] + '/austritt')
    assert r.status_code == 200 and r.json()['kann_austreten'] is False and 'mindestens einen Admin' in r.json()['grund']
    r = ac.post('/api/v1/firma/mitglieder/' + au['id'] + '/austritt', json={'bestaetigt': True})
    assert r.status_code == 400 and 'mindestens einen Admin' in r.json()['fehler']
    assert auth.find_user(uid=au['id'])['firma_id'] == f['id']
    # mit zweitem Admin geht es (auch für sich selbst)
    bc, bu = firmen_mitglied(f, rolle='admin', name='Zweiter Admin')
    assert ac.post('/api/v1/firma/mitglieder/' + au['id'] + '/austritt', json={'bestaetigt': True}).status_code == 200
    assert not auth.find_user(uid=au['id'])['firma_id']


def test_einstellungen_der_firma_verweisen_nicht_mehr_auf_die_person():
    s = szenario()
    ac = s['a'][0]
    pu, qu = s['p'][1], s['q'][1]
    ac.post('/api/v1/firma', json={'einstellungen': {'freigeber': pu['kuerzel'], 'org': {pu['id']: {'abt': 'Technik'}, qu['id']: {'abt': 'Technik', 'chef': pu['id'], 'vertr': pu['id']}}}})
    assert ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True}).status_code == 200
    c = firmen.hole(s['f']['id'])['einstellungen']
    assert c['freigeber'] == '' and pu['id'] not in c['org'] and 'chef' not in c['org'][qu['id']] and 'vertr' not in c['org'][qu['id']]


def test_einladungen_der_person_werden_zurueckgezogen():
    s = szenario()
    ac = s['a'][0]
    pc, pu = s['p']
    code = pc.post('/api/v1/einladungen', json={'firma': True, 'max': 5}).json()['code']
    assert ac.post('/api/v1/firma/mitglieder/' + pu['id'] + '/austritt', json={'bestaetigt': True}).status_code == 200
    assert auth.get_invite(code)['widerrufen']
