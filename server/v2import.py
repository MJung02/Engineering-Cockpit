"""Liest die v2.0-Datenbank (nur lesend) und liefert Projekte und Aufgaben im Cockpit-Format.

Die App übernimmt das Ergebnis mit loadV2() und speichert es über den normalen Abgleich;
Verantwortlich ist dann der Admin, der die Übernahme startet („Du“).
"""
import re
from collections import defaultdict

from config import CFG

PRIO = {1: 'Hoch', 2: 'Mittel', 3: 'Niedrig'}
EST = {'2m': 0.05, '15m': 0.25, '2h': 2, '4h+': 4}
BUCKET = {'Erledigt': 'Erledigt', 'Warten_auf': 'Warten auf', 'Backlog': 'Backlog', 'In Bearbeitung': 'Fokus', 'Begonnen': 'Fokus'}
COLORS = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8A3707', '#2B5797', '#107C10', '#C239B3']


def _dto(raw):
    """SQL Server datetimeoffset -> datetime mit Zeitzone."""
    import datetime as _dt
    import struct
    t = struct.unpack('<6hI2h', raw)
    return _dt.datetime(t[0], t[1], t[2], t[3], t[4], t[5], t[6] // 1000, _dt.timezone(_dt.timedelta(hours=t[7], minutes=t[8])))


def _rows(cur, sql):
    cur.execute(sql)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def _d(v):
    if v is None:
        return None
    return v.isoformat()[:10] if hasattr(v, 'isoformat') else str(v)[:10]


def _conn_str():
    parts = ['DRIVER={' + CFG['v2_db_driver'] + '}', 'SERVER=' + CFG['v2_db_server'], 'DATABASE=' + CFG['v2_db_name'],
             'TrustServerCertificate=yes', 'ApplicationIntent=ReadOnly']
    if CFG['v2_db_user']:
        parts += ['UID=' + CFG['v2_db_user'], 'PWD=' + CFG['v2_db_password']]
    else:
        parts.append('Trusted_Connection=yes')
    return ';'.join(parts)


def load():
    if not CFG['v2_db_server'] or not CFG['v2_db_name']:
        raise RuntimeError('Keine v2.0-Datenbank eingestellt (v2_db_server und v2_db_name in server/cockpit.ini).')
    try:
        import pyodbc  # nur für die einmalige Übernahme aus v2.0 nötig
    except ImportError:
        raise RuntimeError('Für die Übernahme aus v2.0 fehlt das Paket pyodbc (pip install pyodbc) und der ODBC-Treiber für SQL Server.')
    c = pyodbc.connect(_conn_str(), autocommit=True)
    c.add_output_converter(-155, _dto)  # datetimeoffset
    try:
        cur = c.cursor()
        P = _rows(cur, 'SELECT * FROM dbo.projekte')
        T = _rows(cur, 'SELECT * FROM dbo.tasks')
        M = _rows(cur, 'SELECT * FROM dbo.meilensteine')
        I = _rows(cur, 'SELECT * FROM dbo.interaktionen')
        Z = _rows(cur, 'SELECT * FROM dbo.zeitbuchungen')
        POS = _rows(cur, 'SELECT * FROM dbo.projekt_positionen')
    finally:
        c.close()
    return convert(P, T, M, I, Z, POS)


def convert(P, T, M, I, Z, POS):
    used = set()

    def code_of(name):
        w = [x for x in re.split(r'[\s\-/]+', name) if x and x[0].isalnum()]
        c = ((w[0][0] + (w[1][0] if len(w) > 1 else w[0][1:2])) if w else 'PR').upper()
        base, k = c, 2
        while c in used:
            c = base[0] + str(k)
            k += 1
        used.add(c)
        return c

    notes = defaultdict(list)
    for i in sorted(I, key=lambda x: str(x.get('erstellt_am') or '')):
        txt = (i.get('typ') or 'Notiz') + ' ' + (_d(i.get('erstellt_am')) or '') + ': ' + (i.get('inhalt') or '').strip()
        notes[('t', i['task_id']) if i.get('task_id') else ('p', i.get('projekt_id'))].append(txt)
    hours = defaultdict(int)
    for z in Z:
        if z.get('task_id'):
            hours[z['task_id']] += z.get('dauer_min') or 0

    projects, tasks = [], []
    for idx, p in enumerate(sorted(P, key=lambda x: x['id'])):
        key = 'v2p' + str(p['id'])
        name = (p['name'] or 'Projekt ' + str(p['id'])).strip()
        start = _d(p.get('start_datum')) or '2026-01-01'
        end = _d(p.get('end_datum')) or start
        nodes = {}
        for m in sorted([m for m in M if m['projekt_id'] == p['id']], key=lambda m: (m.get('reihenfolge') or 0, str(m.get('start_datum') or ''))):
            a = _d(m.get('start_datum')) or start
            b = _d(m.get('end_datum')) or a
            gate = bool(m.get('ist_quality_gate'))
            nodes[m['id']] = {'id': key + 'n' + str(m['id']), 'name': m['titel'], 'type': 'gate' if gate else 'phase', 'start': a, 'end': max(a, b), 'done': m.get('status') == 'Erledigt',
                              'owner': 'Du', 'tasks': [], 'children': [], 'kindLabel': 'Quality Gate' if gate else ('Arbeitspaket' if m.get('parent_id') else 'Phase'),
                              'desc': m.get('beschreibung') or '', 'parent': m.get('parent_id'), 'v2status': m.get('status')}
        tree = []
        for n in nodes.values():
            par = nodes.get(n.pop('parent'))
            (par['children'] if par else tree).append(n)
        for n in nodes.values():
            n['children'].sort(key=lambda x: x['start'])
        tree.sort(key=lambda x: x['start'])
        for t in sorted([t for t in T if t['projekt_id'] == p['id']], key=lambda t: t['id']):
            tasks.append(_task(t, name, nodes, end, notes, hours))
        costs = [[q['bezeichnung'], float((q.get('menge') or 0) * (q.get('einzelpreis') or 0)), q.get('lieferant') or ''] for q in POS if q['projekt_id'] == p['id']]
        status = p.get('status') or ''
        projects.append({'key': key, 'name': name, 'code': code_of(name), 'color': p.get('farbe') or COLORS[idx % len(COLORS)], 'tpl': 'v2',
                         'model': 'Wasserfall mit Quality Gates' if tree else 'Liste und Board', 'stufe': 2 if tree else 1, 'mods': {}, 'start': start, 'end': end,
                         'members': ['Du'], 'tree': tree, 'risks': [], 'costs': costs, 'budget': float(p.get('budget_cap') or 0), 'reqs': [], 'archived': status == 'Beendet',
                         'v2status': status, 'paused': status == 'Unterbrochen', 'kst': p.get('kostenstelle') or '', 'desc': p.get('beschreibung') or '',
                         'notes': notes.get(('p', p['id']), []), 'folder': p.get('ordner_pfad') or ''})
    pids = {p['id'] for p in P}
    for t in [t for t in T if t['projekt_id'] not in pids]:
        x = _task(t, 'Ohne Projekt', {}, None, notes, hours)
        x['desc'] += ' (Projekt ' + str(t['projekt_id']) + ' existiert in v2.0 nicht mehr)'
        tasks.append(x)
    return {'format': 'cockpit-v2-import', 'version': 1, 'projects': projects, 'tasks': tasks}


def _task(t, proj, nodes, end, notes, hours):
    node = nodes.get(t.get('meilenstein_id'))
    done = t.get('status') == 'Erledigt'
    due = _d(t.get('faellig_am')) or (_d(t.get('erledigt_am')) if done else None) or (node['end'] if node else end) or '2026-12-31'
    desc = (t.get('beschreibung') or '').strip()
    extra = list(notes.get(('t', t['id']), []))
    if t.get('warten_auf_person_legacy'):
        extra.append('Wartet auf: ' + t['warten_auf_person_legacy'])
    x = {'id': 'v2t' + str(t['id']), 'title': (t.get('titel') or '').strip() or 'Aufgabe ' + str(t['id']), 'proj': proj, 'due': due, 'bucket': BUCKET.get(t.get('status'), 'Backlog'),
         'prio': PRIO.get(t.get('prioritaet'), 'Mittel'), 'owner': 'Du', 'mine': True, 'ms': node['id'] if node else None,
         'desc': (desc + ('\n\n' if desc and extra else '') + '\n'.join(extra)) or 'Übernommen aus v2.0', 'est': EST.get(t.get('aufwandsklasse'), 2), 'co': [],
         'done': done, 'crit': bool(t.get('kritischer_pfad')), 'booked': round(hours[t['id']] / 60, 2)}
    if node:
        node['tasks'].append(x['id'])
    return x
