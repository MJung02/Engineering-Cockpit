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
    # Alternativ eine Verbindungsadresse (Neon, Render, Supabase …): postgresql://user:pass@host/db?sslmode=require
    # Auch als DATABASE_URL (ohne COCKPIT_) gelesen. Gesetzt hat sie Vorrang vor db_host/db_port/…
    'database_url': '',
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
    # Header, den der vorderste Proxy selbst setzt und den kein Client fälschen kann (z. B. cf-connecting-ip hinter Cloudflare).
    # Leer: Eintrag ganz rechts in X-Forwarded-For (den hängt der eigene Proxy an). Auf Render automatisch cf-connecting-ip.
    'ip_header': '',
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
    'vapid_privat': '',  # Web-Push: privater VAPID-Schlüssel (PEM); leer = beim ersten Bedarf erzeugen und in der Datenbank speichern
    'alarm_mail': '',  # weitere Empfänger für Fehler-Alarme (Komma-getrennt); immer auch die Haupt-Adresse der Plattform
    # Zeitzone für Ruhezeit und Tagesübersicht
    'zeitzone': 'Europe/Berlin',
    # Abo (Paddle als Wiederverkäufer): 1 = Tarife und Grenzen gelten (Free, Pro, Pro Plus, Business; siehe abo.py).
    # 0 = alles frei (eigener Server im Firmennetz). Schlüssel nur als Umgebungsvariable setzen, nie ins Repository.
    'abo': '0',
    'abo_testtage': '30',
    'paddle_umgebung': 'sandbox',
    'paddle_api_key': '',
    'paddle_client_token': '',
    'paddle_webhook_secret': '',
    # Preis-IDs aus Paddle: pro_monat=pri_…, pro_jahr=…, proplus_monat=…, proplus_jahr=…, business_monat=…, business_jahr=…
    'paddle_preise': '',
    # Betreiberangaben für Impressum, Nutzungsbedingungen, Widerruf und Datenschutz. Ersetzen die Platzhalter [[BETREIBER_NAME]] usw.
    # in den öffentlichen Rechtstexten (siehe recht.py); leer = Platzhalter bleibt sichtbar und die Seiten tragen den Entwurfs-Hinweis.
    'betreiber_name': '',
    'betreiber_strasse': '',
    'betreiber_plz_ort': '',
    'betreiber_land': '',
    'kontakt_email': '',
    'kontakt_telefon': '',
    'vertreten_durch': '',
    'register_eintrag': '',
    'ust_idnr': '',
    'datenschutz_email': '',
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
    # Hosting-Plattformen (Render, Heroku, Railway …) geben Datenbank, Port und öffentliche Adresse eigen vor
    if not out['database_url'] and os.environ.get('DATABASE_URL'):
        out['database_url'] = os.environ['DATABASE_URL']
    if os.environ.get('PORT'):
        out['port'] = os.environ['PORT']
    if not out['ip_header'] and os.environ.get('RENDER'):  # Render: Cloudflare davor, setzt CF-Connecting-IP immer selbst
        out['ip_header'] = 'cf-connecting-ip'
    if not out['basis_url'] and os.environ.get('RENDER_EXTERNAL_URL'):
        out['basis_url'] = os.environ['RENDER_EXTERNAL_URL']
    return out


CFG = _load()
DATA_DIR = CFG['data_dir']
FILES_DIR = os.path.join(DATA_DIR, 'dateien')
BACKUP_DIR = os.path.join(DATA_DIR, 'sicherungen')
for _d in (DATA_DIR, FILES_DIR, BACKUP_DIR):
    os.makedirs(_d, exist_ok=True)

