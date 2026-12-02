"""Neue Nachrichten gehen per Mail raus; Ruhezeit sammelt; Einstellung „Mail aus“ wird beachtet."""
import time

import pytest

import benachrichtigung
import mail
from config import CFG
from conftest import neuer_nutzer


@pytest.fixture
def postausgang(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', 'smtp.test')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    yield gesendet


def nachricht(c, an_id, an_k, titel):
    mid = 'm' + str(time.time_ns())
    r = c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'msg', 'id': mid, 'an': an_id, 'daten': {'id': mid, 'an': an_k, 'titel': titel, 'text': 'Bitte prüfen', 'ctx': 'Projekt X'}}]})
    assert r.json()['n'] == 1


def warte(liste, n=1):
    for _ in range(50):
        if len(liste) >= n:
            return
        time.sleep(0.02)


def test_sofort_per_mail(postausgang, monkeypatch):
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda t=None: False)
    a, ua = neuer_nutzer('Absender Eins'); b, ub = neuer_nutzer('Empfänger Eins')
    nachricht(a, ub['id'], ub['kuerzel'], 'Aufgabe zugewiesen')
    warte(postausgang)
    m = [x for x in postausgang if x['To'] == ub['email']][0]
    assert 'Aufgabe zugewiesen' in m['Subject'] and 'Absender Eins' in m.get_content()


def test_mail_aus_wird_beachtet(postausgang, monkeypatch):
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda t=None: False)
    a, ua = neuer_nutzer(); b, ub = neuer_nutzer()
    b.post('/api/v1/sync', json={'aenderungen': [{'typ': 'pref', 'id': ub['id'] + ':notif', 'privat': True, 'daten': {'mail': False}}]})
    nachricht(a, ub['id'], ub['kuerzel'], 'Still')
    time.sleep(0.2)
    assert not [x for x in postausgang if x['To'] == ub['email']]


def test_ruhezeit_sammelt_und_schickt_eine_mail(postausgang, monkeypatch):
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda t=None: True)
    a, ua = neuer_nutzer(); b, ub = neuer_nutzer()
    nachricht(a, ub['id'], ub['kuerzel'], 'Erste'); nachricht(a, ub['id'], ub['kuerzel'], 'Zweite')
    time.sleep(0.2)
    assert not [x for x in postausgang if x['To'] == ub['email']]
    assert benachrichtigung.warteschlange_senden() == 0  # noch Ruhezeit
    monkeypatch.setattr(benachrichtigung, 'ruhezeit', lambda t=None: False)
    assert benachrichtigung.warteschlange_senden() >= 1
    warte(postausgang)
    m = [x for x in postausgang if x['To'] == ub['email']]
    assert len(m) == 1 and '2 neue Nachrichten' in m[0]['Subject'] and 'Erste' in m[0].get_content() and 'Zweite' in m[0].get_content()


def test_ruhezeit_regel():
    import datetime as dt
    assert benachrichtigung.ruhezeit(dt.datetime(2026, 12, 2, 19, 0))      # Mittwoch abends
    assert not benachrichtigung.ruhezeit(dt.datetime(2026, 12, 2, 10, 0))  # Mittwoch vormittags
    assert benachrichtigung.ruhezeit(dt.datetime(2026, 12, 5, 10, 0))      # Samstag
