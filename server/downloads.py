"""Desktop-App: Downloads und Updates über den eigenen Server.

Das Code-Repo ist privat. Die Installationsdateien liegen weiter als Release bei GitHub; der Server liest sie mit
einem Lese-Token (Umgebung COCKPIT_RELEASE_TOKEN, nur „Contents: read“ auf das Repo) und leitet Browser und
Desktop-App auf einen kurzlebigen, signierten Download-Link von GitHub weiter. Nichts wird auf dem Server gespeichert.
Die Desktop-App fragt ihre Updates unter /api/v1/desktop/ ab (electron-updater, Anbieter „generic“).
"""
import json
import os
import re
import time
import urllib.error
import urllib.request

REPO = os.environ.get('COCKPIT_RELEASE_REPO', 'MJung02/Engineering-Cockpit')
TOKEN = os.environ.get('COCKPIT_RELEASE_TOKEN', '')
API = 'https://api.github.com/repos/'
CACHE_S = 300
_cache = {'zeit': 0.0, 'release': None}


class DownloadFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status, self.text = status, text


class _OhneWeiterleitung(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def _anfrage(pfad, accept='application/vnd.github+json'):
    h = {'Accept': accept, 'User-Agent': 'engineering-cockpit-server', 'X-GitHub-Api-Version': '2022-11-28'}
    if TOKEN:
        h['Authorization'] = 'Bearer ' + TOKEN
    return urllib.request.Request(API + REPO + pfad, headers=h)


def _json(pfad):
    try:
        with urllib.request.urlopen(_anfrage(pfad), timeout=15) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        raise DownloadFehler(502 if e.code != 404 else 404, 'Release bei GitHub nicht erreichbar (%s).' % e.code)
    except (urllib.error.URLError, TimeoutError, ValueError):
        raise DownloadFehler(502, 'GitHub ist gerade nicht erreichbar. Bitte später erneut versuchen.')


def neuestes():
    """Neuestes Release als {'version', 'datum', 'dateien': {name: {'id', 'groesse'}}}, 5 Minuten zwischengespeichert."""
    if _cache['release'] and time.time() - _cache['zeit'] < CACHE_S:
        return _cache['release']
    r = _json('/releases/latest')
    rel = {'version': str(r.get('tag_name') or '').lstrip('v').replace('desktop-', '').lstrip('v'), 'datum': (r.get('published_at') or '')[:10],
           'dateien': {a['name']: {'id': a['id'], 'groesse': a.get('size') or 0} for a in r.get('assets') or [] if a.get('name')}}
    _cache.update(zeit=time.time(), release=rel)
    return rel


def _asset(name):
    rel = neuestes()
    a = rel['dateien'].get(name)
    if not a:
        raise DownloadFehler(404, 'Diese Datei gibt es im aktuellen Release nicht: ' + name)
    return a


def signierter_link(name):
    """Kurzlebiger Download-Link von GitHub (gilt wenige Minuten, braucht kein Token)."""
    a = _asset(name)
    oeffner = urllib.request.build_opener(_OhneWeiterleitung)
    try:
        oeffner.open(_anfrage('/releases/assets/%d' % a['id'], 'application/octet-stream'), timeout=15)
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308) and e.headers.get('Location'):
            return e.headers['Location']
        raise DownloadFehler(502, 'Download bei GitHub nicht möglich (%s).' % e.code)
    except (urllib.error.URLError, TimeoutError):
        raise DownloadFehler(502, 'GitHub ist gerade nicht erreichbar. Bitte später erneut versuchen.')
    raise DownloadFehler(502, 'GitHub hat keinen Download-Link geliefert.')


def text(name):
    """Kleine Textdatei des Releases (latest.yml für electron-updater) direkt liefern."""
    a = _asset(name)
    try:
        with urllib.request.urlopen(_anfrage('/releases/assets/%d' % a['id'], 'application/octet-stream'), timeout=15) as r:
            return r.read(200000).decode('utf-8', errors='replace')
    except (urllib.error.URLError, TimeoutError):
        raise DownloadFehler(502, 'GitHub ist gerade nicht erreichbar. Bitte später erneut versuchen.')


def datei_fuer(system):
    """Installationsdatei je System: windows → .exe, mac → .dmg (Apple Silicon bevorzugt, sonst die erste)."""
    namen = sorted(neuestes()['dateien'])
    if system == 'windows':
        kand = [n for n in namen if n.lower().endswith('.exe')]
    elif system == 'mac':
        kand = sorted([n for n in namen if n.lower().endswith('.dmg')], key=lambda n: 0 if 'arm64' in n else 1)
    elif system == 'mac-intel':
        kand = [n for n in namen if n.lower().endswith('.dmg') and 'arm64' not in n]
    else:
        kand = []
    if not kand:
        raise DownloadFehler(404, 'Für dieses System gibt es im aktuellen Release keine Installationsdatei.')
    return kand[0]


ERLAUBT = re.compile(r'^[\w.\- ]{1,200}$')


def seite():
    try:
        rel = neuestes()
        mb = lambda n: '%.0f MB' % (rel['dateien'][n]['groesse'] / 1e6)
        zeilen = []
        for sysname, label, hinweis in (('windows', 'Windows', 'Installer (.exe). Updates kommen danach automatisch.'),
                                        ('mac', 'Mac mit Apple-Chip (M1 und neuer)', 'Beim ersten Start: Rechtsklick › Öffnen (die App ist noch nicht von Apple signiert).'),
                                        ('mac-intel', 'Mac mit Intel-Chip', 'Beim ersten Start: Rechtsklick › Öffnen.')):
            try:
                n = datei_fuer(sysname)
            except DownloadFehler:
                continue
            if sysname == 'mac-intel' and not any('arm64' in x for x in rel['dateien']):
                continue   # eine Mac-Datei für beide Chips
            if sysname == 'mac' and not any('arm64' in x for x in rel['dateien']):
                label = 'Mac'
            zeilen.append('<li><a class="b" href="/download/%s">%s herunterladen</a> <small>%s · %s</small><br><small>%s</small></li>' % (sysname, label, n, mb(n), hinweis))
        inhalt = '<p>Version %s vom %s</p><ul>%s</ul>' % (rel['version'], rel['datum'], ''.join(zeilen) or '<li>Noch keine Installationsdateien.</li>')
    except DownloadFehler as e:
        inhalt = '<p>' + e.text + '</p>'
    return ('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>Desktop-App – Engineering Cockpit</title><link rel="icon" type="image/png" href="/favicon.png">'
            '<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;max-width:760px;margin:0 auto;padding:32px 20px 64px;line-height:1.55;color:#1b1b1b}'
            'ul{list-style:none;padding:0}li{margin:18px 0}a{color:#0F6CBD}.b{display:inline-block;background:#0F6CBD;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600}'
            'small{color:#616161}@media (prefers-color-scheme: dark){body{background:#1b1b1b;color:#eee}small{color:#adadad}}</style></head><body>'
            '<p><a href="/">← Engineering Cockpit</a></p><h1>Desktop-App</h1>' + inhalt +
            '<p><small>Die Desktop-App ist die Web-App in einem eigenen Fenster, mit Outlook-Anbindung und Benachrichtigungen. Die Web-App im Browser kann alles andere genauso.</small></p></body></html>')
