"""E-Mail-Versand über SMTP (Einladungen, Passwort zurücksetzen, Benachrichtigungen).

Aktiv, sobald smtp_host gesetzt ist (cockpit.ini oder COCKPIT_SMTP_HOST). Ohne SMTP laufen die bisherigen Wege weiter
(Passwort-Link über den Admin, Einladungslink kopieren). Versand im Hintergrund, Fehler landen im Protokoll.
"""
import smtplib
import ssl
import sys
import threading
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

from config import CFG

FUSS = '\n\n--\nEngineering Cockpit · Diese Mail wurde automatisch verschickt.'


def aktiv():
    return bool(CFG.get('smtp_host'))


def basis_url():
    """Öffentliche Adresse für Links in Mails (z. B. https://cockpit.firma.de)."""
    return (CFG.get('basis_url') or 'http://localhost:' + str(CFG.get('port', '8080'))).rstrip('/')


def _senden(msg):
    host, port, art = CFG['smtp_host'], int(CFG.get('smtp_port') or 587), (CFG.get('smtp_tls') or 'starttls').lower()
    ctx = ssl.create_default_context()
    if art == 'ssl':
        s = smtplib.SMTP_SSL(host, port, context=ctx, timeout=20)
    else:
        s = smtplib.SMTP(host, port, timeout=20)
        if art == 'starttls':
            s.starttls(context=ctx)
    try:
        if CFG.get('smtp_user'):
            s.login(CFG['smtp_user'], CFG.get('smtp_password') or '')
        s.send_message(msg)
    finally:
        s.quit()


def senden(an, betreff, text, warten=False):
    """Schickt eine Text-Mail. Gibt False zurück, wenn kein SMTP eingerichtet ist."""
    if not aktiv() or not an or '@' not in an:
        return False
    msg = EmailMessage()
    msg['From'] = formataddr(('Engineering Cockpit', CFG.get('smtp_absender') or CFG.get('smtp_user') or 'cockpit@localhost'))
    msg['To'] = an
    msg['Subject'] = betreff
    msg['Message-ID'] = make_msgid(domain=(CFG.get('smtp_absender') or 'cockpit.local').split('@')[-1])
    msg.set_content(text + FUSS)

    def lauf():
        try:
            _senden(msg)
        except Exception as e:  # Versandfehler nur protokollieren, die Anfrage selbst gelingt
            print('Mail an %s fehlgeschlagen: %s' % (an, str(e)[:200]), file=sys.stderr)
    if warten:
        lauf()
    else:
        threading.Thread(target=lauf, daemon=True).start()
    return True
