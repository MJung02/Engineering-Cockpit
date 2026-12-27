"""Automatisierungen: Regeln speichern (Rechte, Kennung, „von“), Ereignisse beim Speichern, Zeitregeln, Aktionen, keine Doppelten."""
import datetime as dt
import json
import uuid

import pytest

import automatik
import db
import webhooks
from conftest import kennen, neuer_nutzer

GESENDET = []


@pytest.fixture(autouse=True)
def ohne_netz(monkeypatch):
    GESENDET.clear()
    monkeypatch.setattr(webhooks, 'HINTERGRUND', False)
    monkeypatch.setattr(webhooks, '_host_ok', lambda host: True)
    monkeypatch.setattr(webhooks, '_senden', lambda url, roh, kopf: (GESENDET.append(json.loads(roh)), (True, 'HTTP 200'))[1])


def senden(c, *aenderungen):
    return c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)}).json()


def sicht(c):
    return {(o['typ'], o['id']): o['daten'] for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')}


def meldungen(c):
    return [d for (t, _), d in sicht(c).items() if t == 'msg' and isinstance(d, dict) and d.get('typ') == 'automatik']


def regel(trig, act, to=None, obj='alle', **x):
    r = dict({'id': 'r' + uuid.uuid4().hex[:8], 'text': 'Wenn %s, dann %s' % (trig, act), 'on': True, 'trig': trig, 'obj': obj, 'act': act}, **x)
    if to:
        r['to'] = to
    return r


@pytest.fixture
def team():
    pl, upl = neuer_nutzer('Paula Leitung')
    be, ube = neuer_nutzer('Bernd Bearbeiter')
    le, ule = neuer_nutzer('Lea Leser')
    kennen(upl, ube, ule)
    pk = 'PAU' + uuid.uuid4().hex[:6]
    r = senden(pl, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Automatik ' + pk, 'code': 'AU', 'pl': upl['kuerzel']}},
               {'typ': 'pmem', 'id': pk, 'daten': [[upl['kuerzel'], 'Owner'], [ube['kuerzel'], 'Bearbeiter'], [ule['kuerzel'], 'Leser']]})
    assert r['abgelehnt'] == 0, r
    return dict(pk=pk, pl=pl, upl=upl, be=be, ube=ube, le=le, ule=ule)


def regeln_setzen(c, pk, *rs):
    return senden(c, {'typ': 'st_rulesBy', 'id': pk, 'projekt': pk, 'daten': list(rs)})


def test_neue_aufgabe_meldet_der_projektleitung(team):
    pk = team['pk']
    r0 = regel('neu', 'mail', 'leitung')
    assert regeln_setzen(team['pl'], pk, r0)['abgelehnt'] == 0
    r = senden(team['be'], {'typ': 'task', 'id': 'T' + pk, 'projekt': pk, 'daten': {'title': 'Schaltschrank prüfen', 'owner': team['ube']['kuerzel']}})
    assert r['abgelehnt'] == 0, r
    m = meldungen(team['pl'])
    assert len(m) == 1 and 'Schaltschrank prüfen' in m[0]['titel'] and m[0]['ref'] == {'task': 'T' + pk}
    assert sicht(team['pl'])[('st_autoLauf', pk)][r0['id']]['n'] == 1
    assert not meldungen(team['be'])


def test_eigene_aktion_meldet_nicht_an_sich_selbst(team):
    pk = team['pk']
    regeln_setzen(team['pl'], pk, regel('neu', 'mail', 'leitung'))
    senden(team['pl'], {'typ': 'task', 'id': 'TS' + pk, 'projekt': pk, 'daten': {'title': 'selbst angelegt'}})
    assert not meldungen(team['pl'])


def test_leser_darf_keine_regeln_anlegen(team):
    r = regeln_setzen(team['le'], team['pk'], regel('neu', 'mail', 'ich'))
    assert r['abgelehnt'] == 1 and 'Automatisierungen' in r['gruende'][0]
    assert regeln_setzen(team['be'], team['pk'], regel('neu', 'mail', 'ich'))['abgelehnt'] == 0


def test_zaehler_schreibt_nur_der_server(team):
    r = senden(team['pl'], {'typ': 'st_autoLauf', 'id': team['pk'], 'projekt': team['pk'], 'daten': {'x': {'n': 99}}})
    assert r['abgelehnt'] == 1


def test_server_setzt_kennung_und_von(team):
    pk = team['pk']
    r = regeln_setzen(team['be'], pk, {'text': 'ohne Kennung', 'on': True, 'trig': 'neu', 'act': 'mail', 'to': 'ich', 'von': team['upl']['kuerzel']})
    gespeichert = sicht(team['pl'])[('st_rulesBy', pk)]
    assert gespeichert[0]['id'].startswith('r') and gespeichert[0]['von'] == team['ube']['kuerzel']   # kein Unterschieben fremder Namen
    assert any(z['typ'] == 'st_rulesBy' for z in r['zurueck'])
    # Projektleitung ändert die Regel (ausschalten): „von“ bleibt bei der Person, die sie angelegt hat
    regeln_setzen(team['pl'], pk, dict(gespeichert[0], on=False, von=team['upl']['kuerzel']))
    assert sicht(team['pl'])[('st_rulesBy', pk)][0]['von'] == team['ube']['kuerzel']


def test_nur_text_und_ausgeschaltet_laufen_nicht(team):
    pk = team['pk']
    regeln_setzen(team['pl'], pk, {'text': 'Wenn sich der Status ändert, dann Mail an mich.', 'on': True}, dict(regel('neu', 'mail', 'leitung'), on=False))
    senden(team['be'], {'typ': 'task', 'id': 'TX' + pk, 'projekt': pk, 'daten': {'title': 'x'}})
    assert not meldungen(team['pl'])


def test_erledigt_legt_folgeaufgabe_an(team):
    pk = team['pk']
    regeln_setzen(team['pl'], pk, regel('erledigt', 'folge'))
    tid = 'TF' + pk
    senden(team['be'], {'typ': 'task', 'id': tid, 'projekt': pk, 'daten': {'title': 'Angebot senden', 'owner': team['ube']['kuerzel']}})
    senden(team['be'], {'typ': 'st_done', 'id': tid, 'projekt': pk, 'daten': True})
    folge = [d for (t, _), d in sicht(team['be']).items() if t == 'task' and isinstance(d, dict) and d.get('vor') == tid]
    assert len(folge) == 1 and folge[0]['title'] == 'Nachfassen: Angebot senden' and folge[0]['owner'] == team['ube']['kuerzel']
    # Folgeaufgabe löst keine weitere Regel aus (keine Schleife), auch nicht beim erneuten Speichern ohne Wechsel
    senden(team['be'], {'typ': 'st_done', 'id': tid, 'projekt': pk, 'daten': True})
    assert len([d for (t, _), d in sicht(team['be']).items() if t == 'task' and isinstance(d, dict) and d.get('vor') == tid]) == 1


def test_status_wechsel_an_chat(team):
    pk = team['pk']
    with db.tx() as cur:
        cur.execute("INSERT INTO webhook (id, projekt, name, art, url, geheimnis, ereignisse, aktiv, erstellt_von) VALUES (?, ?, 'Kanal', 'slack', 'https://hooks.slack.com/services/T/B/X', 'g', 'aufgabe.neu', 1, ?)",
                    'wh' + pk, pk, team['upl']['id'])
    regeln_setzen(team['pl'], pk, regel('status', 'chat', obj='alle'))
    tid = 'TC' + pk
    senden(team['be'], {'typ': 'task', 'id': tid, 'projekt': pk, 'daten': {'title': 'Roboter teachen'}})
    GESENDET.clear()
    senden(team['be'], {'typ': 'st_bk', 'id': tid, 'projekt': pk, 'daten': 'Warten auf'})
    texte = [g['text'] for g in GESENDET]
    assert any('Roboter teachen' in t and 'Warten auf' in t and '⚙' in t for t in texte), texte


def test_zeitregel_ueberfaellig_einmal(team):
    pk = team['pk']
    r0 = regel('ueberfaellig', 'mail', 'bearbeiter')
    r1 = regel('ueberfaellig', 'fokus')
    regeln_setzen(team['pl'], pk, r0, r1)
    gestern = (dt.date.today() - dt.timedelta(days=1)).isoformat()
    senden(team['pl'], {'typ': 'task', 'id': 'TU' + pk, 'projekt': pk, 'daten': {'title': 'Doku abgeben', 'due': gestern, 'owner': team['ube']['kuerzel']}},
           {'typ': 'task', 'id': 'TZ' + pk, 'projekt': pk, 'daten': {'title': 'Zukunft', 'due': '2999-01-01', 'owner': team['ube']['kuerzel']}},
           {'typ': 'task', 'id': 'TD' + pk, 'projekt': pk, 'daten': {'title': 'Schon erledigt', 'due': gestern, 'owner': team['ube']['kuerzel']}},
           {'typ': 'st_done', 'id': 'TD' + pk, 'projekt': pk, 'daten': True})
    automatik.zeitregeln(erzwingen=True)
    m = meldungen(team['be'])
    assert len(m) == 1 and 'Doku abgeben' in m[0]['titel'] and 'überfällig' in m[0]['titel']
    assert sicht(team['be'])[('st_bk', 'TU' + pk)] == 'Fokus'
    automatik.zeitregeln(erzwingen=True)
    assert len(meldungen(team['be'])) == 1   # derselbe Fall nur einmal
    # neuer Termin, wieder überfällig -> neuer Fall
    vorgestern = (dt.date.today() - dt.timedelta(days=2)).isoformat()
    senden(team['pl'], {'typ': 'task', 'id': 'TU' + pk, 'projekt': pk, 'daten': {'title': 'Doku abgeben', 'due': vorgestern, 'owner': team['ube']['kuerzel']}})
    automatik.zeitregeln(erzwingen=True)
    assert len(meldungen(team['be'])) == 2


def test_zeitregel_liegt_und_meine(team):
    pk = team['pk']
    regeln_setzen(team['be'], pk, regel('liegt', 'mail', 'ich', obj='meine'))
    senden(team['pl'], {'typ': 'task', 'id': 'TL' + pk, 'projekt': pk, 'daten': {'title': 'Liegt rum', 'owner': team['ube']['kuerzel']}},
           {'typ': 'st_bk', 'id': 'TL' + pk, 'projekt': pk, 'daten': 'Warten auf'},
           {'typ': 'task', 'id': 'TN' + pk, 'projekt': pk, 'daten': {'title': 'Nicht meine', 'owner': team['upl']['kuerzel']}},
           {'typ': 'st_bk', 'id': 'TN' + pk, 'projekt': pk, 'daten': 'Warten auf'})
    automatik.zeitregeln(erzwingen=True)
    assert not meldungen(team['be'])   # erst seit heute im Bucket
    with db.tx() as cur:
        cur.execute("UPDATE objekte SET geaendert = geaendert - INTERVAL '6 days' WHERE typ = 'st_bk' AND id IN (?, ?)", 'TL' + pk, 'TN' + pk)
    automatik.zeitregeln(erzwingen=True)
    m = meldungen(team['be'])
    assert len(m) == 1 and 'Liegt rum' in m[0]['titel']


def test_fremde_sehen_nichts(team):
    x, _ = neuer_nutzer('Xaver Fremd')
    regeln_setzen(team['pl'], team['pk'], regel('neu', 'mail', 'leitung'))
    assert ('st_rulesBy', team['pk']) not in sicht(x)
    assert regeln_setzen(x, team['pk'], regel('neu', 'mail', 'ich'))['abgelehnt'] == 1
