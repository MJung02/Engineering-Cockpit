"""Optionale Standard-Oberfläche einer Firma (GET/PUT/DELETE /api/v1/firma/oberflaeche).
Nur Firmen-Admins setzen und löschen, Mitglieder derselben Firma lesen, andere nie. Es ist nur ein Startwert (keine Sperre):
der Server speichert ausschließlich die vier Startantworten, nichts davon verändert bestehende Einstellungen von Personen."""
import os
import re
import uuid

import pytest

import db
import firmen
from conftest import neuer_nutzer

URL = '/api/v1/firma/oberflaeche'
GUT = {'zweck': 'team', 'erfahrung': 'etwas', 'arbeitsweise': 'kanban', 'zeit': 'regel'}


def firma_mit_admin(name='Vorgabe'):
    c, u = neuer_nutzer(name + ' Admin')
    f = firmen.anlegen(name + ' ' + uuid.uuid4().hex[:6])
    firmen.zuordnen(u['id'], f['id'], 'admin')
    return f, c, u


def mitglied(f, rolle='mitglied'):
    c, u = neuer_nutzer('Kollege')
    firmen.zuordnen(u['id'], f['id'], rolle)
    return c, u


def test_ohne_vorgabe_ist_alles_leer():
    f, ca, _ = firma_mit_admin()
    cm, _ = mitglied(f)
    assert cm.get(URL).json() == {'vorhanden': False}
    assert ca.get(URL).json() == {'vorhanden': False}


def test_admin_setzt_mitglied_liest():
    f, ca, ua = firma_mit_admin()
    cm, _ = mitglied(f)
    r = ca.put(URL, json=GUT)
    assert r.status_code == 200, r.text
    assert r.json()['daten'] == GUT and r.json()['geaendert_von'] == ua['name']
    g = cm.get(URL).json()
    assert g['vorhanden'] and g['daten'] == GUT and g['geaendert_am']
    assert 'geaendert_von' not in g  # den Namen sehen nur Firmen-Admins
    assert ca.get(URL).json()['geaendert_von'] == ua['name']


def test_admin_ueberschreibt_und_loescht():
    f, ca, _ = firma_mit_admin()
    cm, _ = mitglied(f)
    assert ca.put(URL, json=GUT).status_code == 200
    neu = dict(GUT, arbeitsweise='scrum', zeit='viel')
    assert ca.put(URL, json=neu).json()['daten'] == neu
    assert cm.get(URL).json()['daten'] == neu
    r = ca.delete(URL)
    assert r.status_code == 200 and r.json()['entfernt'] is True
    assert cm.get(URL).json() == {'vorhanden': False}
    assert ca.delete(URL).json()['entfernt'] is False  # zweites Löschen ist harmlos


def test_mitglied_darf_nicht_setzen_oder_loeschen():
    f, ca, _ = firma_mit_admin()
    cm, _ = mitglied(f)
    assert ca.put(URL, json=GUT).status_code == 200
    assert cm.put(URL, json=dict(GUT, zeit='viel')).status_code == 403
    assert cm.delete(URL).status_code == 403
    assert cm.get(URL).json()['daten'] == GUT  # unverändert


def test_privatkonto_hat_nie_eine_vorgabe():
    cp, _ = neuer_nutzer('Privat')
    assert cp.get(URL).status_code == 403
    assert cp.put(URL, json=GUT).status_code == 403
    assert cp.delete(URL).status_code == 403


def test_gast_in_der_firma_bekommt_nie_eine_vorgabe():
    """Gäste (Konto-Rolle gast) sind Externe: auch wenn sie einer Firma zugeordnet sind, gilt die Vorgabe für sie nicht (leere Antwort, kein Fehler)."""
    f, ca, _ = firma_mit_admin()
    assert ca.put(URL, json=GUT).status_code == 200
    cg, ug = mitglied(f)
    assert cg.get(URL).json()['vorhanden'] is True  # als Mitarbeiter sieht die Person die Vorgabe
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET rolle = 'gast' WHERE id = ?", ug['id'])
    assert cg.get(URL).status_code == 200
    assert cg.get(URL).json() == {'vorhanden': False}
    assert cg.put(URL, json=GUT).status_code == 403  # setzen und löschen bleiben Firmen-Admins vorbehalten
    assert cg.delete(URL).status_code == 403


def test_gast_ohne_firma_hat_keine_vorgabe():
    """Ein reiner Projekt-Gast ohne Firma ist wie ein Privatkonto: 403, nie eine Vorgabe."""
    cg, ug = neuer_nutzer('Extern')
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET rolle = 'gast' WHERE id = ?", ug['id'])
    assert cg.get(URL).status_code == 403


def test_nicht_angemeldet():
    from fastapi.testclient import TestClient
    import main
    c = TestClient(main.app)
    assert c.get(URL).status_code in (401, 403)
    assert c.put(URL, json=GUT).status_code in (401, 403)


def test_firmengrenzen():
    fa, ca, _ = firma_mit_admin('Alpha')
    fb, cb, _ = firma_mit_admin('Beta')
    cma, _ = mitglied(fa)
    cmb, _ = mitglied(fb)
    assert ca.put(URL, json=GUT).status_code == 200
    # Firma B sieht nichts von A, der Admin von B setzt nur seine eigene Vorgabe
    assert cb.get(URL).json() == {'vorhanden': False}
    assert cmb.get(URL).json() == {'vorhanden': False}
    beta = dict(GUT, zweck='handwerk', arbeitsweise='liste')
    assert cb.put(URL, json=beta).status_code == 200
    assert ca.get(URL).json()['daten'] == GUT and cma.get(URL).json()['daten'] == GUT
    assert cmb.get(URL).json()['daten'] == beta
    # Löschen in B lässt A unberührt
    assert cb.delete(URL).status_code == 200
    assert cma.get(URL).json()['daten'] == GUT
    assert cmb.get(URL).json() == {'vorhanden': False}


def test_wer_die_firma_verlaesst_sieht_die_vorgabe_nicht_mehr():
    f, ca, _ = firma_mit_admin()
    cm, um = mitglied(f)
    assert ca.put(URL, json=GUT).status_code == 200
    assert cm.get(URL).status_code == 200
    firmen.zuordnen(um['id'], None)
    assert cm.get(URL).status_code == 403


def test_gesperrte_firma_liefert_nichts():
    f, ca, _ = firma_mit_admin()
    cm, _ = mitglied(f)
    assert ca.put(URL, json=GUT).status_code == 200
    firmen.aendern(f['id'], aktiv=False)
    assert cm.get(URL).status_code == 403


@pytest.mark.parametrize('body', [
    {},                                                   # unvollständig
    {k: v for k, v in GUT.items() if k != 'zeit'},        # eine Antwort fehlt
    dict(GUT, extra='x'),                                 # unbekannter Schlüssel
    dict(GUT, zweck='gott'),                              # unbekannter Wert
    dict(GUT, arbeitsweise=''),
    dict(GUT, zeit=None),
    dict(GUT, erfahrung=['neu']),                         # falscher Typ
    dict(GUT, zweck={'a': 1}),
    dict(GUT, zeit='x' * 100000),                         # Größe
])
def test_validierung_lehnt_ab(body):
    f, ca, _ = firma_mit_admin()
    r = ca.put(URL, json=body)
    assert r.status_code == 400, r.text
    assert ca.get(URL).json() == {'vorhanden': False}  # nichts gespeichert


def test_liste_im_body_wird_abgelehnt():
    f, ca, _ = firma_mit_admin()
    assert ca.put(URL, json=[GUT]).status_code in (400, 422)


def test_kaputter_eintrag_gilt_als_keine_vorgabe():
    f, ca, ua = firma_mit_admin()
    cm, _ = mitglied(f)
    with db.tx() as cur:
        cur.execute('INSERT INTO firma_oberflaeche (firma_id, daten, geaendert_von) VALUES (?, ?, ?)', f['id'], '{"zweck": "unbekannt"}', ua['id'])
    assert cm.get(URL).json() == {'vorhanden': False}


def test_migration_ist_idempotent():
    for _ in range(2):
        db.ensure_database()
        firmen.migrieren()


def test_werte_passen_zu_den_startfragen_der_oberflaeche():
    """Die erlaubten Werte des Servers müssen genau die Antwortschlüssel der Startfragen sein (04_startfragen.js)."""
    pfad = os.path.join(os.path.dirname(__file__), '..', '..', 'entwurf', 'src', 'skript', '04_startfragen.js')
    if not os.path.exists(pfad):
        pytest.skip('Quelle der Oberfläche nicht im Repo')
    js = open(pfad, encoding='utf-8').read()
    for name, feld in (('EC_SF_ZWECK', 'zweck'), ('EC_SF_ERF', 'erfahrung'), ('EC_SF_ARB', 'arbeitsweise'), ('EC_SF_ZEIT', 'zeit')):
        m = re.search(r'const ' + name + r' = (\[.*?\]);\n', js, re.S)
        assert m, name
        schluessel = tuple(re.findall(r"\['([a-z]+)', '", m.group(1)))
        assert schluessel == firmen.OBERFLAECHE_WERTE[feld], (name, schluessel)
