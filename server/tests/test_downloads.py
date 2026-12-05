"""Desktop-Downloads über den eigenen Server: GitHub wird nachgestellt (kein Netz)."""
import io

import pytest
from fastapi.testclient import TestClient

import downloads
import main

RELEASE = {'tag_name': 'desktop-v1.2.0', 'published_at': '2026-12-05T10:00:00Z', 'assets': [
    {'id': 11, 'name': 'Engineering-Cockpit-Setup-1.2.0.exe', 'size': 90_000_000},
    {'id': 12, 'name': 'latest.yml', 'size': 400},
    {'id': 13, 'name': 'Engineering-Cockpit-1.2.0-arm64.dmg', 'size': 110_000_000},
    {'id': 14, 'name': 'Engineering-Cockpit-1.2.0.dmg', 'size': 115_000_000}]}


@pytest.fixture
def gh(monkeypatch):
    aufrufe = []
    monkeypatch.setattr(downloads, '_cache', {'zeit': 0.0, 'release': None})
    monkeypatch.setattr(downloads, '_json', lambda pfad: aufrufe.append(pfad) or RELEASE)
    monkeypatch.setattr(downloads, 'signierter_link', lambda name: downloads._asset(name) and 'https://objects.example/' + name + '?sig=x')

    class Antwort(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False
    monkeypatch.setattr(downloads.urllib.request, 'urlopen', lambda req, timeout=0: Antwort(b'version: 1.2.0\npath: Engineering-Cockpit-Setup-1.2.0.exe\n'))
    return aufrufe


def test_seite_zeigt_version_und_systeme(gh):
    r = TestClient(main.app).get('/download')
    assert r.status_code == 200 and 'Version 1.2.0' in r.text and '/download/windows' in r.text and '/download/mac-intel' in r.text
    TestClient(main.app).get('/download')
    assert len(gh) == 1   # zwischengespeichert


def test_weiterleitung_je_system(gh):
    c = TestClient(main.app, follow_redirects=False)
    assert c.get('/download/windows').headers['location'].startswith('https://objects.example/Engineering-Cockpit-Setup-1.2.0.exe')
    assert 'arm64' in c.get('/download/mac').headers['location']
    assert 'arm64' not in c.get('/download/mac-intel').headers['location']
    assert c.get('/download/linux').status_code == 404


def test_update_dateien_fuer_die_app(gh):
    c = TestClient(main.app, follow_redirects=False)
    r = c.get('/api/v1/desktop/latest.yml')
    assert r.status_code == 200 and 'version: 1.2.0' in r.text
    assert c.get('/api/v1/desktop/Engineering-Cockpit-Setup-1.2.0.exe').status_code == 302
    assert c.get('/api/v1/desktop/gibts-nicht.exe').status_code == 404
    assert c.get('/api/v1/desktop/..%2F..%2Fetc').status_code in (400, 404)


def test_github_nicht_erreichbar(monkeypatch):
    monkeypatch.setattr(downloads, '_cache', {'zeit': 0.0, 'release': None})
    monkeypatch.setattr(downloads, 'TOKEN', 'token')   # mit Token: kein Ausweg über öffentliche Links

    def kaputt(pfad):
        raise downloads.DownloadFehler(502, 'GitHub ist gerade nicht erreichbar. Bitte später erneut versuchen.')
    monkeypatch.setattr(downloads, '_json', kaputt)
    assert 'nicht erreichbar' in TestClient(main.app).get('/download').text
    assert TestClient(main.app, follow_redirects=False).get('/download/windows').status_code == 502


def test_ohne_token_ueber_oeffentliche_links(monkeypatch):
    """API-Limit erreicht, kein Token, Repo öffentlich: Dateien aus latest.yml, Links direkt auf github.com."""
    monkeypatch.setattr(downloads, '_cache', {'zeit': 0.0, 'release': None})
    monkeypatch.setattr(downloads, 'TOKEN', '')

    def limit(pfad):
        raise downloads.DownloadFehler(502, 'Release bei GitHub nicht erreichbar (403).')
    monkeypatch.setattr(downloads, '_json', limit)
    YML = {'latest.yml': b'version: 1.3.0\nfiles:\n  - url: Engineering-Cockpit-Setup-1.3.0.exe\n    sha512: abc\n    size: 90000000\n',
           'latest-mac.yml': b'version: 1.3.0\nfiles:\n  - url: Engineering-Cockpit-1.3.0-mac.dmg\n    sha512: def\n    size: 120000000\n'}

    class Antwort(io.BytesIO):
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False
    monkeypatch.setattr(downloads.urllib.request, 'urlopen', lambda req, timeout=0: Antwort(YML[req.full_url.rsplit('/', 1)[1]]))
    c = TestClient(main.app, follow_redirects=False)
    assert 'Version 1.3.0' in c.get('/download').text
    assert c.get('/download/windows').headers['location'] == 'https://github.com/MJung02/Engineering-Cockpit/releases/latest/download/Engineering-Cockpit-Setup-1.3.0.exe'
    assert c.get('/download/mac').headers['location'].endswith('Engineering-Cockpit-1.3.0-mac.dmg')
    assert 'version: 1.3.0' in c.get('/api/v1/desktop/latest.yml').text
