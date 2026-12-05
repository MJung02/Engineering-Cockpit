"""Abwesenheiten aus dem Google Kalender (Gmail-Konten) übernehmen.

Die Person verbindet einmal ihren Google Kalender (nur Lesen, Scope calendar.events.readonly). Der Server bewahrt das
Aktualisierungs-Token verschlüsselt auf und liest bei Bedarf „Abwesend“-Termine (eventType outOfOffice) und ganztägige
Termine mit passendem Titel (Urlaub, Krank, Dienstreise, Schulung, Gleittag …). Es werden keine Mails gelesen.
Zugangsdaten: dieselbe Google-App wie bei „Anmelden mit Google“ (Verwaltung › Anmeldung); in der Google Cloud Console
zusätzlich die Rückruf-Adresse …/api/v1/kalender/google/rueckruf und die Google Calendar API freischalten.
"""
import base64
import datetime as dt
import hashlib
import hmac
import re
import secrets
import time
import urllib.parse

from cryptography.fernet import Fernet, InvalidToken

import db
import sso
from config import CFG

SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly'
AUTH = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN = 'https://oauth2.googleapis.com/token'
EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
ARTEN = (('Krank', r'krank|sick|arzt'), ('Schulung', r'schulung|seminar|training|weiterbildung|kurs|konferenz'),
         ('Dienstreise', r'dienstreise|geschäftsreise|business trip|reise|messe'), ('Gleittag', r'gleit|zeitausgleich|überstunden'),
         ('Urlaub', r'urlaub|abwesen|vacation|holiday|ooo|out of office|frei|elternzeit|sonderurlaub|feiertag'))
ABW = re.compile('|'.join(m for _, m in ARTEN), re.I)


class KalenderFehler(Exception):
    pass


def art_aus_titel(titel):
    t = titel or ''
    for art, muster in ARTEN:
        if re.search(muster, t, re.I):
            return art
    return 'Urlaub'


def _fernet():
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(('kalender:' + CFG['secret']).encode()).digest()))


def _key(uid):
    return 'gcal_' + str(uid)


def _google():
    e = sso.einstellungen()
    return e, e.get('google') or {}


def eingerichtet():
    e, c = _google()
    return bool(c.get('client_id') and c.get('secret'))


def verbunden(uid):
    return bool(db.get_setting(_key(uid), ''))


def rueckruf_url():
    e, _ = _google()
    return ((e.get('basis_url') or CFG.get('basis_url')) or 'https://<öffentliche-adresse>') + '/api/v1/kalender/google/rueckruf'


def start_url(uid):
    if not eingerichtet():
        raise KalenderFehler('Google ist auf dieser Plattform noch nicht eingerichtet (Verwaltung › Anmeldung › Google).')
    _, c = _google()
    state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(48)
    q = {'client_id': c['client_id'], 'redirect_uri': rueckruf_url(), 'response_type': 'code', 'scope': SCOPE, 'state': state,
         'access_type': 'offline', 'prompt': 'consent', 'include_granted_scopes': 'true',
         'code_challenge': base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('='), 'code_challenge_method': 'S256'}
    return AUTH + '?' + urllib.parse.urlencode(q), sso._sign({'k': 'gcal', 's': state, 'v': verifier, 'u': str(uid), 't': int(time.time())})


def rueckruf(uid, params, cookie):
    if params.get('error'):
        raise KalenderFehler('Verbindung abgebrochen: ' + str(params.get('error'))[:120])
    try:
        st = sso._unsign(cookie or '')
    except sso.SsoFehler as e:
        raise KalenderFehler(str(e))
    if st.get('k') != 'gcal' or st.get('u') != str(uid) or not hmac.compare_digest(str(params.get('state') or ''), st.get('s', '')):
        raise KalenderFehler('Die Verbindung passt nicht zu diesem Browser oder Konto. Bitte noch einmal versuchen.')
    _, c = _google()
    try:
        tok = sso._http(TOKEN, {'grant_type': 'authorization_code', 'code': params.get('code') or '', 'redirect_uri': rueckruf_url(),
                                'client_id': c['client_id'], 'client_secret': c['secret'], 'code_verifier': st['v']})
    except sso.SsoFehler as e:
        raise KalenderFehler(str(e))
    if SCOPE not in (tok.get('scope') or ''):
        raise KalenderFehler('Ohne Lesezugriff auf den Kalender geht es nicht. Bitte beim Verbinden den Haken bei „Kalender ansehen“ setzen.')
    if not tok.get('refresh_token'):
        raise KalenderFehler('Google hat keinen dauerhaften Zugang geliefert. Bitte unter myaccount.google.com › Sicherheit › Drittanbieter-Apps den Zugang entfernen und neu verbinden.')
    db.set_setting(_key(uid), _fernet().encrypt(tok['refresh_token'].encode()).decode())


def trennen(uid):
    db.set_setting(_key(uid), '')


def _zugang(uid):
    roh = db.get_setting(_key(uid), '')
    if not roh:
        raise KalenderFehler('Google Kalender ist nicht verbunden.')
    try:
        rt = _fernet().decrypt(roh.encode()).decode()
    except InvalidToken:
        trennen(uid)
        raise KalenderFehler('Die Verbindung zum Google Kalender ist ungültig geworden. Bitte neu verbinden.')
    _, c = _google()
    try:
        return sso._http(TOKEN, {'grant_type': 'refresh_token', 'refresh_token': rt, 'client_id': c['client_id'], 'client_secret': c['secret']})['access_token']
    except (sso.SsoFehler, KeyError):
        raise KalenderFehler('Google hat den Zugang abgelehnt (evtl. widerrufen). Bitte neu verbinden.')


def _ereignisse(at, **q):
    q.update(singleEvents='true', orderBy='startTime', maxResults='250')
    try:
        return sso._http(EVENTS + '?' + urllib.parse.urlencode(q, doseq=True), headers={'Authorization': 'Bearer ' + at}).get('items') or []
    except sso.SsoFehler as e:
        raise KalenderFehler('Google Kalender: ' + str(e).replace('Der Anbieter hat die Anmeldung abgelehnt: ', ''))


def _tag(x, ende=False):
    if x.get('date'):  # ganztägig: Ende ist exklusiv
        d = dt.date.fromisoformat(x['date'])
        return (d - dt.timedelta(days=1)).isoformat() if ende else d.isoformat()
    return str(x.get('dateTime') or '')[:10]


def abwesenheiten(uid, heute=None, tage=365):
    """-> [{'von', 'bis', 'art', 'titel', 'quelle': 'google'}], sortiert, ohne Doppelte."""
    heute = heute or dt.date.today()
    at = _zugang(uid)
    q = {'timeMin': (heute - dt.timedelta(days=30)).isoformat() + 'T00:00:00Z', 'timeMax': (heute + dt.timedelta(days=tage)).isoformat() + 'T00:00:00Z'}
    gesehen, out = set(), []
    for ev in _ereignisse(at, eventTypes='outOfOffice', **q) + [e for e in _ereignisse(at, **q) if (e.get('start') or {}).get('date')]:
        titel = ev.get('summary') or 'Abwesend'
        if ev.get('eventType') != 'outOfOffice' and not ABW.search(titel):
            continue
        if ev.get('status') == 'cancelled':
            continue
        von, bis = _tag(ev.get('start') or {}), _tag(ev.get('end') or {}, ende=True)
        if not von:
            continue
        bis = max(bis or von, von)
        k = (von, bis)
        if k in gesehen:
            continue
        gesehen.add(k)
        out.append({'von': von, 'bis': bis, 'art': art_aus_titel(titel), 'titel': titel[:120], 'quelle': 'google'})
    return sorted(out, key=lambda a: a['von'])


def status(uid):
    return {'google': {'eingerichtet': eingerichtet(), 'verbunden': verbunden(uid)}}


