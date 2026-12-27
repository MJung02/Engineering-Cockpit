"""Überwachung: Fehler aus Server und Oberfläche zusammenfassen, Alarm-Mail gedrosselt, erledigt markieren, Lebenszeichen der Hintergrundschleife."""
import pytest
from fastapi.testclient import TestClient

import db
import mail
import main
import ueberwachung
from config import CFG
from conftest import neuer_nutzer


@pytest.fixture
def postausgang(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', 'smtp.test')
    monkeypatch.setitem(CFG, 'alarm_mail', 'Ops@Test.de, ops@test.de')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    monkeypatch.setattr(ueberwachung, 'SOFORT', True)
    ueberwachung._alarme.clear()
    yield gesendet


def an_ops(gesendet):
    return [m for m in gesendet if m['To'] == 'ops@test.de']


def eintrag(sig):
    return next((f for f in ueberwachung.liste(500, alle=True) if f['sig'] == sig), None)


def test_serverfehler_wird_gemeldet_ohne_interna(monkeypatch, postausgang):
    def kaputt():
        raise RuntimeError('Kaputt beim Lesen von Objekt 4711')
    monkeypatch.setattr(ueberwachung, 'puls_ok', kaputt)
    r = TestClient(main.app, raise_server_exceptions=False).get('/api/v1/gesund')
    assert r.status_code == 500 and 'gemeldet' in r.json()['fehler'] and '4711' not in r.text
    f = next(f for f in ueberwachung.liste(50) if 'Objekt 4711' in f['meldung'])
    assert f['quelle'] == 'server' and f['ort'] == 'GET /api/v1/gesund' and 'kaputt' in f['stack']
    m = an_ops(postausgang)
    assert len(m) == 1 and 'Serverfehler' in m[0]['Subject'] and 'Objekt 4711' in m[0].get_content()


def test_gleiche_fehler_zusammen_und_gedrosselt(postausgang):
    c = TestClient(main.app)
    for nr in (12, 13, 14):   # andere Zahl, gleicher Fehler
        c.post('/api/v1/clientfehler', json={'msg': 'TypeError: Zeile %d kaputt' % nr, 'stack': 'TypeError\n    at render (app.js:%d:5)' % nr, 'screen': 'projekte'})
    sig = ueberwachung.signatur('browser', 'TypeError: Zeile 1 kaputt', 'TypeError\n    at render (app.js:1:5)')
    f = eintrag(sig)
    assert f['anzahl'] == 3 and f['ort'] == 'projekte' and f['quelle'] == 'browser'
    assert len(an_ops(postausgang)) == 1   # nur einmal gemeldet
    # erledigt markiert, kommt wieder -> neu gemeldet
    ueberwachung.erledigt(sig)
    assert eintrag(sig) not in ueberwachung.liste(500)
    c.post('/api/v1/clientfehler', json={'msg': 'TypeError: Zeile 99 kaputt', 'stack': 'TypeError\n    at render (app.js:99:5)'})
    assert len(an_ops(postausgang)) == 2 and eintrag(sig)['erledigt'] == 0


def test_hoechstens_zehn_alarme_je_stunde(postausgang):
    for i in range(15):
        ueberwachung.melden('browser', 'Fehler Nummer %s' % chr(65 + i), 'x\n at f%s (a.js:1)' % chr(65 + i))
    assert len(an_ops(postausgang)) == 10


def test_kein_alarm_ohne_mailversand(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', '')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    ueberwachung._alarme.clear()
    assert ueberwachung.melden('browser', 'Ohne SMTP') and not gesendet


def test_unsinn_bricht_nichts():
    c = TestClient(main.app)
    assert c.post('/api/v1/clientfehler', json={'msg': None, 'stack': {'a': 1}, 'quatsch': 'x' * 10000}).json() == {'ok': True}
    assert c.post('/api/v1/clientfehler', json={}).json() == {'ok': True}


def test_erledigt_nur_admin(admin):
    a, _ = admin
    sig = ueberwachung.melden('browser', 'Für die Verwaltung')
    c, _ = neuer_nutzer()
    assert c.post('/api/v1/admin/fehler/erledigt', json={'sig': sig}).status_code == 403
    assert a.post('/api/v1/admin/fehler/erledigt', json={'sig': 'zu kurz'}).status_code == 400
    assert a.post('/api/v1/admin/fehler/erledigt', json={'sig': sig}).json()['n'] == 1
    assert all(f['sig'] != sig for f in a.get('/api/v1/admin/zustand').json()['fehler'])
    a.post('/api/v1/admin/fehler/erledigt', json={})
    assert a.get('/api/v1/admin/zustand').json()['fehler'] == []


def test_lebenszeichen_der_hintergrundschleife():
    db.set_setting('puls_hintergrund', '')
    assert ueberwachung.puls_ok() is None
    ueberwachung.puls()
    assert ueberwachung.puls_ok() is True and TestClient(main.app).get('/api/v1/gesund').json()['hintergrund'] is True
    db.set_setting('puls_hintergrund', '2026-01-01T00:00:00')
    assert ueberwachung.puls_ok() is False and TestClient(main.app).get('/api/v1/gesund').json()['hintergrund'] is False
