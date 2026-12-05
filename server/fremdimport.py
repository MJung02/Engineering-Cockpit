"""Import aus MS Project (XML, „Speichern unter › XML“) und Jira (CSV-Export) in ein Cockpit-Projekt.

Ergebnis im selben Format wie der v2.0-Import: {'projects': [...], 'tasks': [...], 'deps': {knoten: [vorgänger]}, 'hinweise': [...]}
Personen: Ressourcen/Bearbeiter, die zu einer bekannten Person passen (Name oder Kürzel), werden verantwortlich;
alle anderen bekommt die importierende Person („Du“) mit Hinweis in der Beschreibung.
"""
import csv
import datetime as dt
import io
import re
import uuid
import xml.etree.ElementTree as ET

MAX_VORGAENGE = 5000
FARBEN = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#2B5797', '#107C10', '#C239B3']


class ImportFehler(Exception):
    pass


def _id(p):
    return p + uuid.uuid4().hex[:10]


def _code(name):
    w = [x for x in re.split(r'[\s\-/_]+', name) if x and x[0].isalnum()]
    return ((w[0][0] + (w[1][0] if len(w) > 1 else w[0][1:2])) if w else 'PR').upper()


def _projekt(name, model, tree, start, end, desc, tpl, code=None):
    return {'key': _id('imp'), 'name': name[:120], 'code': code or _code(name), 'color': FARBEN[len(name) % len(FARBEN)], 'tpl': tpl, 'model': model,
            'stufe': 2 if tree else 1, 'mods': {}, 'start': start, 'end': end, 'members': ['Du'], 'tree': tree, 'risks': [], 'costs': [], 'budget': 0,
            'reqs': [], 'archived': False, 'desc': desc}


class Personen:
    """Ordnet Namen aus der Fremddatei bekannten Personen zu (Kürzel), sonst None."""

    def __init__(self, bekannte):
        self.b = [(k, (n or '').lower(), k.lower()) for k, n in bekannte]

    def __call__(self, name):
        n = (name or '').strip().lower()
        if not n:
            return None
        for k, voll, kz in self.b:
            if n in (voll, kz) or (voll and ' ' in n and n.split()[-1] == voll.split()[-1] and n.split()[0][:1] == voll.split()[0][:1]):
                return k
        return None


# ---------------- MS Project (MSPDI-XML) ----------------

def _msp_datum(v):
    return (v or '')[:10] or None


def _msp_stunden(dauer):
    m = re.match(r'PT(\d+)H(\d+)M', dauer or '')
    return round(int(m.group(1)) + int(m.group(2)) / 60, 2) if m else 0


def msproject(daten, bekannte=()):
    if isinstance(daten, bytes) and b'<!DOCTYPE' in daten[:2000].upper():
        raise ImportFehler('Die XML-Datei enthält eine DOCTYPE-Angabe und wird aus Sicherheitsgründen nicht gelesen.')
    try:
        root = ET.fromstring(daten)
    except ET.ParseError as e:
        raise ImportFehler('Die XML-Datei ist nicht lesbar: ' + str(e)[:120])
    if not root.tag.endswith('Project'):
        raise ImportFehler('Das ist keine MS-Project-XML-Datei (in MS Project: Datei › Speichern unter › XML-Format).')
    ns = {'p': root.tag.split('}')[0].strip('{')} if root.tag.startswith('{') else {}
    q = (lambda t: 'p:' + t) if ns else (lambda t: t)
    person = Personen(bekannte)

    def txt(el, t):
        return (el.findtext(q(t), default='', namespaces=ns) or '').strip()
    name = re.sub(r'\.(mpp|xml)$', '', txt(root, 'Title') or txt(root, 'Name') or 'Import aus MS Project', flags=re.I)
    ressourcen = {txt(r, 'UID'): txt(r, 'Name') for r in root.findall('.//' + q('Resource'), ns)}
    zuordnung = {}
    for a in root.findall('.//' + q('Assignment'), ns):
        rn = ressourcen.get(txt(a, 'ResourceUID'))
        if rn:
            zuordnung.setdefault(txt(a, 'TaskUID'), []).append(rn)
    vorgaenge = [t for t in root.findall('.//' + q('Tasks') + '/' + q('Task'), ns) if txt(t, 'UID') != '0' and txt(t, 'Name')]
    if not vorgaenge:
        raise ImportFehler('In der Datei stehen keine Vorgänge.')
    if len(vorgaenge) > MAX_VORGAENGE:
        raise ImportFehler('Zu viele Vorgänge (%d, höchstens %d).' % (len(vorgaenge), MAX_VORGAENGE))
    tree, stapel, knoten, tasks, hinweise = [], [], {}, [], []
    for t in vorgaenge:
        uid, ebene = txt(t, 'UID'), int(txt(t, 'OutlineLevel') or 1)
        start, ende = _msp_datum(txt(t, 'Start')), _msp_datum(txt(t, 'Finish'))
        if not start:
            continue
        ende = max(ende or start, start)
        summe, meilenstein = txt(t, 'Summary') == '1', txt(t, 'Milestone') == '1'
        fertig = txt(t, 'PercentComplete') == '100'
        leute = zuordnung.get(uid, [])
        n = {'id': _id('n'), 'name': txt(t, 'Name')[:200], 'type': 'ms' if meilenstein else 'phase', 'start': start, 'end': start if meilenstein else ende,
             'done': fertig, 'owner': 'Du', 'tasks': [], 'children': [],
             'kindLabel': 'Meilenstein' if meilenstein else ('Phase' if summe or ebene == 1 else 'Arbeitspaket'), 'desc': txt(t, 'Notes')[:4000]}
        while stapel and stapel[-1][0] >= ebene:
            stapel.pop()
        (stapel[-1][1]['children'] if stapel else tree).append(n)
        stapel.append((ebene, n))
        knoten[uid] = n
        if not summe and not meilenstein:
            ow = next((person(x) for x in leute if person(x)), None)
            extra = ('Ressource in MS Project: ' + ', '.join(leute)) if leute and not ow else ''
            x = {'id': _id('t'), 'title': n['name'], 'due': ende, 'bucket': 'Erledigt' if fertig else 'Backlog', 'prio': 'Mittel', 'owner': ow or 'Du',
                 'ms': n['id'], 'desc': '\n\n'.join(v for v in (n['desc'], extra, 'Übernommen aus MS Project') if v),
                 'est': _msp_stunden(txt(t, 'Work') or txt(t, 'Duration')) or 2, 'co': [], 'done': fertig}
            n['tasks'].append(x['id'])
            tasks.append(x)
    if not knoten:
        raise ImportFehler('Die Vorgänge in der Datei haben keine Termine.')
    deps, andere = {}, 0
    for t in vorgaenge:
        n = knoten.get(txt(t, 'UID'))
        for pl in t.findall(q('PredecessorLink'), ns):
            v = knoten.get(txt(pl, 'PredecessorUID'))
            if n and v:
                deps.setdefault(n['id'], []).append(v['id'])
                if txt(pl, 'Type') not in ('', '1'):
                    andere += 1
    if andere:
        hinweise.append('%d Abhängigkeiten sind in MS Project nicht „Ende–Anfang“; das Cockpit zeigt sie als Ende–Anfang.' % andere)
    alle = list(knoten.values())
    p = _projekt(name, 'Wasserfall mit Quality Gates', tree, min(n['start'] for n in alle), max(n['end'] for n in alle),
                 'Übernommen aus MS Project (' + str(len(vorgaenge)) + ' Vorgänge).', 'msproject')
    for x in tasks:
        x['proj'] = p['name']
    return {'projects': [p], 'tasks': tasks, 'deps': deps, 'hinweise': hinweise,
            'zahlen': {'phasen': sum(1 for n in alle if n['type'] == 'phase'), 'meilensteine': sum(1 for n in alle if n['type'] == 'ms'),
                       'aufgaben': len(tasks), 'abhaengigkeiten': sum(len(v) for v in deps.values())}}


# ---------------- Jira (CSV-Export) ----------------

PRIO = {'highest': 'Hoch', 'high': 'Hoch', 'höchste': 'Hoch', 'hoch': 'Hoch', 'medium': 'Mittel', 'mittel': 'Mittel',
        'low': 'Niedrig', 'lowest': 'Niedrig', 'niedrig': 'Niedrig', 'niedrigste': 'Niedrig'}
FERTIG = {'done', 'closed', 'resolved', 'erledigt', 'fertig', 'geschlossen', 'gelöst', 'abgeschlossen'}
AKTIV = {'in progress', 'in arbeit', 'in review', 'review', 'in prüfung', 'in bearbeitung', 'testing', 'in test'}


def _jira_datum(v):
    v = (v or '').strip()
    if not v:
        return None
    for f in ('%Y-%m-%d %H:%M', '%Y-%m-%d', '%d/%b/%y %I:%M %p', '%d/%b/%y', '%d.%m.%Y %H:%M', '%d.%m.%Y', '%d/%m/%Y %H:%M', '%d/%m/%Y'):
        try:
            return dt.datetime.strptime(v, f).date().isoformat()
        except ValueError:
            pass
    m = re.match(r'(\d{4}-\d{2}-\d{2})', v)
    return m.group(1) if m else None


# Jira-Vorgangstyp → Vorgangstyp im Cockpit (Epics werden Phasen, siehe unten)
JIRA_TYP = {'bug': 'bug', 'fehler': 'bug', 'story': 'story', 'user story': 'story', 'geschichte': 'story'}
JIRA_SCHWERE = {'highest': 'Blocker', 'blocker': 'Blocker', 'höchste': 'Blocker', 'high': 'Kritisch', 'critical': 'Kritisch', 'hoch': 'Kritisch',
                'medium': 'Normal', 'mittel': 'Normal', 'low': 'Gering', 'lowest': 'Gering', 'niedrig': 'Gering', 'niedrigste': 'Gering'}


def jira(text, bekannte=()):
    if isinstance(text, bytes):
        text = text.decode('utf-8-sig', errors='replace')
    try:
        trenner = csv.Sniffer().sniff(text[:4000], delimiters=',;\t').delimiter
    except csv.Error:
        trenner = ','
    zeilen = list(csv.reader(io.StringIO(text), delimiter=trenner))
    if len(zeilen) < 2:
        raise ImportFehler('Die CSV-Datei enthält keine Vorgänge.')
    low = [h.strip().lower() for h in zeilen[0]]

    def spalte(*namen):
        for nm in namen:
            if nm.lower() in low:
                return low.index(nm.lower())
        return None
    S = {k: spalte(*v) for k, v in {
        'titel': ('Summary', 'Zusammenfassung'), 'key': ('Issue key', 'Schlüssel', 'Vorgangsschlüssel'), 'iid': ('Issue id', 'Vorgangs-ID'),
        'typ': ('Issue Type', 'Vorgangstyp'), 'status': ('Status',), 'kat': ('Status Category', 'Statuskategorie'), 'prio': ('Priority', 'Priorität'),
        'bearb': ('Assignee', 'Bearbeiter', 'Zugewiesene Person'), 'faellig': ('Due date', 'Due Date', 'Fälligkeitsdatum'), 'erstellt': ('Created', 'Erstellt'),
        'beschr': ('Description', 'Beschreibung'), 'parent': ('Parent', 'Parent id', 'Übergeordnet'), 'epic': ('Custom field (Epic Link)', 'Epic Link'),
        'projekt': ('Project name', 'Projektname'), 'schaetzung': ('Original Estimate', 'Ursprüngliche Schätzung'), 'sprint': ('Sprint',),
        'version': ('Fix Version/s', 'Fix versions', 'Fix Version', 'Lösungsversion/en', 'Lösungsversion')}.items()}
    if S['titel'] is None:
        raise ImportFehler('Das ist kein Jira-Export: Spalte „Summary“ fehlt (in Jira: Filter › Exportieren › CSV, alle Felder).')
    rows = [z for z in zeilen[1:] if any(c.strip() for c in z)]
    if len(rows) > MAX_VORGAENGE:
        raise ImportFehler('Zu viele Vorgänge (%d, höchstens %d).' % (len(rows), MAX_VORGAENGE))

    def wert(z, k):
        return z[S[k]].strip() if S[k] is not None and S[k] < len(z) else ''
    person = Personen(bekannte)
    pname = next((wert(z, 'projekt') for z in rows if wert(z, 'projekt')), '') or 'Import aus Jira'
    epics, tasks, hinweise, mit_sprint, versionen = {}, [], [], False, {}
    for z in rows:  # Epics zuerst: werden Phasen
        if wert(z, 'typ').lower() in ('epic', 'epos'):
            n = {'id': _id('n'), 'name': wert(z, 'titel')[:200], 'type': 'phase', 'start': None, 'end': _jira_datum(wert(z, 'faellig')), 'done': False,
                 'owner': 'Du', 'tasks': [], 'children': [], 'kindLabel': 'Epic', 'desc': wert(z, 'beschr')[:4000]}
            for k in (wert(z, 'key'), wert(z, 'iid')):
                if k:
                    epics[k] = n
    for z in rows:
        if wert(z, 'typ').lower() in ('epic', 'epos'):
            continue
        status, kat = wert(z, 'status').lower(), wert(z, 'kat').lower()
        fertig = kat in ('done', 'erledigt', 'fertig') or status in FERTIG
        bucket = 'Erledigt' if fertig else ('Fokus' if (kat in ('in progress', 'in arbeit') or status in AKTIV) else 'Backlog')
        bearb = wert(z, 'bearb')
        ow = person(bearb)
        epic = epics.get(wert(z, 'epic')) or epics.get(wert(z, 'parent'))
        erstellt = _jira_datum(wert(z, 'erstellt'))
        faellig = _jira_datum(wert(z, 'faellig')) or (epic['end'] if epic and epic['end'] else None)
        sek = wert(z, 'schaetzung')
        extra = [e for e in (('Schlüssel in Jira: ' + wert(z, 'key')) if wert(z, 'key') else '',
                             ('Bearbeiter in Jira: ' + bearb) if bearb and not ow else '',
                             ('Sprint: ' + wert(z, 'sprint')) if wert(z, 'sprint') else '',
                             ('Unteraufgabe von ' + wert(z, 'parent')) if wert(z, 'parent') and not epic else '') if e]
        mit_sprint = mit_sprint or bool(wert(z, 'sprint'))
        x = {'id': _id('t'), 'title': wert(z, 'titel')[:300] or '(ohne Titel)', 'due': faellig or '', 'bucket': bucket,
             'prio': PRIO.get(wert(z, 'prio').lower(), 'Mittel'), 'owner': ow or 'Du', 'ms': epic['id'] if epic else None,
             'desc': '\n\n'.join([wert(z, 'beschr')[:4000]] + extra).strip() or 'Übernommen aus Jira',
             'est': round(int(sek) / 3600, 2) if sek.isdigit() else 2, 'co': [], 'done': fertig, 'kid': wert(z, 'key')}
        art = JIRA_TYP.get(wert(z, 'typ').lower())
        if art:
            x['art'] = art
        if art == 'bug':
            x['sev'] = JIRA_SCHWERE.get(wert(z, 'prio').lower(), 'Normal')
        vn = wert(z, 'version')[:80]
        if vn:  # Fix Version → Release (S4)
            if vn not in versionen:
                versionen[vn] = {'id': _id('rel'), 'name': vn, 'datum': '', 'status': 'geplant', 'notiz': ''}
            x['rel'] = versionen[vn]['id']
        if epic:
            epic['tasks'].append(x['id'])
            d = [v for v in (epic['start'], erstellt, faellig) if v]
            if d:
                epic['start'] = min(d)
            e = [v for v in (epic['end'], faellig) if v]
            if e:
                epic['end'] = max(e)
        tasks.append(x)
    heute = dt.date.today().isoformat()
    tree = []
    for n in {id(n): n for n in epics.values()}.values():
        n['start'] = n['start'] or n['end'] or heute
        n['end'] = max(n['end'] or n['start'], n['start'])
        n['done'] = bool(n['tasks']) and all(t['done'] for t in tasks if t['id'] in n['tasks'])
        tree.append(n)
    tree.sort(key=lambda n: n['start'])
    ohne = [t for t in tasks if not t['due']]
    if ohne:
        hinweise.append('%d Vorgänge haben in Jira kein Fälligkeitsdatum; sie stehen ohne Termin im Backlog.' % len(ohne))
    daten = [d for d in [t['due'] for t in tasks] + [n['start'] for n in tree] + [n['end'] for n in tree] if d]
    # Kürzel = Jira-Projektschlüssel (SM-12 → SM): Kennungen bleiben gleich, Commits mit „SM-12“ passen weiter
    praefixe = [k.split('-')[0].upper() for k in (t.get('kid') or '' for t in tasks) if re.match(r'^[A-Za-z][A-Za-z0-9]{1,9}-\d+$', k)]
    code = max(set(praefixe), key=praefixe.count) if praefixe else None
    p = _projekt(pname, 'Scrum' if mit_sprint else 'Kanban', tree, min(daten) if daten else heute, max(daten) if daten else heute,
                 'Übernommen aus Jira (' + str(len(tasks)) + ' Vorgänge, ' + str(len(tree)) + ' Epics).', 'jira', code)
    for x in tasks:
        x['proj'] = p['name']
    if versionen:
        hinweise.append('%d Versionen aus „Fix Version/s“ als Releases übernommen (Planung › Releases).' % len(versionen))
    return {'projects': [p], 'tasks': tasks, 'deps': {}, 'hinweise': hinweise, 'releases': list(versionen.values()),
            'zahlen': {'phasen': len(tree), 'meilensteine': 0, 'aufgaben': len(tasks), 'abhaengigkeiten': 0}}


def erkennen(dateiname, daten):
    """Liefert den passenden Umwandler oder wirft ImportFehler."""
    name = (dateiname or '').lower()
    kopf = daten[:2000].decode('utf-8', errors='ignore') if isinstance(daten, bytes) else str(daten)[:2000]
    if name.endswith('.mpp'):
        raise ImportFehler('.mpp kann das Cockpit nicht lesen. In MS Project: Datei › Speichern unter › „XML-Format (*.xml)“, dann diese Datei hochladen.')
    if name.endswith('.xml') or '<Project' in kopf:
        return msproject
    if name.endswith('.csv') or 'Summary' in kopf or 'Zusammenfassung' in kopf:
        return jira
    raise ImportFehler('Unbekanntes Format. Möglich: MS Project als XML, Jira-Export als CSV.')
