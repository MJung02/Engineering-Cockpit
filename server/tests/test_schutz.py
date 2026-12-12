"""Mailversand, Schutz vor Durchprobieren, Komprimierung."""
import time

import pytest
from fastapi.testclient import TestClient

import auth
import mail
import main
import schutz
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


def test_passwort_vergessen_schickt_link_per_mail(postausgang):
    c, u = neuer_nutzer('Mia Mail')
    r = TestClient(main.app).post('/api/v1/auth/passwort-vergessen', json={'email': u['email']})
    assert r.status_code == 200 and 'Mail' in r.json()['hinweis']
    warte(postausgang)
    m = postausgang[-1]
    assert m['To'] == u['email']
    text = m.get_content()
    assert 'https://cockpit.test/#neues-passwort=' in text
    tok = text.split('#neues-passwort=')[1].split()[0]
    assert auth.reset_check(tok)['id'] == u['id']


def test_unbekannte_adresse_gleiche_antwort(postausgang):
    r = TestClient(main.app).post('/api/v1/auth/passwort-vergessen', json={'email': 'gibtsnicht@test.de'})
    assert r.status_code == 200 and 'Mail' in r.json()['hinweis']
    time.sleep(0.1)
    assert not [m for m in postausgang if m['To'] == 'gibtsnicht@test.de']


def test_einladung_per_mail(postausgang):
    c, u = neuer_nutzer('Ina Einlader')
    c.post('/api/v1/sync', json={'aenderungen': [{'typ': 'proj', 'id': 'PMAIL', 'daten': {'name': 'Mailprojekt'}}]})
    r = c.post('/api/v1/einladungen', json={'projekt': 'PMAIL', 'projektName': 'Mailprojekt', 'an': 'kunde@extern.de; lieferant@extern.de'}).json()
    assert r['gesendet'] == 2
    warte(postausgang, 2)
    texte = [m.get_content() for m in postausgang]
    # je Adresse ein eigener, an die Adresse gebundener Link (nicht derselbe Link für beide)
    codes = [e['code'] for e in r['einladungen']]
    assert len(set(codes)) == 2 and all('https://cockpit.test/#einladung=' + c in ' '.join(texte) for c in codes) and '„Mailprojekt“' in texte[0]


def test_ohne_smtp_kein_versand():
    assert mail.senden('x@test.de', 'b', 't') is False


def test_anmelden_wird_gedrosselt(monkeypatch):
    monkeypatch.setitem(CFG, 'rate_limit', '1')
    schutz.zuruecksetzen()
    n, _ = schutz.GRENZEN['anmelden_mail']
    for _ in range(n):
        schutz.pruefen('anmelden_mail', 'opfer@test.de')
    with pytest.raises(Exception) as e:
        schutz.pruefen('anmelden_mail', 'opfer@test.de')
    assert e.value.status_code == 429
    schutz.pruefen('anmelden_mail', 'andere@test.de')  # andere Adresse nicht betroffen
    r = TestClient(main.app).post('/api/v1/auth/anmelden', json={'email': 'OPFER@test.de', 'passwort': 'x'})
    assert r.status_code == 429
    schutz.zuruecksetzen()


def test_proxy_ip_nur_wenn_eingeschaltet(monkeypatch):
    class R:
        headers = {'x-forwarded-for': '1.2.3.4, 203.0.113.7'}  # links vom Client gefälscht, rechts vom eigenen Proxy
        client = type('C', (), {'host': '10.0.0.1'})()
    monkeypatch.setitem(CFG, 'proxy', '0')
    assert schutz.ip(R) == '10.0.0.1'
    monkeypatch.setitem(CFG, 'proxy', '1')
    monkeypatch.setitem(CFG, 'ip_header', '')
    assert schutz.ip(R) == '203.0.113.7'


def test_app_js_komprimiert():
    r = TestClient(main.app).get('/app.js', headers={'Accept-Encoding': 'gzip'})
    assert r.status_code == 200 and r.headers.get('content-encoding') == 'gzip'
