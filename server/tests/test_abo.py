"""Abo (Paddle): Teilen nur mit Firmen-Tarif, Testphase, Schreibschutz nach Ablauf, Plätze, Kasse, Webhook, Business-SSO."""
import hashlib
import hmac
import json
import time

import pytest

import abo
import db
from config import CFG
from conftest import neuer_nutzer

AUFRUFE = []


@pytest.fixture(autouse=True)
def abo_an(monkeypatch):
    AUFRUFE.clear()
    for k, v in {'abo': '1', 'paddle_api_key': 'pdl_test', 'paddle_client_token': 'test_tok', 'paddle_webhook_secret': 'whsec',
                 'paddle_preise': 'team_monat=pri_tm, team_jahr=pri_tj, business_monat=pri_bm'}.items():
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


def abo_ereignis(fid, preis='pri_tm', menge=3, status='active', zeit='2026-12-07T10:00:00Z', **extra):
    d = {'id': 'sub_' + fid, 'status': status, 'customer_id': 'ctm_' + fid, 'custom_data': {'firma_id': fid},
         'items': [{'price': {'id': preis}, 'quantity': menge}], 'current_billing_period': {'ends_at': '2027-01-07T10:00:00Z'}}
    d.update(extra)
    return {'event_type': 'subscription.updated', 'occurred_at': zeit, 'data': d}


def test_privat_teilt_nicht():
    c, u = neuer_nutzer('Petra Privat')
    _, p = neuer_nutzer('Paul Partner')
    projekt(c, u, 'ABO1')
    r = c.post('/api/v1/einladungen', json={'projekt': 'ABO1'})
    assert r.status_code == 403 and 'Firmen-Tarifen' in str(r.json())
    r = senden(c, {'typ': 'pmem', 'id': 'ABO1', 'daten': [[u['kuerzel'], 'Owner'], [p['kuerzel'], 'Bearbeiter']]})
    assert r['abgelehnt'] == 1 and 'Firmen-Tarifen' in r['gruende'][0]
    # eigene Arbeit geht weiter
    assert not senden(c, {'typ': 'task', 'id': 'abo1t', 'projekt': 'ABO1', 'daten': {'title': 'Allein', 'proj': 'Projekt ABO1'}})['abgelehnt']
    info = c.get('/api/v1/abo').json()
    assert info['an'] and info['tarif'] == 'frei' and not info['teilen'] and not info['firma']


def test_ohne_abo_alles_frei(monkeypatch):
    monkeypatch.setitem(CFG, 'abo', '0')
    c, u = neuer_nutzer()
    projekt(c, u, 'ABO2')
    assert c.post('/api/v1/einladungen', json={'projekt': 'ABO2'}).status_code == 200


def test_testphase_teilen_und_ablauf():
    c, u, fid = firma('Tina Test')
    pc, p = neuer_nutzer('Zora Zulieferer')
    info = c.get('/api/v1/abo').json()
    assert info['tarif'] == 'test' and info['teilen'] and info['sso'] and 28 <= info['testTage'] <= 31
    projekt(c, u, 'ABO3')
    code = c.post('/api/v1/einladungen', json={'projekt': 'ABO3'}).json()['code']
    assert pc.post('/api/v1/einladungen/' + code + '/annehmen').status_code == 200
    assert not senden(pc, {'typ': 'task', 'id': 'abo3a', 'projekt': 'ABO3', 'daten': {'title': 'Vom Partner', 'proj': 'Projekt ABO3'}})['abgelehnt']
    # Testphase vorbei: geteiltes Projekt schreibgeschützt (lesen geht weiter)
    with db.tx() as cur:
        cur.execute("UPDATE firma SET test_bis = jetzt_utc() - INTERVAL '1 day' WHERE id = ?", fid)
    r = senden(pc, {'typ': 'task', 'id': 'abo3b', 'projekt': 'ABO3', 'daten': {'title': 'Gesperrt', 'proj': 'Projekt ABO3'}})
    assert r['abgelehnt'] == 1 and 'schreibgeschützt' in r['gruende'][0]
    assert any(o['id'] == 'abo3a' for o in pc.get('/api/v1/sync?seit=0').json()['objekte'])
    assert c.get('/api/v1/abo').json()['tarif'] == 'frei'
    # Projektleitung entfernt den Partner -> eigenes Projekt, wieder beschreibbar
    assert not senden(c, {'typ': 'pmem', 'id': 'ABO3', 'daten': [[u['kuerzel'], 'Owner']]})['abgelehnt']
    assert not senden(c, {'typ': 'task', 'id': 'abo3c', 'projekt': 'ABO3', 'daten': {'title': 'Wieder allein', 'proj': 'Projekt ABO3'}})['abgelehnt']
    # Firmen-SSO nur mit Business (oder Testphase)
    assert c.post('/api/v1/firma/sso', json={}).status_code == 403


def test_kasse_webhook_plaetze():
    c, u, fid = firma('Kai Kasse')
    m, _ = neuer_nutzer('Mia Mitglied')
    assert c.post('/api/v1/abo/kasse', json={'tarif': 'team'}).status_code == 400  # Unternehmer-Bestätigung fehlt
    assert m.post('/api/v1/abo/kasse', json={'tarif': 'team', 'unternehmer': True}).status_code == 403  # kein Admin
    r = c.post('/api/v1/abo/kasse', json={'tarif': 'team', 'zyklus': 'jahr', 'plaetze': 0, 'unternehmer': True})
    assert r.status_code == 200 and r.json()['url'].endswith('_ptxn=txn_1')
    meth, pfad, body = AUFRUFE[-1]
    assert body['items'] == [{'price_id': 'pri_tj', 'quantity': 1}] and body['custom_data'] == {'firma_id': fid}
    assert c.post('/api/v1/abo/kasse', json={'tarif': 'business', 'zyklus': 'jahr', 'unternehmer': True}).status_code == 400  # Preis fehlt
    # Webhook: falsche Signatur, zu alt, richtig
    roh, kopf = signiert(abo_ereignis(fid, menge=1))
    assert c.post('/api/v1/abo/paddle', content=roh, headers=dict(kopf, **{'Paddle-Signature': kopf['Paddle-Signature'][:-2] + 'zz'})).status_code == 401
    roh2, kopf2 = signiert(abo_ereignis(fid), ts=int(time.time()) - 900)
    assert c.post('/api/v1/abo/paddle', content=roh2, headers=kopf2).status_code == 401
    assert c.post('/api/v1/abo/paddle', content=roh, headers=kopf).json()['uebernommen'] is True
    i = c.get('/api/v1/abo').json()
    assert i['tarif'] == 'team' and i['plaetze'] == 1 and i['status'] == 'active' and i['bis'].startswith('2027-01-07')
    # älteres Ereignis ändert nichts
    roh, kopf = signiert(abo_ereignis(fid, menge=9, zeit='2026-12-01T00:00:00Z'))
    assert c.post('/api/v1/abo/paddle', content=roh, headers=kopf).json()['uebernommen'] is False
    # 1 Platz belegt -> niemand kommt mehr in die Firma
    code = c.post('/api/v1/einladungen', json={'firma': True}).json()['code']
    r = m.post('/api/v1/einladungen/' + code + '/annehmen')
    assert r.status_code == 409 and 'Plätze' in str(r.json())
    # Plätze erhöhen (Paddle-API), dann klappt es
    i = c.post('/api/v1/abo/aendern', json={'plaetze': 2}).json()
    assert i['plaetze'] == 2 and AUFRUFE[-1][2]['proration_billing_mode'] == 'prorated_immediately'
    assert m.post('/api/v1/einladungen/' + code + '/annehmen').status_code == 200
    # neue Bestellung bei laufendem Abo nicht möglich; Portal geht
    assert c.post('/api/v1/abo/kasse', json={'tarif': 'team', 'unternehmer': True}).status_code == 409
    assert c.post('/api/v1/abo/portal').json()['url'].startswith('https://customer-portal.paddle.com')
    # gekündigt und abgelaufen -> wieder kostenlos
    roh, kopf = signiert(abo_ereignis(fid, status='canceled', zeit='2027-01-08T00:00:00Z'))
    assert c.post('/api/v1/abo/paddle', content=roh, headers=kopf).json()['uebernommen'] is True
    with db.tx() as cur:
        cur.execute("UPDATE firma SET test_bis = jetzt_utc() - INTERVAL '1 day' WHERE id = ?", fid)
    assert c.get('/api/v1/abo').json()['tarif'] == 'frei'


def test_business_sso_und_kasse_seite():
    c, u, fid = firma('Bea Business')
    with db.tx() as cur:
        cur.execute("UPDATE firma SET test_bis = jetzt_utc() - INTERVAL '1 day' WHERE id = ?", fid)
    roh, kopf = signiert(abo_ereignis(fid, preis='pri_bm'))
    assert c.post('/api/v1/abo/paddle', content=roh, headers=kopf).status_code == 200
    assert c.get('/api/v1/abo').json()['tarif'] == 'business'
    assert c.post('/api/v1/firma/sso', json={}).status_code != 403
    html = c.get('/abo/kasse').text
    assert '"test_tok"' in html and 'Paddle.Environment.set' in html and '__TOKEN__' not in html and 'if (true)' in html
