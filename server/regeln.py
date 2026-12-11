"""Geschäftsregeln, die der Server selbst durchsetzt (die Oberfläche zeigt sie nur an).

Bisher galten sie nur im Browser; über die API ließen sie sich umgehen. Hier prüft der Server jede Änderung an Projektdaten:

  Termin-Toleranz   Projektaufgaben: später als die Toleranz des Projekts (Standard 3 Tage) oder hinter den Meilenstein
                    nur durch die Projektleitung oder mit genehmigtem Antrag. Früher geht immer.
  Leitung           Toleranz einstellen, Verschiebungsanträge entscheiden, Gate-Entscheidungen: nur Projektleitung/Owner.
  Mitglieder        Mitgliederliste und Rollen ändert nur die Projektleitung.
  Projektplan       Phasen, Meilensteine, Termine (Objekt „proj“): Owner und Bearbeiter; Projektleitung wechseln
                    oder Projekt löschen nur die Projektleitung.
  Arbeitsweise      Je Plan-Element (Liste, Kanban, Scrum, Spirale; Feld „arbeit“ im Baum des Projekts) legt nur die Projektleitung fest;
                    Bearbeiter ändern sie nicht (Oberfläche: nach dem Start gesperrt, Korrektur mit Begründung durch die Projektleitung).
  Scrum-Rollen      Lehrbuch-Scrum mit Product Owner: Akzeptanzkriterien, Abnahme (Done) und Produktziel nur der PO;
                    Story Points und Tasks einer Story nur das Entwicklungsteam; Sprint Planning PO + Team;
                    Rollen und Methodentreue ändern PO oder Projektleitung.

pruefen() gibt None (erlaubt) oder einen verständlichen Grund zurück.
"""
import datetime as dt
import json

STANDARD_TOLERANZ = 3
NUR_LEITUNG = {'st_dueTol': 'Die Toleranz für Terminverschiebungen stellt die Projektleitung ein.',
               'st_gateRes': 'Gate-Entscheidungen trifft die Projektleitung.',
               'st_upGate': 'Gate-Entscheidungen trifft die Projektleitung.'}


def _json(txt):
    try:
        return json.loads(txt) if txt else None
    except ValueError:
        return None


def _obj(cur, typ, oid):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = ? AND id = ? AND bereich = '' AND geloescht = 0", typ, oid).fetchone()
    return _json(r[0]) if r else None


class Projekt:
    """Rolle der Person im Projekt, Projektleitung, Plan – nur bei Bedarf aus der Datenbank geladen."""

    def __init__(self, cur, pk, user):
        self.cur, self.pk, self.user = cur, pk, user
        self._p = None

    @property
    def daten(self):
        if self._p is None:
            self._p = _obj(self.cur, 'proj', self.pk) or {}
        return self._p

    @property
    def rolle(self):
        r = self.cur.execute('SELECT rolle FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', self.pk, self.user['id']).fetchone()
        return r[0] if r else None

    @property
    def leitung(self):
        return self.rolle == 'Owner' or (bool(self.daten.get('pl')) and self.daten.get('pl') == self.user.get('kuerzel'))

    def toleranz(self):
        v = _obj(self.cur, 'st_dueTol', self.pk)
        return v if isinstance(v, int) and 0 <= v <= 365 else STANDARD_TOLERANZ

    def meilenstein_ende(self, node_id):
        def such(liste):
            for n in liste or []:
                if isinstance(n, dict):
                    if n.get('id') == node_id:
                        return n.get('end') or n.get('start')
                    t = such(n.get('children'))
                    if t:
                        return t
            return None
        return such(self.daten.get('tree')) if node_id else None


ARBEITSWEISEN = ('liste', 'kanban', 'scrum', 'spirale')


def _arbeit_je_element(tree):
    """Arbeitsweise je Element-ID im Plan; unbekannte Werte (z. B. das frühere „wasserfall“) zählen als nicht gesetzt."""
    out = {}

    def lauf(liste):
        for n in liste if isinstance(liste, list) else []:
            if isinstance(n, dict):
                a = n.get('arbeit')
                out[str(n.get('id'))] = a if a in ARBEITSWEISEN else None
                lauf(n.get('children'))
    lauf(tree)
    return out


def _tag(v):
    try:
        return dt.date.fromisoformat(str(v)[:10])
    except (TypeError, ValueError):
        return None


class ScrumRollen:
    """Scrum-Rollen eines Projekts (Lehrbuch-Stufe, Methodentreue > 75 %, sobald ein Product Owner eingetragen ist).
    Gelesen wird immer der gespeicherte Stand – wer sich im selben Speichervorgang selbst zum PO macht, gewinnt nichts."""

    def __init__(self, proj, kuerzel):
        sc = proj.get('scrum') if isinstance(proj.get('scrum'), dict) else {}
        ro = sc.get('rollen') if isinstance(sc.get('rollen'), dict) else {}
        t = proj.get('tiefe')
        tiefe = t if isinstance(t, (int, float)) and 5 <= t <= 100 else 50
        self.po, self.sm = ro.get('po') or '', ro.get('sm') or ''
        self.an = tiefe > 75 and bool(self.po)
        mem = [m for m in (proj.get('members') or []) if isinstance(m, str) and m][:12]
        self.devs = [m for m in mem if m not in (self.po, self.sm)]
        self.ich = kuerzel or ''
        self.ist_po = not self.an or self.ich == self.po
        self.ist_dev = not self.an or not self.devs or self.ich in self.devs
        self.plant = not self.an or self.ist_po or self.ich in self.devs or (not self.devs and self.ich != self.sm)


SCRUM_GRUND = {'po': 'Das macht der Product Owner (%s): Backlog ordnen, Akzeptanzkriterien formulieren, Ergebnis abnehmen.',
               'dev': 'Das macht das Entwicklungsteam (%s): schätzen, in Tasks zerlegen, umsetzen.',
               'plan': 'Sprint Planning machen Product Owner und Entwicklungsteam.',
               'lead': 'Scrum-Rollen und Methodentreue ändern Product Owner (%s) oder Projektleitung.'}


def _scrum(cur, user, typ, oid, p, daten, alt, hat_alt):
    """Rechte nach Scrum-Rolle (REQ-SCRUM-014): PO formuliert Akzeptanzkriterien, nimmt ab, setzt das Produktziel;
    das Entwicklungsteam schätzt und zerlegt Stories in Tasks; Sprint Planning (in den Sprint holen, Sprint starten) PO + Team."""
    if typ not in ('task', 'st_done', 'proj'):
        return None
    r = ScrumRollen(p.daten, user.get('kuerzel'))
    if not r.an:
        return None
    po = lambda: SCRUM_GRUND['po'] % r.po
    dev = lambda: SCRUM_GRUND['dev'] % (', '.join(r.devs) or '–')
    a = alt if isinstance(alt, dict) else {}
    n = daten if isinstance(daten, dict) else {}

    if typ == 'proj':
        if not hat_alt or not n:
            return None
        sa = a.get('scrum') if isinstance(a.get('scrum'), dict) else {}
        sn = n.get('scrum') if isinstance(n.get('scrum'), dict) else {}
        if (sa.get('rollen') != sn.get('rollen') or a.get('tiefe') != n.get('tiefe')) and not (r.ist_po or p.leitung):
            return SCRUM_GRUND['lead'] % r.po
        if (sa.get('ziel') or '') != (sn.get('ziel') or '') and not r.ist_po:
            return po()
        if len(sn.get('sprints') or []) > len(sa.get('sprints') or []) and not r.plant:
            return SCRUM_GRUND['plan']
        return None

    if typ == 'st_done':
        if daten == alt:
            return None
        task = _obj(cur, 'task', oid)
        if not isinstance(task, dict):
            return None
        if task.get('usOf'):
            return None if r.ist_dev else dev()
        if task.get('sprint') and daten is True and not r.ist_po:
            return po()
        return None

    # Aufgaben: Tasks einer Story (usOf) gehören dem Entwicklungsteam
    t = n or a
    if t.get('usOf'):
        neu_oder_weg = not hat_alt or daten is None
        if (neu_oder_weg or a.get('owner') != n.get('owner')) and not r.ist_dev:
            return dev()
        return None
    if daten is not None and (a.get('ak') or []) != (n.get('ak') or []) and not r.ist_po:
        return po()
    # Backlog-Reihenfolge: nur der PO; erlaubt bleibt der erste Rang (Umstellung auf Scrum) und „zurück aus dem Sprint“
    rk_a, rk_n = a.get('rank'), n.get('rank')
    if (hat_alt and daten is not None and isinstance(rk_a, (int, float)) and rk_a != rk_n
            and not (a.get('sprint') and not n.get('sprint')) and not r.ist_po):
        return po()
    if hat_alt and daten is not None and a.get('sp') != n.get('sp') and not r.ist_dev:
        return dev()
    if hat_alt and not a.get('sprint') and n.get('sprint') and not r.plant:
        return SCRUM_GRUND['plan']
    return None


def pruefen(cur, user, typ, oid, pk, daten, alt, hat_alt):
    """daten = neuer Stand (None = löschen), alt = bisheriger Stand (dict/Wert oder None), hat_alt = Eintrag existiert."""
    if not pk:
        return None
    p = Projekt(cur, pk, user)
    grund = _scrum(cur, user, typ, oid, p, daten, alt, hat_alt)
    if grund:
        return grund

    if typ == 'pmem':
        if hat_alt and daten != alt and not p.leitung:
            return 'Mitglieder und Rollen ändert die Projektleitung.'
        return None

    if typ == 'proj' and hat_alt:
        if isinstance(alt, dict) and isinstance(daten, dict) and not p.leitung:
            vorher, nachher = _arbeit_je_element(alt.get('tree')), _arbeit_je_element(daten.get('tree'))
            if any(a != vorher.get(i) for i, a in nachher.items()):
                return 'Die Arbeitsweise legt die Projektleitung fest.'
        if daten is None:
            return None if p.leitung else 'Projekte löscht nur die Projektleitung.'
        if isinstance(alt, dict) and isinstance(daten, dict) and alt.get('pl') != daten.get('pl') and not p.leitung:
            return 'Die Projektleitung kann nur die Projektleitung selbst übergeben.'
        if daten != alt and p.rolle not in ('Owner', 'Bearbeiter') and not p.leitung:
            return 'Den Projektplan ändern Projektleitung und Bearbeiter.'
        return None

    if typ in NUR_LEITUNG:
        if daten != alt and not p.leitung:
            return NUR_LEITUNG[typ]
        return None

    if typ == 'st_dueReq':
        st_neu = daten.get('st') if isinstance(daten, dict) else None
        st_alt = alt.get('st') if isinstance(alt, dict) else None
        if st_neu in ('genehmigt', 'abgelehnt') and st_neu != st_alt and not p.leitung:
            return 'Über Verschiebungsanträge entscheidet die Projektleitung.'
        return None

    if typ == 'task' and hat_alt and isinstance(alt, dict) and isinstance(daten, dict):
        alt_d, neu_d = _tag(alt.get('due')), _tag(daten.get('due'))
        if not (alt_d and neu_d and neu_d > alt_d) or p.leitung:
            return None
        antrag = _obj(cur, 'st_dueReq', oid)
        if isinstance(antrag, dict) and antrag.get('st') == 'genehmigt' and str(antrag.get('to'))[:10] == neu_d.isoformat():
            return None
        titel = '„' + str(daten.get('title') or alt.get('title') or 'Aufgabe')[:60] + '“'
        ms_ende = _tag(p.meilenstein_ende(daten.get('ms')))
        if ms_ende and neu_d > ms_ende:
            return titel + ' läge nach dem Meilenstein (' + ms_ende.strftime('%d.%m.') + '). Das geht nur mit Freigabe der Projektleitung – bitte im Aufgabendetail beantragen.'
        tage, tol = (neu_d - alt_d).days, p.toleranz()
        if tage > tol:
            return '%s: %d Tage später geht nur mit Freigabe der Projektleitung (ohne Freigabe bis %d Tage). Bitte im Aufgabendetail beantragen.' % (titel, tage, tol)
    return None
