"""Tagesübersicht per Mail, Gesundheitsprüfung, Betriebszustand."""
import datetime as dt
import time

import pytest
from fastapi.testclient import TestClient

import benachrichtigung
import db
import mail
import main
from config import CFG
from conftest import neuer_nutzer


@pytest.fixture
def postausgang(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', 'smtp.test')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    yield gesendet


def test_tagesuebersicht_inhalt():
    c, u = neuer_nutzer('Tim Tag')
    h = dt.date(2026, 12, 2)
    c.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'task', 'id': 'TD1', 'an': u['id'], 'daten': {'title': 'Zu spät', 'due': '2026-11-28', 'owner': u['kuerzel']}},
        {'typ': 'task', 'id': 'TD2', 'an': u['id'], 'daten': {'title': 'Heute dran', 'due': '2026-12-02', 'owner': u['kuerzel']}},
        {'typ': 'task', 'id': 'TD3', 'an': u['id'], 'daten': {'title': 'Bald', 'due': '2026-12-05', 'owner': u['kuerzel']}},
        {'typ': 'task', 'id': 'TD4', 'an': u['id'], 'daten': {'title': 'Weit weg', 'due': '2027-03-01', 'owner': u['kuerzel']}},
        {'typ': 'task', 'id': 'TD5', 'an': u['id'], 'daten': {'title': 'Schon erledigt', 'due': '2026-11-20', 'owner': u['kuerzel']}},
        {'typ': 'st_done', 'id': 'TD5', 'daten': True}]})
    import auth
    betreff, text = benachrichtigung.tagesuebersicht_fuer(auth.find_user(uid=u['id']), h)
    assert betreff == '1 überfällig, 1 heute'
    assert 'Zu spät' in text and 'Heute dran' in text and 'Bald' in text
    assert 'Weit weg' not in text and 'Schon erledigt' not in text


def test_tagesuebersicht_einmal_und_abschaltbar(postausgang, monkeypatch):
    monkeypatch.setattr(benachrichtigung, '_jetzt', lambda: dt.datetime(2026, 12, 2, 7, 30))
    a, ua = neuer_nutzer('Dora Digest'); b, ub = neuer_nutzer('Ohne Digest')
    for c, u in ((a, ua), (b, ub)):
        c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TDG' + u['id'][:6], 'an': u['id'], 'daten': {'title': 'Heute', 'due': '2026-12-02', 'owner': u['kuerzel']}}]})
    b.post('/api/v1/sync', json={'aenderungen': [{'typ': 'pref', 'id': ub['id'] + ':notif', 'privat': True, 'daten': {'mail': True, 'digest': False}}]})
    db.set_setting('tagesuebersicht_am', '')
    assert benachrichtigung.tagesuebersicht() >= 1
    for _ in range(50):
        if any(m['To'] == ua['email'] for m in postausgang):
            break
        time.sleep(0.02)
    assert any(m['To'] == ua['email'] for m in postausgang)
    assert not any(m['To'] == ub['email'] for m in postausgang)
    assert benachrichtigung.tagesuebersicht() == 0  # heute schon verschickt


def test_tagesuebersicht_nicht_am_wochenende(postausgang, monkeypatch):
    monkeypatch.setattr(benachrichtigung, '_jetzt', lambda: dt.datetime(2026, 12, 5, 8, 0))  # Samstag
    db.set_setting('tagesuebersicht_am', '')
    assert benachrichtigung.tagesuebersicht() == 0


def test_gesund_ohne_anmeldung():
    r = TestClient(main.app).get('/api/v1/gesund')
    assert r.status_code == 200 and r.json()['datenbank'] is True


def test_betriebszustand_nur_hauptadmin(admin):
    a, _ = admin
    TestClient(main.app).post('/api/v1/clientfehler', json={'msg': 'TypeError: x ist undefiniert', 'screen': 'projekte'})
    z = a.get('/api/v1/admin/zustand').json()
    assert z['datenbank'] and any('TypeError' in f.get('meldung', '') for f in z['fehler'])
    c, _ = neuer_nutzer()
    assert c.get('/api/v1/admin/zustand').status_code == 403
