"""Git-Anbindung (GitHub, GitLab) und eindeutige Aufgaben-Kennungen."""
import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer


def sicht(c):
    return {(o['typ'], o['id']): o['daten'] for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')}


@pytest.fixture(scope='module')
def projekt():
    a, ua = neuer_nutzer('Rita Projektleitung')
    a.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'proj', 'id': 'PGIT', 'daten': {'name': 'Regler Firmware', 'code': 'RF', 'pl': ua['kuerzel']}},
        {'typ': 'task', 'id': 'TG1', 'projekt': 'PGIT', 'daten': {'title': 'PID-Regler einbauen'}},
        {'typ': 'task', 'id': 'TG2', 'projekt': 'PGIT', 'daten': {'title': 'Watchdog', 'kid': 'RF-101'}},  # Wunsch kollidiert
        {'typ': 'task', 'id': 'TG3', 'projekt': 'PGIT', 'daten': {'title': 'Bootloader'}}]})
    code = a.post('/api/v1/einladungen', json={'projekt': 'PGIT', 'projektRolle': 'Bearbeiter', 'tage': 7, 'max': 1}).json()['code']
    b, ub = neuer_nutzer('Bodo Bearbeiter', einladung=code)
    return a, b


def kid(c, tid):
    return sicht(c)[('task', tid)]['kid']


def test_kennungen_eindeutig_und_fest(projekt):
    a, b = projekt
    assert [kid(a, t) for t in ('TG1', 'TG2', 'TG3')] == ['RF-101', 'RF-102', 'RF-103']
    d = sicht(a)[('task', 'TG1')]
    a.post('/api/v1/sync', json={'aenderungen': [{'typ': 'task', 'id': 'TG1', 'projekt': 'PGIT', 'daten': dict(d, kid='RF-999', title='PID-Regler (neu)')}]})
    assert kid(a, 'TG1') == 'RF-101' and sicht(a)[('task', 'TG1')]['title'] == 'PID-Regler (neu)'


def test_nur_leitung_verbindet(projekt):
    a, b = projekt
    assert b.post('/api/v1/projekte/PGIT/git', json={'anbieter': 'github'}).status_code == 403
    assert a.post('/api/v1/projekte/PGIT/git', json={'anbieter': 'svn'}).status_code == 400
    x, _ = neuer_nutzer()
    assert x.get('/api/v1/projekte/PGIT/git').status_code == 404


def senden_github(pfad, geheim, art, nutzlast, falsch=False):
    roh = json.dumps(nutzlast).encode()
    sig = 'sha256=' + hmac.new((geheim + ('x' if falsch else '')).encode(), roh, hashlib.sha256).hexdigest()
    return TestClient(main.app).post(pfad, content=roh, headers={'X-GitHub-Event': art, 'X-Hub-Signature-256': sig, 'Content-Type': 'application/json'})


def test_github(projekt):
    a, b = projekt
    v = a.post('/api/v1/projekte/PGIT/git', json={'anbieter': 'github'}).json()
    assert senden_github(v['pfad'], v['geheimnis'], 'ping', {'zen': 'x'}).json()['hinweis'] == 'Verbindung steht.'
    assert senden_github(v['pfad'], v['geheimnis'], 'push', {}, falsch=True).status_code == 401
    push = {'ref': 'refs/heads/feature/rf-102-watchdog', 'repository': {'full_name': 'firma/regler'},
            'commits': [{'id': 'abc1234def', 'message': 'RF-101: PID-Regler parametriert\n\nDetails', 'url': 'https://github.com/firma/regler/commit/abc1234', 'author': {'name': 'Bodo'}},
                        {'id': 'fff0000aaa', 'message': 'Aufräumen, XY-101 ist fremd', 'url': 'u', 'author': {'name': 'Bodo'}}]}
    r = senden_github(v['pfad'], v['geheimnis'], 'push', push).json()
    assert r['verknuepft'] == 3  # Commit 1 → RF-101 + RF-102 (Branch); Commit 2 → RF-102 (Branch)
    o = sicht(b)
    g1 = o[('st_git', 'TG1')]
    assert g1[0]['art'] == 'commit' and g1[0]['titel'] == 'RF-101: PID-Regler parametriert' and g1[0]['repo'] == 'firma/regler'
    assert len(o[('st_git', 'TG2')]) == 2
    pr = {'action': 'opened', 'repository': {'full_name': 'firma/regler'},
          'pull_request': {'number': 7, 'title': 'Bootloader', 'body': 'Schließt rf-103', 'html_url': 'https://github.com/firma/regler/pull/7', 'user': {'login': 'bodo'}, 'head': {'ref': 'boot'}, 'merged': False}}
    senden_github(v['pfad'], v['geheimnis'], 'pull_request', pr)
    assert sicht(a)[('st_git', 'TG3')][0]['status'] == 'opened' and ('st_done', 'TG3') not in sicht(a)
    pr['action'] = 'closed'
    pr['pull_request']['merged'] = True
    assert senden_github(v['pfad'], v['geheimnis'], 'pull_request', pr).json()['erledigt'] == 1
    o = sicht(a)
    assert o[('st_done', 'TG3')] is True and o[('st_bk', 'TG3')] == 'Erledigt'
    assert len(o[('st_git', 'TG3')]) == 1 and o[('st_git', 'TG3')][0]['status'] == 'gemergt'
    liste = a.get('/api/v1/projekte/PGIT/git').json()
    assert liste[0]['repo'] == 'firma/regler' and liste[0]['ereignisse'] >= 3 and 'geheimnis' not in liste[0]


def test_gitlab(projekt):
    a, b = projekt
    v = a.post('/api/v1/projekte/PGIT/git', json={'anbieter': 'gitlab'}).json()
    c = TestClient(main.app)
    mr = {'project': {'path_with_namespace': 'firma/regler'}, 'user': {'username': 'bodo'},
          'object_attributes': {'iid': 3, 'title': 'RF-102 Watchdog fertig', 'description': '', 'url': 'https://gitlab/mr/3', 'source_branch': 'wd', 'state': 'merged', 'action': 'merge'}}
    assert c.post(v['pfad'], json=mr, headers={'X-Gitlab-Event': 'Merge Request Hook', 'X-Gitlab-Token': 'falsch'}).status_code == 401
    r = c.post(v['pfad'], json=mr, headers={'X-Gitlab-Event': 'Merge Request Hook', 'X-Gitlab-Token': v['geheimnis']}).json()
    assert r == {'ok': True, 'verknuepft': 1, 'erledigt': 1}
    assert sicht(a)[('st_done', 'TG2')] is True
    assert a.delete('/api/v1/projekte/PGIT/git/' + v['id']).json()['ok']
    assert c.post(v['pfad'], json=mr, headers={'X-Gitlab-Event': 'Merge Request Hook', 'X-Gitlab-Token': v['geheimnis']}).status_code == 404


def test_webhook_unbekannt():
    assert TestClient(main.app).post('/api/v1/git/gibtsnicht', json={}).status_code == 404
