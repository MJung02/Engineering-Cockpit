"""Ausgehende Webhooks (S5): Verwaltung, Schutz vor internen Zielen, Ereignisse aus der Synchronisierung, Formate."""
import hashlib
import hmac
import json

import pytest

import webhooks
from conftest import neuer_nutzer

GESENDET = []


@pytest.fixture(autouse=True)
def ohne_netz(monkeypatch):
    GESENDET.clear()
    monkeypatch.setattr(webhooks, 'HINTERGRUND', False)
    monkeypatch.setattr(webhooks, '_host_ok', lambda host: 'intern' not in host)

    def senden(url, roh, kopf):
        GESENDET.append({'url': url, 'body': json.loads(roh), 'roh': roh, 'kopf': kopf})
        return ('kaputt' not in url), ('HTTP 200' if 'kaputt' not in url else 'HTTP 500')
    monkeypatch.setattr(webhooks, '_senden', senden)


def senden(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200 and not r.json().get('abgelehnt'), r.text


def projekt(c, u, pk):
    senden(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Presse ' + pk, 'code': 'PR', 'pl': u['kuerzel']}})


def test_ip_pruefung():
    for ip in ('127.0.0.1', '10.1.2.3', '192.168.0.5', '169.254.169.254', '::1', '::ffff:10.0.0.1', '0.0.0.0', '100.64.0.1'):
        assert not webhooks._ip_ok(ip), ip
    assert webhooks._ip_ok('8.8.8.8') and webhooks._ip_ok('2606:4700:4700::1111')


def test_adressen_pruefen():
    c, u = neuer_nutzer('Wanda Webhook')
    projekt(c, u, 'PWH1')
    url = '/api/v1/projekte/PWH1/webhooks'
    assert c.post(url, json={'art': 'slack', 'url': 'http://hooks.slack.com/services/x'}).status_code == 400
    assert c.post(url, json={'art': 'slack', 'url': 'https://example.com/services/x'}).status_code == 400
    assert c.post(url, json={'art': 'teams', 'url': 'https://evil.com/x.webhook.office.com'}).status_code == 400
    assert c.post(url, json={'art': 'json', 'url': 'https://dienst.intern.firma.de/hook'}).status_code == 400
    assert c.post(url, json={'art': 'json', 'url': 'https://10.0.0.5/hook'}).status_code == 400
    assert c.post(url, json={'art': 'json', 'url': 'https://user:pw@example.com/hook'}).status_code == 400
    assert c.post(url, json={'art': 'fax', 'url': 'https://example.com'}).status_code == 400
    assert c.post(url, json={'art': 'slack', 'url': 'https://hooks.slack.com/services/T/B/X', 'ereignisse': ['quatsch']}).status_code == 400
    r = c.post(url, json={'art': 'teams', 'url': 'https://prod-12.westeurope.logic.azure.com/workflows/abc/triggers/manual/paths/invoke?sig=geheim'})
    assert r.status_code == 200, r.text
    j = c.get(url).json()
    assert j['leitung'] and len(j['webhooks']) == 1
    assert 'geheim' not in j['webhooks'][0]['adresse']  # Adresse nur maskiert


def test_fremde_duerfen_nichts():
    c, u = neuer_nutzer('Paula Projekt')
    projekt(c, u, 'PWH2')
    f, _ = neuer_nutzer('Felix Fremd')
    assert f.get('/api/v1/projekte/PWH2/webhooks').status_code == 404
    assert f.post('/api/v1/projekte/PWH2/webhooks', json={'art': 'slack', 'url': 'https://hooks.slack.com/services/T/B/X'}).status_code == 404


def test_ereignisse_und_formate():
    c, u = neuer_nutzer('Erik Ereignis')
    projekt(c, u, 'PWH3')
    url = '/api/v1/projekte/PWH3/webhooks'
    alle = list(webhooks.EREIGNISSE)
    s = c.post(url, json={'art': 'slack', 'url': 'https://hooks.slack.com/services/T/B/X', 'ereignisse': alle}).json()
    t = c.post(url, json={'art': 'teams', 'url': 'https://firma.webhook.office.com/webhookb2/x', 'ereignisse': ['release.freigegeben']}).json()
    j = c.post(url, json={'art': 'json', 'url': 'https://ci.example.com/hook', 'ereignisse': alle}).json()
    assert j['geheimnis'] and 'geheimnis' not in s

    senden(c, {'typ': 'task', 'id': 'twh1', 'projekt': 'PWH3', 'daten': {'title': 'Lichtgitter <prüfen>', 'proj': 'Presse PWH3'}})
    neu = [g for g in GESENDET if 'slack' in g['url']]
    assert len(neu) == 1 and 'Lichtgitter &lt;prüfen&gt;' in neu[0]['body']['text'] and 'PR-' in neu[0]['body']['text']
    js = [g for g in GESENDET if 'ci.example' in g['url']][0]
    assert js['body']['ereignis'] == 'aufgabe.neu' and js['body']['aufgabe']['titel'] == 'Lichtgitter <prüfen>'
    sig = 'sha256=' + hmac.new(j['geheimnis'].encode(), js['roh'], hashlib.sha256).hexdigest()
    assert js['kopf']['X-Cockpit-Signatur'] == sig and js['kopf']['X-Cockpit-Ereignis'] == 'aufgabe.neu'
    assert not [g for g in GESENDET if 'office' in g['url']]  # Teams nur für Releases

    GESENDET.clear()
    senden(c, {'typ': 'st_done', 'id': 'twh1', 'projekt': 'PWH3', 'daten': True})
    senden(c, {'typ': 'st_done', 'id': 'twh1', 'projekt': 'PWH3', 'daten': True})  # unverändert: kein zweites Mal
    assert [g['body']['ereignis'] for g in GESENDET if 'ci.example' in g['url']] == ['aufgabe.erledigt']

    GESENDET.clear()
    senden(c, {'typ': 'st_comments', 'id': 'twh1', 'projekt': 'PWH3', 'daten': [['EE', '05.12.', 'Sensor getauscht']]})
    senden(c, {'typ': 'st_comments', 'id': 'twh1', 'projekt': 'PWH3', 'daten': [['EE', '05.12.', 'Sensor getauscht'], ['EE', '05.12.', 'läuft wieder']]})
    assert [g['body']['kommentar'] for g in GESENDET if 'ci.example' in g['url']] == ['Sensor getauscht', 'läuft wieder']

    GESENDET.clear()
    rel = {'id': 'rwh', 'pk': 'PWH3', 'name': 'v2.0', 'status': 'geplant'}
    senden(c, {'typ': 'st_rel', 'id': 'rwh', 'projekt': 'PWH3', 'daten': rel})
    assert not GESENDET
    senden(c, {'typ': 'st_rel', 'id': 'rwh', 'projekt': 'PWH3', 'daten': dict(rel, status='frei', frei='2026-12-05', notes='## v2.0\n\n### 🐞 Behobene Fehler\n- PR-1 Lichtgitter')})
    tm = [g for g in GESENDET if 'office' in g['url']]
    assert len(tm) == 1
    karte = tm[0]['body']['attachments'][0]['content']
    texte = ' '.join(b['text'] for b in karte['body'])
    assert 'Release v2.0 freigegeben' in texte and '**🐞 Behobene Fehler**' in texte and '###' not in texte
    assert karte['actions'][0]['type'] == 'Action.OpenUrl'


def test_test_und_abschalten():
    c, u = neuer_nutzer('Toni Test')
    projekt(c, u, 'PWH4')
    url = '/api/v1/projekte/PWH4/webhooks'
    h = c.post(url, json={'art': 'discord', 'url': 'https://discord.com/api/webhooks/1/kaputt'}).json()
    r = c.post(url + '/' + h['id'] + '/test').json()
    assert r == {'ok': False, 'status': 'HTTP 500'}
    assert GESENDET[-1]['body']['allowed_mentions'] == {'parse': []}
    for _ in range(webhooks.ABSCHALTEN_NACH):
        c.post(url + '/' + h['id'] + '/test')
    w = c.get(url).json()['webhooks'][0]
    assert w['aktiv'] is False and w['fehler'] >= webhooks.ABSCHALTEN_NACH and w['letzter_status'] == 'Fehler: HTTP 500'
    w = c.patch(url + '/' + h['id'], json={'aktiv': True, 'ereignisse': ['aufgabe.neu']}).json()
    assert w['aktiv'] and w['fehler'] == 0 and w['ereignisse'] == ['aufgabe.neu']
    assert c.delete(url + '/' + h['id']).json() == {'ok': True}
    assert c.get(url).json()['webhooks'] == []


def test_bearbeiter_sieht_aber_aendert_nicht_und_git_merge_meldet():
    from fastapi.testclient import TestClient
    import main
    a, ua = neuer_nutzer('Lea Leitung')
    senden(a, {'typ': 'proj', 'id': 'PWH5', 'daten': {'name': 'Regler', 'code': 'RG', 'pl': ua['kuerzel']}},
           {'typ': 'task', 'id': 'twh5', 'projekt': 'PWH5', 'daten': {'title': 'Bootloader'}})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PWH5', 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
    b, _ = neuer_nutzer('Ben Bearbeiter', einladung=code)
    url = '/api/v1/projekte/PWH5/webhooks'
    a.post(url, json={'art': 'json', 'url': 'https://ci.example.com/hook', 'ereignisse': ['aufgabe.erledigt']})
    assert b.post(url, json={'art': 'slack', 'url': 'https://hooks.slack.com/services/T/B/X'}).status_code == 403
    sb = b.get(url).json()
    assert sb['leitung'] is False and sb['webhooks'][0]['adresse'] is None  # Bearbeiter sieht keine Adresse
    hid = sb['webhooks'][0]['id']
    assert b.delete(url + '/' + hid).status_code == 403 and b.post(url + '/' + hid + '/test').status_code == 403

    v = a.post('/api/v1/projekte/PWH5/git', json={'anbieter': 'github'}).json()
    pr = {'action': 'closed', 'repository': {'full_name': 'firma/regler'},
          'pull_request': {'number': 9, 'title': 'RG-101 Bootloader', 'body': '', 'html_url': 'https://github.com/x/pull/9', 'user': {'login': 'ben'}, 'head': {'ref': 'boot'}, 'merged': True}}
    for _ in range(2):  # zweiter Merge-Hook: Aufgabe war schon erledigt → keine zweite Meldung
        roh = json.dumps(pr).encode()
        sig = 'sha256=' + hmac.new(v['geheimnis'].encode(), roh, hashlib.sha256).hexdigest()
        TestClient(main.app).post(v['pfad'], content=roh, headers={'X-GitHub-Event': 'pull_request', 'X-Hub-Signature-256': sig, 'Content-Type': 'application/json'})
    ev = [g['body'] for g in GESENDET if 'ci.example' in g['url']]
    assert len(ev) == 1 and ev[0]['ereignis'] == 'aufgabe.erledigt' and ev[0]['aufgabe']['kennung'] == 'RG-101' and ev[0]['von']['name'].startswith('Git')
