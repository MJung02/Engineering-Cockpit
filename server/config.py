"""Einstellungen des Cockpit-Servers.

Werte kommen aus Umgebungsvariablen oder aus server/cockpit.ini (wird beim ersten Start angelegt).
"""
import configparser
import os
import secrets

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
# Pfad der Einstellungsdatei; COCKPIT_INI für Tests oder Container mit festem Pfad
INI = os.environ.get('COCKPIT_INI') or os.path.join(HERE, 'cockpit.ini')

_DEFAULTS = {
    # PostgreSQL (im Docker-Betrieb kommen die Werte als COCKPIT_DB_HOST usw. aus docker-compose.yml)
    'db_host': 'localhost',
    'db_port': '5432',
    'db_name': 'cockpit',
    'db_user': 'cockpit',
    'db_password': '',
    'host': '0.0.0.0',
    'port': '8080',
    # Daten (Dateien, Sicherungen, Protokoll) bewusst außerhalb von OneDrive/Repository
    'data_dir': os.path.join(os.environ['LOCALAPPDATA'], 'EngineeringCockpit3', 'daten') if os.environ.get('LOCALAPPDATA') else os.path.join(ROOT, 'daten'),
    # Quelle für die einmalige Übernahme aus v2.0 (MS SQL Server, nur lesend; leer = keine)
    'v2_db_server': '',
    'v2_db_name': 'EngineeringCockpit2',
    'v2_db_driver': 'ODBC Driver 18 for SQL Server',
    # leer = Windows-Anmeldung (Trusted_Connection); sonst SQL-Login
    'v2_db_user': '',
    'v2_db_password': '',
    'session_days': '14',
    # 1 = Sitzungs-Cookie nur über HTTPS (hinter Caddy/Reverse Proxy einschalten)
    'cookie_secure': '0',
    # 1 = hinter Reverse Proxy (Caddy): echte IP aus X-Forwarded-For; 0 = Anfragen kommen direkt
    'proxy': '0',
    # Schutz vor Durchprobieren bei Anmeldung, Registrierung, Passwort (0 = aus, nur für Tests)
    'rate_limit': '1',
    # öffentliche Adresse für Links in Mails, z. B. https://cockpit.firma.de
    'basis_url': '',
    # Mailversand (leer = aus): Server, Port, starttls | ssl | aus, Anmeldung, Absender
    'smtp_host': '',
    'smtp_port': '587',
    'smtp_tls': 'starttls',
    'smtp_user': '',
    'smtp_password': '',
    'smtp_absender': '',
    # Zeitzone für Ruhezeit und Tagesübersicht
    'zeitzone': 'Europe/Berlin',
    'secret': '',
}


def _load():
    cp = configparser.ConfigParser()
    if os.path.exists(INI):
        cp.read(INI, encoding='utf-8')
    if 'cockpit' not in cp:
        cp['cockpit'] = {}
    sec = cp['cockpit']
    changed = False
    for k, v in _DEFAULTS.items():
        if k not in sec:
            sec[k] = v if k != 'secret' else secrets.token_hex(32)
            changed = True
    if not sec.get('secret'):
        sec['secret'] = secrets.token_hex(32)
        changed = True
    if changed:
        with open(INI, 'w', encoding='utf-8') as f:
            f.write('# Einstellungen Engineering Cockpit. Nach Änderungen den Server neu starten.\n')
            cp.write(f)
    out = {k: os.environ.get('COCKPIT_' + k.upper(), sec.get(k, v)) for k, v in _DEFAULTS.items()}
    return out


CFG = _load()
DATA_DIR = CFG['data_dir']
FILES_DIR = os.path.join(DATA_DIR, 'dateien')
BACKUP_DIR = os.path.join(DATA_DIR, 'sicherungen')
for _d in (DATA_DIR, FILES_DIR, BACKUP_DIR):
    os.makedirs(_d, exist_ok=True)

