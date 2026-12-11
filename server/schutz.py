"""Schutz vor Durchprobieren: begrenzt Anmelde-, Registrier- und Passwort-Anfragen je IP-Adresse und je E-Mail.

Im Speicher des Servers (reicht für eine Instanz). Hinter Caddy kommt die echte IP aus X-Forwarded-For (proxy = 1).
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from config import CFG

# Aktion -> (Anzahl, Sekunden)
GRENZEN = {
    'anmelden_ip': (30, 300), 'anmelden_mail': (8, 300),
    'registrieren_ip': (20, 3600),
    'passwort_ip': (10, 3600), 'passwort_mail': (3, 3600),
    'feedback_suche': (120, 600),
}
_log = defaultdict(deque)
_sperre = threading.Lock()


def aktiv():
    return CFG.get('rate_limit', '1') != '0'


def ip(request: Request):
    """IP für die Bremse. Nie den ersten X-Forwarded-For-Eintrag nehmen: den schreibt der Client selbst und könnte ihn
    bei jedem Versuch wechseln. Vertrauenswürdig ist nur, was der eigene Proxy anhängt (rechts) bzw. ein Header, den der
    vorderste Proxy immer selbst setzt (ip_header, z. B. cf-connecting-ip)."""
    if CFG.get('proxy') == '1':
        h = (CFG.get('ip_header') or '').strip().lower()
        if h and request.headers.get(h):
            return request.headers[h].split(',')[0].strip()
        kette = [x.strip() for x in request.headers.get('x-forwarded-for', '').split(',') if x.strip()]
        if kette:
            return kette[-1]
    return request.client.host if request.client else '?'


def pruefen(aktion, schluessel):
    """Zählt einen Versuch; zu viele im Zeitfenster -> HTTP 429."""
    if not aktiv() or not schluessel:
        return
    n, fenster = GRENZEN[aktion]
    jetzt = time.monotonic()
    with _sperre:
        q = _log[(aktion, str(schluessel).lower())]
        while q and jetzt - q[0] > fenster:
            q.popleft()
        if len(q) >= n:
            minuten = max(1, int((fenster - (jetzt - q[0])) / 60) + 1)
            raise HTTPException(429, 'Zu viele Versuche. Bitte in %d Minute%s erneut versuchen.' % (minuten, '' if minuten == 1 else 'n'))
        q.append(jetzt)


def zuruecksetzen():
    with _sperre:
        _log.clear()
