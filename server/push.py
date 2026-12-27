"""Web-Push (PWA): Nachrichten des Cockpits als Mitteilung aufs Handy oder an den Rechner, auch wenn das Cockpit geschlossen ist.

  Schlüssel     VAPID-Schlüsselpaar (P-256): COCKPIT_VAPID_PRIVAT (PEM) oder beim ersten Bedarf erzeugt und in den Einstellungen
                gespeichert. Der öffentliche Teil geht an den Browser (applicationServerKey).
  Abo           je Gerät/Browser (endpoint + Schlüssel), Tabelle push_abo; höchstens MAX_JE_PERSON je Person, das älteste fällt weg.
                Nur Adressen der bekannten Push-Dienste (Google/Chrome/Edge über FCM, Mozilla, Microsoft, Apple): sonst könnte jemand
                den Server Anfragen an beliebige Adressen schicken lassen.
  Senden        aus benachrichtigung.neue_nachrichten, im Hintergrund; in der Ruhezeit (wenn eingeschaltet) nicht.
                Abgelaufene Abos (404/410) werden gelöscht, nach FEHLER_MAX Fehlern in Folge ebenfalls.
Ohne das Paket pywebpush ist Push aus (verfuegbar() False); alles andere läuft weiter.
"""
import base64
import json
import sys
import threading
import urllib.parse

import db

MAX_JE_PERSON = 10
FEHLER_MAX = 5
TTL = 24 * 3600
DIENSTE = ('fcm.googleapis.com', 'android.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com', 'push.apple.com')
HINTERGRUND = True   # Tests: sofort senden
_SENDER = None       # Tests ersetzen den Versand


class PushFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def verfuegbar():
    try:
        import pywebpush  # noqa: F401
        return True
    except ImportError:
        return False


def _b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def _privat_pem():
    from config import CFG
    pem = (CFG.get('vapid_privat') or '').strip().replace('\\n', '\n') or db.get_setting('vapid_privat', '')
    if pem:
        return pem
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    pem = ec.generate_private_key(ec.SECP256R1()).private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                                                  serialization.NoEncryption()).decode()
    with db.tx() as cur:   # gleichzeitige erste Aufrufe: nur der erste Schlüssel gilt
        cur.execute("INSERT INTO einstellungen (schluessel, wert) VALUES ('vapid_privat', ?) ON CONFLICT (schluessel) DO NOTHING", pem)
    return db.get_setting('vapid_privat', pem)


def oeffentlich():
    from cryptography.hazmat.primitives import serialization
    key = serialization.load_pem_private_key(_privat_pem().encode(), password=None)
    return _b64(key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))


def _endpoint_ok(url):
    try:
        u = urllib.parse.urlsplit(url)
        port = u.port
    except ValueError:
        return False
    host = (u.hostname or '').lower()
    return u.scheme == 'https' and not u.username and not u.password and port in (None, 443) and any(host == d or host.endswith('.' + d) for d in DIENSTE)


def _schluessel_ok(s, n):
    return isinstance(s, str) and 0 < len(s) <= n and all(c.isalnum() or c in '-_=' for c in s)


def abonnieren(user, body):
    body = body if isinstance(body, dict) else {}
    ep, keys = body.get('endpoint'), body.get('keys') if isinstance(body.get('keys'), dict) else {}
    if not isinstance(ep, str) or len(ep) > 1000 or not _endpoint_ok(ep):
        raise PushFehler(400, 'Unbekannter Push-Dienst.')
    if not _schluessel_ok(keys.get('p256dh'), 200) or not _schluessel_ok(keys.get('auth'), 60):
        raise PushFehler(400, 'Ungültige Schlüssel.')
    geraet = str(body.get('geraet') or '')[:120] or None
    with db.tx() as cur:
        # dasselbe Gerät nach einem Kontowechsel gehört der Person, die jetzt angemeldet ist
        cur.execute('''INSERT INTO push_abo (endpoint, benutzer_id, p256dh, auth, geraet) VALUES (?, ?, ?, ?, ?)
                       ON CONFLICT (endpoint) DO UPDATE SET benutzer_id = EXCLUDED.benutzer_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
                           geraet = EXCLUDED.geraet, fehler = 0''', ep, user['id'], keys['p256dh'], keys['auth'], geraet)
        cur.execute('''DELETE FROM push_abo WHERE benutzer_id = ? AND endpoint IN (
                           SELECT endpoint FROM push_abo WHERE benutzer_id = ? ORDER BY erstellt DESC OFFSET ?)''', user['id'], user['id'], MAX_JE_PERSON)
        n = cur.execute('SELECT COUNT(*) FROM push_abo WHERE benutzer_id = ?', user['id']).fetchone()[0]
    return {'ok': True, 'geraete': n}


def abbestellen(user, body):
    ep = body.get('endpoint') if isinstance(body, dict) else None
    with db.tx() as cur:
        if ep:
            n = cur.execute('DELETE FROM push_abo WHERE endpoint = ? AND benutzer_id = ?', ep, user['id']).rowcount
        else:
            n = cur.execute('DELETE FROM push_abo WHERE benutzer_id = ?', user['id']).rowcount
    return {'ok': True, 'entfernt': n}


def geraete(uid):
    with db.tx() as cur:
        return cur.execute('SELECT COUNT(*) FROM push_abo WHERE benutzer_id = ?', uid).fetchone()[0]


def _versenden(abo, daten):
    """Gibt den HTTP-Status des Push-Dienstes zurück (0 = nicht erreicht)."""
    if _SENDER:
        return _SENDER(abo, daten)
    from pywebpush import webpush, WebPushException
    from py_vapid import Vapid
    absender = db.get_setting('hauptadmin', '') or 'cockpit@localhost'
    try:
        webpush({'endpoint': abo['endpoint'], 'keys': {'p256dh': abo['p256dh'], 'auth': abo['auth']}}, json.dumps(daten, ensure_ascii=False),
                vapid_private_key=Vapid.from_pem(_privat_pem().encode()), vapid_claims={'sub': 'mailto:' + absender}, ttl=TTL, timeout=10)
        return 201
    except WebPushException as ex:
        return getattr(ex.response, 'status_code', None) or 500
    except Exception as ex:
        print('Push fehlgeschlagen: %s' % str(ex)[:200], file=sys.stderr)
        return 0


def senden(uid, titel, text='', url='/', tag=None):
    """An alle Geräte einer Person. Gibt die Zahl der Geräte zurück."""
    if not verfuegbar() and not _SENDER:
        return 0
    with db.tx() as cur:
        abos = db.rows(cur.execute('SELECT endpoint, p256dh, auth FROM push_abo WHERE benutzer_id = ?', uid))
    if not abos:
        return 0
    daten = {'titel': str(titel or 'Engineering Cockpit')[:120], 'text': str(text or '')[:300],
             'url': url if isinstance(url, str) and url.startswith('/') and not url.startswith('//') else '/', 'tag': tag}

    def lauf():
        for a in abos:
            st = _versenden(a, daten)
            try:
                with db.tx() as cur:
                    if st in (404, 410):
                        cur.execute('DELETE FROM push_abo WHERE endpoint = ?', a['endpoint'])
                    elif 200 <= (st or 0) < 300:
                        cur.execute('UPDATE push_abo SET zuletzt = jetzt_utc(), fehler = 0 WHERE endpoint = ?', a['endpoint'])
                    else:
                        cur.execute('UPDATE push_abo SET fehler = fehler + 1 WHERE endpoint = ?', a['endpoint'])
                        cur.execute('DELETE FROM push_abo WHERE endpoint = ? AND fehler >= ?', a['endpoint'], FEHLER_MAX)
            except Exception as ex:
                print('Push-Status nicht gespeichert: %s' % str(ex)[:200], file=sys.stderr)
    if HINTERGRUND:
        threading.Thread(target=lauf, daemon=True).start()
    else:
        lauf()
    return len(abos)
