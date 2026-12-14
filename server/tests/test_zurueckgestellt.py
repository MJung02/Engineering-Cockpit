"""Zurückgestellte Aufgaben (Feld „zs“): keine Überfällig-Mails, in der Aufgabenliste aber sichtbar und gekennzeichnet."""
import datetime as dt

import auth
import benachrichtigung
import schnittstelle
from conftest import neuer_nutzer


def _anlegen(c, u, kennung):
    c.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'task', 'id': 'ZS1' + kennung, 'an': u['id'], 'daten': {'title': 'Normal überfällig', 'due': '2026-11-28', 'owner': u['kuerzel']}},
        {'typ': 'task', 'id': 'ZS2' + kennung, 'an': u['id'], 'daten': {'title': 'Wartet auf Lieferant', 'due': '2026-11-28', 'owner': u['kuerzel'],
                                                                         'zs': {'art': 'wartet', 'text': 'Angebot', 'bis': '2027-01-10', 'seit': '2026-12-01', 'von': u['kuerzel']}}},
        {'typ': 'task', 'id': 'ZS3' + kennung, 'an': u['id'], 'daten': {'title': 'Später mal', 'due': '2026-12-02', 'owner': u['kuerzel'],
                                                                         'zs': {'art': 'spaeter', 'seit': '2026-12-01', 'von': u['kuerzel']}}}]})


def test_tagesuebersicht_ohne_zurueckgestellte():
    c, u = neuer_nutzer('Zora Zurück')
    _anlegen(c, u, 'a')
    betreff, text = benachrichtigung.tagesuebersicht_fuer(auth.find_user(uid=u['id']), dt.date(2026, 12, 2))
    assert betreff == '1 überfällig, 0 heute'
    assert 'Normal überfällig' in text
    assert 'Wartet auf Lieferant' not in text and 'Später mal' not in text


def test_nur_zurueckgestellte_gibt_keine_mail():
    c, u = neuer_nutzer('Nora Nichts')
    c.post('/api/v1/sync', json={'aenderungen': [
        {'typ': 'task', 'id': 'ZS9' + u['id'][:6], 'an': u['id'], 'daten': {'title': 'Pausiert', 'due': '2026-11-28', 'owner': u['kuerzel'], 'zs': {'art': 'spaeter'}}}]})
    assert benachrichtigung.tagesuebersicht_fuer(auth.find_user(uid=u['id']), dt.date(2026, 12, 2)) is None


def test_aufgabenliste_zeigt_markierung_und_filtert_auf_wunsch():
    c, u = neuer_nutzer('Lars Liste')
    _anlegen(c, u, 'b')
    user = auth.find_user(uid=u['id'])
    alle = {a['titel']: a for a in schnittstelle.aufgaben(user, nur_meine=True)}
    assert alle['Wartet auf Lieferant']['zurueckgestellt'] is True
    assert alle['Wartet auf Lieferant']['wiedervorlage'] == '2027-01-10'
    assert alle['Später mal']['zurueckgestellt'] is True and alle['Später mal']['wiedervorlage'] is None
    assert alle['Normal überfällig']['zurueckgestellt'] is False
    ohne = [a['titel'] for a in schnittstelle.aufgaben(user, nur_meine=True, mit_zurueckgestellt=False)]
    assert ohne == ['Normal überfällig']
