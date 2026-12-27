"""Web-Push: Schlüssel, Abo nur bei bekannten Push-Diensten, Versand bei Nachrichten (nicht in der Ruhezeit), Aufräumen abgelaufener Abos."""
import base64
import json

import pytest

import benachrichtigung
import db
import push
from conftest import kennen, neuer_nutzer

GESENDET = []
FCM = 'https://fcm.googleapis.com/fcm/send/'


def schluessel():
    """Echtes Schlüsselpaar wie im Browser (p256dh, auth)."""
    import os
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    k = ec.generate_private_key(ec.SECP256R1()).public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    b = lambda x: base64.urlsafe_b64encode(x).rstrip(b'=').decode()
    return {'p256dh': b(k), 'auth': b(os.urandom(16))}


@pytest.fixture(autouse=True)
def sofort(monkeypatch):
    GESENDET.clear()
    monkeypatch.setattr(push, 'HINTERGRUND', False)
    monkeypatch.setattr(push, '_SENDER', lambda abo, daten: (GESENDET.append((abo['endpoint'], daten)), STATUS.get(abo['endpoint'], 201))[1])
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda: False)
    STATUS.clear()


STATUS = {}


def abo(c, ep, **x):
    return c.post('/api/v1/push/abo', json=dict({'endpoint': ep, 'keys': schluessel(), 'geraet': 'Pixel'}, **x))


def test_schluessel_bleibt_gleich_und_ist_gueltig():
    c, _ = neuer_nutzer()
    a = c.get('/api/v1/push/schluessel').json()
    assert a['verfuegbar'] and a['geraete'] == 0
    roh = base64.urlsafe_b64decode(a['schluessel'] + '==')
    assert len(roh) == 65 and roh[0] == 4   # unkomprimierter P-256-Punkt wie applicationServerKey
    assert c.get('/api/v1/push/schluessel').json()['schluessel'] == a['schluessel']


def test_nur_bekannte_push_dienste():
    c, _ = neuer_nutzer()
    for ep in ('http://fcm.googleapis.com/fcm/send/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x',
               'https://10.0.0.1/push', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'x' * 2000):
        assert abo(c, ep).status_code == 400, ep
    assert c.post('/api/v1/push/abo', json={'endpoint': FCM + 'a', 'keys': {'p256dh': '<script>', 'auth': 'x'}}).status_code == 400
    for ep in (FCM + 'abc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/Qx', 'https://wns2-db5p.notify.windows.com/w/?token=x'):
        assert abo(c, ep).status_code == 200, ep
    assert c.get('/api/v1/push/schluessel').json()['geraete'] == 4


def test_nachricht_kommt_als_push_aber_nicht_in_der_ruhezeit(monkeypatch):
    a, ua = neuer_nutzer('Anna Absender')
    b, ub = neuer_nutzer('Bodo Empfänger')
    kennen(ua, ub)
    assert abo(b, FCM + 'bodo1').status_code == 200
    db.rows  # noqa
    pk = 'PPU' + ub['id'][:6]
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': pk, 'daten': {'name': 'Push-Projekt', 'code': 'PU', 'pl': ua['kuerzel']}}]})
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'pmem', 'id': pk, 'daten': [[ua['kuerzel'], 'Owner'], [ub['kuerzel'], 'Bearbeiter']]}]})
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TPU' + pk, 'projekt': pk, 'daten': {'title': 'Ventil tauschen', 'owner': ub['kuerzel']}}]})
    zuweisung = [d for ep, d in GESENDET if ep == FCM + 'bodo1' and 'Ventil tauschen' in d['titel']]
    assert len(zuweisung) == 1 and zuweisung[0]['url'] == '/' and 'Anna Absender' in zuweisung[0]['text']
    GESENDET.clear()
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda: True)
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TPV' + pk, 'projekt': pk, 'daten': {'title': 'Nachts', 'owner': ub['kuerzel']}}]})
    assert not GESENDET


def test_abgelaufene_abos_werden_entfernt():
    c, u = neuer_nutzer()
    abo(c, FCM + 'weg'); abo(c, FCM + 'bleibt'); abo(c, FCM + 'wackelt')
    STATUS[FCM + 'weg'] = 410
    STATUS[FCM + 'wackelt'] = 500
    for _ in range(push.FEHLER_MAX):
        push.senden(u['id'], 'Hallo')
    with db.tx() as cur:
        rest = {r[0] for r in cur.execute('SELECT endpoint FROM push_abo WHERE benutzer_id = ?', u['id']).fetchall()}
    assert rest == {FCM + 'bleibt'}


def test_abmelden_und_hoechstzahl():
    c, u = neuer_nutzer()
    for i in range(push.MAX_JE_PERSON + 3):
        abo(c, FCM + 'g%d' % i)
    assert c.get('/api/v1/push/schluessel').json()['geraete'] == push.MAX_JE_PERSON
    assert c.post('/api/v1/push/abo/loeschen', json={'endpoint': FCM + 'g12'}).json()['entfernt'] == 1
    x, _ = neuer_nutzer()
    assert x.post('/api/v1/push/abo/loeschen', json={'endpoint': FCM + 'g11'}).json()['entfernt'] == 0   # fremdes Gerät nicht
    assert c.post('/api/v1/push/abo/loeschen', json={}).json()['entfernt'] == push.MAX_JE_PERSON - 1
    assert c.post('/api/v1/push/test').json() == {'ok': False, 'geraete': 0}


def test_geraet_wechselt_mit_der_anmeldung():
    a, ua = neuer_nutzer()
    b, ub = neuer_nutzer()
    abo(a, FCM + 'geteilt')
    abo(b, FCM + 'geteilt')
    push.senden(ua['id'], 'an A')
    push.senden(ub['id'], 'an B')
    assert [d['titel'] for _, d in GESENDET] == ['an B']


def test_echte_verschluesselung_mit_pywebpush(monkeypatch):
    """Ohne Ersatz: pywebpush verschlüsselt mit dem gespeicherten VAPID-Schlüssel; nur der HTTP-Versand ist abgefangen."""
    import requests
    monkeypatch.setattr(push, '_SENDER', None)
    gesehen = {}

    class Antwort:
        status_code = 201
        text = ''
        headers = {}

    def post(self, url, data=None, headers=None, timeout=None, **k):
        gesehen.update(url=url, laenge=len(data), kopf=headers)
        return Antwort()
    monkeypatch.setattr(requests.Session, 'post', post)
    monkeypatch.setattr(requests, 'post', lambda url, **k: post(None, url, **k))
    c, u = neuer_nutzer()
    abo(c, FCM + 'echt')
    assert push.senden(u['id'], 'Test', 'Verschlüsselt') == 1
    assert gesehen['url'] == FCM + 'echt' and gesehen['kopf']['Content-Encoding'] == 'aes128gcm' and gesehen['laenge'] > 86
    assert gesehen['kopf']['Authorization'].startswith('vapid t=')
