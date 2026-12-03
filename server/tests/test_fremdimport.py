"""Import aus MS Project (XML) und Jira (CSV)."""
from conftest import neuer_nutzer

MSP = b'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project">
  <Title>Retrofit Presse 3.mpp</Title>
  <Tasks>
    <Task><UID>0</UID><ID>0</ID><Name>Retrofit Presse 3</Name><OutlineLevel>0</OutlineLevel><Start>2026-12-01T08:00:00</Start><Finish>2027-02-26T17:00:00</Finish><Summary>1</Summary></Task>
    <Task><UID>1</UID><ID>1</ID><Name>Konstruktion</Name><OutlineLevel>1</OutlineLevel><Start>2026-12-01T08:00:00</Start><Finish>2026-12-23T17:00:00</Finish><Summary>1</Summary></Task>
    <Task><UID>2</UID><ID>2</ID><Name>Hydraulik auslegen</Name><OutlineLevel>2</OutlineLevel><Start>2026-12-01T08:00:00</Start><Finish>2026-12-09T17:00:00</Finish><Work>PT56H0M0S</Work><PercentComplete>100</PercentComplete><Notes>Druck 250 bar</Notes></Task>
    <Task><UID>3</UID><ID>3</ID><Name>Schaltschrank planen</Name><OutlineLevel>2</OutlineLevel><Start>2026-12-10T08:00:00</Start><Finish>2026-12-23T17:00:00</Finish><Work>PT80H0M0S</Work>
      <PredecessorLink><PredecessorUID>2</PredecessorUID><Type>1</Type></PredecessorLink></Task>
    <Task><UID>4</UID><ID>4</ID><Name>Konstruktionsfreigabe</Name><OutlineLevel>1</OutlineLevel><Start>2026-12-23T17:00:00</Start><Finish>2026-12-23T17:00:00</Finish><Milestone>1</Milestone>
      <PredecessorLink><PredecessorUID>3</PredecessorUID><Type>1</Type></PredecessorLink></Task>
    <Task><UID>5</UID><ID>5</ID><Name>Montage</Name><OutlineLevel>1</OutlineLevel><Start>2027-01-04T08:00:00</Start><Finish>2027-02-26T17:00:00</Finish><Summary>0</Summary>
      <PredecessorLink><PredecessorUID>4</PredecessorUID><Type>3</Type></PredecessorLink></Task>
  </Tasks>
  <Resources>
    <Resource><UID>1</UID><Name>Mara Muster</Name></Resource>
    <Resource><UID>2</UID><Name>Externe Firma</Name></Resource>
  </Resources>
  <Assignments>
    <Assignment><TaskUID>2</TaskUID><ResourceUID>1</ResourceUID></Assignment>
    <Assignment><TaskUID>3</TaskUID><ResourceUID>2</ResourceUID></Assignment>
  </Assignments>
</Project>'''

JIRA = '''Summary,Issue key,Issue id,Issue Type,Status,Status Category,Priority,Assignee,Created,Due date,Description,Custom field (Epic Link),Parent,Project name,Original Estimate,Sprint
Steuerung modernisieren,SM-1,10001,Epic,In Progress,In Progress,High,,01/Dec/26 9:00 AM,20/Dec/26 5:00 PM,Ziel: neue SPS,,,Sondermaschine 7,,
SPS-Programm portieren,SM-2,10002,Story,In Progress,In Progress,Highest,Mara Muster,01/Dec/26 9:30 AM,10/Dec/26 5:00 PM,"Mit Kommas, und ""Anführungszeichen""",SM-1,,Sondermaschine 7,28800,Sprint 4
HMI anpassen,SM-3,10003,Task,Done,Done,Low,Unbekannte Person,02/Dec/26 10:00 AM,,,SM-1,,Sondermaschine 7,,Sprint 4
Doku schreiben,SM-4,10004,Sub-task,To Do,To Do,Medium,,03/Dec/26 11:00 AM,,,,10002,Sondermaschine 7,,
'''


def hochladen(c, name, inhalt):
    return c.post('/api/v1/import/projekt', files={'datei': (name, inhalt, 'application/octet-stream')})


def sicht(c):
    return {(o['typ'], o['id']): o for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')}


def test_ms_project():
    c, u = neuer_nutzer('Mara Muster')
    r = hochladen(c, 'Retrofit Presse 3.xml', MSP)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['zahlen'] == {'phasen': 4, 'meilensteine': 1, 'aufgaben': 3, 'abhaengigkeiten': 3}
    assert any('Ende–Anfang' in h for h in j['hinweise'])
    o = sicht(c)
    p = o[('proj', j['projekt']['key'])]['daten']
    assert p['name'] == 'Retrofit Presse 3' and p['pl'] == u['kuerzel'] and p['model'] == 'Wasserfall mit Quality Gates'
    kon = p['tree'][0]
    assert kon['name'] == 'Konstruktion' and [n['name'] for n in kon['children']] == ['Hydraulik auslegen', 'Schaltschrank planen']
    assert p['tree'][1]['type'] == 'ms' and p['tree'][1]['start'] == p['tree'][1]['end'] == '2026-12-23'
    tasks = {x['daten']['title']: x for k, x in o.items() if k[0] == 'task'}
    h = tasks['Hydraulik auslegen']['daten']
    assert h['due'] == '2026-12-09' and h['est'] == 56 and h['owner'] == u['kuerzel'] and 'Druck 250 bar' in h['desc']  # Ressource = ich
    s = tasks['Schaltschrank planen']['daten']
    assert 'Externe Firma' in s['desc'] and s['owner'] == u['kuerzel']
    erledigt = {k[1] for k, x in o.items() if k[0] == 'st_done' and x['daten'] is True}
    assert tasks['Hydraulik auslegen']['id'] in erledigt
    deps = {k[1]: x['daten'] for k, x in o.items() if k[0] == 'st_deps'}
    assert deps[kon['children'][1]['id']] == [kon['children'][0]['id']]


def test_jira_csv():
    c, u = neuer_nutzer('Mara Muster')
    r = hochladen(c, 'Jira.csv', JIRA.encode('utf-8'))
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['projekt']['name'] == 'Sondermaschine 7' and j['projekt']['model'] == 'Scrum'
    assert j['zahlen']['aufgaben'] == 3 and j['zahlen']['phasen'] == 1
    o = sicht(c)
    p = o[('proj', j['projekt']['key'])]['daten']
    epic = p['tree'][0]
    assert epic['name'] == 'Steuerung modernisieren' and epic['start'] == '2026-12-01' and epic['end'] == '2026-12-20'
    t = {x['daten']['title']: x['daten'] for k, x in o.items() if k[0] == 'task'}
    sps = t['SPS-Programm portieren']
    assert sps['prio'] == 'Hoch' and sps['due'] == '2026-12-10' and sps['est'] == 8 and sps['ms'] == epic['id'] and sps['kid'] == 'SM-2'
    assert sps['owner'] == u['kuerzel'] and 'Anführungszeichen' in sps['desc'] and 'Sprint 4' in sps['desc']
    assert t['HMI anpassen']['prio'] == 'Niedrig' and 'Unbekannte Person' in t['HMI anpassen']['desc']
    assert t['HMI anpassen']['due'] == '2026-12-20'  # ohne eigenes Datum: Ende des Epics
    assert 'Unteraufgabe von 10002' in t['Doku schreiben']['desc'] and t['Doku schreiben']['due'] == ''
    bk = {o[('task', k)]['daten']['title']: x['daten'] for (typ, k), x in o.items() if typ == 'st_bk'}
    assert bk['SPS-Programm portieren'] == 'Fokus' and bk['HMI anpassen'] == 'Erledigt' and bk['Doku schreiben'] == 'Backlog'


def test_fehlerfaelle():
    c, _ = neuer_nutzer()
    r = hochladen(c, 'plan.mpp', b'\xd0\xcf\x11\xe0binary')
    assert r.status_code == 400 and 'XML' in r.json()['fehler']
    assert hochladen(c, 'liste.txt', b'irgendwas').status_code == 400
    xxe = b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><Project><Tasks><Task><UID>1</UID><Name>&e;</Name></Task></Tasks></Project>'
    r = hochladen(c, 'boese.xml', xxe)
    assert r.status_code == 400 and 'DOCTYPE' in r.json()['fehler']
    assert hochladen(c, 'leer.csv', b'Name,Wert\n').status_code == 400
