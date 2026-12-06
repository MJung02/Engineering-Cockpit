"""Öffentliche Seiten: „Von Jira wechseln“ und Demo mit Beispieldaten."""
import re

from fastapi.testclient import TestClient

import main

c = TestClient(main.app)


def test_von_jira():
    r = c.get('/von-jira')
    assert r.status_code == 200 and r.headers['content-type'].startswith('text/html')
    h = r.text
    assert '<title>Von Jira wechseln' in h and 'href="/#registrieren"' in h and 'Fix Version/s' in h
    assert 'nicht mit Atlassian verbunden' in h
    for link in set(re.findall(r'href="(/[a-z-]*)[/"#]', h)):  # alle internen Links funktionieren
        assert c.get(link or '/', follow_redirects=False).status_code in (200, 301, 302), link
    r = c.get('/jira', follow_redirects=False)
    assert r.status_code == 301 and r.headers['location'] == '/von-jira'


def test_demo():
    r = c.get('/demo/')
    assert r.status_code == 200 and 'Vorschau mit Beispieldaten' in r.text
    assert c.get('/demo/app.js').status_code == 200 and c.get('/demo/dc-runtime.js').status_code == 200
    assert c.get('/demo', follow_redirects=False).headers['location'] == '/demo/'
    r = c.get('/demo/app/', follow_redirects=False)
    assert r.status_code == 302 and r.headers['location'] == '/#registrieren'
    assert c.get('/demo/app/favicon.png').status_code == 200
    assert c.get('/demo/main.py').status_code == 404 and c.get('/demo/..%2Fserver%2Fmain.py').status_code == 404
