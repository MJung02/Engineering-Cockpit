"""Stundensatz je Projekt (Feld `stundensatz` am Projekt): optional, Zahl > 0 und höchstens 10.000.
Ändern dürfen ihn wie den Projektplan Projektleitung und Bearbeiter, Leser nicht."""
import uuid

from conftest import kennen, neuer_nutzer


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def projekt(mitglieder=()):
    """Projekt eines neuen Nutzers; mitglieder: [(Benutzer, Rolle)]. -> (Client, Ersteller, Schlüssel)"""
    pk = 'SR' + uuid.uuid4().hex[:8]
    c, u = neuer_nutzer('Leitung ' + pk)
    liste = [[u['kuerzel'], 'Owner']] + [[m['kuerzel'], r] for m, r in mitglieder]
    kennen(u, *[m for m, _ in mitglieder])
    r = sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk, 'pl': u['kuerzel']}}, {'typ': 'pmem', 'id': pk, 'daten': liste})
    assert r['abgelehnt'] == 0
    return c, u, pk


def setzen(c, pk, **felder):
    return sync(c, {'typ': 'proj', 'id': pk, 'daten': dict({'name': 'Projekt ' + pk}, **felder)})


def test_gueltiger_satz_wird_gespeichert():
    c, u, pk = projekt()
    for wert in (85, 85.5, 0.01, 10000):
        r = setzen(c, pk, pl=u['kuerzel'], stundensatz=wert)
        assert r['abgelehnt'] == 0, (wert, r)


def test_ohne_satz_bleibt_alles_wie_vorher():
    c, u, pk = projekt()
    assert setzen(c, pk, pl=u['kuerzel'])['abgelehnt'] == 0


def test_ungueltiger_satz_wird_abgelehnt():
    c, u, pk = projekt()
    for wert in (0, -5, 10000.01, 'viel', '85', None, True, [85], {'a': 1}):
        r = setzen(c, pk, pl=u['kuerzel'], stundensatz=wert)
        assert r['abgelehnt'] == 1, (wert, r)


def test_neues_projekt_mit_ungueltigem_satz_wird_abgelehnt():
    c, u = neuer_nutzer('Neu ' + uuid.uuid4().hex[:6])
    r = sync(c, {'typ': 'proj', 'id': 'SN' + uuid.uuid4().hex[:8], 'daten': {'name': 'X', 'pl': u['kuerzel'], 'stundensatz': -1}})
    assert r['abgelehnt'] == 1


def test_bearbeiter_darf_aendern_leser_nicht():
    cb, bearb = neuer_nutzer('Bearb ' + uuid.uuid4().hex[:6])
    cl, leser = neuer_nutzer('Leser ' + uuid.uuid4().hex[:6])
    c, u, pk = projekt([(bearb, 'Bearbeiter'), (leser, 'Leser')])
    assert setzen(c, pk, pl=u['kuerzel'], stundensatz=90)['abgelehnt'] == 0
    assert setzen(cb, pk, pl=u['kuerzel'], stundensatz=95)['abgelehnt'] == 0
    r = setzen(cl, pk, pl=u['kuerzel'], stundensatz=1)
    assert r['abgelehnt'] == 1
    # Stand bleibt beim zuletzt gültigen Wert
    assert setzen(c, pk, pl=u['kuerzel'], stundensatz=95)['abgelehnt'] == 0


def test_satz_entfernen_ist_erlaubt():
    c, u, pk = projekt()
    assert setzen(c, pk, pl=u['kuerzel'], stundensatz=80)['abgelehnt'] == 0
    assert setzen(c, pk, pl=u['kuerzel'])['abgelehnt'] == 0
