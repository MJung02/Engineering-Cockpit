"""Hosting-Plattformen: Datenbank über eine Verbindungsadresse (DATABASE_URL), Port (PORT), öffentliche Adresse."""
import os
import urllib.parse

import config
import db
from config import CFG


def test_verbindungsadresse(monkeypatch):
    host = urllib.parse.quote(os.environ['COCKPIT_DB_HOST'], safe='')
    url = 'postgresql://%s@/%s?host=%s&port=%s' % (os.environ['COCKPIT_DB_USER'], os.environ['COCKPIT_DB_NAME'], host, os.environ['COCKPIT_DB_PORT'])
    if os.environ.get('COCKPIT_DB_PASSWORD'):
        url = url.replace('@', ':' + os.environ['COCKPIT_DB_PASSWORD'] + '@', 1)
    monkeypatch.setitem(CFG, 'database_url', url)
    monkeypatch.setitem(CFG, 'db_host', 'gibt-es-nicht.invalid')  # Adresse hat Vorrang
    c = db._verbinden()
    try:
        assert c.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0] >= 1
    finally:
        c.close()


def test_plattform_variablen(monkeypatch):
    monkeypatch.setenv('DATABASE_URL', 'postgresql://x@neon.example/cockpit?sslmode=require')
    monkeypatch.setenv('PORT', '10000')
    monkeypatch.setenv('RENDER_EXTERNAL_URL', 'https://engineering-cockpit.onrender.com')
    for k in ('COCKPIT_DATABASE_URL', 'COCKPIT_BASIS_URL'):
        monkeypatch.delenv(k, raising=False)
    c = config._load()
    assert c['database_url'].startswith('postgresql://x@neon.example') and c['port'] == '10000'
    assert c['basis_url'] == 'https://engineering-cockpit.onrender.com'
