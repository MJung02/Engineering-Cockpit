"""SCIM 2.0 (server/scim.py): Schlüssel je Firma, Benutzer anlegen, ändern, sperren, entfernen; nur eigene Domains und eigene Mitglieder.
Privat: private Konten mit Firmenadresse werden übernommen, Konten anderer Firmen nie. Firma: letzter Admin geschützt, Nachfolge der Projektleitung."""
import uuid

from fastapi.testclient import TestClient

import auth
import db
import firmen
import main
from conftest import kennen, neuer_nutzer

S_USER = 'urn:ietf:params:scim:schemas:core:2.0:User'


def firma_mit_scim():
    """Firma mit Domain, Firmen-Admin und SCIM-Schlüssel -> (Firma, Admin-Client, Admin, SCIM-Client, Domain)."""
    dom = 'f' + uuid.uuid4().hex[:8] + '.example'
    f = firmen.anlegen('SCIM ' + dom, domains=dom)
    c, u = neuer_nutzer('Ada Admin')
    firmen.zuordnen(u['id'], f['id'], 'admin')
    r = c.post('/api/v1/firma/scim')
    assert r.status_code == 200, r.text
    tok = r.json()['schluessel']
    assert tok.startswith('scim_') and r.json()['url'].endswith('/scim/v2')
    s = TestClient(main.app)
    s.headers.update({'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/scim+json'})
    return f, c, u, s, dom


def neu(s, dom, name='Bea Berg', **x):
    body = dict({'schemas': [S_USER], 'userName': name.split()[0].lower() + '.' + uuid.uuid4().hex[:5] + '@' + dom,
                 'name': {'givenName': name.split()[0], 'familyName': name.split()[-1]}, 'active': True, 'externalId': 'ext-' + uuid.uuid4().hex[:6]}, **x)
    return s.post('/scim/v2/Users', json=body)


def test_schluessel_nur_fuer_firmen_admins_und_falscher_schluessel():
    f, c, u, s, dom = firma_mit_scim()
    c2, _ = neuer_nutzer('Paul Privat')
    assert c2.post('/api/v1/firma/scim').status_code == 403
    st = c.get('/api/v1/firma/scim').json()
    assert st['aktiv'] and st['anfang'].startswith('scim_') and 'schluessel' not in st
    falsch = TestClient(main.app)
    r = falsch.get('/scim/v2/Users', headers={'Authorization': 'Bearer scim_falsch'})
    assert r.status_code == 401 and r.json()['schemas'] == ['urn:ietf:params:scim:api:messages:2.0:Error']
    assert s.get('/scim/v2/ServiceProviderConfig').json()['patch']['supported'] is True
    # neuer Schlüssel ersetzt den alten sofort
    tok2 = c.post('/api/v1/firma/scim').json()['schluessel']
    assert s.get('/scim/v2/Users').status_code == 401
    assert TestClient(main.app).get('/scim/v2/Users', headers={'Authorization': 'Bearer ' + tok2}).status_code == 200
    assert c.delete('/api/v1/firma/scim').json() == {'aktiv': False}
    assert TestClient(main.app).get('/scim/v2/Users', headers={'Authorization': 'Bearer ' + tok2}).status_code == 401


def test_anlegen_lesen_filtern():
    f, c, u, s, dom = firma_mit_scim()
    r = neu(s, dom, 'Bea Berg')
    assert r.status_code == 201, r.text
    d = r.json()
    assert d['active'] is True and d['displayName'] == 'Bea Berg' and d['userName'].endswith('@' + dom) and d['externalId'].startswith('ext-')
    m = auth.find_user(uid=d['id'])
    assert m['firma_id'] == f['id'] and m['firma_rolle'] == 'mitglied'
    assert s.get('/scim/v2/Users/' + d['id']).json()['userName'] == d['userName']
    l1 = s.get('/scim/v2/Users', params={'filter': 'userName eq "%s"' % d['userName'].upper()}).json()
    assert l1['totalResults'] == 1 and l1['Resources'][0]['id'] == d['id']
    l2 = s.get('/scim/v2/Users', params={'filter': 'externalId eq "%s"' % d['externalId']}).json()
    assert [x['id'] for x in l2['Resources']] == [d['id']]
    assert s.get('/scim/v2/Users', params={'filter': 'title co "x"'}).json()['scimType'] == 'invalidFilter'
    alle = s.get('/scim/v2/Users').json()
    assert alle['totalResults'] == 2 and {x['id'] for x in alle['Resources']} == {d['id'], u['id']}   # Admin + Bea, sonst niemand


def test_nur_domains_der_firma_und_keine_doppelten():
    f, c, u, s, dom = firma_mit_scim()
    r = s.post('/scim/v2/Users', json={'userName': 'max@gmail.com', 'name': {'givenName': 'Max'}})
    assert r.status_code == 400 and 'Domain' in r.json()['detail']
    d = neu(s, dom).json()
    r = s.post('/scim/v2/Users', json={'userName': d['userName']})
    assert r.status_code == 409 and r.json()['scimType'] == 'uniqueness'


def test_privates_konto_wird_uebernommen_konto_anderer_firma_nie():
    f, c, u, s, dom = firma_mit_scim()
    cp, up = neuer_nutzer('Pia Privat')
    adr = 'pia.' + uuid.uuid4().hex[:5] + '@' + dom
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET email = ? WHERE id = ?', adr, up['id'])
    r = s.post('/scim/v2/Users', json={'userName': adr})
    assert r.status_code == 201 and r.json()['id'] == up['id']
    assert auth.find_user(uid=up['id'])['firma_id'] == f['id']
    # Konto einer anderen Firma mit einer Adresse dieser Domain: bleibt, wo es ist
    f2, c2, u2, s2, dom2 = firma_mit_scim()
    adr2 = 'olli.' + uuid.uuid4().hex[:5] + '@' + dom
    co, uo = neuer_nutzer('Olli Other')
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET email = ? WHERE id = ?', adr2, uo['id'])
    firmen.zuordnen(uo['id'], f2['id'])
    r = s.post('/scim/v2/Users', json={'userName': adr2})
    assert r.status_code == 409 and auth.find_user(uid=uo['id'])['firma_id'] == f2['id']


def test_sperren_entsperren_und_name_per_patch_wie_entra():
    f, c, u, s, dom = firma_mit_scim()
    d = neu(s, dom, 'Carl Clausen').json()
    # Person meldet sich an (Passwort setzen), dann sperrt das Verzeichnis
    auth.set_password(d['id'], 'Geheim123!x')
    cc = TestClient(main.app)
    assert cc.post('/api/v1/auth/anmelden', json={'email': d['userName'], 'passwort': 'Geheim123!x'}).status_code == 200
    assert cc.get('/api/v1/auth/ich').status_code == 200
    r = s.patch('/scim/v2/Users/' + d['id'], json={'schemas': ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
                                                   'Operations': [{'op': 'Replace', 'path': 'active', 'value': 'False'}]})
    assert r.status_code == 200 and r.json()['active'] is False
    assert cc.get('/api/v1/auth/ich').status_code == 401   # Sitzung beendet
    r = s.patch('/scim/v2/Users/' + d['id'], json={'Operations': [{'op': 'replace', 'value': {'active': True, 'name.givenName': 'Carla'}}]})
    assert r.json()['active'] is True and r.json()['displayName'] == 'Carla Clausen'
    r = s.patch('/scim/v2/Users/' + d['id'], json={'Operations': [{'op': 'Replace', 'path': 'emails[type eq "work"].value', 'value': 'carla@' + dom}]})
    assert r.json()['userName'] == 'carla@' + dom
    r = s.patch('/scim/v2/Users/' + d['id'], json={'Operations': [{'op': 'Replace', 'path': 'userName', 'value': 'carla@gmail.com'}]})
    assert r.status_code == 400


def test_put_ersetzt_name_und_status():
    f, c, u, s, dom = firma_mit_scim()
    d = neu(s, dom, 'Dora Dahl').json()
    r = s.put('/scim/v2/Users/' + d['id'], json={'userName': d['userName'], 'name': {'givenName': 'Dora', 'familyName': 'Dahl-Ek'}, 'active': False})
    assert r.status_code == 200 and r.json()['displayName'] == 'Dora Dahl-Ek' and r.json()['active'] is False


def test_loeschen_sperrt_und_nimmt_aus_der_firma():
    f, c, u, s, dom = firma_mit_scim()
    d = neu(s, dom, 'Emil Ernst').json()
    assert s.delete('/scim/v2/Users/' + d['id']).status_code == 204
    m = auth.find_user(uid=d['id'])
    assert not m['aktiv'] and m['firma_id'] is None
    assert s.get('/scim/v2/Users/' + d['id']).status_code == 404


def test_fremde_firma_sieht_nichts():
    f, c, u, s, dom = firma_mit_scim()
    f2, c2, u2, s2, dom2 = firma_mit_scim()
    d = neu(s, dom).json()
    for r in (s2.get('/scim/v2/Users/' + d['id']), s2.patch('/scim/v2/Users/' + d['id'], json={'Operations': [{'op': 'replace', 'path': 'active', 'value': False}]}),
              s2.delete('/scim/v2/Users/' + d['id'])):
        assert r.status_code == 404
    assert auth.find_user(uid=d['id'])['aktiv']
    assert s2.get('/scim/v2/Users', params={'filter': 'userName eq "%s"' % d['userName']}).json()['totalResults'] == 0


def test_letzter_admin_wird_nicht_gesperrt():
    f, c, u, s, dom = firma_mit_scim()
    r = s.patch('/scim/v2/Users/' + u['id'], json={'Operations': [{'op': 'replace', 'path': 'active', 'value': False}]})
    assert r.status_code == 400 and r.json()['scimType'] == 'mutability'
    assert s.delete('/scim/v2/Users/' + u['id']).status_code == 400
    assert auth.find_user(uid=u['id'])['aktiv']


def test_sperren_setzt_nachfolge_der_projektleitung():
    f, c, u, s, dom = firma_mit_scim()
    d = neu(s, dom, 'Finn Fuchs').json()
    auth.set_password(d['id'], 'Geheim123!x')
    cf = TestClient(main.app)
    assert cf.post('/api/v1/auth/anmelden', json={'email': d['userName'], 'passwort': 'Geheim123!x'}).status_code == 200
    uf = auth.find_user(uid=d['id'])
    kennen(uf, u)
    pk = 'SC' + uuid.uuid4().hex[:6]
    r = cf.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk, 'pl': uf['kuerzel']}},
                                                      {'typ': 'pmem', 'id': pk, 'daten': [[uf['kuerzel'], 'Owner'], [u['kuerzel'], 'Bearbeiter']]}]})
    assert r.json()['abgelehnt'] == 0, r.json()
    s.patch('/scim/v2/Users/' + d['id'], json={'Operations': [{'op': 'replace', 'path': 'active', 'value': False}]})
    with db.tx() as cur:
        rollen = {x[0]: x[1] for x in cur.execute('SELECT benutzer_id, rolle FROM projekt_mitglied WHERE projekt = ?', pk).fetchall()}
    assert rollen[u['id']] == 'Owner'


def test_gruppen_leer_und_nicht_unterstuetzt():
    f, c, u, s, dom = firma_mit_scim()
    assert s.get('/scim/v2/Groups').json()['totalResults'] == 0
    assert s.post('/scim/v2/Groups', json={'displayName': 'Konstruktion'}).status_code == 501
