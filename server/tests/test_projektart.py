"""Projektart: Firmenprojekt oder privates Projekt.
Wer zu einer Firma gehört, wählt beim Anlegen (art 'firma' = Standard, 'privat'). Der Server wertet das nur beim ERSTEN Anlegen aus.
Danach ändert die Synchronisierung die Art nie. Umwandeln darf nur die Projektleitung, nur von Privat zu Firma, nie zurück.
Privat: keine Firmen-Admins, keine Firmen-Nachfolge, und der Start-Nachtrag für Altbestand macht ein bewusst privates Projekt nicht zur Firma."""
import json
import uuid

import db
import firmen
import store
from conftest import neuer_nutzer


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def firma_person(rolle='mitglied', fid=None, name='Firmenperson'):
    c, u = neuer_nutzer(name)
    if fid is None:
        fid = firmen.anlegen('Firma ' + uuid.uuid4().hex[:6])['id']
    firmen.zuordnen(u['id'], fid, rolle)
    return c, u, fid


def anlegen(c, art=None, pk=None):
    pk = pk or 'PA' + uuid.uuid4().hex[:8]
    daten = {'name': 'Projekt ' + pk}
    if art:
        daten['art'] = art
    r = sync(c, {'typ': 'proj', 'id': pk, 'daten': daten})
    assert r['abgelehnt'] == 0, r
    return pk


def firma_von(pk):
    with db.tx() as cur:
        return store.projekt_firma(cur, pk)


def art_im_objekt(pk):
    with db.tx() as cur:
        return (store._json_objekt(cur, 'proj', pk) or {}).get('art')


def test_firmenperson_standard_ist_firmenprojekt():
    c, u, fid = firma_person()
    pk = anlegen(c)  # ohne Angabe: Firmenprojekt
    assert firma_von(pk) == fid and art_im_objekt(pk) == 'firma'
    pk2 = anlegen(c, 'firma')
    assert firma_von(pk2) == fid and art_im_objekt(pk2) == 'firma'


def test_firmenperson_waehlt_privat():
    c, u, fid = firma_person()
    pk = anlegen(c, 'privat')
    assert firma_von(pk) is None and art_im_objekt(pk) == 'privat'
    # sie bleibt Projektleitung, und das Projekt erscheint nicht in der Firmenliste
    with db.tx() as cur:
        assert store.rolle_im_projekt(cur, pk, u['id']) == 'Owner'
    ca, ua, _ = firma_person('admin', fid, 'Firmen-Admin')
    assert pk not in [p['projekt'] for p in ca.get('/api/v1/firma/projekte').json()]


def test_privatperson_bekommt_nie_eine_firma_auch_bei_art_firma():
    c, u = neuer_nutzer('Privat')
    pk = anlegen(c, 'firma')  # Privatpersonen sehen die Wahl nicht; ein manipulierter Wert wird ignoriert
    assert firma_von(pk) is None and art_im_objekt(pk) == 'privat'
    pk2 = anlegen(c)
    assert firma_von(pk2) is None and art_im_objekt(pk2) == 'privat'


def test_spaeter_aendern_per_sync_wird_ignoriert():
    c, u, fid = firma_person()
    priv = anlegen(c, 'privat')
    fa = anlegen(c, 'firma')
    sync(c, {'typ': 'proj', 'id': priv, 'daten': {'name': 'Umbenannt', 'art': 'firma'}},
         {'typ': 'proj', 'id': fa, 'daten': {'name': 'Umbenannt', 'art': 'privat'}})
    assert firma_von(priv) is None and art_im_objekt(priv) == 'privat'
    assert firma_von(fa) == fid and art_im_objekt(fa) == 'firma'
    # die übrigen Änderungen kommen trotzdem an
    with db.tx() as cur:
        assert store._json_objekt(cur, 'proj', priv)['name'] == 'Umbenannt'


def test_umwandeln_nur_projektleitung_nur_privat_zu_firma():
    c, u, fid = firma_person()
    pk = anlegen(c, 'privat')
    # Fremde und Nicht-Leitung dürfen nicht
    c2, u2, _ = firma_person('mitglied', fid, 'Kollege')
    assert c2.post('/api/v1/projekte/%s/in-firma-umwandeln' % pk).status_code == 403
    assert c2.get('/api/v1/projekte/%s/art' % pk).status_code == 403
    r = c.get('/api/v1/projekte/%s/art' % pk)
    assert r.json() == {'art': 'privat', 'firma': None, 'kann_umwandeln': True}
    r = c.post('/api/v1/projekte/%s/in-firma-umwandeln' % pk)
    assert r.status_code == 200 and r.json()['art'] == 'firma'
    assert firma_von(pk) == fid and art_im_objekt(pk) == 'firma'
    info = c.get('/api/v1/projekte/%s/art' % pk).json()
    assert info['art'] == 'firma' and info['firma'].startswith('Firma ') and info['kann_umwandeln'] is False
    # zurück zu Privat gibt es nicht: weder per Endpunkt noch per Synchronisierung
    assert c.post('/api/v1/projekte/%s/in-firma-umwandeln' % pk).status_code == 409
    sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'x', 'art': 'privat'}})
    assert firma_von(pk) == fid and art_im_objekt(pk) == 'firma'


def test_umwandeln_ohne_firma_geht_nicht():
    c, u = neuer_nutzer('Nur privat')
    pk = anlegen(c)
    assert c.get('/api/v1/projekte/%s/art' % pk).json()['kann_umwandeln'] is False
    assert c.post('/api/v1/projekte/%s/in-firma-umwandeln' % pk).status_code == 403
    assert firma_von(pk) is None


def test_umwandeln_leitung_muss_projektleitung_sein():
    c, u, fid = firma_person()
    pk = anlegen(c, 'privat')
    # Bearbeiter derselben Firma im Projekt: nicht die Projektleitung
    c2, u2, _ = firma_person('mitglied', fid, 'Bearbeiter')
    with db.tx() as cur:
        store.mitglied_dazu(cur, pk, u2['id'], 'Bearbeiter')
    assert c2.get('/api/v1/projekte/%s/art' % pk).json()['kann_umwandeln'] is False
    assert c2.post('/api/v1/projekte/%s/in-firma-umwandeln' % pk).status_code == 403
    assert firma_von(pk) is None


def test_privates_projekt_ohne_firmen_nachfolge_und_ohne_firmenadmin():
    c, u, fid = firma_person()
    pk = anlegen(c, 'privat')
    ca, ua, _ = firma_person('admin', fid, 'Firmen-Admin')
    # Firmen-Admin kann die Leitung nicht festlegen und das Projekt nicht übernehmen
    assert ca.post('/api/v1/firma/projekte/%s/leitung' % pk, json={'benutzer': ua['id']}).status_code == 404  # kein Firmenprojekt: nicht auffindbar
    with db.tx() as cur:
        assert store.uebernehmen_darf(cur, ua, pk) is not None
        assert store.ist_firmen_admin(ua, store.projekt_firma(cur, pk)) is False


def test_nachtragen_macht_privates_projekt_nicht_zur_firma_aber_altbestand_schon():
    c, u, fid = firma_person()
    priv = anlegen(c, 'privat')
    alt = anlegen(c, 'firma')
    ohne = anlegen(c, 'firma')
    # Altbestand simulieren: Einträge weg; „alt“ ohne Angabe von art, „ohne“ mit art firma
    with db.tx() as cur:
        for pk in (alt, ohne):
            cur.execute('DELETE FROM projekt_firma WHERE projekt = ?', pk)
        d = store._json_objekt(cur, 'proj', alt); d.pop('art')
        store._json_schreiben(cur, 'proj', alt, d)
    store.projekt_firma_nachtragen()
    assert firma_von(priv) is None
    assert firma_von(alt) == fid and firma_von(ohne) == fid


def test_einladen_vor_dem_ersten_speichern_macht_privates_projekt_nicht_zur_firma():
    c, u, fid = firma_person()
    pk = 'PA' + uuid.uuid4().hex[:8]  # noch nicht beim Server
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Bearbeiter', 'email': 'x%s@test.de' % uuid.uuid4().hex[:6]})
    assert r.status_code == 200, r.text
    assert firma_von(pk) is None
    anlegen(c, 'privat', pk)
    assert firma_von(pk) is None and art_im_objekt(pk) == 'privat'
    pk2 = 'PA' + uuid.uuid4().hex[:8]
    c.post('/api/v1/einladungen', json={'projekt': pk2, 'projektRolle': 'Bearbeiter', 'email': 'x%s@test.de' % uuid.uuid4().hex[:6]})
    anlegen(c, None, pk2)
    assert firma_von(pk2) == fid
