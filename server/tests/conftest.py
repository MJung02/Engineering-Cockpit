"""Gemeinsame Testumgebung: echtes PostgreSQL und ein Ersatz-KI-Dienst (OpenAI-kompatibel).

PostgreSQL: COCKPIT_TEST_DB_HOST (+ _PORT, _USER, _PASSWORD) wie in CI, sonst eingebettet über das Paket pgserver.
Aufruf: python -m pytest server/tests
"""
import json
import os
import sys
import tempfile
import threading
import uuid
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

KI = {'code': 200, 'auftraege': []}


class _KiStub(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        if KI['code'] != 200:
            return self._send(KI['code'], {'error': 'loading'})
        self._send(200, {'data': [{'id': '/models/test-modell.gguf'}]})

    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        KI['auftraege'].append((self.path, d, self.headers.get('Authorization')))
        if KI['code'] != 200:
            return self._send(KI['code'], {'error': 'loading'})
        self._send(200, {'choices': [{'message': {'content': KI.get('antwort') or 'Hallo,\n\ndanke, [bitte ergänzen].\n\nViele Grüße'}}]})


_ki = HTTPServer(('127.0.0.1', 0), _KiStub)
threading.Thread(target=_ki.serve_forever, daemon=True).start()

_pg = None
if os.environ.get('COCKPIT_TEST_DB_HOST'):
    db_env = dict(COCKPIT_DB_HOST=os.environ['COCKPIT_TEST_DB_HOST'], COCKPIT_DB_PORT=os.environ.get('COCKPIT_TEST_DB_PORT', '5432'),
                  COCKPIT_DB_USER=os.environ.get('COCKPIT_TEST_DB_USER', 'postgres'), COCKPIT_DB_PASSWORD=os.environ.get('COCKPIT_TEST_DB_PASSWORD', ''))
else:
    pgserver = pytest.importorskip('pgserver', reason='PostgreSQL für Tests: COCKPIT_TEST_DB_HOST setzen oder pip install pgserver')
    _pg = pgserver.get_server(tempfile.mkdtemp(prefix='cockpit_pg_'), cleanup_mode='stop')
    sock = _pg.get_uri().split('host=')[1]
    port = [f for f in os.listdir(sock) if f.startswith('.s.PGSQL.') and not f.endswith('.lock')][0].split('.')[-1]
    db_env = dict(COCKPIT_DB_HOST=sock, COCKPIT_DB_PORT=port, COCKPIT_DB_USER='postgres', COCKPIT_DB_PASSWORD='')

os.environ['COCKPIT_INI'] = os.path.join(tempfile.mkdtemp(prefix='cockpit_ini_'), 'cockpit.ini')
os.environ.update(db_env, COCKPIT_DB_NAME='cockpit_test_' + uuid.uuid4().hex[:8], COCKPIT_DATA_DIR=tempfile.mkdtemp(prefix='cockpit_daten_'),
                  COCKPIT_SECRET='t' * 64, KI_URL='http://127.0.0.1:%d' % _ki.server_port, KI_API_KEY='test-schluessel', KI_PARALLEL='3')
os.environ.pop('COCKPIT_COOKIE_SECURE', None)
os.environ['COCKPIT_RATE_LIMIT'] = '0'  # viele Registrierungen von einer IP; eigener Test in test_schutz.py
for _k in [k for k in os.environ if k.startswith('COCKPIT_SMTP_')]:
    os.environ.pop(_k)
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import db  # noqa: E402
import firmen  # noqa: E402
import main  # noqa: E402
import schnittstelle  # noqa: E402
import store  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


def starten():
    db.ensure_database(); firmen.migrieren(); schnittstelle.migrieren(); store.migrieren(); store.projekt_zuordnen(); store.bereiche_setzen()


starten()


def neuer_nutzer(name=None, einladung=None):
    """Registriert eine neue Person und gibt (Client, Benutzer) zurück."""
    c = TestClient(main.app)
    nm = name or 'Test ' + uuid.uuid4().hex[:6]
    body = {'email': uuid.uuid4().hex[:10] + '@test.de', 'name': nm, 'passwort': 'Geheim123!x', 'zustimmung': True}
    if einladung:
        body['einladung'] = einladung
    r = c.post('/api/v1/auth/registrieren', json=body)
    assert r.status_code == 200, r.text
    return c, r.json()['benutzer']


def kennen(*leute):
    """Die Personen arbeiten schon zusammen (gemeinsames Projekt, Rolle Leser): Nur dann darf eine Mitgliederliste
    sie direkt aufnehmen; Fremde kommen nur per Einladung ins Projekt (store.pmem_ohne_fremde)."""
    pk = 'KENNEN' + uuid.uuid4().hex[:8]
    with db.tx() as cur:
        for x in leute:
            store.mitglied_dazu(cur, pk, x['id'], 'Leser')


# Erste registrierte Person = Plattform-Admin (sofort anlegen, damit kein Test zufällig Admin wird)
ADMIN = neuer_nutzer('Anna Admin')


@pytest.fixture(scope='session')
def admin():
    return ADMIN


@pytest.fixture
def ki_stub():
    KI['code'] = 200
    yield KI
    KI['code'] = 200
    KI.pop('antwort', None)


def pytest_sessionfinish(session, exitstatus):
    _ki.shutdown()
    if _pg is not None:
        _pg.cleanup()
