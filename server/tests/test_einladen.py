"""Einladen: Weg per Mail (an die Adresse gebunden), Link teilen, Projektrollen, offene Einladungen, erneut senden, zurückziehen."""
import datetime as dt
import time
import uuid

import pytest
from fastapi.testclient import TestClient

import abo
import auth
import db
import firmen
import mail
import main
import store
from config import CFG
from conftest import neuer_nutzer


@pytest.fixture
def postausgang(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', 'smtp.test')
    monkeypatch.setitem(CFG, 'basis_url', 'https://cockpit.test')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    yield gesendet


def warte(liste, n=1):
    for _ in range(50):
        if len(liste) >= n:
            return
        time.sleep(0.02)


def adresse():
    return 'gast-' + uuid.uuid4().hex[:8] + '@extern.example'


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def projekt(name='Leitung'):
    """Projekt mit eigener Projektleitung; gibt (Client, Benutzer, Projektschlüssel) zurück."""
    pk = 'PE' + uuid.uuid4().hex[:8]
    c, u = neuer_nutzer(name + ' ' + pk)
    sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt Einladen', 'pl': u['kuerzel']}}, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Owner']]})
    return c, u, pk


def mit_rolle(c, pk, rolle, name='Mitglied'):
    """Neue Person, die über eine einmalige Einladung mit dieser Projektrolle ins Projekt kommt."""
    code = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': rolle}).json()['code']
    return neuer_nutzer(name + ' ' + rolle, einladung=code)


def rolle_von(pk, uid):
    with db.tx() as cur:
        return store.rolle_im_projekt(cur, pk, uid)


def registrieren(email, code):
    c = TestClient(main.app)
    r = c.post('/api/v1/auth/registrieren', json={'email': email, 'name': 'Eingeladene Person', 'passwort': 'Geheim123!x', 'zustimmung': True, 'einladung': code})
    return c, r


# ---------- Per E-Mail ----------

def test_mail_einladung_ist_an_die_adresse_gebunden(postausgang):
    c, u, pk = projekt()
    a = adresse()
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser', 'emails': a, 'nachricht': 'Schau mal rein.'})
    assert r.status_code == 200, r.text
    e = r.json()['einladungen'][0]
    assert e['status'] == 'eingeladen' and e['gesendet'] is True and e['link'] == 'https://cockpit.test/#einladung=' + e['code']
    warte(postausgang)
    text = postausgang[-1].get_content()
    assert postausgang[-1]['To'] == a and u['name'] in text and 'Leser' in text and 'Darf nur lesen' in text and 'Schau mal rein.' in text and e['link'] in text
    inv = auth.get_invite(e['code'])
    assert inv['email'] == a and inv['max_nutzung'] == 1
    tage = (inv['ablauf'] - auth._now()).total_seconds() / 86400
    assert 6.9 < tage < 7.1                                          # Standard: 7 Tage
    # fremde Adresse: Registrierung und Annahme scheitern mit verständlichem Text
    _, r2 = registrieren(adresse(), e['code'])
    assert r2.status_code == 403 and 'gilt nur für die Adresse' in r2.text
    fremd, _ = neuer_nutzer('Fritz Fremd')
    r3 = fremd.post('/api/v1/einladungen/' + e['code'] + '/annehmen')
    assert r3.status_code == 403 and 'gilt nur für die Adresse' in r3.text and u['name'] in r3.text
    # richtige Adresse: Konto anlegen klappt, Rolle stimmt, danach ist die Einladung verbraucht
    neu, r4 = registrieren(a.upper(), e['code'])
    assert r4.status_code == 200, r4.text
    assert rolle_von(pk, r4.json()['benutzer']['id']) == 'Leser'
    _, r5 = registrieren(a, e['code'])
    assert r5.status_code in (403, 409)
    pr = TestClient(main.app).get('/api/v1/einladungen/' + e['code']).json()
    assert pr['ok'] is False and 'benutzt' in pr['grund']


def test_mail_einladung_vorhandenes_konto_nimmt_an(postausgang):
    c, u, pk = projekt()
    b, ub = neuer_nutzer('Vera Vorhanden')
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Mitwirkender', 'emails': [ub['email']]}).json()
    code = r['einladungen'][0]['code']
    assert b.post('/api/v1/einladungen/' + code + '/annehmen').json()['projekt'] == {'key': pk, 'rolle': 'Mitwirkender'}
    assert rolle_von(pk, ub['id']) == 'Mitwirkender'


def test_mehrere_adressen_je_eine_einladung(postausgang):
    c, u, pk = projekt()
    a1, a2 = adresse(), adresse()
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': a1 + ',\n' + a2 + '; kaputt'}).json()
    st = [e['status'] for e in r['einladungen']]
    assert st == ['eingeladen', 'eingeladen', 'ungueltig'] and r['gesendet'] == 2
    assert r['einladungen'][0]['code'] != r['einladungen'][1]['code']


def test_ohne_smtp_link_zum_kopieren():
    c, u, pk = projekt()
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': adresse()}).json()
    assert r['mail'] is False and r['gesendet'] == 0
    e = r['einladungen'][0]
    assert e['gesendet'] is False and e['code'] in e['link'] and e['pfad'] == '#einladung=' + e['code']


def test_gleiche_firma_wird_direkt_hinzugefuegt(admin, postausgang):
    a, _ = admin
    f = a.post('/api/v1/admin/firmen', json={'name': 'Direkt GmbH ' + uuid.uuid4().hex[:4]}).json()
    c, u, pk = projekt('Dora Direkt')
    kol, uk = neuer_nutzer('Kai Kollege')
    ext, ue = neuer_nutzer('Egon Extern')
    firmen.zuordnen(u['id'], f['id'], 'admin'); firmen.zuordnen(uk['id'], f['id'], 'mitglied')
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': [uk['email'], ue['email']], 'projektRolle': 'Bearbeiter'}).json()
    s = {e['email']: e for e in r['einladungen']}
    assert s[uk['email']]['status'] == 'hinzugefuegt' and rolle_von(pk, uk['id']) == 'Bearbeiter'
    # andere Firma bzw. Privatkonto: normale Einladung (der Server verrät nicht, ob es dort ein Konto gibt)
    assert s[ue['email']]['status'] == 'eingeladen' and rolle_von(pk, ue['id']) is None
    r2 = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': [uk['email']]}).json()
    assert r2['einladungen'][0]['status'] == 'schon_mitglied'


# ---------- Link teilen ----------

def test_link_standard_einmal_sieben_tage_mit_optionen():
    c, u, pk = projekt()
    r = c.post('/api/v1/einladungen', json={'projekt': pk}).json()
    inv = auth.get_invite(r['code'])
    assert inv['max_nutzung'] == 1 and inv['email'] is None and 6.9 < (inv['ablauf'] - auth._now()).total_seconds() / 86400 < 7.1
    assert r['link'].endswith('#einladung=' + r['code']) and len(r['code']) >= 12  # Server-Code, nicht erratbar
    o = auth.get_invite(c.post('/api/v1/einladungen', json={'projekt': pk, 'tage': 30, 'max': 0, 'domain': '@Firma.de'}).json()['code'])
    assert o['max_nutzung'] == 0 and o['domain'] == 'firma.de' and 29.9 < (o['ablauf'] - auth._now()).total_seconds() / 86400 < 30.1
    # Client-Codes werden nicht mehr übernommen
    assert c.post('/api/v1/einladungen', json={'projekt': pk, 'code': 'ec-abcdef'}).json()['code'] != 'ec-abcdef'


def test_einmaliger_link_gilt_nur_fuer_eine_person():
    c, u, pk = projekt()
    code = c.post('/api/v1/einladungen', json={'projekt': pk}).json()['code']
    x, _ = neuer_nutzer('Xaver'); y, _ = neuer_nutzer('Yvonne')
    assert x.post('/api/v1/einladungen/' + code + '/annehmen').status_code == 200
    r = y.post('/api/v1/einladungen/' + code + '/annehmen')
    assert r.status_code == 403 and 'benutzt' in r.text
    assert auth.use_invite(code) is False  # auch der Zähler selbst ist atomar


# ---------- Rollen ----------

def test_rollen_mapping_alt_und_neu():
    c, u, pk = projekt()
    erwartet = {'Mitglied': 'Bearbeiter', 'Projektleitung': 'Owner', 'Gast (extern, nur dieses Projekt)': 'Gast', 'Gast': 'Gast', 'Owner': 'Owner',
                'Bearbeiter': 'Bearbeiter', 'Mitwirkender': 'Mitwirkender', 'Leser': 'Leser', None: 'Bearbeiter'}
    for alt, neu in erwartet.items():
        code = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': alt}).json()['code']
        info = TestClient(main.app).get('/api/v1/einladungen/' + code).json()
        assert info['projektRolle'] == neu, alt
        _, ub = neuer_nutzer('Rolle ' + neu, einladung=code)
        assert rolle_von(pk, ub['id']) == neu
    assert c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Chefchen'}).status_code == 400
    # alter Datensatz mit Altwert wird beim Lesen sauber abgebildet
    code = auth.create_invite(u['id'], 'nutzer', pk, 'Mitglied')
    x, ux = neuer_nutzer('Alter Wert')
    assert x.post('/api/v1/einladungen/' + code + '/annehmen').json()['projekt']['rolle'] == 'Bearbeiter'


def test_annahmeseite_zeigt_wer_was_und_bis_wann():
    c, u, pk = projekt('Anna Absender')
    code = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Bearbeiter', 'emails': [adresse()]}).json()['einladungen'][0]['code']
    i = TestClient(main.app).get('/api/v1/einladungen/' + code).json()
    assert i['ok'] and i['von'] == u['name'] and i['zielName'] == 'Projekt Einladen' and i['ziel'] == 'projekt'
    assert i['rolleName'] == 'Bearbeiter' and 'einladen' in i['rolleText'] and i['email'] and i['ablauf'] and i['einmalig'] is True


def test_projektleitung_vergibt_nur_die_projektleitung():
    c, u, pk = projekt()
    b, ub = mit_rolle(c, pk, 'Bearbeiter')
    r = b.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Projektleitung'})
    assert r.status_code == 403 and 'Projektleitung' in r.text
    assert b.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Owner', 'emails': [adresse()]}).status_code == 403
    assert b.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser'}).status_code == 200
    assert c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Projektleitung'}).status_code == 200


@pytest.mark.parametrize('rolle', ['Mitwirkender', 'Leser', 'Gast'])
def test_nur_projektleitung_und_bearbeiter_laden_ein(rolle):
    c, u, pk = projekt()
    x, ux = mit_rolle(c, pk, rolle)
    r = x.post('/api/v1/einladungen', json={'projekt': pk})
    assert r.status_code == 403
    assert x.post('/api/v1/einladungen', json={'projekt': pk, 'emails': [adresse()]}).status_code == 403
    assert x.get('/api/v1/einladungen', params={'projekt': pk}).status_code == 403


# ---------- Offene Einladungen ----------

def test_offene_einladungen_nur_fuer_berechtigte():
    c, u, pk = projekt()
    b, ub = mit_rolle(c, pk, 'Bearbeiter')
    leser, _ = mit_rolle(c, pk, 'Leser')
    a1 = adresse()
    c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser', 'emails': a1})
    c.post('/api/v1/einladungen', json={'projekt': pk})
    eigene = b.post('/api/v1/einladungen', json={'projekt': pk}).json()['code']
    liste = c.get('/api/v1/einladungen', params={'projekt': pk}).json()
    assert len(liste) == 3 and {e['art'] for e in liste} == {'mail', 'link'} and all(e['darf'] and e['code'] for e in liste)
    mail_e = [e for e in liste if e['art'] == 'mail'][0]
    assert mail_e['email'] == a1 and mail_e['rolle'] == 'Leser' and mail_e['von'] == u['name'] and mail_e['max'] == 1 and mail_e['genutzt'] == 0
    # Bearbeiter sieht alle, verwaltet aber nur die eigenen
    lb = b.get('/api/v1/einladungen', params={'projekt': pk}).json()
    assert len(lb) == 3 and [e['code'] for e in lb if e['code']] == [eigene]
    # Leser und Fremde: keine Einsicht
    assert leser.get('/api/v1/einladungen', params={'projekt': pk}).status_code == 403
    fremd, _ = neuer_nutzer('Frieda Fremd')
    assert fremd.get('/api/v1/einladungen', params={'projekt': pk}).status_code == 403
    assert fremd.get('/api/v1/einladungen').json() == []              # eigene Liste enthält keine fremden Einladungen
    # benutzte und zurückgezogene verschwinden aus der Liste
    code = [e['code'] for e in liste if e['art'] == 'link'][0]
    x, _ = neuer_nutzer('Nutzer Eins', einladung=code)
    assert code not in [e['code'] for e in c.get('/api/v1/einladungen', params={'projekt': pk}).json()]


def test_fremde_firma_sieht_und_aendert_fremde_einladungen_nicht(admin):
    a, _ = admin
    f1 = a.post('/api/v1/admin/firmen', json={'name': 'Eins GmbH ' + uuid.uuid4().hex[:4]}).json()
    f2 = a.post('/api/v1/admin/firmen', json={'name': 'Zwei AG ' + uuid.uuid4().hex[:4]}).json()
    c, u, pk = projekt('Erna Eins')
    z, uz = neuer_nutzer('Zora Zwei')
    firmen.zuordnen(u['id'], f1['id'], 'admin'); firmen.zuordnen(uz['id'], f2['id'], 'admin')
    code = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': [adresse()]}).json()['einladungen'][0]['code']
    assert z.get('/api/v1/einladungen', params={'projekt': pk}).status_code == 403
    assert z.get('/api/v1/einladungen').json() == []
    assert z.delete('/api/v1/einladungen/' + code).status_code == 403
    assert z.post('/api/v1/einladungen/' + code + '/erneut').status_code == 403
    assert auth.get_invite(code)['widerrufen'] is False
    # Firmen-Admin einer anderen Firma darf auch nicht ins fremde Projekt einladen
    assert z.post('/api/v1/einladungen', json={'projekt': pk}).status_code == 403


# ---------- Erneut senden und Zurückziehen ----------

def test_erneut_senden_widerruft_den_alten_code(postausgang):
    c, u, pk = projekt()
    a = adresse()
    alt = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Mitwirkender', 'emails': a, 'tage': 3}).json()['einladungen'][0]['code']
    warte(postausgang)
    r = c.post('/api/v1/einladungen/' + alt + '/erneut')
    assert r.status_code == 200, r.text
    neu = r.json()
    assert neu['code'] != alt and neu['gesendet'] == 1 and neu['email'] == a and neu['link'].endswith(neu['code'])
    warte(postausgang, 2)
    assert len(postausgang) == 2 and neu['code'] in postausgang[-1].get_content() and postausgang[-1]['To'] == a
    assert auth.get_invite(alt)['widerrufen'] is True
    i = auth.get_invite(neu['code'])
    assert i['email'] == a and i['projekt_rolle'] == 'Mitwirkender' and i['max_nutzung'] == 1 and 6.9 < (i['ablauf'] - auth._now()).total_seconds() / 86400 < 7.1
    x, _ = neuer_nutzer('Alt')
    assert x.post('/api/v1/einladungen/' + alt + '/annehmen').status_code == 403
    assert 'zurückgezogen' in TestClient(main.app).get('/api/v1/einladungen/' + alt).json()['grund']
    assert [e['code'] for e in c.get('/api/v1/einladungen', params={'projekt': pk}).json()] == [neu['code']]
    assert c.post('/api/v1/einladungen/' + alt + '/erneut').status_code == 409  # schon zurückgezogen


def test_zurueckziehen_und_rechte():
    c, u, pk = projekt()
    b, ub = mit_rolle(c, pk, 'Bearbeiter')
    b2, ub2 = mit_rolle(c, pk, 'Bearbeiter')
    von_b = b.post('/api/v1/einladungen', json={'projekt': pk}).json()['code']
    von_leitung = c.post('/api/v1/einladungen', json={'projekt': pk}).json()['code']
    # anderer Bearbeiter darf weder zurückziehen noch erneut senden, die Projektleitung beides
    assert b2.delete('/api/v1/einladungen/' + von_b).status_code == 403
    assert b2.post('/api/v1/einladungen/' + von_b + '/erneut').status_code == 403
    assert b.delete('/api/v1/einladungen/' + von_leitung).status_code == 403
    assert c.delete('/api/v1/einladungen/' + von_b).status_code == 200
    assert b.delete('/api/v1/einladungen/' + von_leitung).status_code == 403
    assert auth.get_invite(von_b)['widerrufen'] is True
    x, _ = neuer_nutzer('Spät')
    assert x.post('/api/v1/einladungen/' + von_b + '/annehmen').status_code == 403
    assert c.delete('/api/v1/einladungen/gibtsnicht').status_code == 404
    # der Ersteller darf auch nach einem Rollenwechsel zum Leser nicht mehr erneut senden
    code = b.post('/api/v1/einladungen', json={'projekt': pk}).json()['code']
    with db.tx() as cur:
        cur.execute("UPDATE projekt_mitglied SET rolle = 'Leser' WHERE projekt = ? AND benutzer_id = ?", pk, ub['id'])
    assert b.post('/api/v1/einladungen/' + code + '/erneut').status_code == 403


# ---------- Abo-Grenzen ----------

def test_abo_grenze_beim_einladen_verstaendlich(monkeypatch):
    monkeypatch.setitem(CFG, 'abo', '1')
    c, u, pk = projekt()
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'emails': [adresse()]})
    assert r.status_code == 403 and 'Pro' in r.text and 'allein' in r.text
    assert c.post('/api/v1/einladungen', json={'projekt': pk}).status_code == 403


def test_firma_einladung_mit_rolle(admin, postausgang):
    a, _ = admin
    f = a.post('/api/v1/admin/firmen', json={'name': 'Rollen GmbH ' + uuid.uuid4().hex[:4]}).json()
    c, u = neuer_nutzer('Fiona Firma')
    firmen.zuordnen(u['id'], f['id'], 'admin')
    adr1, adr2 = adresse(), adresse()
    r = c.post('/api/v1/einladungen', json={'firma': True, 'emails': [adr1], 'firmaRolle': 'admin', 'zielName': 'Rollen GmbH'}).json()['einladungen'][0]
    r2 = c.post('/api/v1/einladungen', json={'firma': True, 'emails': [adr2]}).json()['einladungen'][0]
    _, x1 = registrieren(adr1, r['code']); _, x2 = registrieren(adr2, r2['code'])
    assert x1.status_code == 200 and x2.status_code == 200
    assert auth.find_user(email=adr1)['firma_rolle'] == 'admin' and auth.find_user(email=adr2)['firma_rolle'] == 'mitglied'
    # Mitglieder (keine Admins) dürfen nicht in die Firma einladen
    m, um = neuer_nutzer('Mia Mitglied')
    firmen.zuordnen(um['id'], f['id'], 'mitglied')
    assert m.post('/api/v1/einladungen', json={'firma': True, 'firmaRolle': 'admin'}).status_code == 403
