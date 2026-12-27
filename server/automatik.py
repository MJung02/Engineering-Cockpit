"""Automatisierungen je Projekt: „Wenn … bei … dann … an …“ (Projekt › Einstellungen › Automatisierungen).

Die Regeln liegen wie bisher im Objekt st_rulesBy des Projekts (Liste von Regeln). Ausführbar ist eine Regel mit den Feldern
  trig  neu | status | erledigt | kommentar        (Ereignis beim Speichern)
        ueberfaellig | liegt                       (Zeitregel, im Hintergrund geprüft, je Fall einmal)
  obj   alle | meine | fokus                       (jede Aufgabe, Aufgaben der Person, die die Regel angelegt hat, Aufgaben im Bucket Fokus)
  act   mail | chat | fokus | folge                (Nachricht im Cockpit + Mail, Teams/Slack/… über die Webhooks des Projekts,
                                                    Aufgabe in den Fokus, Folgeaufgabe anlegen)
  to    ich | bearbeiter | leitung                 (nur bei mail)
Regeln nur mit Text (Altbestand, Vorschau) werden angezeigt, aber nicht ausgeführt.

Sicherheit: Wer eine Regel anlegt, steht als „von“ darin (setzt der Server, nicht der Browser). Empfänger sind immer Mitglieder
des Projekts. Aktionen der Automatik laufen nicht über push() und lösen deshalb keine weiteren Regeln aus (keine Schleifen).
Anlegen und ändern dürfen Projektleitung, Owner und Bearbeiter. Ausführungszähler stehen in st_autoLauf (schreibt nur der Server).
"""
import datetime as dt
import json
import sys
import uuid

import db

AUSLOESER = {'neu': 'eine neue Aufgabe angelegt wird', 'status': 'sich der Status (Bucket) ändert', 'erledigt': 'eine Aufgabe erledigt wird',
             'kommentar': 'jemand kommentiert', 'ueberfaellig': 'eine Aufgabe überfällig wird', 'liegt': 'eine Aufgabe 5 Tage im selben Bucket liegt'}
ZEIT = ('ueberfaellig', 'liegt')
OBJEKTE = ('alle', 'meine', 'fokus')
AKTIONEN = ('mail', 'chat', 'fokus', 'folge')
EMPFAENGER = ('ich', 'bearbeiter', 'leitung')
LIEGT_TAGE = 5
MAX_REGELN = 30
MAX_AKTIONEN = 200   # je Speichervorgang bzw. je Zeitlauf
FERTIG = ('Erledigt', 'Done', 'Fertig')

SCHEMA = """CREATE TABLE IF NOT EXISTS automatik_lauf (
    projekt VARCHAR(200) NOT NULL,
    regel VARCHAR(60) NOT NULL,
    objekt VARCHAR(200) NOT NULL,
    schluessel VARCHAR(80) NOT NULL,
    am TIMESTAMP NOT NULL DEFAULT jetzt_utc(),
    CONSTRAINT pk_automatik_lauf PRIMARY KEY (projekt, regel, objekt, schluessel))"""


def _json(txt):
    try:
        return json.loads(txt) if txt else None
    except ValueError:
        return None


def ausfuehrbar(r):
    return (isinstance(r, dict) and r.get('on') is not False and r.get('trig') in AUSLOESER and r.get('obj', 'alle') in OBJEKTE
            and r.get('act') in AKTIONEN and isinstance(r.get('id'), str) and (r.get('act') != 'mail' or r.get('to') in EMPFAENGER))


# ---------- Speichern der Regeln (aus store.push) ----------

def darf_aendern(cur, user, pk):
    r = cur.execute('SELECT rolle FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', pk, user['id']).fetchone()
    if r and r[0] in ('Owner', 'Bearbeiter'):
        return True
    p = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
    pl = (_json(p[0]) or {}).get('pl') if p else None
    return bool(pl) and pl == user.get('kuerzel')


def pruefen(cur, user, typ, pk, daten, alt):
    """Grund oder None. st_autoLauf schreibt nur der Server; Regeln ändern Projektleitung, Owner und Bearbeiter."""
    if typ == 'st_autoLauf':
        return None if daten == alt else 'Die Ausführungen der Automatisierungen zählt der Server.'
    if typ != 'st_rulesBy' or not pk or daten == alt:
        return None
    if not darf_aendern(cur, user, pk):
        return 'Automatisierungen legen Projektleitung und Bearbeiter an.'
    if daten is not None and (not isinstance(daten, list) or len(daten) > MAX_REGELN):
        return 'Höchstens %d Automatisierungen je Projekt.' % MAX_REGELN
    return None


def normalisieren(user, daten, alt):
    """Jede Regel bekommt eine Kennung; „von“ bleibt bei bestehenden Regeln, neue Regeln gehören der schreibenden Person."""
    if not isinstance(daten, list):
        return daten
    vorher = {r.get('id'): r for r in (alt or []) if isinstance(r, dict) and r.get('id')} if isinstance(alt, list) else {}
    out = []
    for r in daten:
        if not isinstance(r, dict):
            continue
        r = dict(r)
        r['text'] = str(r.get('text') or '')[:300]
        if not isinstance(r.get('id'), str) or not 0 < len(r['id']) <= 60:
            r['id'] = 'r' + uuid.uuid4().hex[:12]
        r['von'] = vorher[r['id']].get('von') if r['id'] in vorher and vorher[r['id']].get('von') else user.get('kuerzel')
        out.append(r)
    return out


# ---------- Ereignisse beim Speichern ----------

class Sammler:
    """Sammelt in push() passende (Regel, Aufgabe)-Paare; ausgeführt wird nach dem Speichern."""

    def __init__(self):
        self.ev, self._regeln = [], {}

    def regeln(self, cur, pk):
        if pk not in self._regeln:
            rs = []
            for (txt,) in cur.execute("SELECT daten FROM objekte WHERE typ = 'st_rulesBy' AND projekt = ? AND geloescht = 0", pk).fetchall():
                liste = _json(txt)
                rs += [r for r in liste if ausfuehrbar(r)] if isinstance(liste, list) else []
            self._regeln[pk] = rs
        return self._regeln[pk]

    def pruefen(self, cur, user, typ, oid, pk, daten, alt, neu):
        if not pk or len(self.ev) >= MAX_AKTIONEN or typ not in ('task', 'st_bk', 'st_done', 'st_comments'):
            return
        trig = None
        if typ == 'task' and neu and isinstance(daten, dict):
            trig = 'neu'
        elif typ == 'st_bk' and isinstance(daten, str) and daten and daten != alt:
            trig = 'status'
        elif typ == 'st_done' and daten is True and alt is not True:
            trig = 'erledigt'
        elif typ == 'st_comments' and isinstance(daten, list) and len(daten) > (len(alt) if isinstance(alt, list) else 0):
            trig = 'kommentar'
        if not trig:
            return
        rs = [r for r in self.regeln(cur, pk) if r['trig'] == trig]
        if not rs:
            return
        task = daten if typ == 'task' else _aufgabe(cur, oid)
        if not isinstance(task, dict):
            return
        bucket = daten if typ == 'st_bk' else _bucket(cur, oid)
        info = {'status': daten} if trig == 'status' else {}
        for r in rs:
            if _passt(r, task, bucket):
                self.ev.append((pk, r, oid, task, dict(info, von=user.get('kuerzel'))))


def _aufgabe(cur, oid):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'task' AND id = ? AND geloescht = 0 ORDER BY bereich LIMIT 1", oid).fetchone()
    d = _json(r[0]) if r else None
    return d if isinstance(d, dict) else None


def _bucket(cur, oid):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'st_bk' AND id = ? AND geloescht = 0 ORDER BY bereich LIMIT 1", oid).fetchone()
    v = _json(r[0]) if r else None
    return v if isinstance(v, str) else None


def _passt(r, task, bucket):
    o = r.get('obj', 'alle')
    if o == 'meine':
        return bool(task.get('owner')) and task.get('owner') == r.get('von')
    if o == 'fokus':
        return bucket == 'Fokus'
    return True


# ---------- Aktionen ----------

def _projekt(cur, pk):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
    return (_json(r[0]) if r else None) or {}


def _mitglieder(cur, pk):
    return db.rows(cur.execute('''SELECT b.id, b.kuerzel, b.name, b.email, m.rolle FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id
                                  WHERE m.projekt = ? AND b.aktiv = 1''', pk))


def _empfaenger(cur, pk, r, task):
    leute = _mitglieder(cur, pk)
    to = r.get('to')
    if to == 'ich':
        ziel = {r.get('von')}
    elif to == 'bearbeiter':
        ziel = {task.get('owner')}
    else:
        pl = _projekt(cur, pk).get('pl')
        ziel = {pl} if pl else {m['kuerzel'] for m in leute if m['rolle'] == 'Owner'}
    return [m for m in leute if m['kuerzel'] in ziel]


def _absender(cur, pk, r):
    for m in _mitglieder(cur, pk):
        if m['kuerzel'] == r.get('von'):
            return m
    return None


def _satz(r, task, info):
    t = task.get('title') or 'Aufgabe'
    if r['trig'] == 'status':
        return '„%s“ steht jetzt in „%s“.' % (t, info.get('status'))
    if r['trig'] == 'erledigt':
        return '„%s“ ist erledigt.' % t
    if r['trig'] == 'neu':
        return 'Neue Aufgabe „%s“%s.' % (t, ' für ' + task['owner'] if task.get('owner') else '')
    if r['trig'] == 'kommentar':
        return 'Neuer Kommentar an „%s“.' % t
    if r['trig'] == 'ueberfaellig':
        d = str(task.get('due') or '')
        return '„%s“ ist überfällig%s.' % (t, ' (fällig ' + d[8:10] + '.' + d[5:7] + '.)' if len(d) >= 10 else '')
    return '„%s“ liegt seit %d Tagen im selben Bucket.' % (t, LIEGT_TAGE)


def _aktion(cur, pk, r, oid, task, info, neu_msg, chat):
    import store
    import webhooks
    pname = _projekt(cur, pk).get('name') or pk
    satz = _satz(r, task, info)
    if r['act'] == 'mail':
        von = _absender(cur, pk, r)
        for an in _empfaenger(cur, pk, r, task):
            if an['kuerzel'] == info.get('von') and r.get('to') != 'ich':
                continue   # wer es selbst getan hat, braucht keine Nachricht darüber (außer „an mich“)
            store._nachricht(cur, von or an, an, 'automatik', '⚙ ' + satz, 'Automatisierung im Projekt „' + pname + '“: ' + (r.get('text') or ''), pname,
                             {'task': oid}, neu_msg)
    elif r['act'] == 'chat':
        a = webhooks._aufgabe_info(task, oid)
        chat.append({'ereignis': 'automatik', 'projekt': {'id': pk, 'name': pname}, 'von': {'kuerzel': 'Automatik', 'name': 'Automatik'},
                     'aufgabe': a, 'regel': r.get('text') or '', 'titel': satz, 'text': r.get('text') or '', 'link': webhooks._link(a)})
    elif r['act'] == 'fokus':
        if _bucket(cur, oid) != 'Fokus':
            _schreiben(cur, 'st_bk', oid, pk, 'Fokus')
    elif r['act'] == 'folge':
        fid = 'ta' + uuid.uuid4().hex[:12]
        due = (dt.date.today() + dt.timedelta(days=3)).isoformat()
        neu = {'title': ('Nachfassen: ' + (task.get('title') or 'Aufgabe'))[:200], 'proj': task.get('proj') or pname, 'owner': task.get('owner') or r.get('von'),
               'due': due, 'prio': task.get('prio') or 'Mittel', 'auto': r['id'], 'vor': oid}
        _schreiben(cur, 'task', fid, pk, neu)
        _schreiben(cur, 'st_bk', fid, pk, 'Backlog')


def _schreiben(cur, typ, oid, pk, daten):
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
    cur.execute('''INSERT INTO objekte (typ, id, projekt, privat, daten, geloescht, version, geaendert_von, bereich)
                   VALUES (?, ?, ?, 0, ?, 0, ?, 'automatik', '')
                   ON CONFLICT (typ, id, bereich) DO UPDATE SET daten = EXCLUDED.daten, geloescht = 0, version = EXCLUDED.version,
                       geaendert = jetzt_utc(), geaendert_von = 'automatik' ''', typ, oid, pk, txt, ver)
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, 'aendern', 'automatik', ?)", typ, oid, ver, txt)


def _zaehlen(cur, pk, ids):
    if not ids:
        return
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'st_autoLauf' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
    stand = (_json(r[0]) if r else None) or {}
    heute = dt.date.today().isoformat()
    for rid in ids:
        e = stand.get(rid) if isinstance(stand.get(rid), dict) else {}
        stand[rid] = {'n': int(e.get('n') or 0) + 1, 'zuletzt': heute}
    _schreiben(cur, 'st_autoLauf', pk, pk, stand)


def ausfuehren(evs):
    """Nach dem Speichern (eigene Transaktion): Aktionen ausführen, zählen, Mails und Chat-Nachrichten verschicken."""
    if not evs:
        return 0
    neu_msg, chat, n = [], [], 0
    with db.tx() as cur:
        gezaehlt = {}
        for pk, r, oid, task, info in evs[:MAX_AKTIONEN]:
            try:
                _aktion(cur, pk, r, oid, task, info, neu_msg, chat)
                gezaehlt.setdefault(pk, []).append(r['id']); n += 1
            except Exception as ex:  # eine fehlerhafte Regel stoppt die anderen nicht
                print('Automatisierung %s fehlgeschlagen: %s' % (r.get('id'), str(ex)[:200]), file=sys.stderr)
        for pk, ids in gezaehlt.items():
            _zaehlen(cur, pk, ids)
    _versenden(neu_msg, chat)
    return n


def _versenden(neu_msg, chat):
    if neu_msg:
        import benachrichtigung
        benachrichtigung.neue_nachrichten(neu_msg)
    if chat:
        import webhooks
        pks = sorted({e['projekt']['id'] for e in chat})
        with db.tx() as cur:
            hooks = db.rows(cur.execute('SELECT * FROM webhook WHERE projekt = ANY(?) AND aktiv = 1', pks))
        for e in chat:
            for h in hooks:
                if h['projekt'] == e['projekt']['id']:
                    webhooks._zustellen(h, e)


# ---------- Zeitregeln (Hintergrund) ----------

def zeitregeln(heute=None, erzwingen=False):
    """Überfällig und „liegt 5 Tage“: je Regel und Aufgabe einmal (bis sich Termin bzw. Bucket ändern). Höchstens alle 15 Minuten."""
    jetzt = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    if not erzwingen:
        zuletzt = db.get_setting('automatik_zeit_am', '')
        if zuletzt and zuletzt > (jetzt - dt.timedelta(minutes=15)).isoformat():
            return 0
        db.set_setting('automatik_zeit_am', jetzt.isoformat())
    heute = heute or dt.date.today()
    evs = []
    with db.tx() as cur:
        projekte = {}
        for pk, txt in cur.execute("SELECT projekt, daten FROM objekte WHERE typ = 'st_rulesBy' AND projekt IS NOT NULL AND geloescht = 0").fetchall():
            liste = _json(txt)
            rs = [r for r in liste if ausfuehrbar(r) and r['trig'] in ZEIT] if isinstance(liste, list) else []
            if rs:
                projekte.setdefault(pk, []).extend(rs)
        for pk, rs in projekte.items():
            p = _projekt(cur, pk)
            if not p or p.get('archived'):
                continue
            erledigt = {i for (i,) in cur.execute("SELECT id FROM objekte WHERE typ = 'st_done' AND projekt = ? AND geloescht = 0 AND daten = 'true'", pk).fetchall()}
            buckets = {i: (_json(d), g) for i, d, g in cur.execute("SELECT id, daten, geaendert FROM objekte WHERE typ = 'st_bk' AND projekt = ? AND geloescht = 0", pk).fetchall()}
            for oid, txt, geaendert in cur.execute("SELECT id, daten, geaendert FROM objekte WHERE typ = 'task' AND projekt = ? AND geloescht = 0", pk).fetchall():
                task = _json(txt)
                if not isinstance(task, dict) or oid in erledigt or task.get('done'):
                    continue
                bk, seit = buckets.get(oid, (None, geaendert))
                if bk in FERTIG:
                    continue
                for r in rs:
                    if len(evs) >= MAX_AKTIONEN or not _passt(r, task, bk):
                        continue
                    if r['trig'] == 'ueberfaellig':
                        due = str(task.get('due') or '')[:10]
                        if not due or due >= heute.isoformat():
                            continue
                        schluessel = 'due:' + due
                    else:
                        if not seit or seit.date() > heute - dt.timedelta(days=LIEGT_TAGE):
                            continue
                        schluessel = 'bk:' + str(bk) + ':' + seit.date().isoformat()
                    if cur.execute('INSERT INTO automatik_lauf (projekt, regel, objekt, schluessel) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING 1',
                                   pk, r['id'], oid, schluessel).fetchone():
                        evs.append((pk, r, oid, task, {}))
    return ausfuehren(evs)
