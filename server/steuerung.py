"""MCP-Werkzeuge zum Steuern: Projekte anlegen und pflegen, Plan (Phasen, Meilensteine, Spiral-Runden), Aufgaben und Stories,
Risiken, Verifikationen im V-Modell. Alles läuft über store.push, also mit genau den Rechten und Geschäftsregeln der App
(Mitgliedschaft, Projektleitung, Tarif). Die Datenformate entsprechen dem, was der Browser speichert (entwurf/real/sync.js).
"""
import datetime as dt
import re
import secrets
import time

import db
import store
from schnittstelle import SchnittstellenFehler, _sichtbare, _erledigt_menge, _datum, _aufgabe_out

F = SchnittstellenFehler

# Vorgehensmodelle wie im Assistenten „Neues Projekt“: (Vorlage, Anzeigename, Stufe)
MODELLE = {'liste': ('leer', 'Liste und Board', 1), 'kanban': ('kan0', 'Kanban mit WIP-Limits', 1),
           'wasserfall': ('wf0', 'Gantt (Wasserfall) mit Quality Gates', 2), 'v-modell': ('v0', 'V-Modell', 4),
           'scrum': ('sc0', 'Scrum, Sprints à 2 Wochen', 2), 'spirale': ('sp0', 'Spiralmodell (einfach)', 2)}
V_EBENEN = [('Anforderungsdefinition', 0, 14, 'Review Anforderungen'), ('Systementwurf', 15, 29, 'Systementwurf freigegeben'), ('Architektur / Grobentwurf', 30, 44, None),
            ('Modulentwurf', 45, 59, None), ('Implementierung', 60, 84, None), ('Modultest', 85, 94, None), ('Integrationstest', 95, 104, None),
            ('Systemtest', 105, 114, None), ('Abnahmetest', 115, 124, 'Abnahme')]
SP_SCHRITTE = ['1 Ziele und Alternativen', '2 Risiken analysieren (Prototyp, Versuch)', '3 Entwickeln und testen', '4 Review und nächsten Zyklus planen']
GATE_CHECKS = ['Checkliste vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet']
SCRUM_STD = {'ziel': '', 'len': 14, 'sprints': [],
             'dod': ['Akzeptanzkriterien erfüllt', 'Vom Team geprüft (Review / Vier-Augen)', 'Getestet', 'Dokumentation aktualisiert', 'Vom Product Owner abgenommen'],
             'dor': ['Als User Story formuliert (wer, was, wozu)', 'Akzeptanzkriterien beschrieben', 'Geschätzt (Story Points)', 'Abhängigkeiten und Zulieferungen geklärt', 'Passt in einen Sprint']}
FARBEN = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8E2F6B', '#107C10']


def _heute():
    return dt.date.today().isoformat()


def _plus(iso, tage):
    return (dt.date.fromisoformat(iso) + dt.timedelta(days=int(tage))).isoformat()


def _push(user, changes, was):
    r = store.push(user, changes)
    if r['abgelehnt'] or r['n'] < len(changes):
        raise F(403, was + ' wurde nicht gespeichert: ' + ('; '.join(r.get('gruende') or []) or 'keine Berechtigung.'))
    return r


def _projekt(user, ref):
    """Projekt nach ID oder Name (ohne Groß-/Kleinschreibung) -> Zeile mit d (Daten)."""
    if not ref:
        raise F(400, 'Projekt fehlt (ID oder Name aus projekte_auflisten).')
    P = _sichtbare(user, ['proj'])
    p = next((r for r in P if r['id'] == ref), None) or next((r for r in P if (r['d'].get('name') or '').lower() == str(ref).strip().lower()), None)
    if not p:
        raise F(404, 'Projekt nicht gefunden (oder du bist kein Mitglied): ' + str(ref))
    return p


def _flach(tree, par=None):
    for n in tree or []:
        yield n, par
        yield from _flach(n.get('children'), n.get('id'))


def _element(d, ref):
    ref = str(ref or '').strip()
    L = list(_flach(d.get('tree')))
    hit = next((x for x in L if x[0].get('id') == ref), None) or next((x for x in L if (x[0].get('name') or '').lower() == ref.lower()), None)
    if not hit:
        raise F(404, 'Element im Plan nicht gefunden: ' + ref + '. Die IDs stehen in projekt_details unter „plan“.')
    return hit


def _mitglieder(user, pk):
    m = next((r['d'] for r in _sichtbare(user, ['pmem']) if r['id'] == pk), None)
    return [x for x in (m or []) if isinstance(x, list) and x]


def _person(user, pk, wer):
    """„ich“, Kürzel oder Name eines Projektmitglieds -> Kürzel."""
    w = str(wer or '').strip()
    if not w or w.lower() in ('ich', 'mir', 'du', user['kuerzel'].lower()):
        return user['kuerzel']
    kz = [m[0] for m in _mitglieder(user, pk)] if pk else [user['kuerzel']]
    if w in kz:
        return w
    with db.tx() as cur:
        cur.execute('SELECT kuerzel, name FROM benutzer WHERE kuerzel = ANY(?)', kz)
        for k, n in cur.fetchall():
            if (n or '').lower() == w.lower() or (n or '').lower().split(' ')[-1] == w.lower():
                return k
    raise F(404, '„' + w + '“ ist kein Mitglied dieses Projekts. Mitglieder: ' + ', '.join(kz))


def _neue_id(prefix):
    return prefix + format(int(time.time() * 1000), 'x')[-8:] + secrets.token_hex(3)


def _phase(pid, name, a, b, owner, kind='Phase'):
    return {'id': pid, 'name': name, 'type': 'phase', 'start': a, 'end': b, 'children': [], 'owner': owner, 'tasks': [], 'kindLabel': kind}


def _gate(gid, name, datum, owner, punkt=False):
    g = {'id': gid, 'name': name, 'type': 'gate', 'start': datum, 'end': datum, 'children': [], 'owner': owner, 'tasks': [], 'kindLabel': 'Meilenstein' if punkt else 'Quality Gate'}
    if punkt:
        g['msPoint'] = True
    else:
        g['checks'] = list(GATE_CHECKS)
    return g


def _runde(prefix, nr, a, b, owner):
    zid = prefix + 'z' + str(nr)
    tage = max(1, (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1)
    kids = []
    for i, nm in enumerate(SP_SCHRITTE):
        x0 = min(tage - 1, i * tage // 4)
        x1 = tage - 1 if i == 3 else max(x0, (i + 1) * tage // 4 - 1)
        k = _phase(zid + 'q' + str(i + 1), nm, _plus(a, x0), _plus(a, x1), owner, 'Schritt')
        k['spq'] = i + 1
        kids.append(k)
    z = _phase(zid, 'Runde ' + str(nr), a, b, owner, 'Runde')
    z.update({'children': kids, 'spz': nr, 'pos': 1, 'ziele': [], 'risiken': []})
    return z


def _v_paare(tree):
    """Wie ecVNodes im Browser: Spitze = Umsetzung (am Namen erkannt) oder die mittlere Phase; linker Ast gespiegelt gegen rechten Ast."""
    ph = [n for n in tree or [] if n.get('type') == 'phase']
    n = len(ph)
    if not n:
        return []
    b = next((i for i, p in enumerate(ph) if re.search(r'umsetz|implement|realisier|codier|fertigung|bau|herstell|programmier', p.get('name') or '', re.I)), -1)
    if b < 0:
        b = n // 2 if n % 2 == 1 else -1
    left, right = (ph[:b], ph[b + 1:]) if b >= 0 else (ph[:n // 2], ph[n // 2:])
    out = []
    for j, r in enumerate(right):
        k = len(right) - 1 - j
        if 0 <= k < len(left):
            out.append((r['id'], left[k]['id']))
    return out


# ---------- Lesen ----------

def projekt_details(user, projekt):
    p = _projekt(user, projekt)
    d, pk = p['d'], p['id']
    done = _erledigt_menge(user)
    T = [t for t in _sichtbare(user, ['task']) if t['projekt'] == pk]
    plan = []
    for n, par in _flach(d.get('tree')):
        e = {'id': n.get('id'), 'name': n.get('name'), 'art': n.get('kindLabel') or ('Meilenstein' if n.get('type') == 'gate' else 'Phase'),
             'start': n.get('start'), 'ende': n.get('end'), 'innerhalb': par, 'erledigt': bool(n.get('done')),
             'offene_aufgaben': sum(1 for t in T if t['d'].get('ms') == n.get('id') and t['id'] not in done)}
        if n.get('spz'):
            e['ziele'] = n.get('ziele') or []
            e['risiken'] = n.get('risiken') or []
            e['aktueller_schritt'] = n.get('pos') or 1
        plan.append(e)
    ver = next((r['d'] for r in _sichtbare(user, ['st_verBy']) if r['id'] == pk), None)
    if not isinstance(ver, list):
        ver = [{'pruefung': a, 'gegen': b, 'status': 'offen'} for a, b in _v_paare(d.get('tree'))] if re.search('V-Modell', d.get('model') or '') else []
    nm = {e['id']: e['name'] for e in plan}
    ps = _geteilt(user, 'st_psetBy', pk) or {}
    pst = ps.get('pstatus') if isinstance(ps.get('pstatus'), dict) else None
    ver = [dict(v, pruefung_name=nm.get(v.get('pruefung')), gegen_name=nm.get(v.get('gegen'))) for v in ver if isinstance(v, dict)]
    b0 = _steckbrief(user, p)
    return {'id': pk, 'name': d.get('name'), 'kuerzel': d.get('code'), 'vorgehen': d.get('model'), 'start': d.get('start'), 'projektleitung': d.get('pl'),
            'archiviert': bool(d.get('archived') or ps.get('archived')), 'status': pst['s'] if pst else ('archiviert' if (d.get('archived') or ps.get('archived')) else 'laufend'),
            'status_grund': pst.get('grund') if pst else None, 'art': d.get('art'), 'steckbrief': {'auftrag': b0.get('auf', ''), 'ziel': b0.get('ziel', ''), 'nutzen': b0.get('nutzen', '')},
            'mitglieder': [{'kuerzel': m[0], 'rolle': m[1] if len(m) > 1 else ''} for m in _mitglieder(user, pk)],
            'plan': plan, 'risiken': [dict(nr=i + 1, titel=r.get('t'), massnahme=r.get('m', ''), wahrscheinlichkeit=r.get('w'), auswirkung=r.get('a'), status=r.get('st') or 'offen', verantwortlich=r.get('o'))
                        for i, r in enumerate(_risiken(user, p))],
            'verifikationen': ver, 'aufgaben_offen': sum(1 for t in T if t['id'] not in done), 'aufgaben_erledigt': sum(1 for t in T if t['id'] in done),
            'hinweis': 'Aufgaben: aufgaben_auflisten mit projekt. Plan-Elemente über ihre id ändern (element_aendern).'}


# ---------- Projekte ----------

def projekt_anlegen(user, name, vorgehen='liste', start=None, steckbrief=None, phasen=None, privat=False):
    name = (name or '').strip()[:120]
    if not name:
        raise F(400, 'Name fehlt.')
    vg = re.sub(r'[\s_]+', '-', str(vorgehen or 'liste').strip().lower())
    vg = {'v': 'v-modell', 'vmodell': 'v-modell', 'v-model': 'v-modell', 'gantt': 'wasserfall', 'board': 'liste', 'spiralmodell': 'spirale'}.get(vg, vg)
    if vg not in MODELLE:
        raise F(400, 'Vorgehen bitte als ' + ', '.join(MODELLE) + '.')
    if any((r['d'].get('name') or '').lower() == name.lower() for r in _sichtbare(user, ['proj'])):
        raise F(409, 'Ein Projekt „' + name + '“ gibt es schon.')
    if phasen and vg in ('scrum', 'kanban', 'spirale'):
        raise F(400, vg.capitalize() + ' hat keine frei wählbaren Phasen. Lege die Arbeit als Aufgaben bzw. User Stories an' + (' oder weitere Runden mit element_anlegen.' if vg == 'spirale' else '.'))
    start = _datum(start) or _heute()
    tpl, model, stufe = MODELLE[vg]
    me = user['kuerzel']
    key = _neue_id('u')
    w = [x for x in re.split(r'[\s\-_/.]+', name) if re.search(r'[0-9A-Za-zÄÖÜäöüß]', x)]
    clean = lambda s: re.sub(r'[^0-9A-Za-zÄÖÜäöüß]', '', s)  # noqa: E731
    code = ((clean(w[0])[:1] + clean(w[1])[:1]) if len(w) > 1 else clean(w[0] if w else '')[:2]).upper() or 'PR'
    tree = []
    if vg == 'spirale':
        tree = [_runde(key, 1, start, _plus(start, 27), me)]
    elif phasen or vg == 'v-modell':
        src = phasen or [{'name': n, 'start': _plus(start, a), 'ende': _plus(start, b), 'meilenstein': g} for n, a, b, g in V_EBENEN]
        for i, ph in enumerate(src[:20]):
            if not isinstance(ph, dict) or not str(ph.get('name') or '').strip():
                raise F(400, 'Jede Phase braucht einen Namen.')
            a = _datum(ph.get('start')) or (_plus(tree[-1]['end'], 1) if tree else start)
            b = _datum(ph.get('ende')) or _plus(a, 13)
            if b < a:
                raise F(400, 'Phase „' + str(ph['name']) + '“ endet vor ihrem Start.')
            n = _phase(key + 'p' + str(i), str(ph['name']).strip()[:80], a, b, me)
            if ph.get('meilenstein'):
                n['children'].append(_gate(key + 'g' + str(i), str(ph['meilenstein']).strip()[:80], b, me))
            tree.append(n)
    sb = steckbrief if isinstance(steckbrief, dict) else {}
    d = {'key': key, 'name': name, 'code': code, 'color': FARBEN[len(name) % len(FARBEN)], 'tpl': tpl, 'model': model, 'stufe': stufe, 'mods': {}, 'start': start,
         'members': [me], 'tree': tree, 'risks': [], 'costs': [], 'budget': 50000 if stufe >= 3 else 0, 'reqs': [], 'archived': False, 'pl': me,
         'brief': {'auf': str(sb.get('auftrag') or '')[:2000], 'ziel': str(sb.get('ziel') or '')[:2000], 'nutzen': str(sb.get('nutzen') or '')[:2000]},
         'art': 'privat' if privat else 'firma'}
    if vg == 'scrum':
        d['scrum'] = dict(SCRUM_STD, rollen={'po': me, 'sm': ''})
        d['tiefe'] = 50
    _push(user, [{'typ': 'proj', 'id': key, 'daten': d, 'projekt': key}, {'typ': 'pmem', 'id': key, 'daten': [[me, 'Owner']], 'projekt': key}], 'Das Projekt')
    return projekt_details(user, key)


def projekt_aendern(user, projekt, start=None, steckbrief=None, archiviert=None, status=None, budget=None, grund=None):
    p = _projekt(user, projekt)
    d = dict(p['d'])
    if start:
        d['start'] = _datum(start)
    if isinstance(steckbrief, dict):
        b = _steckbrief(user, p)
        for k, kk in (('auftrag', 'auf'), ('ziel', 'ziel'), ('nutzen', 'nutzen')):
            if k in steckbrief:
                b[kk] = str(steckbrief[k] or '')[:2000]
        d['brief'] = b
        # die App liest den Steckbrief aus briefBy, sobald dort etwas steht: dort mitschreiben
        _push(user, [{'typ': 'st_briefBy', 'id': p['id'], 'daten': b, 'projekt': p['id']}], 'Der Steckbrief')
    # Status und Archiv liest die App aus psetBy (Projekteinstellungen): dort schreiben
    ps = dict(_geteilt(user, 'st_psetBy', p['id']) or {})
    ps0 = dict(ps)
    if archiviert is not None:
        d['archived'] = bool(archiviert)
        ps['archived'] = bool(archiviert)
    if status is not None:
        st = str(status or '').strip()
        art = 'abgebrochen' if st.lower().startswith('abgebroch') else ('pausiert' if st.lower().startswith('paus') else ('laufend' if not st or st.lower() == 'laufend' else None))
        if art is None:
            raise F(400, 'Status bitte als laufend, pausiert oder abgebrochen; den Grund unter grund.')
        if art == 'laufend':
            ps.pop('pstatus', None)
        else:
            gr = str(grund or '').strip() or re.sub(r'^(pausiert|abgebrochen)\s*[:–-]?\s*', '', st, flags=re.I).strip()
            if not gr:
                raise F(400, 'Bitte einen Grund angeben (grund), z. B. „Elektriker haben keine Zeit“.')
            ps['pstatus'] = {'s': art, 'grund': gr[:300], 'am': _heute(), 'by': user['kuerzel']}
            if art == 'abgebrochen':
                ps['archived'] = True
                d['archived'] = True
        d.pop('pst', None)
    if ps != ps0:
        _push(user, [{'typ': 'st_psetBy', 'id': p['id'], 'daten': ps, 'projekt': p['id']}], 'Der Projektstatus')
    if budget is not None:
        d['budget'] = max(0.0, float(budget))
    _push(user, [{'typ': 'proj', 'id': p['id'], 'daten': d, 'projekt': p['id']}], 'Die Änderung am Projekt')
    return projekt_details(user, p['id'])


# ---------- Plan: Phasen, Meilensteine, Spiral-Runden ----------

def element_anlegen(user, projekt, name, art='phase', start=None, ende=None, innerhalb=None):
    p = _projekt(user, projekt)
    d = p['d']
    tree = d.setdefault('tree', [])
    me, name = user['kuerzel'], str(name or '').strip()[:80]
    art = str(art or 'phase').lower()
    if art not in ('phase', 'meilenstein', 'gate', 'runde'):
        raise F(400, 'Art bitte als phase, meilenstein, gate oder runde.')
    if art == 'runde':
        rs = [n for n in tree if n.get('spz')]
        if not rs and not re.search('Spiral', d.get('model') or ''):
            raise F(400, 'Runden gibt es nur im Spiralmodell.')
        nr = max([n['spz'] for n in rs] or [0]) + 1
        a = _datum(start) or (_plus(rs[-1]['end'], 1) if rs else (d.get('start') or _heute()))
        n = _runde(p['id'] + _neue_id(''), nr, a, _datum(ende) or _plus(a, 27), me)
        tree.append(n)
    else:
        if not name:
            raise F(400, 'Name fehlt.')
        if art == 'phase':
            a = _datum(start) or d.get('start') or _heute()
            n = _phase(_neue_id(p['id'] + 'p'), name, a, _datum(ende) or _plus(a, 13), me)
        else:
            dat = _datum(ende) or _datum(start)
            if not dat:
                raise F(400, 'Ein Meilenstein braucht ein Datum (ende).')
            n = _gate(_neue_id(p['id'] + 'g'), name, dat, me, punkt=art == 'meilenstein')
        if n['end'] < n['start']:
            raise F(400, 'Das Ende liegt vor dem Start.')
        host = None
        if innerhalb:
            host = _element(d, innerhalb)[0]
        elif n['type'] == 'gate':
            host = next((x for x, _ in _flach(tree) if x.get('type') == 'phase' and not x.get('spq') and x['start'] <= n['end'] <= x['end']
                         and not any(k.get('type') == 'phase' for k in x.get('children') or [])), None)
        if host:
            host['children'] = list(host.get('children') or []) + [n]
            if host['end'] < n['end']:
                host['end'] = n['end']
        else:
            tree.append(n)
            tree.sort(key=lambda x: x.get('start') or '')
    _push(user, [{'typ': 'proj', 'id': p['id'], 'daten': d, 'projekt': p['id']}], 'Das neue Plan-Element')
    return {'id': n['id'], 'name': n['name'], 'art': n['kindLabel'], 'start': n['start'], 'ende': n['end']}


def element_aendern(user, projekt, element, name=None, start=None, ende=None, erledigt=None, ziel_dazu=None, risiko_dazu=None, risiko_stufe=None, naechster_schritt=None):
    p = _projekt(user, projekt)
    d = p['d']
    n = _element(d, element)[0]
    if name:
        n['name'] = str(name).strip()[:80]
    if start:
        n['start'] = _datum(start)
    if ende:
        n['end'] = _datum(ende)
        if n.get('type') == 'gate':
            n['start'] = n['end']
    if (n.get('end') or '') < (n.get('start') or ''):
        raise F(400, 'Das Ende liegt vor dem Start.')
    if erledigt is not None:
        n['done'] = bool(erledigt)
    if ziel_dazu or risiko_dazu or naechster_schritt:
        if not n.get('spz'):
            raise F(400, 'Ziele, Risiken und Schritte gibt es nur bei Runden des Spiralmodells.')
        if ziel_dazu:
            n['ziele'] = list(n.get('ziele') or []) + [{'t': str(ziel_dazu)[:200], 'ok': False}]
        if risiko_dazu:
            lvl = risiko_stufe if risiko_stufe in ('niedrig', 'mittel', 'hoch') else ''
            n['risiken'] = list(n.get('risiken') or []) + [{'t': str(risiko_dazu)[:200], 'lvl': lvl, 'ok': False}]
        if naechster_schritt:
            q = sorted([k for k in n.get('children') or [] if k.get('spq')], key=lambda k: k['spq'])
            pos = n.get('pos') or 1
            if pos >= 4:
                raise F(400, 'Die Runde steht schon im letzten Schritt. Lege mit element_anlegen (art=runde) die nächste Runde an.')
            if len(q) >= pos:
                q[pos - 1]['done'] = True
            n['pos'] = pos + 1
    _push(user, [{'typ': 'proj', 'id': p['id'], 'daten': d, 'projekt': p['id']}], 'Die Änderung am Plan')
    return next(e for e in projekt_details(user, p['id'])['plan'] if e['id'] == n['id'])


def element_loeschen(user, projekt, element):
    p = _projekt(user, projekt)
    d = p['d']
    n, par = _element(d, element)
    if any(k.get('type') == 'phase' for k in n.get('children') or []):
        raise F(400, '„' + n['name'] + '“ enthält Unterphasen. Lösche zuerst diese.')
    if par:
        host = _element(d, par)[0]
        host['children'] = [k for k in host.get('children') or [] if k.get('id') != n['id']]
    else:
        d['tree'] = [k for k in d.get('tree') or [] if k.get('id') != n['id']]
    _push(user, [{'typ': 'proj', 'id': p['id'], 'daten': d, 'projekt': p['id']}], 'Das Löschen')
    return {'geloescht': n['name'], 'hinweis': 'Aufgaben, die daran hingen, bleiben im Projekt, nur ohne Zuordnung.'}


# ---------- Aufgaben ----------

def _aufgabe(user, tid):
    t = next((x for x in _sichtbare(user, ['task']) if x['id'] == tid), None)
    if not t:
        raise F(404, 'Aufgabe nicht gefunden: ' + str(tid))
    return t


def aufgabe_aendern(user, tid, titel=None, faellig=None, prioritaet=None, verantwortlich=None, beschreibung=None, spalte=None, element=None, schaetzung=None, kriterien=None, kriterium_erfuellt=None):
    t = _aufgabe(user, str(tid or ''))
    d = dict(t['d'])
    if titel:
        d['title'] = str(titel).strip()[:300]
    if faellig is not None:
        d['due'] = _datum(faellig) or ''
    if prioritaet:
        if prioritaet not in ('Hoch', 'Mittel', 'Niedrig'):
            raise F(400, 'Priorität bitte als Hoch, Mittel oder Niedrig.')
        d['prio'] = prioritaet
    if verantwortlich:
        d['owner'] = _person(user, t['projekt'], verantwortlich)
        d['mine'] = d['owner'] == user['kuerzel']
    if beschreibung is not None:
        d['desc'] = str(beschreibung)[:4000]
    if spalte:
        d['bucket'] = str(spalte)[:60]
    if element is not None:
        if element == '':
            d['ms'] = None
        else:
            if not t['projekt']:
                raise F(400, 'Aufgaben ohne Projekt hängen an keinem Plan-Element.')
            d['ms'] = _element(_projekt(user, t['projekt'])['d'], element)[0]['id']
    if schaetzung is not None:
        if float(schaetzung) > 0:
            d['est'] = min(999.0, float(schaetzung))
        else:
            d.pop('est', None)
    if kriterien is not None:
        d['ak'] = [{'t': str(k)[:300], 'ok': False} for k in kriterien if str(k).strip()][:20]
    if kriterium_erfuellt is not None:
        ak = list(d.get('ak') or [])
        i = int(kriterium_erfuellt) - 1
        if not 0 <= i < len(ak):
            raise F(400, 'Kriterium Nummer ' + str(kriterium_erfuellt) + ' gibt es nicht.')
        ak[i] = dict(ak[i], ok=True)
        d['ak'] = ak
    _push(user, [{'typ': 'task', 'id': t['id'], 'daten': d, 'projekt': t['projekt'], 'privat': bool(t['privat']), 'an': t['empfaenger']}], 'Die Änderung an der Aufgabe')
    pn = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    out = _aufgabe_out({'id': t['id'], 'projekt': t['projekt'], 'd': d}, _erledigt_menge(user), pn)
    return out


def aufgabe_loeschen(user, tid):
    t = _aufgabe(user, str(tid or ''))
    _push(user, [{'typ': 'task', 'id': t['id'], 'daten': None, 'projekt': t['projekt'], 'privat': bool(t['privat']), 'an': t['empfaenger']}], 'Das Löschen')
    return {'geloescht': t['d'].get('title')}


# ---------- Risiken und Verifikationen ----------

def _stufe(x):
    try:
        return min(5, max(1, int(x or 3)))
    except (TypeError, ValueError):
        raise F(400, 'Wahrscheinlichkeit und Auswirkung bitte als Zahl von 1 bis 5.')


def _geteilt(user, typ, pk):
    """Zustand, den die App je Projekt getrennt speichert (st_riskBy, st_briefBy …); None, wenn es keinen gibt."""
    return next((r['d'] for r in _sichtbare(user, [typ]) if r['id'] == pk), None)


def _risiken(user, p):
    """Risiken so, wie die App sie zeigt: aus riskBy, sobald dort etwas steht, sonst aus dem Projekt."""
    R = _geteilt(user, 'st_riskBy', p['id'])
    if isinstance(R, list):
        return [dict(r) for r in R if isinstance(r, dict)]
    return [{'id': 'r' + str(i), 't': r.get('t'), 'w': r.get('w'), 'a': r.get('a'), 'm': r.get('m', ''), 'o': r.get('o') or p['d'].get('pl') or user['kuerzel'], 'st': 'offen'}
            for i, r in enumerate(p['d'].get('risks') or []) if isinstance(r, dict)]


def _steckbrief(user, p):
    b = dict(p['d'].get('brief') or {})
    b.update(_geteilt(user, 'st_briefBy', p['id']) or {})
    return b


def aufgabe_zurueckstellen(user, tid, wartet_auf=None, grund=None, wiedervorlage=None, fortsetzen=False):
    """Wie „⏸ Zurückstellen“ in der App: wartet auf jemanden/etwas oder später; zählt dann nicht in die Auslastung."""
    t = _aufgabe(user, str(tid or ''))
    d = dict(t['d'])
    if fortsetzen:
        d.pop('zs', None)
    else:
        wer, text = str(wartet_auf or '').strip()[:80], str(grund or '').strip()[:300]
        bis = _datum(wiedervorlage) if wiedervorlage else ''
        if wiedervorlage and not bis:
            raise F(400, 'Wiedervorlage bitte als Datum JJJJ-MM-TT.')
        d['zs'] = {'art': 'wartet' if (wer or text) else 'spaeter', 'wer': wer, 'text': text, 'bis': bis or '', 'seit': _heute(), 'von': user['kuerzel']}
    _push(user, [{'typ': 'task', 'id': t['id'], 'daten': d, 'projekt': t['projekt'], 'privat': bool(t['privat']), 'an': t['empfaenger']}], 'Das Zurückstellen')
    pn = {r['id']: r['d'].get('name') for r in _sichtbare(user, ['proj'])}
    return _aufgabe_out({'id': t['id'], 'projekt': t['projekt'], 'd': d}, _erledigt_menge(user), pn)


def risiko_anlegen(user, projekt, titel, massnahme='', wahrscheinlichkeit=3, auswirkung=3):
    p = _projekt(user, projekt)
    titel = str(titel or '').strip()[:200]
    if not titel:
        raise F(400, 'Titel fehlt.')
    w, a = _stufe(wahrscheinlichkeit), _stufe(auswirkung)
    R = _risiken(user, p) + [{'id': 'r' + secrets.token_hex(5), 't': titel, 'w': w, 'a': a, 'm': str(massnahme or '')[:300], 'o': user['kuerzel'], 'st': 'offen'}]
    _push(user, [{'typ': 'st_riskBy', 'id': p['id'], 'daten': R, 'projekt': p['id']}], 'Das Risiko')
    return {'nr': len(R), 'titel': titel, 'bewertung': w * a}


def risiko_entfernen(user, projekt, nr):
    p = _projekt(user, projekt)
    R = _risiken(user, p)
    i = int(nr or 0) - 1
    if not 0 <= i < len(R):
        raise F(404, 'Risiko Nummer ' + str(nr) + ' gibt es nicht.')
    weg = R.pop(i)
    _push(user, [{'typ': 'st_riskBy', 'id': p['id'], 'daten': R, 'projekt': p['id']}], 'Das Entfernen')
    return {'entfernt': weg.get('t')}


def verifikation_setzen(user, projekt, pruefung, gegen, status='offen', notiz=None):
    p = _projekt(user, projekt)
    d, pk = p['d'], p['id']
    if not re.search('V-Modell', d.get('model') or ''):
        raise F(400, 'Verifikationen gibt es nur im V-Modell (auch Hybrid mit V-Rahmen).')
    if status not in ('offen', 'bestanden', 'nicht bestanden', 'entfernen'):
        raise F(400, 'Status bitte als offen, bestanden, nicht bestanden oder entfernen.')
    a, b = _element(d, pruefung)[0]['id'], _element(d, gegen)[0]['id']
    alt = next((r for r in _sichtbare(user, ['st_verBy']) if r['id'] == pk), None)
    L = list(alt['d']) if alt and isinstance(alt['d'], list) else [{'pruefung': x, 'gegen': y, 'status': 'offen', 'datum': '', 'notiz': ''} for x, y in _v_paare(d.get('tree'))]
    e = next((x for x in L if x.get('pruefung') == a and x.get('gegen') == b), None)
    if status == 'entfernen':
        L = [x for x in L if x is not e]
    else:
        if not e:
            e = {'pruefung': a, 'gegen': b, 'status': 'offen', 'datum': '', 'notiz': ''}
            L.append(e)
        e['status'] = status
        e['datum'] = _heute() if status != 'offen' else ''
        if notiz is not None:
            e['notiz'] = str(notiz)[:500]
    _push(user, [{'typ': 'st_verBy', 'id': pk, 'daten': L, 'projekt': pk}], 'Die Verifikation')
    return {'verifikationen': L}


# ---------- MCP-Beschreibung ----------

def S(t, d=None, **k):
    return dict({'type': t}, **({'description': d} if d else {}), **k)


PROJ = S('string', 'Projekt-ID oder Projektname')
TOOLS = [
    {'name': 'projekt_details', 'description': 'Alles zu einem Projekt: Steckbrief, Mitglieder, Plan (Phasen, Meilensteine, Quality Gates, Spiral-Runden mit Zielen und Risiken), Risiken, Verifikationen, Zahl der Aufgaben.',
     'inputSchema': S('object', properties={'projekt': PROJ}, required=['projekt'], additionalProperties=False)},
    {'name': 'projekt_anlegen', 'description': 'Legt ein neues Projekt an; die Person wird Projektleitung. Vorgehen: liste, kanban, wasserfall, v-modell, scrum, spirale. '
     'Liste/Wasserfall: Phasen mit optionalem Meilenstein (Quality Gate) am Ende. V-Modell ohne Phasen bekommt die neun Ebenen des V. Spirale startet mit Runde 1. '
     'Tipp: Kläre vorher in einem kurzen Fachinterview Ziel, messbaren Erfolg, Klarheit der Anforderungen, Neuheit der Technik, Nachweispflichten (CE, PL/SIL) und Endtermin.',
     'inputSchema': S('object', properties={'name': S('string'), 'vorgehen': S('string', enum=list(MODELLE)), 'start': S('string', 'JJJJ-MM-TT, Standard heute'),
                                            'steckbrief': S('object', 'Auftrag, Ziel (messbar), Nutzen', properties={'auftrag': S('string'), 'ziel': S('string'), 'nutzen': S('string')}),
                                            'phasen': S('array', 'Nur liste, wasserfall, v-modell', items=S('object', properties={'name': S('string'), 'start': S('string'), 'ende': S('string'), 'meilenstein': S('string', 'Name des Quality Gates am Phasenende')}, required=['name'])),
                                            'privat': S('boolean', 'Privates Projekt statt Firmenprojekt (nur mit Firma relevant)')}, required=['name'], additionalProperties=False)},
    {'name': 'projekt_aendern', 'description': 'Ändert Start, Steckbrief (nur die genannten Felder), Status (laufend, pausiert mit Grund, abgebrochen), Budget oder archiviert ein Projekt.',
     'inputSchema': S('object', properties={'projekt': PROJ, 'start': S('string'), 'steckbrief': S('object', properties={'auftrag': S('string'), 'ziel': S('string'), 'nutzen': S('string')}),
                                            'archiviert': S('boolean'), 'status': S('string', 'laufend, pausiert oder abgebrochen (abgebrochen archiviert auch)', enum=['laufend', 'pausiert', 'abgebrochen']), 'grund': S('string', 'Grund bei pausiert oder abgebrochen'), 'budget': S('number', 'Euro')}, required=['projekt'], additionalProperties=False)},
    {'name': 'aufgabe_zurueckstellen', 'description': 'Stellt eine Aufgabe zurück (wartet auf jemanden oder etwas, z. B. „Elektriker“, oder einfach später), optional mit Wiedervorlage; zurückgestellte Aufgaben zählen nicht in die Auslastung. fortsetzen=true macht sie wieder aktiv.',
     'inputSchema': S('object', properties={'id': S('string'), 'wartet_auf': S('string', 'Person oder Stelle'), 'grund': S('string'), 'wiedervorlage': S('string', 'JJJJ-MM-TT'), 'fortsetzen': S('boolean')}, required=['id'], additionalProperties=False)},
    {'name': 'element_anlegen', 'description': 'Neues Plan-Element: phase (Zeitraum), meilenstein (Termin), gate (Quality Gate mit Checkliste) oder runde (nächste Runde im Spiralmodell mit vier Schritten).',
     'inputSchema': S('object', properties={'projekt': PROJ, 'name': S('string'), 'art': S('string', enum=['phase', 'meilenstein', 'gate', 'runde']), 'start': S('string'), 'ende': S('string', 'Bei Meilenstein/Gate: das Datum'),
                                            'innerhalb': S('string', 'ID oder Name der übergeordneten Phase')}, required=['projekt'], additionalProperties=False)},
    {'name': 'element_aendern', 'description': 'Ändert ein Plan-Element (Name, Start, Ende, erledigt). Bei Spiral-Runden: Ziel oder Risiko hinzufügen, zum nächsten Schritt gehen.',
     'inputSchema': S('object', properties={'projekt': PROJ, 'element': S('string', 'ID oder Name aus projekt_details › plan'), 'name': S('string'), 'start': S('string'), 'ende': S('string'), 'erledigt': S('boolean'),
                                            'ziel_dazu': S('string'), 'risiko_dazu': S('string'), 'risiko_stufe': S('string', enum=['niedrig', 'mittel', 'hoch']), 'naechster_schritt': S('boolean')},
                     required=['projekt', 'element'], additionalProperties=False)},
    {'name': 'element_loeschen', 'description': 'Löscht ein Plan-Element ohne Unterphasen. Aufgaben daran bleiben im Projekt. Nur auf ausdrücklichen Wunsch.',
     'inputSchema': S('object', properties={'projekt': PROJ, 'element': S('string')}, required=['projekt', 'element'], additionalProperties=False)},
    {'name': 'aufgabe_aendern', 'description': 'Ändert eine Aufgabe oder User Story: Titel, Fälligkeit, Priorität, Verantwortliche (Kürzel, Name oder „ich“), Beschreibung, Spalte, Plan-Element (ID/Name, leer = keins), '
     'Schätzung in Stunden, Akzeptanzkriterien (Liste ersetzt die bisherigen) oder ein Kriterium als erfüllt markieren (Nummer ab 1).',
     'inputSchema': S('object', properties={'id': S('string'), 'titel': S('string'), 'faellig': S('string'), 'prioritaet': S('string', enum=['Hoch', 'Mittel', 'Niedrig']), 'verantwortlich': S('string'),
                                            'beschreibung': S('string'), 'spalte': S('string', 'z. B. Backlog, In Arbeit, Erledigt'), 'element': S('string'), 'schaetzung': S('number', 'Eigener Aufwand in Stunden; geht der Checkliste vor (dann zählen deren Zeiten nicht). 0 = keine eigene Schätzung, dann zählt die Checkliste, sonst 1 h.'),
                                            'kriterien': S('array', items=S('string')), 'kriterium_erfuellt': S('integer', 'Nummer des Kriteriums, ab 1 gezählt (siehe kriterien › nr)')}, required=['id'], additionalProperties=False)},
    {'name': 'aufgabe_loeschen', 'description': 'Löscht eine Aufgabe endgültig. Nur auf ausdrücklichen Wunsch der Person verwenden.',
     'inputSchema': S('object', properties={'id': S('string')}, required=['id'], additionalProperties=False)},
    {'name': 'risiko_anlegen', 'description': 'Erfasst ein Projektrisiko mit Gegenmaßnahme, Wahrscheinlichkeit und Auswirkung (je 1–5).',
     'inputSchema': S('object', properties={'projekt': PROJ, 'titel': S('string'), 'massnahme': S('string'), 'wahrscheinlichkeit': S('integer', minimum=1, maximum=5), 'auswirkung': S('integer', minimum=1, maximum=5)},
                     required=['projekt', 'titel'], additionalProperties=False)},
    {'name': 'risiko_entfernen', 'description': 'Entfernt ein Risiko (Nummer aus projekt_details › risiken).',
     'inputSchema': S('object', properties={'projekt': PROJ, 'nr': S('integer')}, required=['projekt', 'nr'], additionalProperties=False)},
    {'name': 'verifikation_setzen', 'description': 'V-Modell: legt fest, dass eine Testebene (pruefung, rechts im V) eine Spezifikationsebene (gegen, links) prüft, und setzt den Status: offen, bestanden, nicht bestanden oder entfernen.',
     'inputSchema': S('object', properties={'projekt': PROJ, 'pruefung': S('string'), 'gegen': S('string'), 'status': S('string', enum=['offen', 'bestanden', 'nicht bestanden', 'entfernen']), 'notiz': S('string')},
                     required=['projekt', 'pruefung', 'gegen'], additionalProperties=False)},
]
LESEND = {'projekt_details'}
SCHREIBEND = {t['name'] for t in TOOLS} - LESEND


def ausfuehren(user, name, a):
    """Werkzeug ausführen; None, wenn es kein Steuerungs-Werkzeug ist."""
    g = a.get
    if name == 'projekt_details':
        return projekt_details(user, g('projekt'))
    if name == 'projekt_anlegen':
        return projekt_anlegen(user, g('name'), g('vorgehen') or 'liste', g('start'), g('steckbrief'), g('phasen'), bool(g('privat')))
    if name == 'projekt_aendern':
        return projekt_aendern(user, g('projekt'), g('start'), g('steckbrief'), g('archiviert'), g('status'), g('budget'), g('grund'))
    if name == 'aufgabe_zurueckstellen':
        return aufgabe_zurueckstellen(user, g('id'), g('wartet_auf'), g('grund'), g('wiedervorlage'), bool(g('fortsetzen')))
    if name == 'element_anlegen':
        return element_anlegen(user, g('projekt'), g('name'), g('art') or 'phase', g('start'), g('ende'), g('innerhalb'))
    if name == 'element_aendern':
        return element_aendern(user, g('projekt'), g('element'), g('name'), g('start'), g('ende'), g('erledigt'), g('ziel_dazu'), g('risiko_dazu'), g('risiko_stufe'), g('naechster_schritt'))
    if name == 'element_loeschen':
        return element_loeschen(user, g('projekt'), g('element'))
    if name == 'aufgabe_aendern':
        return aufgabe_aendern(user, g('id'), g('titel'), g('faellig'), g('prioritaet'), g('verantwortlich'), g('beschreibung'), g('spalte'), g('element'), g('schaetzung'), g('kriterien'), g('kriterium_erfuellt'))
    if name == 'aufgabe_loeschen':
        return aufgabe_loeschen(user, g('id'))
    if name == 'risiko_anlegen':
        return risiko_anlegen(user, g('projekt'), g('titel'), g('massnahme'), g('wahrscheinlichkeit'), g('auswirkung'))
    if name == 'risiko_entfernen':
        return risiko_entfernen(user, g('projekt'), g('nr'))
    if name == 'verifikation_setzen':
        return verifikation_setzen(user, g('projekt'), g('pruefung'), g('gegen'), g('status') or 'offen', g('notiz'))
    return None
