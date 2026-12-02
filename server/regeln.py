"""Geschäftsregeln, die der Server selbst durchsetzt (die Oberfläche zeigt sie nur an).

Bisher galten sie nur im Browser; über die API ließen sie sich umgehen. Hier prüft der Server jede Änderung an Projektdaten:

  Termin-Toleranz   Projektaufgaben: später als die Toleranz des Projekts (Standard 3 Tage) oder hinter den Meilenstein
                    nur durch die Projektleitung oder mit genehmigtem Antrag. Früher geht immer.
  Leitung           Toleranz einstellen, Verschiebungsanträge entscheiden, Gate-Entscheidungen: nur Projektleitung/Owner.
  Mitglieder        Mitgliederliste und Rollen ändert nur die Projektleitung.
  Projektplan       Phasen, Meilensteine, Termine (Objekt „proj“): Owner und Bearbeiter; Projektleitung wechseln
                    oder Projekt löschen nur die Projektleitung.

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


def _tag(v):
    try:
        return dt.date.fromisoformat(str(v)[:10])
    except (TypeError, ValueError):
        return None


def pruefen(cur, user, typ, oid, pk, daten, alt, hat_alt):
    """daten = neuer Stand (None = löschen), alt = bisheriger Stand (dict/Wert oder None), hat_alt = Eintrag existiert."""
    if not pk:
        return None
    p = Projekt(cur, pk, user)

    if typ == 'pmem':
        if hat_alt and daten != alt and not p.leitung:
            return 'Mitglieder und Rollen ändert die Projektleitung.'
        return None

    if typ == 'proj' and hat_alt:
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
