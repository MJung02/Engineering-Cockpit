"""Ausgehende Webhooks je Projekt (S5): Microsoft Teams, Slack, Discord, Google Chat und allgemeines JSON.

Ablauf:
  1. Projektleitung trägt unter ⚙ Projekteinstellungen › Benachrichtigungen eine Webhook-Adresse ein
     (Teams: Workflows › „Beim Empfang einer Webhookanforderung in einem Kanal posten“; Slack: Incoming Webhook …).
  2. store.push() sammelt Ereignisse (neue Aufgabe, erledigt, Kommentar, Release freigegeben),
     nach dem Speichern gehen sie im Hintergrund raus.
Schutz: nur https, Ziel darf keine interne Adresse sein (auch beim Senden erneut geprüft), keine Weiterleitungen,
kurze Zeitbegrenzung; nach 20 Fehlern in Folge schaltet sich der Webhook ab.
JSON-Webhooks sind mit HMAC-SHA256 signiert (Kopfzeile X-Cockpit-Signatur: sha256=…).
"""
import hashlib
import hmac
import ipaddress
import json
import re
import secrets
import socket
import sys
import threading
import urllib.error
import urllib.parse
import urllib.request
import uuid

import db

ARTEN = {'teams': 'Microsoft Teams', 'slack': 'Slack', 'discord': 'Discord', 'gchat': 'Google Chat', 'json': 'Eigener Dienst (JSON)'}
EREIGNISSE = {'aufgabe.neu': 'Neue Aufgabe', 'aufgabe.erledigt': 'Aufgabe erledigt', 'kommentar.neu': 'Neuer Kommentar', 'release.freigegeben': 'Release freigegeben'}
STANDARD = ['aufgabe.erledigt', 'kommentar.neu', 'release.freigegeben']
HOSTS = {'slack': ('hooks.slack.com',), 'discord': ('discord.com', 'discordapp.com'), 'gchat': ('chat.googleapis.com',),
         'teams': ('.webhook.office.com', '.logic.azure.com', '.powerplatform.com')}
MAX_JE_PROJEKT = 10
MAX_JE_PUSH = 20
ABSCHALTEN_NACH = 20
HINTERGRUND = True  # Tests schalten auf sofortigen Versand

SCHEMA = """CREATE TABLE IF NOT EXISTS webhook (
    id VARCHAR(40) NOT NULL PRIMARY KEY,
    projekt VARCHAR(200) NOT NULL,
    name VARCHAR(100) NOT NULL,
    art VARCHAR(10) NOT NULL,
    url VARCHAR(1000) NOT NULL,
    geheimnis VARCHAR(80) NOT NULL,
    ereignisse VARCHAR(300) NOT NULL,
    aktiv INT NOT NULL DEFAULT 1,
    erstellt_von VARCHAR(40) NOT NULL,
    erstellt TIMESTAMP NOT NULL DEFAULT jetzt_utc(),
    zuletzt TIMESTAMP NULL,
    letzter_status VARCHAR(200) NULL,
    fehler INT NOT NULL DEFAULT 0,
    gesendet INT NOT NULL DEFAULT 0)"""


class WebhookFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


# ---------- Prüfung der Zieladresse ----------

def _ip_ok(ip):
    a = ipaddress.ip_address(ip)
    if getattr(a, 'ipv4_mapped', None):
        a = a.ipv4_mapped
    return a.is_global and not (a.is_private or a.is_loopback or a.is_link_local or a.is_multicast or a.is_reserved or a.is_unspecified)


def _host_ok(host):
    """Alle Adressen des Namens müssen öffentlich sein (gegen Zugriffe ins interne Netz)."""
    try:
        infos = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
    except (socket.gaierror, UnicodeError):
        return False
    ips = {i[4][0] for i in infos}
    return bool(ips) and all(_ip_ok(ip) for ip in ips)


def url_pruefen(url, art):
    url = str(url or '').strip()
    if len(url) > 1000:
        raise WebhookFehler(400, 'Adresse zu lang.')
    p = urllib.parse.urlsplit(url)
    if p.scheme != 'https' or not p.hostname or p.username or p.password:
        raise WebhookFehler(400, 'Bitte eine https-Adresse ohne Benutzername eingeben.')
    host = p.hostname.lower()
    erlaubt = HOSTS.get(art)
    if erlaubt and not any(host == h or (h.startswith('.') and host.endswith(h)) for h in erlaubt):
        raise WebhookFehler(400, 'Das ist keine %s-Webhook-Adresse (erwartet: %s).' % (ARTEN[art], ', '.join(h.lstrip('.') for h in erlaubt)))
    try:
        ipaddress.ip_address(host)
        raise WebhookFehler(400, 'Bitte einen Namen statt einer IP-Adresse verwenden.')
    except ValueError:
        pass
    if not _host_ok(host):
        raise WebhookFehler(400, 'Die Adresse ist nicht öffentlich erreichbar.')
    return url


# ---------- Verwaltung ----------

def _rolle(cur, user, pk):
    import regeln
    p = regeln.Projekt(cur, pk, user)
    if not p.rolle:
        raise WebhookFehler(404, 'Projekt nicht gefunden oder du bist kein Mitglied.')
    return p.leitung


def _maske(url):
    p = urllib.parse.urlsplit(url)
    return p.scheme + '://' + (p.hostname or '') + '/…' + (url[-4:] if len(url) > 30 else '')


def _aus(r, leitung):
    return {'id': r['id'], 'name': r['name'], 'art': r['art'], 'art_name': ARTEN.get(r['art'], r['art']), 'adresse': _maske(r['url']) if leitung else None,
            'ereignisse': [e for e in (r['ereignisse'] or '').split(',') if e], 'aktiv': bool(r['aktiv']), 'gesendet': r['gesendet'], 'fehler': r['fehler'],
            'letzter_status': r['letzter_status'], 'zuletzt': r['zuletzt'].isoformat() + 'Z' if r['zuletzt'] else None}


def _ereignisse(liste):
    if liste is None:
        return STANDARD
    if not isinstance(liste, list) or not all(e in EREIGNISSE for e in liste):
        raise WebhookFehler(400, 'Unbekanntes Ereignis. Möglich: ' + ', '.join(EREIGNISSE))
    return [e for e in EREIGNISSE if e in liste]


def liste(user, pk):
    with db.tx() as cur:
        leitung = _rolle(cur, user, pk)
        rs = db.rows(cur.execute('SELECT * FROM webhook WHERE projekt = ? ORDER BY erstellt', pk))
    return {'leitung': leitung, 'webhooks': [_aus(r, leitung) for r in rs], 'arten': ARTEN, 'ereignisse': EREIGNISSE}


def anlegen(user, pk, body):
    art = str(body.get('art') or '')
    if art not in ARTEN:
        raise WebhookFehler(400, 'Art bitte: ' + ', '.join(ARTEN))
    name = (str(body.get('name') or '').strip() or ARTEN[art])[:100]
    ev = _ereignisse(body.get('ereignisse'))
    with db.tx() as cur:
        if not _rolle(cur, user, pk):
            raise WebhookFehler(403, 'Benachrichtigungen richtet die Projektleitung ein.')
    url = url_pruefen(body.get('url'), art)
    with db.tx() as cur:
        n = cur.execute('SELECT COUNT(*) FROM webhook WHERE projekt = ?', pk).fetchone()[0]
        if n >= MAX_JE_PROJEKT:
            raise WebhookFehler(400, 'Höchstens %d Webhooks je Projekt.' % MAX_JE_PROJEKT)
        hid, geheim = uuid.uuid4().hex[:16], secrets.token_urlsafe(32)
        cur.execute('INSERT INTO webhook (id, projekt, name, art, url, geheimnis, ereignisse, erstellt_von) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    hid, pk, name, art, url, geheim, ','.join(ev), user['id'])
        r = db.rows(cur.execute('SELECT * FROM webhook WHERE id = ?', hid))[0]
    out = _aus(r, True)
    if art == 'json':
        out['geheimnis'] = geheim  # nur jetzt sichtbar
    return out


def aendern(user, pk, hid, body):
    with db.tx() as cur:
        if not _rolle(cur, user, pk):
            raise WebhookFehler(403, 'Benachrichtigungen ändert die Projektleitung.')
        if not cur.execute('SELECT 1 FROM webhook WHERE id = ? AND projekt = ?', hid, pk).fetchone():
            raise WebhookFehler(404, 'Webhook nicht gefunden.')
        if 'ereignisse' in body:
            cur.execute('UPDATE webhook SET ereignisse = ? WHERE id = ?', ','.join(_ereignisse(body.get('ereignisse'))), hid)
        if 'aktiv' in body:
            an = 1 if body.get('aktiv') else 0
            cur.execute('UPDATE webhook SET aktiv = ?, fehler = CASE WHEN ? = 1 THEN 0 ELSE fehler END WHERE id = ?', an, an, hid)
        if body.get('name'):
            cur.execute('UPDATE webhook SET name = ? WHERE id = ?', str(body['name']).strip()[:100], hid)
        return _aus(db.rows(cur.execute('SELECT * FROM webhook WHERE id = ?', hid))[0], True)


def entfernen(user, pk, hid):
    with db.tx() as cur:
        if not _rolle(cur, user, pk):
            raise WebhookFehler(403, 'Benachrichtigungen ändert die Projektleitung.')
        cur.execute('DELETE FROM webhook WHERE id = ? AND projekt = ?', hid, pk)
        return {'ok': cur.rowcount == 1}


def testen(user, pk, hid):
    with db.tx() as cur:
        if not _rolle(cur, user, pk):
            raise WebhookFehler(403, 'Testen darf die Projektleitung.')
        r = db.rows(cur.execute('SELECT * FROM webhook WHERE id = ? AND projekt = ?', hid, pk))
        pn = _projektname(cur, pk)
    if not r:
        raise WebhookFehler(404, 'Webhook nicht gefunden.')
    ev = {'ereignis': 'test', 'projekt': {'id': pk, 'name': pn}, 'von': {'kuerzel': user['kuerzel'], 'name': user['name']},
          'titel': 'Testnachricht aus dem Engineering Cockpit', 'text': 'Wenn du das liest, ist „' + r[0]['name'] + '“ richtig eingerichtet.', 'link': _basis() + '/'}
    ok, status = _zustellen(r[0], ev)
    return {'ok': ok, 'status': status}


# ---------- Ereignisse sammeln (in store.push, innerhalb der Transaktion) ----------

def _projektname(cur, pk):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
    try:
        return ((json.loads(r[0]) or {}).get('name') or pk) if r and r[0] else pk
    except ValueError:
        return pk


def _basis():
    import mail
    return mail.basis_url()


def _aufgabe_info(d, oid):
    d = d if isinstance(d, dict) else {}
    return {'id': oid, 'kennung': d.get('kid') or None, 'titel': d.get('title') or 'Aufgabe', 'typ': d.get('art') or 'aufgabe',
            'faellig': d.get('due') or None, 'verantwortlich': d.get('owner') or None}


def _kurz(a):
    return ((a['kennung'] + ' ') if a.get('kennung') else '') + a['titel']


def _link(a):
    return _basis() + '/' + ('#' + a['kennung'] if a.get('kennung') else '')


class Sammler:
    """Merkt sich je Projekt, ob überhaupt ein aktiver Webhook existiert (sonst keine Arbeit)."""

    def __init__(self):
        self.ev, self._hat = [], {}

    def _aktiv(self, cur, pk):
        if pk not in self._hat:
            self._hat[pk] = bool(cur.execute('SELECT 1 FROM webhook WHERE projekt = ? AND aktiv = 1 LIMIT 1', pk).fetchone())
        return self._hat[pk]

    def pruefen(self, cur, user, typ, oid, pk, daten, alt, neu):
        if not pk or len(self.ev) >= MAX_JE_PUSH or typ not in ('task', 'st_done', 'st_comments', 'st_rel') or not self._aktiv(cur, pk):
            return
        import store
        von = {'kuerzel': user.get('kuerzel'), 'name': user.get('name') or user.get('kuerzel')}
        basis = {'projekt': {'id': pk, 'name': _projektname(cur, pk)}, 'von': von}
        if typ == 'task' and neu and isinstance(daten, dict):
            a = _aufgabe_info(daten, oid)
            self.ev.append(dict(basis, ereignis='aufgabe.neu', aufgabe=a, titel=von['name'] + ' hat eine Aufgabe angelegt', text=_kurz(a), link=_link(a)))
        elif typ == 'st_done' and daten is True and alt is not True:
            t, _ = store._aufgabe(cur, oid, user['id'])
            a = _aufgabe_info(t, oid)
            self.ev.append(dict(basis, ereignis='aufgabe.erledigt', aufgabe=a, titel=von['name'] + ' hat erledigt', text=_kurz(a), link=_link(a)))
        elif typ == 'st_comments' and isinstance(daten, list):
            alt_s = {json.dumps(z, sort_keys=True) for z in (alt or [])} if isinstance(alt, list) else set()
            t, _ = store._aufgabe(cur, oid, user['id'])
            a = _aufgabe_info(t, oid)
            for cm in daten:
                if json.dumps(cm, sort_keys=True) in alt_s:
                    continue
                txt = cm[2] if isinstance(cm, list) and len(cm) > 2 else (cm.get('text') or cm.get('t') or '') if isinstance(cm, dict) else ''
                if txt:
                    self.ev.append(dict(basis, ereignis='kommentar.neu', aufgabe=a, kommentar=str(txt)[:1500], titel=von['name'] + ' hat kommentiert: ' + _kurz(a),
                                        text=str(txt)[:600], link=_link(a)))
        elif typ == 'st_rel' and isinstance(daten, dict) and daten.get('status') == 'frei' and (alt if isinstance(alt, dict) else {}).get('status') != 'frei':
            rel = {'id': oid, 'name': daten.get('name'), 'freigegeben_am': daten.get('frei'), 'release_notes': daten.get('notes') or ''}
            self.ev.append(dict(basis, ereignis='release.freigegeben', release=rel, titel='Release ' + str(daten.get('name') or '') + ' freigegeben',
                                text=rel['release_notes'][:3500], link=_basis() + '/'))


def ausloesen(evs):
    """Nach dem Speichern: passende Webhooks laden und (im Hintergrund) zustellen."""
    if not evs:
        return
    pks = sorted({e['projekt']['id'] for e in evs})
    with db.tx() as cur:
        hooks = db.rows(cur.execute('SELECT * FROM webhook WHERE projekt = ANY(?) AND aktiv = 1', pks))
    jobs = [(h, e) for e in evs for h in hooks if h['projekt'] == e['projekt']['id'] and e['ereignis'] in (h['ereignisse'] or '').split(',')]
    if not jobs:
        return

    def lauf():
        for h, e in jobs:
            _zustellen(h, e)
    if HINTERGRUND:
        threading.Thread(target=lauf, daemon=True).start()
    else:
        lauf()


# ---------- Nachrichten je Dienst ----------

ICON = {'aufgabe.neu': '🆕', 'aufgabe.erledigt': '✅', 'kommentar.neu': '💬', 'release.freigegeben': '🚀', 'automatik': '⚙', 'test': '🔔'}


def _md_einfach(text, fett='**'):
    """Überschriften (#, ##, ###) als fette Zeilen; für Dienste ohne Überschriften."""
    return re.sub(r'(?m)^#{1,6}\s+(.*)$', lambda m: fett + m.group(1).strip() + fett, text or '')


def _slack_esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def nachricht(art, ev):
    kopf = ICON.get(ev['ereignis'], '') + ' ' + ev['titel']
    pn = ev['projekt']['name']
    text, link = ev.get('text') or '', ev.get('link') or ''
    if art == 'slack':
        t = '*' + _slack_esc(pn) + '* · ' + _slack_esc(kopf) + '\n' + _md_einfach(_slack_esc(text), '*').replace('**', '*')
        return {'text': t + ('\n<' + link + '|Im Cockpit öffnen>' if link else '')}
    if art == 'gchat':
        t = '*' + pn + '* · ' + kopf + '\n' + _md_einfach(text, '*').replace('**', '*')
        return {'text': t + ('\n<' + link + '|Im Cockpit öffnen>' if link else '')}
    if art == 'discord':
        t = '**' + pn + '** · ' + kopf + '\n' + text
        return {'content': (t + ('\n' + link if link else ''))[:2000], 'allowed_mentions': {'parse': []}}
    if art == 'teams':
        body = [{'type': 'TextBlock', 'text': pn, 'size': 'Small', 'isSubtle': True, 'wrap': True},
                {'type': 'TextBlock', 'text': kopf, 'weight': 'Bolder', 'size': 'Medium', 'wrap': True}]
        if text:
            body.append({'type': 'TextBlock', 'text': _md_einfach(text), 'wrap': True})
        karte = {'$schema': 'http://adaptivecards.io/schemas/adaptive-card.json', 'type': 'AdaptiveCard', 'version': '1.4', 'body': body}
        if link:
            karte['actions'] = [{'type': 'Action.OpenUrl', 'title': 'Im Cockpit öffnen', 'url': link}]
        return {'type': 'message', 'attachments': [{'contentType': 'application/vnd.microsoft.card.adaptive', 'contentUrl': None, 'content': karte}]}
    return dict(ev, zeit=_jetzt())  # json: alles, was wir wissen


def _jetzt():
    import datetime as dt
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


class _KeineWeiterleitung(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


_OPENER = urllib.request.build_opener(_KeineWeiterleitung)


def _senden(url, roh, kopf):
    """POST; gibt (ok, Statustext). Eigene Funktion, damit Tests sie ersetzen können."""
    host = urllib.parse.urlsplit(url).hostname or ''
    if not _host_ok(host):
        return False, 'Ziel nicht öffentlich erreichbar'
    req = urllib.request.Request(url, data=roh, headers=kopf, method='POST')
    try:
        with _OPENER.open(req, timeout=8) as r:
            return 200 <= r.status < 300, 'HTTP %d' % r.status
    except urllib.error.HTTPError as ex:
        return False, 'HTTP %d' % ex.code
    except (urllib.error.URLError, OSError) as ex:
        return False, str(getattr(ex, 'reason', ex))[:150]


def _zustellen(h, ev):
    roh = json.dumps(nachricht(h['art'], ev), ensure_ascii=False).encode('utf-8')
    kopf = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'EngineeringCockpit-Webhook'}
    if h['art'] == 'json':
        kopf['X-Cockpit-Ereignis'] = ev['ereignis']
        kopf['X-Cockpit-Signatur'] = 'sha256=' + hmac.new(h['geheimnis'].encode(), roh, hashlib.sha256).hexdigest()
    try:
        ok, status = _senden(h['url'], roh, kopf)
    except Exception as ex:  # Versand darf nie die App stören
        ok, status = False, str(ex)[:150]
    try:
        with db.tx() as cur:
            if ok:
                cur.execute('UPDATE webhook SET zuletzt = jetzt_utc(), letzter_status = ?, fehler = 0, gesendet = gesendet + 1 WHERE id = ?', status, h['id'])
            else:
                cur.execute('UPDATE webhook SET zuletzt = jetzt_utc(), letzter_status = ?, fehler = fehler + 1, aktiv = CASE WHEN fehler + 1 >= ? THEN 0 ELSE aktiv END WHERE id = ?',
                            ('Fehler: ' + status)[:200], ABSCHALTEN_NACH, h['id'])
    except Exception as ex:
        print('Webhook-Status nicht gespeichert: %s' % str(ex)[:200], file=sys.stderr)
    return ok, status
