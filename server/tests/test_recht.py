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
    assert '[[BETREIBER_NAME]]' in d['impressum']['vorlage'] and 'DSGVO' in d['datenschutz']['vorlage'] and 'Widerrufsbelehrung' in d['widerruf']['vorlage']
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


def test_nutzungsbedingungen_seite():
    r = TestClient(main.app).get('/nutzungsbedingungen')
    assert r.status_code == 200 and 'Nutzungsbedingungen' in r.text


def test_registrierung_braucht_zustimmung():
    import uuid
    c = TestClient(main.app)
    body = {'email': uuid.uuid4().hex[:10] + '@test.de', 'name': 'Ohne Zustimmung', 'passwort': 'Geheim123!x'}
    r = c.post('/api/v1/auth/registrieren', json=body)
    assert r.status_code == 400 and 'Datenschutz' in r.json().get('detail', r.text)
    r = c.post('/api/v1/auth/registrieren', json=dict(body, zustimmung=True))
    assert r.status_code == 200
    assert c.get('/api/v1/ich/export').json()['konto']['zustimmung_am']


def test_ohne_freigabe_gilt_vorlage_als_entwurf():
    import recht
    if recht.lesen('nutzungsbedingungen'):
        return
    t = TestClient(main.app).get('/nutzungsbedingungen').text
    assert 'Entwurf' in t and 'Widerrufsrecht' in t


def test_avv_fuer_firmen():
    import recht
    t = TestClient(main.app).get('/avv').text
    assert 'Auftragsverarbeitungsvertrag' in t and '48 Stunden' in t and '30 Tage' in t and 'Anlage 3' in t
    if not recht.lesen('avv'):
        assert 'Entwurf' in t
    assert '/avv' in TestClient(main.app).get('/datenschutz').text


def test_datenschutz_trennt_privat_und_firma():
    import recht
    v = recht.VORLAGE_DATENSCHUTZ
    for stueck in ('Privatkonto', 'Firmenkonto', 'Auftragsverarbeiter', 'Art. 6 Abs. 1 lit. b', 'nicht zum Training', '30 Tage', '§ 147 AO'):
        assert stueck in v, stueck
    html = recht.seite('datenschutz') if not recht.lesen('datenschutz') else recht._absaetze(v)
    assert '<h3>Was du uns gibst</h3>' in html
