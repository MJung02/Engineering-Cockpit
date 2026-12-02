"""Impressum und Datenschutz: öffentlich lesbar, nur der Haupt-Admin pflegt sie, Text wird sicher dargestellt."""
from fastapi.testclient import TestClient

import main
from conftest import neuer_nutzer


def test_ohne_inhalt_hinweis():
    r = TestClient(main.app).get('/datenschutz')
    assert r.status_code == 200 and 'text/html' in r.headers['content-type']


def test_admin_pflegt_oeffentlich_sichtbar(admin):
    a, _ = admin
    d = a.get('/api/v1/admin/recht').json()
    assert '[Vorname Nachname' in d['impressum']['vorlage'] and 'DSGVO' in d['datenschutz']['vorlage']
    a.post('/api/v1/admin/recht', json={'impressum': '# Impressum\n\nMax Muster <script>alert(1)</script>\nMusterweg 1\n\n## Kontakt\n- mail@muster.de',
                                        'datenschutz': '# Datenschutz\n\nNur ein Cookie.'})
    r = TestClient(main.app).get('/impressum').text
    assert '<h1>Impressum</h1>' in r and '<h2>Kontakt</h2>' in r and '<li>mail@muster.de</li>' in r
    assert '<script>alert' not in r and '&lt;script&gt;' in r
    assert 'Nur ein Cookie.' in TestClient(main.app).get('/datenschutz').text


def test_nur_hauptadmin(admin):
    c, _ = neuer_nutzer()
    assert c.get('/api/v1/admin/recht').status_code == 403
    assert c.post('/api/v1/admin/recht', json={'impressum': 'x'}).status_code == 403
