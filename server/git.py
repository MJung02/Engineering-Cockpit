"""Git-Anbindung je Projekt (GitHub, GitLab): Commits, Branches und Pull-/Merge-Requests an Aufgaben.

Ablauf:
  1. Projektleitung legt eine Verbindung an → Webhook-Adresse + geheimer Schlüssel (nur einmal angezeigt).
  2. In GitHub (Settings › Webhooks, Content type JSON, Events: Pushes, Pull requests, Branch creation)
     bzw. GitLab (Settings › Webhooks, Secret token; Push, Merge request events) eintragen.
  3. Kennungen wie „RP-123“ in Commit-Nachricht, Branch-Name oder PR-Titel/-Beschreibung verknüpfen automatisch.
     Gemergter Pull-/Merge-Request → Aufgabe erledigt.
Prüfung: GitHub per HMAC-SHA256 (X-Hub-Signature-256), GitLab per X-Gitlab-Token.
"""
import hashlib
import hmac
import json
import re
import secrets
import uuid

import db

KENNUNG = re.compile(r'(?<![A-Za-z0-9])([A-Za-z][A-Za-z0-9]{1,9}-\d{1,6})(?![0-9])')
MAX_EINTRAEGE = 50


class GitFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


SCHEMA = """CREATE TABLE IF NOT EXISTS git_verbindung (
    id VARCHAR(40) NOT NULL PRIMARY KEY,
    projekt VARCHAR(200) NOT NULL,
    anbieter VARCHAR(10) NOT NULL,
    geheimnis VARCHAR(80) NOT NULL,
    repo VARCHAR(300) NULL,
    erstellt_von VARCHAR(40) NOT NULL,
    erstellt TIMESTAMP NOT NULL DEFAULT jetzt_utc(),
    zuletzt TIMESTAMP NULL,
    ereignisse INT NOT NULL DEFAULT 0)"""


def _leitung(cur, user, pk):
    import regeln
    p = regeln.Projekt(cur, pk, user)
    if not p.rolle:
        raise GitFehler(404, 'Projekt nicht gefunden oder du bist kein Mitglied.')
    return p.leitung


def liste(user, pk):
    with db.tx() as cur:
        _leitung(cur, user, pk)
        rs = db.rows(cur.execute('SELECT id, anbieter, repo, erstellt, zuletzt, ereignisse FROM git_verbindung WHERE projekt = ? ORDER BY erstellt', pk))
    for r in rs:
        for k in ('erstellt', 'zuletzt'):
            r[k] = r[k].isoformat() + 'Z' if r[k] else None
    return rs


def anlegen(user, pk, anbieter):
    if anbieter not in ('github', 'gitlab'):
        raise GitFehler(400, 'Anbieter bitte „github“ oder „gitlab“.')
    with db.tx() as cur:
        if not _leitung(cur, user, pk):
            raise GitFehler(403, 'Die Git-Anbindung richtet die Projektleitung ein.')
        vid, geheim = uuid.uuid4().hex[:16], secrets.token_urlsafe(32)
        cur.execute('INSERT INTO git_verbindung (id, projekt, anbieter, geheimnis, erstellt_von) VALUES (?, ?, ?, ?, ?)', vid, pk, anbieter, geheim, user['id'])
    return {'id': vid, 'anbieter': anbieter, 'geheimnis': geheim, 'pfad': '/api/v1/git/' + vid}


def entfernen(user, pk, vid):
    with db.tx() as cur:
        if not _leitung(cur, user, pk):
            raise GitFehler(403, 'Die Git-Anbindung ändert die Projektleitung.')
        cur.execute('DELETE FROM git_verbindung WHERE id = ? AND projekt = ?', vid, pk)
        return {'ok': cur.rowcount == 1}


def _pruefen(v, kopf, roh):
    if v['anbieter'] == 'github':
        soll = 'sha256=' + hmac.new(v['geheimnis'].encode(), roh, hashlib.sha256).hexdigest()
        return hmac.compare_digest(kopf.get('x-hub-signature-256', ''), soll)
    return hmac.compare_digest(kopf.get('x-gitlab-token', ''), v['geheimnis'])


def _ereignisse(anbieter, art, d):
    """Vereinheitlicht: Liste von {art, titel, url, autor, text (für Kennungen), ref, status, gemergt, repo}."""
    out = []
    if anbieter == 'github':
        repo = (d.get('repository') or {}).get('full_name') or ''
        if art == 'push':
            branch = (d.get('ref') or '').replace('refs/heads/', '')
            for c in (d.get('commits') or [])[:100]:
                out.append({'art': 'commit', 'titel': (c.get('message') or '').split('\n')[0][:200], 'url': c.get('url'), 'autor': (c.get('author') or {}).get('name') or '',
                            'text': (c.get('message') or '') + ' ' + branch, 'ref': (c.get('id') or '')[:7], 'repo': repo})
        elif art == 'pull_request':
            pr = d.get('pull_request') or {}
            gemergt = d.get('action') == 'closed' and bool(pr.get('merged'))
            out.append({'art': 'pr', 'titel': (pr.get('title') or '')[:200], 'url': pr.get('html_url'), 'autor': (pr.get('user') or {}).get('login') or '',
                        'text': ' '.join([pr.get('title') or '', pr.get('body') or '', (pr.get('head') or {}).get('ref') or '']),
                        'ref': '#' + str(pr.get('number') or ''), 'status': 'gemergt' if gemergt else (d.get('action') or ''), 'gemergt': gemergt, 'repo': repo})
        elif art == 'create' and d.get('ref_type') == 'branch':
            out.append({'art': 'branch', 'titel': d.get('ref') or '', 'autor': (d.get('sender') or {}).get('login') or '', 'text': d.get('ref') or '', 'ref': d.get('ref') or '', 'repo': repo})
    else:
        repo = (d.get('project') or {}).get('path_with_namespace') or ''
        if art == 'Push Hook':
            branch = (d.get('ref') or '').replace('refs/heads/', '')
            for c in (d.get('commits') or [])[:100]:
                out.append({'art': 'commit', 'titel': (c.get('message') or '').split('\n')[0][:200], 'url': c.get('url'), 'autor': (c.get('author') or {}).get('name') or '',
                            'text': (c.get('message') or '') + ' ' + branch, 'ref': (c.get('id') or '')[:7], 'repo': repo})
        elif art == 'Merge Request Hook':
            a = d.get('object_attributes') or {}
            gemergt = a.get('state') == 'merged' or a.get('action') == 'merge'
            out.append({'art': 'pr', 'titel': (a.get('title') or '')[:200], 'url': a.get('url'), 'autor': (d.get('user') or {}).get('username') or '',
                        'text': ' '.join([a.get('title') or '', a.get('description') or '', a.get('source_branch') or '']),
                        'ref': '!' + str(a.get('iid') or ''), 'status': 'gemergt' if gemergt else (a.get('action') or a.get('state') or ''), 'gemergt': gemergt, 'repo': repo})
    return out


def _system_schreiben(cur, typ, oid, pk, daten):
    """Schreibt im Namen der Git-Anbindung (kein Benutzer); mit Version und Verlauf wie push()."""
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
    cur.execute('''INSERT INTO objekte (typ, id, projekt, privat, daten, geloescht, version, geaendert_von, bereich)
                   VALUES (?, ?, ?, 0, ?, 0, ?, 'git', '')
                   ON CONFLICT (typ, id, bereich) DO UPDATE SET daten = EXCLUDED.daten, geloescht = 0, version = EXCLUDED.version,
                       geaendert = jetzt_utc(), geaendert_von = 'git' ''', typ, oid, pk, txt, ver)
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, 'aendern', 'git', ?)", typ, oid, ver, txt)


def webhook(vid, kopf, roh):
    kopf = {k.lower(): v for k, v in kopf.items()}
    with db.tx() as cur:
        r = db.rows(cur.execute('SELECT id, projekt, anbieter, geheimnis FROM git_verbindung WHERE id = ?', vid))
    if not r:
        raise GitFehler(404, 'Unbekannte Verbindung.')
    v = r[0]
    if not _pruefen(v, kopf, roh):
        raise GitFehler(401, 'Signatur ungültig.')
    art = kopf.get('x-github-event') if v['anbieter'] == 'github' else kopf.get('x-gitlab-event')
    if art == 'ping':
        return {'ok': True, 'hinweis': 'Verbindung steht.'}
    try:
        d = json.loads(roh.decode('utf-8') or '{}')
    except ValueError:
        raise GitFehler(400, 'Kein gültiges JSON.')
    pk, verknuepft, erledigt = v['projekt'], 0, 0
    import webhooks
    hk = webhooks.Sammler()
    with db.tx() as cur:
        ids = {}
        for oid, txt in cur.execute("SELECT id, daten FROM objekte WHERE typ = 'task' AND projekt = ? AND geloescht = 0", pk).fetchall():
            try:
                k = (json.loads(txt) or {}).get('kid')
            except ValueError:
                k = None
            if k:
                ids[str(k).upper()] = oid
        jetzt = cur.execute('SELECT jetzt_utc()').fetchone()[0].isoformat(timespec='seconds') + 'Z'
        for e in _ereignisse(v['anbieter'], art, d):
            for kenn in {m.upper() for m in KENNUNG.findall(e.get('text') or '')}:
                tid = ids.get(kenn)
                if not tid:
                    continue
                alt = cur.execute("SELECT daten FROM objekte WHERE typ = 'st_git' AND id = ? AND bereich = '' AND geloescht = 0", tid).fetchone()
                bisher = json.loads(alt[0]) if alt and alt[0] else []
                eintrag = {k: e.get(k) for k in ('art', 'titel', 'url', 'autor', 'ref', 'status', 'repo') if e.get(k)}
                eintrag['zeit'] = jetzt
                if eintrag.get('ref'):  # gleicher PR/Commit nur einmal, Status wird aktualisiert
                    bisher = [x for x in bisher if not (x.get('art') == eintrag['art'] and x.get('ref') == eintrag['ref'] and x.get('repo') == eintrag.get('repo'))]
                _system_schreiben(cur, 'st_git', tid, pk, ([eintrag] + bisher)[:MAX_EINTRAEGE])
                verknuepft += 1
                if e.get('gemergt'):
                    vorher = cur.execute("SELECT daten FROM objekte WHERE typ = 'st_done' AND id = ? AND bereich = '' AND geloescht = 0", tid).fetchone()
                    wer = 'Git' + (' (' + str(e.get('autor')) + ')' if e.get('autor') else '')
                    hk.pruefen(cur, {'id': 'git', 'kuerzel': 'Git', 'name': wer}, 'st_done', tid, pk, True, True if vorher and vorher[0] == 'true' else None, False)
                    _system_schreiben(cur, 'st_done', tid, pk, True)
                    _system_schreiben(cur, 'st_bk', tid, pk, 'Erledigt')
                    erledigt += 1
        cur.execute('UPDATE git_verbindung SET zuletzt = jetzt_utc(), ereignisse = ereignisse + 1, repo = COALESCE(repo, ?) WHERE id = ?',
                    next((e.get('repo') for e in _ereignisse(v['anbieter'], art, d) if e.get('repo')), None), vid)
    try:
        webhooks.ausloesen(hk.ev)
    except Exception:
        pass
    return {'ok': True, 'verknuepft': verknuepft, 'erledigt': erledigt}


def kennung_vergeben(cur, pk, oid, daten, alt):
    """Neue Projektaufgaben bekommen „KÜRZEL-NR“ (eindeutig je Projekt, ab 101); bestehende behalten ihre Kennung."""
    if not isinstance(daten, dict):
        return daten
    if isinstance(alt, dict) and alt.get('kid'):
        daten['kid'] = alt['kid']
        return daten
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = ''", pk).fetchone()
    try:
        code = ((json.loads(r[0]) if r and r[0] else {}) or {}).get('code') or 'PR'
    except ValueError:
        code = 'PR'
    code = re.sub(r'[^A-Za-z0-9]', '', str(code))[:10].upper() or 'PR'
    vorhanden, hoch = set(), 100
    for (txt,) in cur.execute("SELECT daten FROM objekte WHERE typ = 'task' AND projekt = ? AND id <> ?", pk, oid).fetchall():
        try:
            k = str((json.loads(txt) or {}).get('kid') or '').upper()
        except ValueError:
            continue
        vorhanden.add(k)
        m = re.match(re.escape(code) + r'-(\d+)$', k)
        if m:
            hoch = max(hoch, int(m.group(1)))
    wunsch = str(daten.get('kid') or '').upper()
    if not (re.match(re.escape(code) + r'-\d+$', wunsch) and wunsch not in vorhanden):
        daten['kid'] = '%s-%d' % (code, hoch + 1)
    return daten
