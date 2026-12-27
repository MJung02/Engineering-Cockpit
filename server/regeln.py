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
  Schichtübergabe   Einträge der Liste „uebergaben“ (Typ li_uebergaben, Schichtbetrieb im Kanban-Projekt): schreiben dürfen Projektleitung, Bearbeiter und
                    Mitwirkende, nicht Leser und Gäste. Jeder Eintrag trägt den Namen der schreibenden Person (kein Unterschreiben für andere), steht danach
                    fest (ändern nur die Verfasserin oder der Verfasser und die Projektleitung) und wird nur von der Projektleitung gelöscht.
  Anforderungen     Einträge der Listen „anf“ und „tf“ (Typ li_anf / li_tf, Nachverfolgbarkeit Anforderung ↔ Testfall): schreiben Projektleitung, Bearbeiter und
                    Mitwirkende, löschen Projektleitung und Bearbeiter, Leser und Gäste nur lesen; Kennung je Projekt eindeutig und nie neu vergeben,
                    Längen und Aufzählungen begrenzt (server/anforderungen.py).
  Scrum im Hybrid   Hat ein Plan-Element die Arbeitsweise scrum (Rahmen Gantt oder V-Modell), gelten für seine Aufgaben (und die der
                    Unterelemente ohne eigene Arbeitsweise) dessen eigene Rollen, Sprints, Methodentreue und Rechtetabelle; ohne eigene Tabelle
                    die des Projekts, sonst Lehrbuch. Das Element zu ändern (Rollen, Tabelle, Ziel, Sprints) prüft der Server wie beim Projekt.

pruefen() gibt None (erlaubt) oder einen verständlichen Grund zurück.
"""
import datetime as dt
import json
import re

STANDARD_TOLERANZ = 3
NUR_LEITUNG = {'st_dueTol': 'Die Toleranz für Terminverschiebungen stellt die Projektleitung ein.',
               'st_gateRes': 'Gate-Entscheidungen trifft die Projektleitung.',
               'st_upGate': 'Gate-Entscheidungen trifft die Projektleitung.',
               'st_dueFix': 'Feste Termine (Kapazitätsabgleich) legt die Projektleitung fest.'}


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


def _rechte_ok(rechte):
    """Wie ecScRechteOK im Browser: eine vorhandene, gültige Tabelle (None und Unsinn zählen als „keine“)."""
    return isinstance(rechte, dict) and scrum_rechte_fehler(rechte) is None


def _elemente(tree):
    """Plan-Elemente nach ID: id -> (Element, ID des übergeordneten Elements oder None)."""
    out = {}

    def lauf(liste, eltern):
        for n in liste if isinstance(liste, list) else []:
            if isinstance(n, dict) and n.get('id') is not None:
                out[str(n['id'])] = (n, eltern)
                lauf(n.get('children'), str(n['id']))
    lauf(tree, None)
    return out


def scrum_element_von(tree, ms, aufgabe_id=None):
    """Hybrid: das Plan-Element, dessen Scrum für diese Aufgabe gilt, sonst None.
    Wie ecArbOf im Browser: Ab dem Element der Aufgabe (Feld ms, sonst die Aufgabenliste eines Elements) nach oben zählt die erste ausdrücklich
    gesetzte Arbeitsweise; Unterelemente ohne eigene Angabe erben sie. Nur „scrum“ führt zu einem Element, alles andere ist frei."""
    idx = _elemente(tree)
    kennung = str(ms) if ms is not None and str(ms) in idx else None
    if kennung is None and aufgabe_id is not None:
        for i, (n, _) in idx.items():
            if aufgabe_id in (n.get('tasks') or []):
                kennung = i
                break
    while kennung is not None and kennung in idx:
        n, eltern = idx[kennung]
        if n.get('arbeit') in ARBEITSWEISEN:
            return n if n['arbeit'] == 'scrum' else None
        kennung = eltern
    return None


def scrum_rollen_element(proj, element, kuerzel):
    """ScrumRollen eines Hybrid-Elements, dieselbe Regel wie ecScrum2 im Browser: Rollen, Sprints und Methodentreue des Elements;
    Rechtetabelle des Elements, sonst die des Projekts, sonst Lehrbuch; Mitglieder des Projekts."""
    esc = element.get('scrum') if isinstance(element.get('scrum'), dict) else {}
    psc = proj.get('scrum') if isinstance(proj.get('scrum'), dict) else {}
    sc = dict(esc)
    if not _rechte_ok(esc.get('rechte')) and _rechte_ok(psc.get('rechte')):
        sc['rechte'] = psc['rechte']
    return ScrumRollen({'scrum': sc, 'tiefe': element.get('tiefe') or proj.get('tiefe'), 'members': proj.get('members')}, kuerzel)


def _scrum_aenderung(r, sa, sn, tiefe_alt, tiefe_neu):
    """Darf diese Person die Scrum-Daten (Projekt oder Hybrid-Element) von sa/tiefe_alt auf sn/tiefe_neu ändern? r = Rollen aus dem GESPEICHERTEN Stand."""
    nein = r.grund
    if (sa.get('rollen') != sn.get('rollen') or sa.get('rechte') != sn.get('rechte') or tiefe_alt != tiefe_neu) and not r.darf('rollen'):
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


def _scrum_dict(x):
    return x.get('scrum') if isinstance(x, dict) and isinstance(x.get('scrum'), dict) else {}


def _scrum_proj(user, p, alt, daten, hat_alt):
    """Änderungen am Projektobjekt: Scrum-Daten des Projekts (reines Scrum) und jedes Hybrid-Elements im Plan (eigene Rollen und Tabelle)."""
    a = alt if isinstance(alt, dict) else {}
    n = daten if isinstance(daten, dict) else {}
    sa, sn = _scrum_dict(a), _scrum_dict(n)
    if sn.get('rechte') != sa.get('rechte'):
        fehler = scrum_rechte_fehler(sn.get('rechte'))
        if fehler:
            return fehler
    alt_el, neu_el = _elemente(a.get('tree')), _elemente(n.get('tree'))
    for i, (el, _) in neu_el.items():
        vor = alt_el.get(i)
        if el.get('arbeit') == 'scrum' and (vor is None or _scrum_dict(vor[0]).get('rechte') != _scrum_dict(el).get('rechte')):
            fehler = scrum_rechte_fehler(_scrum_dict(el).get('rechte'))
            if fehler:
                return fehler
    if p.leitung or not hat_alt or not n:
        return None
    r = ScrumRollen(p.daten, user.get('kuerzel'))
    if r.an:
        grund = _scrum_aenderung(r, sa, sn, a.get('tiefe'), n.get('tiefe'))
        if grund:
            return grund
    # Hybrid: jedes Scrum-Element hat seine eigene Rolle-und-Rechte-Lage (aus dem gespeicherten Stand des Projekts)
    gespeichert = _elemente(p.daten.get('tree'))
    for i, (el, _) in neu_el.items():
        vor = gespeichert.get(i)
        if vor is None or vor[0].get('arbeit') != 'scrum':
            continue  # neues oder nicht-scrum Element: die Arbeitsweise legt nur die Projektleitung fest (siehe pruefen)
        re_ = scrum_rollen_element(p.daten, vor[0], user.get('kuerzel'))
        if not re_.an:
            continue
        grund = _scrum_aenderung(re_, _scrum_dict(vor[0]), _scrum_dict(el), vor[0].get('tiefe'), el.get('tiefe'))
        if grund:
            return grund
    return _scrum_heraus_im_plan(p, a, n, user)


RAUS_GRUND = 'Aus einem Scrum-Teil herausschieben darf nur, wer dort auch ändern darf.'


def _verlaesst(cur, p, element, n, oid):
    """Liegt die Aufgabe im neuen Stand nicht mehr im selben Scrum-Element (anderes Element, anderer Teil des Plans oder gar keines)?"""
    ms = n.get('ms')
    if ms is None and n.get('usOf'):
        story = _obj(cur, 'task', n['usOf'])
        ms = story.get('ms') if isinstance(story, dict) else None
    neu = scrum_element_von(p.daten.get('tree'), ms, oid)
    return neu is None or neu.get('id') != element.get('id')


def _scrum_heraus_im_plan(p, a, n, user):
    """Plan-Änderung (Projektobjekt): Elemente oder Aufgabenlisten, die dadurch aus einem Scrum-Teil herausfallen (Element löschen oder unter ein
    anderes Eltern-Element schieben, Aufgabe aus der Liste nehmen). Das Scrum-Element selbst löschen braucht „rollen“, alles darunter „story“."""
    alt_t, neu_t = a.get('tree'), n.get('tree')
    gespeichert = _elemente(p.daten.get('tree'))
    alt_el = _elemente(alt_t)

    def pruefen(alt_scrum, aktion):
        vor = gespeichert.get(str(alt_scrum.get('id')))
        if vor is None:
            return None
        r = scrum_rollen_element(p.daten, vor[0], user.get('kuerzel'))
        if r.an and not r.darf(aktion):
            return RAUS_GRUND + ' ' + r.grund(aktion)
        return None

    for i in alt_el:
        s_alt = scrum_element_von(alt_t, i)
        if s_alt is None:
            continue
        s_neu = scrum_element_von(neu_t, i)
        if s_neu is not None and s_neu.get('id') == s_alt.get('id'):
            continue
        grund = pruefen(s_alt, 'rollen' if str(s_alt.get('id')) == i else 'story')
        if grund:
            return grund
    for i, (el, _) in alt_el.items():
        for tid in el.get('tasks') or []:
            s_alt = scrum_element_von(alt_t, None, tid)
            if s_alt is None:
                continue
            s_neu = scrum_element_von(neu_t, None, tid)
            if s_neu is not None and s_neu.get('id') == s_alt.get('id'):
                continue
            grund = pruefen(s_alt, 'story')
            if grund:
                return grund
    return None


def _scrum(cur, user, typ, oid, p, daten, alt, hat_alt):
    """Rechte nach Scrum-Rolle (REQ-SCRUM-014): welche Rolle welche Aktion darf, steht in der Rechtetabelle des Projekts
    (scrum.rechte; fehlt sie: Vorgabe Lehrbuch). Im Hybrid-Projekt hat jedes Scrum-Element seine eigene Tabelle, Rollen und Methodentreue
    (Rückfall: Tabelle des Projekts, dann Lehrbuch). Die Projektleitung darf immer alles. Ohne Product Owner gibt es keine Einschränkung."""
    if typ not in ('task', 'st_done', 'proj'):
        return None
    a = alt if isinstance(alt, dict) else {}
    n = daten if isinstance(daten, dict) else {}

    if typ == 'proj':
        return _scrum_proj(user, p, alt, daten, hat_alt)
    if p.leitung:
        return None

    # Aufgaben und Abnahmen: gehört die Aufgabe zu einem Scrum-Element, gilt dessen Tabelle, sonst die des Projekts
    task = _obj(cur, 'task', oid) if typ == 'st_done' else (a if hat_alt and a else n)
    task = task if isinstance(task, dict) else {}
    ms = task.get('ms')
    if ms is None and task.get('usOf'):
        story = _obj(cur, 'task', task['usOf'])
        ms = story.get('ms') if isinstance(story, dict) else None
    element = scrum_element_von(p.daten.get('tree'), ms, oid)
    r = scrum_rollen_element(p.daten, element, user.get('kuerzel')) if element else ScrumRollen(p.daten, user.get('kuerzel'))
    if not r.an:
        return None
    nein = lambda aktion: r.grund(aktion)

    # Herausschieben: Wer eine Aufgabe aus dem Scrum-Element löst (Zuordnung ms oder Story ändern), braucht dieselben Rechte wie im Scrum-Teil
    if element and typ == 'task' and hat_alt and a and isinstance(daten, dict) and _verlaesst(cur, p, element, n, oid):
        aktion = 'tasks' if a.get('usOf') else 'story'
        if not r.darf(aktion):
            return RAUS_GRUND + ' ' + nein(aktion)

    if typ == 'st_done':
        if daten == alt:
            return None
        if not task:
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


def _stundensatz_ok(v):
    """Optionaler Stundensatz eines Projekts (€ je Stunde): Zahl größer 0 und höchstens 10.000; fehlt das Feld, gilt kein Satz."""
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and 0 < v <= 10000


UEBERGABE_SCHREIBEN = ('Owner', 'Bearbeiter', 'Mitwirkender')


def _uebergabe(user, p, daten, alt, hat_alt):
    """Schichtübergabe (Eintrag der Liste „uebergaben“): Schreibrecht, Verfasser, Unveränderlichkeit, Löschen nur durch die Leitung."""
    if daten is None:
        return None if p.leitung else 'Übergaben löscht nur die Projektleitung.'
    if not p.leitung and p.rolle not in UEBERGABE_SCHREIBEN:
        return 'Schichtübergaben schreiben Projektleitung, Bearbeiter und Mitwirkende.'
    if not isinstance(daten, dict) or not isinstance(daten.get('text', ''), str) or len(daten.get('text') or '') > 5000:
        return 'Die Übergabe ist ungültig oder der Text ist länger als 5.000 Zeichen.'
    for feld in ('erledigt', 'begonnen', 'stoer', 'offen'):
        if not isinstance(daten.get(feld, []), list) or len(daten.get(feld) or []) > 200:
            return 'Die Übergabe ist ungültig (Liste „%s“).' % feld
    if hat_alt:
        if daten != alt and not p.leitung and (not isinstance(alt, dict) or alt.get('von') != user.get('kuerzel')):
            return 'Eine Übergabe ändert nur, wer sie geschrieben hat, oder die Projektleitung.'
        if isinstance(alt, dict) and daten.get('von') != alt.get('von'):
            return 'Der Name unter einer Übergabe bleibt, wie er ist.'
        return None
    if daten.get('von') != user.get('kuerzel'):
        return 'Eine Übergabe trägt immer deinen eigenen Namen.'
    return None


# Eigene Felder je Projekt (REQ-KERN-004): Definitionen in st_cfBy (id = Projekt), Werte in st_cf (id = Aufgabe, {Feld-ID: Wert})
CF_TYPEN = ('text', 'zahl', 'datum', 'auswahl', 'person', 'ja', 'link')
CF_MAX = 30
_CF_ID = re.compile(r'^[A-Za-z0-9_-]{1,40}$')
_CF_SCHLUESSEL = {'id', 'name', 'typ', 'opts', 'einheit', 'liste'}


def _cf_definitionen(daten):
    if daten is None:
        return None
    if not isinstance(daten, list) or len(daten) > CF_MAX:
        return 'Höchstens %d eigene Felder je Projekt.' % CF_MAX
    ids = set()
    for f in daten:
        if not isinstance(f, dict) or set(f) - _CF_SCHLUESSEL:
            return 'Ein eigenes Feld ist ungültig.'
        if not isinstance(f.get('id'), str) or not _CF_ID.match(f['id']) or f['id'] in ids:
            return 'Ein eigenes Feld hat keine gültige Kennung.'
        ids.add(f['id'])
        if not isinstance(f.get('name'), str) or not f['name'].strip() or len(f['name']) > 60:
            return 'Jedes eigene Feld braucht einen Namen (höchstens 60 Zeichen).'
        if f.get('typ') not in CF_TYPEN:
            return 'Unbekannte Art für das Feld „%s“.' % f['name'][:60]
        opts = f.get('opts', [])
        if not isinstance(opts, list) or len(opts) > 50 or any(not isinstance(o, str) or not o or len(o) > 60 for o in opts):
            return 'Die Auswahlwerte von „%s“ sind ungültig (höchstens 50, je 60 Zeichen).' % f['name'][:60]
        if not isinstance(f.get('einheit', ''), str) or len(f.get('einheit', '')) > 12 or not isinstance(f.get('liste', False), bool):
            return 'Das Feld „%s“ ist ungültig.' % f['name'][:60]
    return None


def _cf_wert_ok(cur, pk, f, v):
    t = f.get('typ')
    if t == 'text':
        return isinstance(v, str) and len(v) <= 500
    if t == 'link':
        return isinstance(v, str) and len(v) <= 1000 and bool(re.match(r'^https?://[^\s]+$', v, re.I))
    if t == 'zahl':
        return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) <= 1e12
    if t == 'ja':
        return isinstance(v, bool)
    if t == 'datum':
        return isinstance(v, str) and _tag(v) is not None and len(v) == 10
    if t == 'auswahl':
        return isinstance(v, str) and v in (f.get('opts') or [])
    if t == 'person':
        if not isinstance(v, str) or len(v) > 80:
            return False
        r = cur.execute('SELECT 1 FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE m.projekt = ? AND b.kuerzel = ?', pk, v).fetchone()
        return bool(r)
    return False


def _cf_werte(cur, pk, daten, alt):
    if daten is None:
        return None
    if not isinstance(daten, dict) or len(daten) > 60:
        return 'Die Werte der eigenen Felder sind ungültig.'
    alt = alt if isinstance(alt, dict) else {}
    geaendert = [k for k in daten if daten[k] != alt.get(k)]
    if not geaendert:
        return None
    defs = {f.get('id'): f for f in (_obj(cur, 'st_cfBy', pk) or []) if isinstance(f, dict)}
    for k in geaendert:
        f = defs.get(k)
        if not f:
            return 'Das Feld gibt es in diesem Projekt nicht (mehr). Bitte neu laden.'
        if not _cf_wert_ok(cur, pk, f, daten[k]):
            beispiel = {'zahl': ' Erwartet wird eine Zahl.', 'datum': ' Erwartet wird ein Datum.', 'link': ' Ein Link beginnt mit https:// oder http://.',
                        'auswahl': ' Erlaubt sind nur die Auswahlwerte des Felds.', 'person': ' Erlaubt sind nur Mitglieder des Projekts.', 'ja': ' Erlaubt sind Ja oder Nein.'}
            return 'Ungültiger Wert für „%s“.%s' % (str(f.get('name'))[:60], beispiel.get(f.get('typ'), ' Höchstens 500 Zeichen.'))
    return None


def pruefen(cur, user, typ, oid, pk, daten, alt, hat_alt):
    """daten = neuer Stand (None = löschen), alt = bisheriger Stand (dict/Wert oder None), hat_alt = Eintrag existiert."""
    if not pk:
        return None
    p = Projekt(cur, pk, user)
    grund = _scrum(cur, user, typ, oid, p, daten, alt, hat_alt)
    if grund:
        return grund

    if typ == 'li_uebergaben':
        return _uebergabe(user, p, daten, alt, hat_alt)

    if typ in ('li_anf', 'li_tf'):
        import anforderungen
        return anforderungen.pruefen(user, p, typ, pk, daten, alt, hat_alt, lambda: anforderungen.anzahl_je_projekt(cur, typ, pk))

    if typ == 'st_anfNr':
        # Höchststand der vergebenen Nummern: schreibt nur der Server (bei jedem neuen Eintrag), der Browser liest ihn bloß
        return None if daten == alt else 'Die Nummern für Anforderungen und Testfälle vergibt der Server.'

    if typ == 'pmem':
        if hat_alt and daten != alt and not p.leitung:
            return 'Mitglieder und Rollen ändert die Projektleitung.'
        return None

    if typ == 'proj' and isinstance(daten, dict) and 'stundensatz' in daten and not _stundensatz_ok(daten['stundensatz']):
        return 'Der Stundensatz muss eine Zahl zwischen 0 und 10.000 € je Stunde sein.'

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

    if typ == 'st_cfBy':
        if daten != alt and not p.leitung:
            return 'Eigene Felder legt die Projektleitung an.'
        return _cf_definitionen(daten) if daten != alt else None

    if typ == 'st_cf':
        return _cf_werte(cur, pk, daten, alt)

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
