"""Abo (Paddle): Free, Pro, Pro Plus (Person), Business und Testphase (Firma); Grenzen, Schreibschutz, Kasse, Webhook."""
import hashlib
import hmac
import json
import time

import pytest

import abo
import db
from config import CFG
from conftest import kennen, neuer_nutzer

AUFRUFE = []
PREISE = 'pro_monat=pri_pm, pro_jahr=pri_pj, proplus_monat=pri_ppm, proplus_jahr=pri_ppj, business_monat=pri_bm, business_jahr=pri_bj'


@pytest.fixture(autouse=True)
def abo_an(monkeypatch):
    AUFRUFE.clear()
    for k, v in {'abo': '1', 'paddle_api_key': 'pdl_test', 'paddle_client_token': 'test_tok', 'paddle_webhook_secret': 'whsec', 'paddle_preise': PREISE}.items():
        monkeypatch.setitem(CFG, k, v)

    def api(methode, pfad, body=None):
        AUFRUFE.append((methode, pfad, body))
        if pfad == '/transactions':
            return {'id': 'txn_1', 'checkout': {'url': 'https://cockpit.test/abo/kasse?_ptxn=txn_1'}}
        if pfad.endswith('/portal-sessions'):
            return {'urls': {'general': {'overview': 'https://customer-portal.paddle.com/x'}}}
        if pfad.startswith('/subscriptions/'):
            return {'id': pfad.split('/')[-1], 'status': 'active', 'customer_id': 'ctm_1', 'items': [{'price': {'id': body['items'][0]['price_id']}, 'quantity': body['items'][0]['quantity']}]}
        return {}
    monkeypatch.setattr(abo, '_api', api)


def senden(c, *aenderungen):
    return c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)}).json()


def projekt(c, u, pk):
    r = senden(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk, 'code': 'AB', 'pl': u['kuerzel']}})
    assert not r['abgelehnt'], r


def aufgabe(c, pk, tid):
    return senden(c, {'typ': 'task', 'id': tid, 'projekt': pk, 'daten': {'title': tid, 'proj': 'Projekt ' + pk}})


def mitglieder(c, pk, *leute):
    kennen(*leute)
    return senden(c, {'typ': 'pmem', 'id': pk, 'daten': [[x['kuerzel'], 'Owner' if i == 0 else 'Bearbeiter'] for i, x in enumerate(leute)]})


def firma(name):
    c, u = neuer_nutzer(name)
    r = c.post('/api/v1/firma/gruenden', json={'name': name + ' GmbH'})
    assert r.status_code == 200, r.text
    return c, u, r.json()['firma']['id']


def signiert(ev, geheim='whsec', ts=None):
    roh = json.dumps(ev).encode()
    ts = str(ts or int(time.time()))
    h = hmac.new(geheim.encode(), ts.encode() + b':' + roh, hashlib.sha256).hexdigest()
    return roh, {'Paddle-Signature': 'ts=' + ts + ';h1=' + h, 'Content-Type': 'application/json'}


def ereignis(ziel, preis, menge=1, status='active', zeit='2026-12-07T10:00:00Z'):
    art, xid = ziel
    return {'event_type': 'subscription.updated', 'occurred_at': zeit,
            'data': {'id': 'sub_' + xid, 'status': status, 'customer_id': 'ctm_' + xid, 'custom_data': {art + '_id': xid},
                     'items': [{'price': {'id': preis}, 'quantity': menge}], 'current_billing_period': {'ends_at': '2027-01-07T10:00:00Z'}}}


def melden(c, ev, ts=None):
    roh, kopf = signiert(ev, ts=ts)
    return c.post('/api/v1/abo/paddle', content=roh, headers=kopf)


def test_free_grenzen():
    c, u = neuer_nutzer('Fritz Free')
    _, p = neuer_nutzer('Paul Partner')
    for i in range(3):
        projekt(c, u, 'FREE%d%s' % (i, u['id'][:4]))
    pk = 'FREE0' + u['id'][:4]
    r = senden(c, {'typ': 'proj', 'id': 'FREE9' + u['id'][:4], 'daten': {'name': 'Viertes'}})
    assert r['abgelehnt'] == 1 and 'höchstens 3' in r['gruende'][0]
    r = c.post('/api/v1/einladungen', json={'projekt': pk})
    assert r.status_code == 403 and 'allein' in str(r.json())
    r = mitglieder(c, pk, u, p)
    assert r['abgelehnt'] == 1 and 'Pro' in r['gruende'][0]
    assert not aufgabe(c, pk, 'free-t1')['abgelehnt']
    assert c.post('/api/v1/ki/aufgabe', json={'text': 'x'}).status_code == 403
    assert c.get('/api/v1/ki/status').json()['verfuegbar'] is False
    assert c.post('/api/v1/schluessel', json={'name': 'x'}).status_code == 403
    i = c.get('/api/v1/abo').json()
    assert i['tarif'] == 'frei' and i['grenzen']['personen'] == 0 and i['nutzung']['projekte'] == 3 and i['privat']['angebot'] == ['pro', 'proplus']


def test_ohne_abo_alles_frei(monkeypatch):
    monkeypatch.setitem(CFG, 'abo', '0')
    c, u = neuer_nutzer()
    projekt(c, u, 'ABO2')
    assert c.post('/api/v1/einladungen', json={'projekt': 'ABO2'}).status_code == 200
    assert c.post('/api/v1/schluessel', json={'name': 'x'}).status_code == 200


def test_pro_und_pro_plus():
    c, u = neuer_nutzer('Petra Pro')
    leute = [neuer_nutzer('Team %d' % i)[1] for i in range(6)]
    # Kasse für Privatpersonen: ohne Unternehmer-Bestätigung, gebucht auf die Person
    r = c.post('/api/v1/abo/kasse', json={'tarif': 'pro', 'zyklus': 'jahr'})
    assert r.status_code == 200, r.text
    assert AUFRUFE[-1][2]['items'] == [{'price_id': 'pri_pj', 'quantity': 1}] and AUFRUFE[-1][2]['custom_data'] == {'benutzer_id': u['id']}
    assert melden(c, ereignis(('benutzer', u['id']), 'pri_pj')).json()['uebernommen'] is True
    i = c.get('/api/v1/abo').json()
    assert i['tarif'] == 'pro' and i['privat']['laeuft'] and i['privat']['zyklus'] == 'jahr'
    assert c.post('/api/v1/abo/kasse', json={'tarif': 'proplus'}).status_code == 409  # läuft schon
    assert c.post('/api/v1/schluessel', json={'name': 'x'}).status_code == 200
    projekt(c, u, 'PRO1')
    assert not mitglieder(c, 'PRO1', u, leute[0])['abgelehnt']          # Pro: eine weitere Person
    r = mitglieder(c, 'PRO1', u, leute[0], leute[1])
    assert r['abgelehnt'] == 1 and 'Pro Plus' in r['gruende'][0]
    # auf Pro Plus wechseln: bis zu 5 Personen
    assert c.post('/api/v1/abo/aendern', json={'tarif': 'proplus'}).json()['tarif'] == 'proplus'
    assert not mitglieder(c, 'PRO1', u, *leute[:5])['abgelehnt']
    projekt(c, u, 'PRO2')
    r = mitglieder(c, 'PRO2', u, leute[5])                               # gezählt über alle Projekte
    assert r['abgelehnt'] == 1 and 'Business' in r['gruende'][0]
    assert not mitglieder(c, 'PRO2', u, leute[0])['abgelehnt']           # schon im Team -> zählt nicht neu
    # Abo beendet -> geteilte Projekte schreibgeschützt, bis Personen entfernt sind
    assert melden(c, ereignis(('benutzer', u['id']), 'pri_ppm', status='canceled', zeit='2027-02-01T00:00:00Z')).json()['uebernommen']
    r = aufgabe(c, 'PRO1', 'pro-gesperrt')
    assert r['abgelehnt'] == 1 and 'schreibgeschützt' in r['gruende'][0]
    assert not mitglieder(c, 'PRO1', u)['abgelehnt'] and not mitglieder(c, 'PRO2', u)['abgelehnt']
    assert not aufgabe(c, 'PRO1', 'pro-wieder')['abgelehnt']


def test_firma_testphase_business_plaetze():
    c, u, fid = firma('Kai Kasse')
    m, _ = neuer_nutzer('Mia Mitglied')
    partner = [neuer_nutzer('Partner %d' % i)[1] for i in range(7)]
    i = c.get('/api/v1/abo').json()
    assert i['tarif'] == 'test' and i['firma']['testTage'] >= 28 and i['grenzen']['personen'] is None
    projekt(c, u, 'BIZ1')
    assert not mitglieder(c, 'BIZ1', u, *partner)['abgelehnt']           # Testphase: unbegrenzt
    with db.tx() as cur:
        cur.execute("UPDATE firma SET test_bis = jetzt_utc() - INTERVAL '1 day' WHERE id = ?", fid)
    assert aufgabe(c, 'BIZ1', 'biz-gesperrt')['abgelehnt'] == 1
    assert c.post('/api/v1/firma/sso', json={}).status_code == 403
    # Business: nur Firmen-Admins, mit Unternehmer-Bestätigung
    assert c.post('/api/v1/abo/kasse', json={'tarif': 'business'}).status_code == 400
    r = c.post('/api/v1/abo/kasse', json={'tarif': 'business', 'plaetze': 0, 'unternehmer': True})
    assert r.status_code == 200 and AUFRUFE[-1][2]['custom_data'] == {'firma_id': fid} and AUFRUFE[-1][2]['items'][0]['quantity'] == 1
    assert melden(c, ereignis(('firma', fid), 'pri_bm', menge=1)).json()['uebernommen']
    assert not aufgabe(c, 'BIZ1', 'biz-wieder')['abgelehnt'] and c.post('/api/v1/firma/sso', json={}).status_code != 403
    # 1 Platz belegt -> niemand kommt mehr in die Firma; Plätze erhöhen
    code = c.post('/api/v1/einladungen', json={'firma': True}).json()['code']
    assert m.post('/api/v1/einladungen/' + code + '/annehmen').status_code == 409
    i = c.post('/api/v1/abo/aendern', json={'ziel': 'firma', 'plaetze': 2}).json()
    assert i['firma']['plaetze'] == 2 and AUFRUFE[-1][2]['proration_billing_mode'] == 'prorated_immediately'
    assert m.post('/api/v1/einladungen/' + code + '/annehmen').status_code == 200
    assert m.post('/api/v1/abo/kasse', json={'tarif': 'business', 'unternehmer': True}).status_code == 403  # kein Admin
    assert c.post('/api/v1/abo/portal', json={'ziel': 'firma'}).json()['url'].startswith('https://customer-portal.paddle.com')
    # Business-Preis an einer Person wird nicht übernommen
    assert melden(c, ereignis(('benutzer', u['id']), 'pri_bm', zeit='2027-03-01T00:00:00Z')).json()['uebernommen'] is False


def test_webhook_schutz():
    c, u = neuer_nutzer()
    ev = ereignis(('benutzer', u['id']), 'pri_pm')
    roh, kopf = signiert(ev)
    assert c.post('/api/v1/abo/paddle', content=roh, headers=dict(kopf, **{'Paddle-Signature': kopf['Paddle-Signature'][:-2] + 'zz'})).status_code == 401
    assert melden(c, ev, ts=int(time.time()) - 900).status_code == 401
    assert melden(c, ev).json()['uebernommen'] is True
    alt = ereignis(('benutzer', u['id']), 'pri_ppm', zeit='2026-12-01T00:00:00Z')
    assert melden(c, alt).json()['uebernommen'] is False
    assert c.get('/api/v1/abo').json()['tarif'] == 'pro'


def test_speicher(monkeypatch):
    monkeypatch.setitem(abo.GRENZEN['frei'], 'speicher', 1000)
    c, u = neuer_nutzer()
    assert c.post('/api/v1/dateien', files={'datei': ('a.txt', b'x' * 800)}).status_code == 200
    r = c.post('/api/v1/dateien', files={'datei': ('b.txt', b'x' * 300)})
    assert r.status_code == 413 and 'Speicher voll' in str(r.json())


def test_kasse_seite():
    c, _ = neuer_nutzer()
    html = c.get('/abo/kasse').text
    assert '"test_tok"' in html and 'Paddle.Environment.set' in html and '__TOKEN__' not in html and 'if (true)' in html


def _tarif(u, t):
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET tarif = ?, abo_status = 'active', paddle_abo = 'sub_test' WHERE id = ?", t, u['id'])


def test_speicher_zaehlt_beim_projektinhaber(monkeypatch):
    """Dateien im Projekt zählen beim Owner (der zahlt), nicht bei der eingeladenen Person; Dateien ohne Projekt bei der hochladenden Person."""
    monkeypatch.setitem(abo.GRENZEN['pro'], 'speicher', 1000)
    monkeypatch.setitem(abo.GRENZEN['frei'], 'speicher', 100)
    c1, owner = neuer_nutzer('Owner Speicher')
    c2, gast = neuer_nutzer('Gast Speicher')
    _tarif(owner, 'pro')
    projekt(c1, owner, 'SPX1')
    assert not mitglieder(c1, 'SPX1', owner, gast)['abgelehnt']
    # Die eingeladene Person (Free, 100 Bytes) lädt 800 Bytes ins Projekt: zählt beim Owner (Pro, 1000 Bytes)
    r = c2.post('/api/v1/dateien?projekt=SPX1', files={'datei': ('a.txt', b'x' * 800)})
    assert r.status_code == 200, r.text
    assert c1.get('/api/v1/abo').json()['nutzung']['speicher'] == 800
    assert c2.get('/api/v1/abo').json()['nutzung']['speicher'] == 0
    # Speicher des Owners ist fast voll: die Meldung an die eingeladene Person nennt die Projektleitung
    r = c2.post('/api/v1/dateien?projekt=SPX1', files={'datei': ('b.txt', b'x' * 300)})
    assert r.status_code == 413 and 'Projektleitung' in str(r.json())
    # Ohne Projekt zählt der eigene Speicher der hochladenden Person
    assert c2.post('/api/v1/dateien', files={'datei': ('c.txt', b'x' * 300)}).status_code == 413
    assert c2.post('/api/v1/dateien', files={'datei': ('d.txt', b'x' * 90)}).status_code == 200


PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='


def test_profilbild_sehen_nur_mitarbeitende():
    c1, a = neuer_nutzer('Foto Anna')
    c2, b = neuer_nutzer('Foto Ben')
    c3, fremd = neuer_nutzer('Foto Fremd')
    assert c1.put('/api/v1/ich/foto', json={'foto': 'javascript:alert(1)'}).status_code == 400
    assert c1.put('/api/v1/ich/foto', json={'foto': 'data:image/png;base64,###'}).status_code == 400
    r = c1.put('/api/v1/ich/foto', json={'foto': PNG})
    assert r.status_code == 200 and r.json()['foto'].startswith('api/v1/benutzer/' + a['id'] + '/foto?v=')
    _tarif(a, 'pro')  # mit Free dürfte Anna niemanden ins Projekt holen
    projekt(c1, a, 'FOTO1')
    assert not mitglieder(c1, 'FOTO1', a, b)['abgelehnt']
    # Ben arbeitet mit Anna zusammen: sieht die Bildadresse und das Bild
    url = next(x['foto'] for x in c2.get('/api/v1/benutzer').json() if x['id'] == a['id'])
    assert url
    bild = c2.get('/' + url)
    assert bild.status_code == 200 and bild.headers['content-type'] == 'image/png' and bild.content[:4] == b'\x89PNG'
    # Wer nicht mit Anna zusammenarbeitet, bekommt das Bild nicht
    assert c3.get('/api/v1/benutzer/' + a['id'] + '/foto').status_code == 404
    # Entfernen: keine Adresse mehr
    assert c1.put('/api/v1/ich/foto', json={'foto': ''}).json() == {'foto': ''}
    assert next(x['foto'] for x in c2.get('/api/v1/benutzer').json() if x['id'] == a['id']) == ''
    assert c2.get('/' + url).status_code == 404


def test_preisseite_erklaert_tarife_und_speicher():
    import oeffentlich
    h = oeffentlich.preise_inhalt()
    assert 'Welcher Tarif passt?' in h and 'So zählt der Speicher' in h
    assert 'Pro Plus für 6\xa0€' in h and '60\xa0€' in h and 'zusammen 6' in h
    e = oeffentlich.preise_inhalt(sprache='en')
    assert 'Which plan fits?' in e and 'How storage is counted' in e
