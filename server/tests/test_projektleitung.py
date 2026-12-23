"""Projektleitung (Rolle Owner): Ein Projekt hat nie keine, und sie hat immer alle Rechte.
Ersteller wird Projektleitung, mitgliederlose Projekte übernimmt nur der Ersteller, die letzte Projektleitung bleibt geschützt,
fällt sie unfreiwillig weg (Konto gelöscht/gesperrt, Firma verlassen), folgt automatisch jemand anderes.
Privat: jedes aktive Mitglied (Bearbeiter vor Mitwirkender vor Leser, Gast nie; bei Gleichstand der Dienstälteste).
Firma: nur aktive Mitglieder derselben Firma, sonst der dienstälteste Firmen-Admin; Firmen-Admins dürfen die Leitung jederzeit neu festlegen."""
import json
import uuid

import pytest
from fastapi.testclient import TestClient

import auth
import db
import firmen
import main
import store
from conftest import ADMIN, kennen, neuer_nutzer

MELDUNG = 'Ein Projekt braucht immer eine Projektleitung. Übergib die Rolle zuerst an jemand anderen.'


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    return r.json()


def neues_projekt(mitglieder=(), firma_von=None):
    """Projekt, das ein neuer Nutzer anlegt; mitglieder: [(Benutzer, Rolle)] werden über die Mitgliederliste aufgenommen.
    -> (Client, Ersteller, Projektschlüssel)"""
    pk = 'PL' + uuid.uuid4().hex[:8]
    c, u = neuer_nutzer('Leitung ' + pk)
    if firma_von:
        firmen.zuordnen(u['id'], firma_von, 'admin')
    liste = [[u['kuerzel'], 'Owner']] + [[m['kuerzel'], r] for m, r in mitglieder]
    kennen(u, *[m for m, _ in mitglieder])
    r = sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk, 'pl': u['kuerzel']}}, {'typ': 'pmem', 'id': pk, 'daten': liste})
    assert r['abgelehnt'] == 0
    return c, u, pk


def rollen(pk):
    with db.tx() as cur:
        return {r[0]: r[1] for r in cur.execute('SELECT benutzer_id, rolle FROM projekt_mitglied WHERE projekt = ?', pk).fetchall()}


def pmem(pk):
    with db.tx() as cur:
        return store._json_objekt(cur, 'pmem', pk)


def seit_setzen(pk, uid, tage):
    with db.tx() as cur:
        cur.execute("UPDATE projekt_mitglied SET seit = jetzt_utc() - (? * INTERVAL '1 day') WHERE projekt = ? AND benutzer_id = ?", tage, pk, uid)


def nachrichten(uid):
    with db.tx() as cur:
        return [json.loads(r[0]) for r in cur.execute("SELECT daten FROM objekte WHERE typ = 'msg' AND empfaenger = ? AND geloescht = 0", uid).fetchall()]


def konto_loeschen(c, u):
    r = c.post('/api/v1/ich/loeschen', json={'bestaetigung': u['email']})
    assert r.status_code == 200, r.text


def firma_mit_admin(name='Firma'):
    """Firma mit einem Firmen-Admin (Client, Benutzer)."""
    c, u = neuer_nutzer(name + ' Admin')
    f = firmen.anlegen(name + ' ' + uuid.uuid4().hex[:6])
    firmen.zuordnen(u['id'], f['id'], 'admin')
    return f, c, u


def firmen_mitglied(f, rolle='mitglied', name='Kollege'):
    c, u = neuer_nutzer(name)
    firmen.zuordnen(u['id'], f['id'], rolle)
    return c, u


# ---------- Neues Projekt, mitgliederlose Projekte ----------

def test_ersteller_wird_projektleitung():
    c, u, pk = neues_projekt()
    assert rollen(pk) == {u['id']: 'Owner'}
    # auch ohne Mitgliederliste: wer das Projekt anlegt, ist Projektleitung
    pk2 = 'PL' + uuid.uuid4().hex[:8]
    c2, u2 = neuer_nutzer()
    sync(c2, {'typ': 'proj', 'id': pk2, 'daten': {'name': 'Allein'}})
    assert rollen(pk2) == {u2['id']: 'Owner'}


def test_mitgliederloses_projekt_uebernimmt_nur_der_ersteller_beim_einladen():
    c, u, pk = neues_projekt()
    with db.tx() as cur:
        cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ?', pk)
    fremd, _ = neuer_nutzer()
    r = fremd.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser'})
    assert r.status_code == 403, r.text
    assert rollen(pk) == {}
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser'})
    assert r.status_code == 200, r.text
    assert rollen(pk) == {u['id']: 'Owner'}


def test_noch_nicht_synchronisiertes_projekt_einladender_wird_projektleitung():
    # Der Schlüssel entsteht zufällig in der App und ist nur Mitgliedern bekannt: Projekt gibt es auf dem Server noch nicht
    c, u = neuer_nutzer()
    pk = 'u' + uuid.uuid4().hex[:12]
    r = c.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Bearbeiter'})
    assert r.status_code == 200, r.text
    assert rollen(pk) == {u['id']: 'Owner'}


def test_mitgliederloses_projekt_schreiben_nur_ersteller():
    c, u, pk = neues_projekt()
    with db.tx() as cur:
        cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ?', pk)
    fremd, fu = neuer_nutzer()
    r = sync(fremd, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Übernommen'}})
    assert r['abgelehnt'] == 1 and rollen(pk) == {}
    r = sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Wieder meins', 'pl': u['kuerzel']}})
    assert r['abgelehnt'] == 0 and rollen(pk) == {u['id']: 'Owner'}


# ---------- Letzte Projektleitung schützen ----------

def test_letzte_projektleitung_nicht_herabstufen_oder_entfernen():
    b_c, b = neuer_nutzer('Bea')
    c, u, pk = neues_projekt([(b, 'Bearbeiter')])
    vorher = pmem(pk)
    for liste in ([[u['kuerzel'], 'Bearbeiter'], [b['kuerzel'], 'Bearbeiter']],   # herabstufen
                  [[b['kuerzel'], 'Bearbeiter']],                                   # entfernen
                  [[u['kuerzel'], 'Gast'], [b['kuerzel'], 'Leser']]):
        r = sync(c, {'typ': 'pmem', 'id': pk, 'daten': liste})
        assert r['abgelehnt'] == 1 and r['gruende'] == [MELDUNG], r
        assert r['zurueck'][0]['daten'] == vorher
    assert rollen(pk) == {u['id']: 'Owner', b['id']: 'Bearbeiter'} and pmem(pk) == vorher


def test_mit_zweiter_projektleitung_darf_die_erste_abgeben():
    b_c, b = neuer_nutzer('Bea')
    c, u, pk = neues_projekt([(b, 'Bearbeiter')])
    # zuerst B zur Projektleitung machen (zwei Projektleitungen), dann A herabstufen
    assert sync(c, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Owner'], [b['kuerzel'], 'Owner']]})['abgelehnt'] == 0
    assert sync(c, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Bearbeiter'], [b['kuerzel'], 'Owner']]})['abgelehnt'] == 0
    assert rollen(pk) == {u['id']: 'Bearbeiter', b['id']: 'Owner'}
    # jetzt ist B die letzte: B darf sich nicht selbst entfernen
    r = sync(b_c, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Bearbeiter']]})
    assert r['abgelehnt'] == 1 and r['gruende'] == [MELDUNG]


def test_gesperrte_projektleitung_zaehlt_nicht_als_leitung():
    b_c, b = neuer_nutzer('Bea')
    c, u, pk = neues_projekt([(b, 'Bearbeiter')])
    with db.tx() as cur:
        cur.execute('UPDATE projekt_mitglied SET rolle = ? WHERE projekt = ? AND benutzer_id = ?', 'Owner', pk, b['id'])
        cur.execute('UPDATE benutzer SET aktiv = 0 WHERE id = ?', b['id'])
    r = sync(c, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Leser'], [b['kuerzel'], 'Owner']]})
    assert r['abgelehnt'] == 1 and r['gruende'] == [MELDUNG]


# ---------- Automatische Nachfolge (privat) ----------

def test_nachfolge_bei_kontoloeschung_bearbeiter_vor_leser():
    l_c, leser = neuer_nutzer('Lena Leser')
    g_c, gast = neuer_nutzer('Gerd Gast')
    b_c, bearb = neuer_nutzer('Bea Bearbeiter')
    c, u, pk = neues_projekt([(leser, 'Leser'), (gast, 'Gast'), (bearb, 'Bearbeiter')])
    konto_loeschen(c, u)
    r = rollen(pk)
    assert r[bearb['id']] == 'Owner' and r[leser['id']] == 'Leser' and r[gast['id']] == 'Gast' and u['id'] not in r
    liste = {m[0]: m[1] for m in pmem(pk)}
    assert liste == {bearb['kuerzel']: 'Owner', leser['kuerzel']: 'Leser', gast['kuerzel']: 'Gast'}  # Gelöschte steht nicht mehr drin
    with db.tx() as cur:
        assert cur.execute("SELECT COUNT(*) FROM verlauf WHERE typ = 'projektleitung' AND id = ?", pk).fetchone()[0] == 1
        pl = store._json_objekt(cur, 'proj', pk)['pl']
    assert pl == bearb['kuerzel']
    texte = [n['text'] for n in nachrichten(bearb['id'])]
    assert any(t == 'Du bist jetzt Projektleitung von Projekt ' + pk + ', weil die bisherige Projektleitung nicht mehr dabei ist.' for t in texte), texte
    assert nachrichten(leser['id']) == []


def test_nachfolge_bei_gleicher_rolle_gewinnt_wer_laenger_dabei_ist():
    j_c, juenger = neuer_nutzer('Jan Jung')
    a_c, aelter = neuer_nutzer('Alma Alt')
    c, u, pk = neues_projekt([(juenger, 'Bearbeiter'), (aelter, 'Bearbeiter')])
    seit_setzen(pk, aelter['id'], 30); seit_setzen(pk, juenger['id'], 2)
    konto_loeschen(c, u)
    assert rollen(pk)[aelter['id']] == 'Owner' and rollen(pk)[juenger['id']] == 'Bearbeiter'


def test_nachfolge_mitwirkender_vor_leser_auch_wenn_leser_aelter():
    l_c, leser = neuer_nutzer('Lena Leser')
    m_c, mitw = neuer_nutzer('Mika Mitwirkend')
    c, u, pk = neues_projekt([(leser, 'Leser'), (mitw, 'Mitwirkender')])
    seit_setzen(pk, leser['id'], 90)
    konto_loeschen(c, u)
    assert rollen(pk)[mitw['id']] == 'Owner'


def test_nachfolge_nie_ein_gast():
    g_c, gast = neuer_nutzer('Gerd Gast')
    c, u, pk = neues_projekt([(gast, 'Gast')])
    konto_loeschen(c, u)
    assert rollen(pk) == {gast['id']: 'Gast'}  # Projekt bleibt bestehen, ohne Leitung


def test_nachfolge_bei_gesperrtem_konto():
    b_c, b = neuer_nutzer('Bea')
    c, u, pk = neues_projekt([(b, 'Leser')])
    adm, _ = ADMIN
    r = adm.post('/api/v1/admin/benutzer/' + u['id'], json={'aktiv': False})
    assert r.status_code == 200, r.text
    assert rollen(pk)[b['id']] == 'Owner'
    assert {m[0]: m[1] for m in pmem(pk)}[b['kuerzel']] == 'Owner'


def test_zweite_projektleitung_vorhanden_keine_nachfolge():
    b_c, b = neuer_nutzer('Bea')
    l_c, leser = neuer_nutzer('Lena')
    c, u, pk = neues_projekt([(b, 'Owner'), (leser, 'Bearbeiter')])
    konto_loeschen(c, u)
    assert rollen(pk) == {b['id']: 'Owner', leser['id']: 'Bearbeiter'}
    assert nachrichten(leser['id']) == []


def test_start_reparatur_projekt_ohne_projektleitung():
    b_c, b = neuer_nutzer('Bea')
    g_c, gast = neuer_nutzer('Gerd Gast')
    c, u, pk = neues_projekt([(b, 'Mitwirkender'), (gast, 'Gast')])
    with db.tx() as cur:  # Altbestand: Leitung ist weg
        cur.execute("UPDATE projekt_mitglied SET rolle = 'Leser' WHERE projekt = ? AND benutzer_id = ?", pk, u['id'])
    store.leitung_reparieren()
    r = rollen(pk)
    assert r[b['id']] == 'Owner' and r[u['id']] == 'Leser' and r[gast['id']] == 'Gast'
    assert store.leitung_reparieren() >= 0 and rollen(pk) == r  # zweiter Lauf ändert nichts


# ---------- Firmenprojekte ----------

def test_firmenprojekt_wird_erkannt():
    f, c, u = firma_mit_admin()
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Firmenprojekt'}})
    with db.tx() as cur:
        assert store.projekt_firma(cur, pk) == f['id']
    _, _, ppk = neues_projekt()
    with db.tx() as cur:
        assert store.projekt_firma(cur, ppk) is None
    # Altbestand ohne Eintrag: wird beim Start nachgetragen
    with db.tx() as cur:
        cur.execute('DELETE FROM projekt_firma WHERE projekt = ?', pk)
    store.projekt_firma_nachtragen()
    with db.tx() as cur:
        assert store.projekt_firma(cur, pk) == f['id']


def test_firma_nachfolge_nur_firmenmitglieder_nicht_externe():
    f, c, u = firma_mit_admin()
    ext_c, extern = neuer_nutzer('Extern Bearbeiter')
    kennen(u, extern)
    kol_c, kollege = firmen_mitglied(f, name='Kollege Leser')
    _, adm2 = firmen_mitglied(f, 'admin', 'Zweiter Admin')
    pk = 'PL' + uuid.uuid4().hex[:8]
    liste = [[u['kuerzel'], 'Owner'], [extern['kuerzel'], 'Bearbeiter'], [kollege['kuerzel'], 'Leser']]
    assert sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Firmenprojekt'}}, {'typ': 'pmem', 'id': pk, 'daten': liste})['abgelehnt'] == 0
    seit_setzen(pk, extern['id'], 100)
    konto_loeschen(c, u)
    r = rollen(pk)
    assert r[kollege['id']] == 'Owner' and r[extern['id']] == 'Bearbeiter'   # Externer wäre höher und älter, kommt aber nicht infrage
    # die Firmen-Admins erfahren es; die neue Projektleitung bekommt ihre eigene Nachricht
    texte = [n['text'] for n in nachrichten(adm2['id'])]
    assert any(t.startswith(kollege['name'] + ' ist jetzt Projektleitung von Firmenprojekt, weil die bisherige Projektleitung nicht mehr dabei ist.') and t.endswith('Du kannst das ändern.') for t in texte), texte
    assert [n['text'] for n in nachrichten(kollege['id'])] == ['Du bist jetzt Projektleitung von Firmenprojekt, weil die bisherige Projektleitung nicht mehr dabei ist.']
    assert nachrichten(extern['id']) == []


def test_firma_ohne_firmenmitglied_im_projekt_wird_dienstaeltester_firmen_admin_leitung():
    f, c, u = firma_mit_admin('Alt')
    _, aelterer = firmen_mitglied(f, 'admin', 'Aeltester Admin')
    _, juenger = firmen_mitglied(f, 'admin', 'Juengster Admin')
    ext_c, extern = neuer_nutzer('Extern Bearbeiter')
    kennen(u, extern)
    with db.tx() as cur:  # Dienstalter: früher angelegtes Konto zuerst
        cur.execute("UPDATE benutzer SET erstellt = jetzt_utc() - INTERVAL '400 days' WHERE id = ?", aelterer['id'])
        cur.execute("UPDATE benutzer SET erstellt = jetzt_utc() - INTERVAL '10 days' WHERE id = ?", juenger['id'])
        cur.execute("UPDATE benutzer SET erstellt = jetzt_utc() - INTERVAL '800 days' WHERE id = ?", u['id'])
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(c, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Nur ich und Extern'}}, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Owner'], [extern['kuerzel'], 'Bearbeiter']]})
    adm, _ = ADMIN
    assert adm.post('/api/v1/admin/benutzer/' + u['id'], json={'aktiv': False}).status_code == 200
    r = rollen(pk)
    assert r[aelterer['id']] == 'Owner' and juenger['id'] not in r and r[extern['id']] == 'Bearbeiter'
    assert aelterer['kuerzel'] in {m[0] for m in pmem(pk)}
    assert any('Du bist jetzt Projektleitung' in n['text'] for n in nachrichten(aelterer['id']))
    assert any('ist jetzt Projektleitung von Nur ich und Extern' in n['text'] for n in nachrichten(juenger['id']))


def test_firma_verlassen_letzte_leitung_wird_bearbeiter_und_firmen_nachfolge():
    f, ac, admin = firma_mit_admin('Verlassen')
    lc, leiter = firmen_mitglied(f, name='Leiter')
    kc, kollege = firmen_mitglied(f, name='Kollege')
    ext_c, extern = neuer_nutzer('Extern')
    kennen(leiter, extern)
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Firmenprojekt Leiter'}},
         {'typ': 'pmem', 'id': pk, 'daten': [[leiter['kuerzel'], 'Owner'], [kollege['kuerzel'], 'Leser'], [extern['kuerzel'], 'Bearbeiter']]})
    r = ac.post('/api/v1/firma/mitglieder/' + leiter['id'], json={'entfernen': True})
    assert r.status_code == 200, r.text
    rr = rollen(pk)
    assert rr[leiter['id']] == 'Bearbeiter' and rr[kollege['id']] == 'Owner' and rr[extern['id']] == 'Bearbeiter'  # Mitgliedschaft bleibt
    assert {m[0]: m[1] for m in pmem(pk)}[leiter['kuerzel']] == 'Bearbeiter'
    # ohne anderes Firmenmitglied im Projekt: Firmen-Admin
    pk2 = 'PL' + uuid.uuid4().hex[:8]
    lc2, leiter2 = firmen_mitglied(f, name='Leiter Zwei')
    kennen(leiter2, extern)
    sync(lc2, {'typ': 'proj', 'id': pk2, 'daten': {'name': 'Zweites'}}, {'typ': 'pmem', 'id': pk2, 'daten': [[leiter2['kuerzel'], 'Owner'], [extern['kuerzel'], 'Bearbeiter']]})
    assert ac.post('/api/v1/firma/mitglieder/' + leiter2['id'], json={'entfernen': True}).status_code == 200
    rr = rollen(pk2)
    assert rr[admin['id']] == 'Owner' and rr[leiter2['id']] == 'Bearbeiter' and rr[extern['id']] == 'Bearbeiter'


def test_firma_verlassen_mit_zweiter_leitung_aendert_nichts():
    f, ac, admin = firma_mit_admin('Verlassen2')
    lc, leiter = firmen_mitglied(f, name='Leiter')
    kc, kollege = firmen_mitglied(f, name='Kollege')
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Zwei Leitungen'}}, {'typ': 'pmem', 'id': pk, 'daten': [[leiter['kuerzel'], 'Owner'], [kollege['kuerzel'], 'Owner']]})
    assert ac.post('/api/v1/firma/mitglieder/' + leiter['id'], json={'entfernen': True}).status_code == 200
    assert rollen(pk) == {leiter['id']: 'Owner', kollege['id']: 'Owner'}


def test_firmen_admin_legt_projektleitung_neu_fest():
    f, ac, admin = firma_mit_admin('Festlegen')
    lc, leiter = firmen_mitglied(f, name='Leiter')
    nc, neu = firmen_mitglied(f, name='Neue Leitung')
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Firmenprojekt', 'pl': leiter['kuerzel']}}, {'typ': 'pmem', 'id': pk, 'daten': [[leiter['kuerzel'], 'Owner']]})
    liste = ac.get('/api/v1/firma/projekte')
    assert liste.status_code == 200 and [p['name'] for p in liste.json() if p['projekt'] == pk] == ['Firmenprojekt']
    r = ac.post('/api/v1/firma/projekte/' + pk + '/leitung', json={'benutzer': neu['id']})
    assert r.status_code == 200, r.text
    assert rollen(pk) == {leiter['id']: 'Bearbeiter', neu['id']: 'Owner'}
    assert {m[0]: m[1] for m in pmem(pk)} == {leiter['kuerzel']: 'Bearbeiter', neu['kuerzel']: 'Owner'}
    assert any('Du bist jetzt Projektleitung' in n['text'] for n in nachrichten(neu['id']))
    # bisherige behalten
    r = ac.post('/api/v1/firma/projekte/' + pk + '/leitung', json={'benutzer': leiter['id'], 'bisherigeBehalten': True})
    assert r.status_code == 200 and rollen(pk) == {leiter['id']: 'Owner', neu['id']: 'Owner'}


def test_projektleitung_festlegen_nur_firmen_admin_derselben_firma():
    f, ac, admin = firma_mit_admin('Rechte')
    lc, leiter = firmen_mitglied(f, name='Leiter')
    mc, mitglied = firmen_mitglied(f, name='Nur Mitglied')
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Firmenprojekt'}})
    url = '/api/v1/firma/projekte/' + pk + '/leitung'
    assert mc.post(url, json={'benutzer': mitglied['id']}).status_code == 403              # Firmenmitglied ohne Admin-Recht
    assert lc.post(url, json={'benutzer': leiter['id']}).status_code == 403                # auch die Projektleitung selbst nicht über diesen Weg
    f2, ac2, admin2 = firma_mit_admin('Andere')
    r2 = ac2.post(url, json={'benutzer': admin2['id']})                                    # Admin einer anderen Firma: das Projekt ist für ihn nicht auffindbar
    assert r2.status_code == 404 and r2.json() == {'fehler': 'Nicht gefunden.'}
    assert ac2.post('/api/v1/firma/projekte/PL-gibt-es-nicht/leitung', json={'benutzer': admin2['id']}).json() == r2.json()  # gleiche Antwort wie bei unbekanntem Projekt
    fremd, fu = neuer_nutzer('Privat')
    assert fremd.post(url, json={'benutzer': fu['id']}).status_code == 403
    assert ac.post(url, json={'benutzer': fu['id']}).status_code == 400                    # Person außerhalb der Firma
    assert rollen(pk) == {leiter['id']: 'Owner'}
    # Privatprojekt: kein Firmenprojekt
    _, _, ppk = neues_projekt()
    assert ac.post('/api/v1/firma/projekte/' + ppk + '/leitung', json={'benutzer': admin['id']}).status_code == 404


def test_mitgliederloses_firmenprojekt_ersteller_oder_firmen_admin():
    f, ac, admin = firma_mit_admin('Leer')
    lc, leiter = firmen_mitglied(f, name='Ersteller')
    kc, kollege = firmen_mitglied(f, name='Kollege')
    pk = 'PL' + uuid.uuid4().hex[:8]
    sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Leeres Firmenprojekt'}})
    with db.tx() as cur:
        cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ?', pk)
    # Kollege ohne Admin-Recht und fremde Firma: nein
    assert sync(kc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'X'}})['abgelehnt'] == 1
    f2, ac2, admin2 = firma_mit_admin('Fremd')
    assert sync(ac2, {'typ': 'proj', 'id': pk, 'daten': {'name': 'X'}})['abgelehnt'] == 1
    assert ac2.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser'}).status_code == 403
    assert rollen(pk) == {}
    # Firmen-Admin derselben Firma: ja
    assert ac.post('/api/v1/einladungen', json={'projekt': pk, 'projektRolle': 'Leser'}).status_code == 200
    assert rollen(pk) == {admin['id']: 'Owner'}
    # Ersteller darf auch
    with db.tx() as cur:
        cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ?', pk)
    assert sync(lc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Zurück'}})['abgelehnt'] == 0
    assert rollen(pk) == {leiter['id']: 'Owner'}


# ---------- Abmelden: Hinweis für SSO-Nutzer ----------

@pytest.mark.parametrize('anbieter,erwartet', [('google', 'google'), ('microsoft', 'microsoft'), ('facebook', 'facebook'), ('apple', None), (None, None)])
def test_abmelden_meldet_den_sso_anbieter(anbieter, erwartet):
    c, u = neuer_nutzer()
    tok, _ = auth.new_session(u['id'], True, anbieter=anbieter)
    c2 = TestClient(main.app)
    c2.cookies.set(auth.COOKIE, tok)
    r = c2.post('/api/v1/auth/abmelden')
    assert r.status_code == 200
    assert r.json() == ({'ok': True, 'sso': erwartet} if erwartet else {'ok': True})
    assert c2.get('/api/v1/auth/ich').status_code == 401  # Sitzung ist beendet


def test_abmelden_nach_passwort_anmeldung_ohne_hinweis():
    c, u = neuer_nutzer()
    r = TestClient(main.app)
    assert r.post('/api/v1/auth/anmelden', json={'email': u['email'], 'passwort': 'Geheim123!x'}).status_code == 200
    assert r.post('/api/v1/auth/abmelden').json() == {'ok': True}


# ---------- Fremde kommen nur per Einladung ins Projekt ----------

def test_platzhalter_name_nimmt_neues_konto_nicht_auf():
    """Fehlerbild: Ein neues Konto sah alte Testprojekte, weil dort ein Platzhalter mit seinem Namen (Kürzel) stand."""
    nachname = 'Fremd' + uuid.uuid4().hex[:6]
    c, u, pk = neues_projekt()
    liste = [[u['kuerzel'], 'Owner'], ['M. ' + nachname, 'Bearbeiter']]   # Platzhalter, noch ohne Konto
    assert sync(c, {'typ': 'pmem', 'id': pk, 'daten': liste})['abgelehnt'] == 0
    f_c, fremd = neuer_nutzer('Max ' + nachname)                          # registriert sich später, gleiches Kürzel
    assert fremd['kuerzel'] == 'M. ' + nachname
    r = sync(c, {'typ': 'pmem', 'id': pk, 'daten': liste})                 # Projektleitung speichert erneut
    assert r['abgelehnt'] == 0 and r['hinweise'] and 'Einladung' in r['hinweise'][0], r
    assert r['zurueck'][0]['daten'] == [[u['kuerzel'], 'Owner']]
    assert rollen(pk) == {u['id']: 'Owner'}
    assert fremd['kuerzel'] not in {m[0] for m in pmem(pk)}
    sichtbar = f_c.get('/api/v1/sync?seit=0').json()['objekte']
    assert not [o for o in sichtbar if o.get('id') == pk], 'Fremder sieht das Projekt'
    # wer schon mit der Projektleitung zusammenarbeitet, darf direkt aufgenommen werden
    kennen(u, fremd)
    r = sync(c, {'typ': 'pmem', 'id': pk, 'daten': liste})
    assert r['abgelehnt'] == 0 and not r['hinweise'] and rollen(pk) == {u['id']: 'Owner', fremd['id']: 'Bearbeiter'}
