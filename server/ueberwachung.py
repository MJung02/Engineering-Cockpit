"""Überwachung für den Betreiber: Fehler aus Server und Oberfläche sammeln, gleiche zusammenfassen, bei Neuem per Mail melden.

  melden()      Server (unerwarteter Fehler, HTTP 500) und Browser (/api/v1/clientfehler). Gleiche Fehler (Quelle, Meldung ohne Zahlen,
                Fundstelle ohne Zeilennummer) zählen auf einen Eintrag; höchstens MAX_EINTRAEGE, die ältesten fallen weg.
  Alarm-Mail    an die Haupt-Adresse der Plattform (Einstellung „hauptadmin“) und COCKPIT_ALARM_MAIL, wenn ein Fehler neu ist oder
                wiederkommt, nachdem er als erledigt markiert wurde; je Fehler höchstens alle 6 Stunden, insgesamt höchstens 10 je Stunde.
                Ohne Namen oder E-Mail-Adressen der Betroffenen.
  puls()        Lebenszeichen der Hintergrundschleife (Mails, Automatik, Aufbewahrung); /api/v1/gesund meldet, wenn es ausbleibt.
Liegt in der Datenbank (nicht in einer Datei): bleibt bei Neustarts erhalten, auch auf Hosts ohne festen Speicher (Render).
"""
import datetime as dt
import hashlib
import re
import sys
import threading

import db

MAX_EINTRAEGE = 500
ALARM_PAUSE = dt.timedelta(hours=6)
ALARM_JE_STUNDE = 10
PULS_MAX = dt.timedelta(minutes=20)

_alarme = []          # Zeitpunkte der letzten Alarm-Mails (Drosselung im Prozess)
_sperre = threading.Lock()
SOFORT = False        # Tests: Mail ohne Hintergrund-Thread


def _jetzt():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def signatur(quelle, meldung, stack):
    kern = re.sub(r'\d+', '#', str(meldung or ''))[:300]
    zeilen = [z.strip() for z in str(stack or '').splitlines() if z.strip()]
    fund = next((z for z in reversed(zeilen) if z.startswith('File ')), zeilen[1] if len(zeilen) > 1 else '')  # Python: letzte Fundstelle; JS: erste
    fund = re.sub(r'(line )?:?\d+(:\d+)?', '', fund)[:200]
    return hashlib.sha256((quelle + '|' + kern + '|' + fund).encode('utf-8', 'replace')).hexdigest()[:16]


def melden(quelle, meldung, stack='', ort=''):
    """Fehler festhalten; wirft selbst nie (Überwachung darf nichts stören). Gibt die Signatur zurück."""
    try:
        quelle = 'server' if quelle == 'server' else 'browser'
        meldung = str(meldung or '').strip()[:500] or 'Unbekannter Fehler'
        sig = signatur(quelle, meldung, stack)
        jetzt = _jetzt()
        with db.tx() as cur:
            anzahl, gemeldet, neu = cur.execute('''INSERT INTO fehler (sig, quelle, meldung, stack, ort) VALUES (?, ?, ?, ?, ?)
                               ON CONFLICT (sig) DO UPDATE SET anzahl = fehler.anzahl + 1, zuletzt = jetzt_utc(), ort = EXCLUDED.ort,
                                   stack = EXCLUDED.stack, erledigt = 0
                               RETURNING anzahl, gemeldet, (xmax = 0) AS neu''', sig, quelle, meldung, str(stack or '')[:6000], str(ort or '')[:300]).fetchone()
            alarm = (neu or gemeldet is None or gemeldet < jetzt - ALARM_PAUSE) and _darf_alarmieren(jetzt)
            if alarm:
                cur.execute('UPDATE fehler SET gemeldet = jetzt_utc() WHERE sig = ?', sig)
            if neu:
                cur.execute('DELETE FROM fehler WHERE sig IN (SELECT sig FROM fehler ORDER BY zuletzt DESC OFFSET ?)', MAX_EINTRAEGE)
        if alarm:
            _alarm_mail(quelle, meldung, stack, ort, anzahl)
        return sig
    except Exception as ex:
        print('Überwachung: Fehler nicht gespeichert: %s' % str(ex)[:200], file=sys.stderr)
        return None


def _darf_alarmieren(jetzt):
    with _sperre:
        grenze = jetzt - dt.timedelta(hours=1)
        _alarme[:] = [t for t in _alarme if t > grenze]
        if len(_alarme) >= ALARM_JE_STUNDE:
            return False
        _alarme.append(jetzt)
        return True


def empfaenger():
    from config import CFG
    out = []
    for a in [db.get_setting('hauptadmin', '') or ''] + str(CFG.get('alarm_mail') or '').split(','):
        a = a.strip().lower()
        if a and '@' in a and a not in out:
            out.append(a)
    return out


def _alarm_mail(quelle, meldung, stack, ort, anzahl):
    import mail
    an = empfaenger()
    if not an or not mail.aktiv():
        return
    letzte = '\n'.join([z for z in str(stack or '').splitlines() if z.strip()][-8:])
    art = 'Serverfehler' if quelle == 'server' else 'Fehler in der Oberfläche'
    text = ('Im Engineering Cockpit ist ein %s aufgetreten%s.\n\nMeldung: %s\nOrt: %s\n\nFundstelle (gekürzt):\n%s\n\n'
            'Alle Fehler: %s/admin.html (Verwaltung › Betrieb und Sicherung). Dieselbe Meldung kommt frühestens nach 6 Stunden wieder.') % (
        art, ' (%d×)' % anzahl if anzahl > 1 else '', meldung, ort or '–', letzte or '–', mail.basis_url())
    for a in an:
        mail.senden(a, '[Cockpit] ' + art + ': ' + meldung[:90], text, warten=SOFORT)


def liste(limit=50, alle=False):
    with db.tx() as cur:
        rows = db.rows(cur.execute('SELECT sig, quelle, meldung, stack, ort, anzahl, erst, zuletzt, gemeldet, erledigt FROM fehler '
                                   + ('' if alle else 'WHERE erledigt = 0 ') + 'ORDER BY zuletzt DESC LIMIT ?', max(1, min(int(limit), MAX_EINTRAEGE))))
    iso = lambda t: t.isoformat(timespec='seconds') + 'Z' if t else None
    return [dict(r, erst=iso(r['erst']), zuletzt=iso(r['zuletzt']), gemeldet=iso(r['gemeldet'])) for r in rows]


def erledigt(sig=None):
    """Einen Fehler (oder alle) als erledigt markieren. Kommt er wieder, wird er erneut gemeldet."""
    with db.tx() as cur:
        if sig:
            n = cur.execute('UPDATE fehler SET erledigt = 1, gemeldet = NULL WHERE sig = ?', sig).rowcount
        else:
            n = cur.execute('UPDATE fehler SET erledigt = 1, gemeldet = NULL WHERE erledigt = 0').rowcount
    return {'ok': True, 'n': n}


def offen_anzahl():
    with db.tx() as cur:
        r = cur.execute("SELECT COUNT(*), COUNT(*) FILTER (WHERE quelle = 'server' AND zuletzt > jetzt_utc() - INTERVAL '24 hours') FROM fehler WHERE erledigt = 0").fetchone()
    return {'offen': r[0], 'server_24h': r[1]}


# ---------- Lebenszeichen der Hintergrundschleife ----------

def puls(name='hintergrund'):
    try:
        db.set_setting('puls_' + name, _jetzt().isoformat(timespec='seconds'))
    except Exception as ex:
        print('Überwachung: Puls nicht gespeichert: %s' % str(ex)[:200], file=sys.stderr)


def puls_ok(name='hintergrund'):
    """None = noch nie gelaufen (Tests, gerade gestartet), sonst True/False."""
    v = db.get_setting('puls_' + name, '')
    if not v:
        return None
    try:
        return dt.datetime.fromisoformat(v) > _jetzt() - PULS_MAX
    except ValueError:
        return False
