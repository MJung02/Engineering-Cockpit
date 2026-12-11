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
  Scrum-Rollen      Rechtetabelle „Rechte nach Rolle“ (scrum.rechte: Aktion → Rollen po/sm/dev/andere); ohne Tabelle die Vorgabe
                    Lehrbuch (PO: ordnen, Akzeptanzkriterien, Produktziel, Abnahme, Rollen; Team: schätzen, Tasks; Planning PO + Team;
                    Sprint beenden PO + SM). Sie gilt, sobald ein Product Owner eingetragen ist und die Tabelle gespeichert ist
                    oder die Methodentreue über 75 % liegt. Die Projektleitung darf immer alles.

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


SCRUM_AKTIONEN = ('ordnen', 'story', 'ak', 'schaetzen', 'tasks', 'planen', 'ziel', 'abnehmen', 'beenden', 'rollen')
SCRUM_ROLLEN = ('po', 'sm', 'dev', 'andere')
# Vorgabe „Lehrbuch“; fehlt die Tabelle (oder eine Aktion darin), gilt sie. Die Projektleitung steht nie in der Tabelle: sie darf immer.
SCRUM_LEHRBUCH = {'ordnen': ['po'], 'story': ['po', 'dev'], 'ak': ['po'], 'schaetzen': ['dev'], 'tasks': ['dev'], 'planen': ['po', 'dev'],
                  'ziel': ['po'], 'abnehmen': ['po'], 'beenden': ['po', 'sm'], 'rollen': ['po']}
SCRUM_NAME = {'po': 'Product Owner', 'sm': 'Scrum Master', 'dev': 'Entwicklungsteam', 'andere': 'übrige Mitglieder'}
SCRUM_GRUND = {'ordnen': 'Das Product Backlog ordnen',
               'story': 'Stories anlegen und bearbeiten',
               'ak': 'Akzeptanzkriterien pflegen',
               'schaetzen': 'Story Points schätzen',
               'tasks': 'Stories in Tasks zerlegen und Tasks übernehmen',
               'planen': 'Sprint Planning (Story in den Sprint holen, Sprint anlegen und starten)',
               'ziel': 'Produkt- und Sprintziel setzen',
               'abnehmen': 'Abnehmen (Done)',
               'beenden': 'Den Sprint beenden (Review)',
               'rollen': 'Scrum-Rollen, Rechte und Methodentreue ändern'}


def scrum_rechte_fehler(rechte):
    """None = gültig (Aktion → Liste aus po/sm/dev/andere); sonst ein verständlicher Grund."""
    if rechte is None:
        return None
    if not isinstance(rechte, dict):
        return 'Die Rechtetabelle ist ungültig.'
    for aktion, rollen in rechte.items():
        if aktion not in SCRUM_AKTIONEN:
            return 'Die Rechtetabelle enthält eine unbekannte Aktion („%s“).' % str(aktion)[:40]
        if not isinstance(rollen, list) or any(r not in SCRUM_ROLLEN for r in rollen):
            return 'Die Rechtetabelle enthält eine unbekannte Rolle bei „%s“.' % aktion
    return None


class ScrumRollen:
    """Scrum-Rollen und Rechtetabelle eines Projekts (REQ-SCRUM-014).
    Sie gilt, sobald ein Product Owner eingetragen ist UND (die Tabelle gespeichert ist ODER die Methodentreue über 75 % liegt).
    Gelesen wird immer der gespeicherte Stand – wer sich im selben Speichervorgang selbst zum PO macht, gewinnt nichts.
    Die Projektleitung prüft der Aufrufer vorher: sie darf immer alles."""

    def __init__(self, proj, kuerzel):
        sc = proj.get('scrum') if isinstance(proj.get('scrum'), dict) else {}
        ro = sc.get('rollen') if isinstance(sc.get('rollen'), dict) else {}
        t = proj.get('tiefe')
        tiefe = t if isinstance(t, (int, float)) and 5 <= t <= 100 else 50
        self.po, self.sm = ro.get('po') or '', ro.get('sm') or ''
        rt = sc.get('rechte')
        self.explizit = isinstance(rt, dict) and scrum_rechte_fehler(rt) is None
        self.rechte = dict(SCRUM_LEHRBUCH)
        if self.explizit:
            self.rechte.update({k: list(v) for k, v in rt.items()})
        self.an = bool(self.po) and (self.explizit or tiefe > 75)
        mem = [m for m in (proj.get('members') or []) if isinstance(m, str) and m][:12]
        self.devs = [m for m in mem if m not in (self.po, self.sm)]
        self.ich = kuerzel or ''
        # Rollen dieser Person: ohne eigenes Entwicklungsteam zählt jeder außer dem Scrum Master als Team
        self.meine = set()
        if self.ich and self.ich == self.po:
            self.meine.add('po')
        if self.ich and self.ich == self.sm:
            self.meine.add('sm')
        if self.ich in self.devs or (not self.devs and self.ich != self.sm):
            self.meine.add('dev')
        if not self.meine:
            self.meine.add('andere')

    def darf(self, aktion):
        if not self.an:
            return True
        return any(r in self.meine for r in self.rechte.get(aktion, []))

    def grund(self, aktion):
        """Wer es darf, mit Namen – steht in der Ablehnung, damit die Person weiß, wen sie fragen kann."""
        wer = []
        for r in SCRUM_ROLLEN:
            if r not in self.rechte.get(aktion, []):
                continue
            namen = {'po': [self.po], 'sm': [self.sm], 'dev': self.devs, 'andere': []}[r]
            namen = [n for n in namen if n]
            wer.append(SCRUM_NAME[r] + (' (' + ', '.join(namen) + ')' if namen else ''))
        wer.append('die Projektleitung')
        return '%s dürfen: %s.' % (SCRUM_GRUND[aktion], ', '.join(wer))


def _scrum(cur, user, typ, oid, p, daten, alt, hat_alt):
    """Rechte nach Scrum-Rolle (REQ-SCRUM-014): welche Rolle welche Aktion darf, steht in der Rechtetabelle des Projekts
    (scrum.rechte; fehlt sie: Vorgabe Lehrbuch). Die Projektleitung darf immer alles. Ohne Product Owner gibt es keine Einschränkung."""
    if typ not in ('task', 'st_done', 'proj'):
        return None
    a = alt if isinstance(alt, dict) else {}
    n = daten if isinstance(daten, dict) else {}

    if typ == 'proj':
        sa = a.get('scrum') if isinstance(a.get('scrum'), dict) else {}
        sn = n.get('scrum') if isinstance(n.get('scrum'), dict) else {}
        if sn.get('rechte') != sa.get('rechte'):
            fehler = scrum_rechte_fehler(sn.get('rechte'))
            if fehler:
                return fehler
    r = ScrumRollen(p.daten, user.get('kuerzel'))
    if not r.an or p.leitung:
        return None
    nein = lambda aktion: r.grund(aktion)

    if typ == 'proj':
        if not hat_alt or not n:
            return None
        if (sa.get('rollen') != sn.get('rollen') or sa.get('rechte') != sn.get('rechte') or a.get('tiefe') != n.get('tiefe')) and not r.darf('rollen'):
            return nein('rollen')
        if (sa.get('ziel') or '') != (sn.get('ziel') or '') and not r.darf('ziel'):
            return nein('ziel')
        alt_sp = {z.get('id'): z for z in (sa.get('sprints') or []) if isinstance(z, dict)}
        for z in sn.get('sprints') or []:
            if not isinstance(z, dict) or z.get('id') not in alt_sp:
                continue
            vor = alt_sp[z.get('id')]
            if (vor.get('ziel') or '') != (z.get('ziel') or '') and not r.darf('ziel'):
                return nein('ziel')
            if vor.get('status') == 'laufend' and z.get('status') == 'abgeschlossen' and not r.darf('beenden'):
                return nein('beenden')
        if len(sn.get('sprints') or []) > len(sa.get('sprints') or []) and not r.darf('planen'):
            return nein('planen')
        return None

    if typ == 'st_done':
        if daten == alt:
            return None
        task = _obj(cur, 'task', oid)
        if not isinstance(task, dict):
            return None
        if task.get('usOf'):
            return None if r.darf('tasks') else nein('tasks')
        if task.get('sprint') and daten is True and not r.darf('abnehmen'):
            return nein('abnehmen')
        return None

    # Aufgaben: Tasks einer Story (usOf)
    t = n or a
    if t.get('usOf'):
        neu_oder_weg = not hat_alt or daten is None
        if (neu_oder_weg or a.get('owner') != n.get('owner')) and not r.darf('tasks'):
            return nein('tasks')
        return None
    # Stories anlegen, umbenennen (Titel, Beschreibung), löschen
    if t.get('us') and not r.darf('story'):
        if daten is None or not hat_alt or (a.get('title') != n.get('title') or (a.get('desc') or '') != (n.get('desc') or '')):
            return nein('story')
    if daten is not None and (a.get('ak') or []) != (n.get('ak') or []) and not r.darf('ak'):
        return nein('ak')
    # Backlog-Reihenfolge; erlaubt bleibt der erste Rang (Umstellung auf Scrum) und „zurück aus dem Sprint“
    rk_a, rk_n = a.get('rank'), n.get('rank')
    if (hat_alt and daten is not None and isinstance(rk_a, (int, float)) and rk_a != rk_n
            and not (a.get('sprint') and not n.get('sprint')) and not r.darf('ordnen')):
        return nein('ordnen')
    if hat_alt and daten is not None and a.get('sp') != n.get('sp') and not r.darf('schaetzen'):
        return nein('schaetzen')
    if hat_alt and not a.get('sprint') and n.get('sprint') and not r.darf('planen'):
        return nein('planen')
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
