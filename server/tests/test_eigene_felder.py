"""Eigene Felder je Projekt (REQ-KERN-004): Definitionen (st_cfBy) legt nur die Projektleitung an, Werte (st_cf) an Aufgaben
setzt jedes Mitglied, das die Aufgabe bearbeiten darf. Der Server prüft Aufbau, Art und Wert. Privat und Firma getrennt."""
import uuid

import pytest

import firmen
from conftest import kennen, neuer_nutzer


def senden(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def sicht(c):
    return {(o['typ'], o['id']): o['daten'] for o in c.get('/api/v1/sync?seit=0').json()['objekte'] if not o.get('geloescht')}


FELDER = [{'id': 'fsp', 'name': 'Schaltplan-Nr.', 'typ': 'text', 'liste': True},
          {'id': 'fnm', 'name': 'Drehmoment', 'typ': 'zahl', 'einheit': 'Nm'},
          {'id': 'fdt', 'name': 'Liefertermin', 'typ': 'datum'},
          {'id': 'fgw', 'name': 'Gewerk', 'typ': 'auswahl', 'opts': ['Mechanik', 'Elektrik']},
          {'id': 'fpr', 'name': 'Prüfer', 'typ': 'person'},
          {'id': 'fsi', 'name': 'Sicherheitsrelevant', 'typ': 'ja'},
          {'id': 'fln', 'name': 'Zeichnung', 'typ': 'link'}]


def projekt(firma=None):
    pl, upl = neuer_nutzer('Paula Leitung')
    be, ube = neuer_nutzer('Bernd Bearbeiter')
    if firma:
        firmen.zuordnen(upl['id'], firma['id'], 'admin')
        firmen.zuordnen(ube['id'], firma['id'], 'mitglied')
    kennen(upl, ube)
    pk = 'CF' + uuid.uuid4().hex[:6]
    r = senden(pl, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Felder ' + pk, 'code': 'CF', 'pl': upl['kuerzel']}},
               {'typ': 'pmem', 'id': pk, 'daten': [[upl['kuerzel'], 'Owner'], [ube['kuerzel'], 'Bearbeiter']]},
               {'typ': 'task', 'id': 'T' + pk, 'projekt': pk, 'daten': {'title': 'Schutztür verdrahten', 'owner': ube['kuerzel'], 'proj': 'Felder ' + pk}})
    assert r['abgelehnt'] == 0, r
    return dict(pk=pk, pl=pl, upl=upl, be=be, ube=ube, tid='T' + pk)


def felder(c, pk, liste):
    return senden(c, {'typ': 'st_cfBy', 'id': pk, 'projekt': pk, 'daten': liste})


def werte(c, p, daten):
    return senden(c, {'typ': 'st_cf', 'id': p['tid'], 'projekt': p['pk'], 'daten': daten})


@pytest.fixture(params=['privat', 'firma'])
def p(request):
    if request.param == 'firma':
        f = firmen.anlegen('Felder GmbH ' + uuid.uuid4().hex[:6])
        return projekt(f)
    return projekt()


def test_projektleitung_legt_felder_an_bearbeiter_nicht(p):
    assert felder(p['pl'], p['pk'], FELDER)['abgelehnt'] == 0
    assert sicht(p['be'])[('st_cfBy', p['pk'])] == FELDER
    r = felder(p['be'], p['pk'], FELDER + [{'id': 'fx', 'name': 'Heimlich', 'typ': 'text'}])
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    assert sicht(p['pl'])[('st_cfBy', p['pk'])] == FELDER


def test_bearbeiter_setzt_gueltige_werte(p):
    felder(p['pl'], p['pk'], FELDER)
    d = {'fsp': 'E-104', 'fnm': 12.5, 'fdt': '2027-01-15', 'fgw': 'Elektrik', 'fpr': p['upl']['kuerzel'], 'fsi': True, 'fln': 'https://pdm.example/zeichnung/4711'}
    r = werte(p['be'], p, d)
    assert r['abgelehnt'] == 0, r
    assert sicht(p['pl'])[('st_cf', p['tid'])] == d


@pytest.mark.parametrize('feld,wert,text', [
    ('fnm', 'zwölf', 'Zahl'), ('fnm', True, 'Zahl'), ('fdt', '2027-13-40', 'Datum'), ('fgw', 'Hydraulik', 'Auswahlwerte'),
    ('fpr', 'Fremde Person', 'Mitglieder'), ('fsi', 'ja', 'Ja oder Nein'), ('fln', 'javascript:alert(1)', 'https://'), ('fsp', 'x' * 501, '500'),
    ('fweg', 'egal', 'gibt es'),
])
def test_ungueltige_werte_lehnt_der_server_ab(p, feld, wert, text):
    felder(p['pl'], p['pk'], FELDER)
    r = werte(p['be'], p, {feld: wert})
    assert r['abgelehnt'] == 1 and text in r['gruende'][0], r


def test_alte_werte_geloeschter_felder_stoeren_nicht(p):
    felder(p['pl'], p['pk'], FELDER)
    assert werte(p['be'], p, {'fsp': 'E-1', 'fgw': 'Mechanik'})['abgelehnt'] == 0
    felder(p['pl'], p['pk'], [f for f in FELDER if f['id'] != 'fgw'])
    # Wert des gelöschten Felds bleibt unverändert mitgeschickt, nur der geänderte wird geprüft
    assert werte(p['be'], p, {'fsp': 'E-2', 'fgw': 'Mechanik'})['abgelehnt'] == 0
    assert werte(p['be'], p, {'fsp': 'E-2', 'fgw': 'Elektrik'})['abgelehnt'] == 1


@pytest.mark.parametrize('liste,text', [
    ([{'id': 'a', 'name': '', 'typ': 'text'}], 'Namen'),
    ([{'id': 'a', 'name': 'X', 'typ': 'formel'}], 'Unbekannte Art'),
    ([{'id': 'a', 'name': 'X', 'typ': 'text'}, {'id': 'a', 'name': 'Y', 'typ': 'text'}], 'Kennung'),
    ([{'id': 'a b', 'name': 'X', 'typ': 'text'}], 'Kennung'),
    ([{'id': 'a', 'name': 'X', 'typ': 'auswahl', 'opts': ['ok', 7]}], 'Auswahlwerte'),
    ([{'id': 'a', 'name': 'X', 'typ': 'text', 'skript': '<b>'}], 'ungültig'),
    ([{'id': 'f%d' % i, 'name': 'F%d' % i, 'typ': 'text'} for i in range(31)], 'Höchstens 30'),
])
def test_ungueltige_definitionen(p, liste, text):
    r = felder(p['pl'], p['pk'], liste)
    assert r['abgelehnt'] == 1 and text in r['gruende'][0], r


def test_firmen_admin_ohne_leitung_darf_keine_felder_anlegen():
    f = firmen.anlegen('Felder AG ' + uuid.uuid4().hex[:6])
    q = projekt(f)
    ad, uad = neuer_nutzer('Anna Admin')
    firmen.zuordnen(uad['id'], f['id'], 'admin')
    kennen(uad, q['upl'])
    r = senden(q['pl'], {'typ': 'pmem', 'id': q['pk'], 'daten': [[q['upl']['kuerzel'], 'Owner'], [q['ube']['kuerzel'], 'Bearbeiter'], [uad['kuerzel'], 'Bearbeiter']]})
    assert r['abgelehnt'] == 0, r
    r = felder(ad, q['pk'], FELDER)
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]


# ---------- Kapazitätsabgleich: feste Termine (st_dueFix) setzt nur die Projektleitung ----------

def test_feste_termine_nur_projektleitung(p):
    r = senden(p['be'], {'typ': 'st_dueFix', 'id': p['tid'], 'projekt': p['pk'], 'daten': True})
    assert r['abgelehnt'] == 1 and 'Projektleitung' in r['gruende'][0]
    assert senden(p['pl'], {'typ': 'st_dueFix', 'id': p['tid'], 'projekt': p['pk'], 'daten': True})['abgelehnt'] == 0
    assert sicht(p['be'])[('st_dueFix', p['tid'])] is True
