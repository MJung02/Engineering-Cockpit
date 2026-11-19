"""Einstellungen des Cockpit-Servers.

Werte kommen aus Umgebungsvariablen oder aus server/cockpit.ini (wird beim ersten Start angelegt).
"""
import configparser
import os
import secrets

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INI = os.path.join(HERE, 'cockpit.ini')

_DEFAULTS = {
    'db_server': r'N200282\SQL_Test',
    'db_name': 'EngineeringCockpit3',
    'db_driver': 'ODBC Driver 18 for SQL Server',
    # leer = Windows-Anmeldung (Trusted_Connection); sonst SQL-Login
    'db_user': '',
    'db_password': '',
    'host': '0.0.0.0',
    'port': '8080',
    # Daten (Dateien, Sicherungen, Protokoll) bewusst außerhalb von OneDrive/Repository
    'data_dir': os.path.join(os.environ['LOCALAPPDATA'], 'EngineeringCockpit3', 'daten') if os.environ.get('LOCALAPPDATA') else os.path.join(ROOT, 'daten'),
    # Quelle für die einmalige Übernahme aus v2.0 (leer = keine)
    'v2_db_name': 'EngineeringCockpit2',
    'session_days': '14',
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


def conn_str(database=None):
    parts = ['DRIVER={' + CFG['db_driver'] + '}', 'SERVER=' + CFG['db_server'], 'DATABASE=' + (database or CFG['db_name']), 'TrustServerCertificate=yes']
    if CFG['db_user']:
        parts += ['UID=' + CFG['db_user'], 'PWD=' + CFG['db_password']]
    else:
        parts.append('Trusted_Connection=yes')
    return ';'.join(parts)
