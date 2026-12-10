"""Sicherheits-Header, sichere Dateiauslieferung, IP für die Bremse, API-Doku nur angemeldet."""
from fastapi.testclient import TestClient
from starlette.requests import Request

import main
import schutz
from conftest import neuer_nutzer


def test_sicherheits_header_auf_jeder_antwort():
    c = TestClient(main.app)
    for pfad in ('/', '/api/v1/status', '/datenschutz'):
        h = c.get(pfad).headers
        assert "frame-ancestors 'self'" in h['content-security-policy'] and "object-src 'none'" in h['content-security-policy'], pfad
        assert h['x-frame-options'] == 'SAMEORIGIN' and h['x-content-type-options'] == 'nosniff', pfad
        assert h['referrer-policy'] == 'strict-origin-when-cross-origin', pfad
        assert 'strict-transport-security' not in h  # nur über HTTPS


def test_hsts_nur_ueber_https():
    c = TestClient(main.app, base_url='https://testserver')
    assert c.get('/api/v1/status').headers['strict-transport-security'].startswith('max-age=')


def test_hochgeladenes_html_und_svg_nur_als_download():
    c, _ = neuer_nutzer()
    for name, typ, inhalt in (('boese.html', 'text/html', b'<script>alert(1)</script>'),
                              ('boese.svg', 'image/svg+xml', b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')):
        fid = c.post('/api/v1/dateien', files={'datei': (name, inhalt, typ)}).json()['id']
        r = c.get('/api/v1/dateien/' + fid)
        assert r.status_code == 200 and r.content == inhalt
        assert r.headers['content-disposition'].startswith('attachment'), name
        assert r.headers['content-type'] == 'application/octet-stream' and r.headers['x-content-type-options'] == 'nosniff'


def test_bilder_und_pdf_weiter_im_browser():
    c, _ = neuer_nutzer()
    png = b'\x89PNG\r\n\x1a\n' + b'0' * 20
    fid = c.post('/api/v1/dateien', files={'datei': ('foto.png', png, 'image/png')}).json()['id']
    r = c.get('/api/v1/dateien/' + fid)
    assert r.headers['content-disposition'].startswith('inline') and r.headers['content-type'] == 'image/png'
    assert 'sandbox' in r.headers['content-security-policy']
    fid = c.post('/api/v1/dateien', files={'datei': ('plan.pdf', b'%PDF-1.4 test', 'application/pdf')}).json()['id']
    assert c.get('/api/v1/dateien/' + fid).headers['content-disposition'].startswith('inline')


def anfrage(headers, client=('10.0.0.9', 1234)):
    return Request({'type': 'http', 'headers': [(k.lower().encode(), v.encode()) for k, v in headers.items()], 'client': client})


def test_ip_nicht_aus_gefaelschtem_x_forwarded_for(monkeypatch):
    monkeypatch.setitem(schutz.CFG, 'proxy', '1')
    monkeypatch.setitem(schutz.CFG, 'ip_header', '')
    # der Client schreibt „1.2.3.4“ selbst, der eigene Proxy hängt die echte Adresse rechts an
    assert schutz.ip(anfrage({'X-Forwarded-For': '1.2.3.4, 203.0.113.7'})) == '203.0.113.7'
    assert schutz.ip(anfrage({'X-Forwarded-For': '5.6.7.8, 203.0.113.7'})) == '203.0.113.7'
    monkeypatch.setitem(schutz.CFG, 'ip_header', 'cf-connecting-ip')
    assert schutz.ip(anfrage({'X-Forwarded-For': '1.2.3.4, 198.51.100.1', 'CF-Connecting-IP': '203.0.113.9'})) == '203.0.113.9'
    monkeypatch.setitem(schutz.CFG, 'proxy', '0')
    assert schutz.ip(anfrage({'X-Forwarded-For': '1.2.3.4', 'CF-Connecting-IP': '9.9.9.9'})) == '10.0.0.9'


def test_api_doku_nur_angemeldet():
    anonym = TestClient(main.app)
    assert anonym.get('/api/v1/docs').status_code == 401
    assert anonym.get('/api/v1/openapi.json').status_code == 401
    c, _ = neuer_nutzer()
    r = c.get('/api/v1/openapi.json')
    assert r.status_code == 200 and '/api/v1/sync' in r.json()['paths']
    assert c.get('/api/v1/docs').status_code == 200
