"""Änderungsprotokoll (Audit-Log): Firmen sehen ihr Protokoll nur als Firmen-Admin, Privatpersonen nur die eigene Kontoaktivität.
Einträge entstehen bei den wichtigen Aktionen, enthalten nie Inhalte, die Aufbewahrung löscht Altes, CSV nur für Admins."""
import json
import uuid

import db
import firmen
import protokoll
import store
from conftest import ADMIN, kennen, neuer_nutzer
from test_projektleitung import firma_mit_admin, firmen_mitglied, neues_projekt, sync


def eintraege(c, **filter):
    r = c.get('/api/v1/firma/protokoll', params=dict(pro_seite=200, **filter))
    assert r.status_code == 200, r.text
    return r.json()['eintraege']


def aktionen(c, **filter):
    return [e['aktion'] for e in eintraege(c, **filter)]


# ---------- Wer darf lesen ----------

def test_admin_sieht_nur_die_eigene_firma():
    f1, a1, u1 = firma_mit_admin('Eins')
    f2, a2, u2 = firma_mit_admin('Zwei')
    a1.post('/api/v1/firma', json={'einstellungen': {'urlaub': False}})
    a2.post('/api/v1/firma', json={'einstellungen': {'ki': False}})
    e1, e2 = eintraege(a1), eintraege(a2)
    assert [e['aktion'] for e in e1] == ['firma.einstellungen'] and e1[0]['akteur'] == u1['name']
    assert [e['aktion'] for e in e2] == ['firma.einstellungen'] and e2[0]['akteur'] == u2['name']
    assert e1[0]['details']['felder'] == 'urlaub'
    with db.tx() as cur:
        assert cur.execute('SELECT COUNT(*) FROM audit_log WHERE firma_id = ?', f1['id']).fetchone()[0] == 1


def test_mitglied_gast_privat_und_nicht_angemeldete_bekommen_403_auf_das_firmenprotokoll():
    f, admin, _ = firma_mit_admin()
    mitglied, _m = firmen_mitglied(f)
    gast, gu = firmen_mitglied(f, name='Gast')
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET rolle = 'gast' WHERE id = ?", gu['id'])
    privat, _p = neuer_nutzer('Privat Person')
    for c in (mitglied, gast, privat):
        assert c.get('/api/v1/firma/protokoll').status_code == 403
        assert c.get('/api/v1/firma/protokoll.csv').status_code == 403
    from fastapi.testclient import TestClient
    import main
    assert TestClient(main.app).get('/api/v1/firma/protokoll').status_code == 401


def test_plattform_admin_ohne_firmenrolle_sieht_kein_firmenprotokoll():
    assert ADMIN[0].get('/api/v1/firma/protokoll').status_code == 403


def test_filter_zeitraum_person_aktion_und_seiten():
    f, admin, au = firma_mit_admin()
    m, mu = firmen_mitglied(f, name='Filter Fritz')
    admin.post('/api/v1/firma/mitglieder/' + mu['id'], json={'firma_rolle': 'admin'})
    admin.post('/api/v1/firma', json={'einstellungen': {'ki': False}})
    admin.post('/api/v1/firma', json={'einstellungen': {'urlaub': False}})
    # Person: die ganze Zeile mit ihr als Ziel
    assert aktionen(admin, person=mu['id']) == ['mitglied.rolle']
    assert aktionen(admin, aktion='firma.einstellungen') == ['firma.einstellungen'] * 2
    assert aktionen(admin, aktion='firma') == ['firma.einstellungen'] * 2  # Gruppe
    assert aktionen(admin, aktion='projekt') == []
    # Zeitraum: heute ja, gestern nein
    heute = db_heute()
    assert len(eintraege(admin, von=heute, bis=heute)) == 3
    assert eintraege(admin, bis='2000-01-01') == []
    assert admin.get('/api/v1/firma/protokoll', params={'von': 'kein-datum'}).status_code == 400
    # Seiten
    r = admin.get('/api/v1/firma/protokoll', params={'pro_seite': 2, 'seite': 2}).json()
    assert r['gesamt'] == 3 and r['seiten'] == 2 and len(r['eintraege']) == 1 and r['aufbewahrung_tage'] == 365
    assert any(p['id'] == mu['id'] for p in r['personen'])


def db_heute():
    with db.tx() as cur:
        return cur.execute('SELECT jetzt_utc()::date').fetchone()[0].isoformat()


# ---------- Einträge entstehen ----------

def test_mitglieder_einladen_beitreten_rolle_entfernen():
    f, admin, au = firma_mit_admin()
    r = admin.post('/api/v1/einladungen', json={'firma': True, 'max': 3})
    assert r.status_code == 200, r.text
    code = r.json()['code']
    r = admin.post('/api/v1/einladungen', json={'firma': True, 'emails': ['frau.beispiel@firma-xyz.de']})
    assert r.status_code == 200, r.text
    neu, nu = neuer_nutzer('Neu Dazu', einladung=code)
    admin.post('/api/v1/firma/mitglieder/' + nu['id'], json={'firma_rolle': 'admin'})
    admin.post('/api/v1/firma/mitglieder/' + nu['id'], json={'firma_rolle': 'admin'})  # unverändert: kein zweiter Eintrag
    admin.post('/api/v1/firma/mitglieder/' + nu['id'], json={'entfernen': True})
    a = aktionen(admin)
    assert a.count('mitglied.eingeladen') == 2 and a.count('mitglied.beigetreten') == 1 and a.count('mitglied.rolle') == 1 and a.count('mitglied.entfernt') == 1
    es = {e['aktion']: e for e in eintraege(admin)}
    assert es['mitglied.beigetreten']['akteur'] == 'Neu Dazu' and es['mitglied.entfernt']['akteur'] == au['name']
    assert es['mitglied.entfernt']['objekt'] == 'Person: Neu Dazu'
    # E-Mail-Adressen stehen nur maskiert im Protokoll
    txt = json.dumps(eintraege(admin), ensure_ascii=False)
    assert 'frau.beispiel' not in txt and 'f***@firma-xyz.de' in txt


def test_projektleitung_umwandeln_archivieren_loeschen():
    f, admin, au = firma_mit_admin()
    c, u, pk = neues_projekt(firma_von=f['id'])
    with db.tx() as cur:
        store.projekt_firma_setzen(cur, pk, f['id'])
    # Projektleitung festlegen
    neu, nu = firmen_mitglied(f, name='Neue Leitung')
    r = admin.post('/api/v1/firma/projekte/' + pk + '/leitung', json={'benutzer': nu['id']})
    assert r.status_code == 200, r.text
    # archivieren (Projekt und Einstellungen in einem Zug = ein Eintrag), wiederherstellen, löschen
    sync(neu, {'typ': 'st_psetBy', 'id': pk, 'daten': {'archived': True}, 'projekt': pk}, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Projekt ' + pk, 'archived': True, 'pl': nu['kuerzel']}})
    sync(neu, {'typ': 'st_psetBy', 'id': pk, 'daten': {'archived': False}, 'projekt': pk})
    sync(neu, {'typ': 'proj', 'id': pk, 'daten': None})
    a = aktionen(admin)
    assert a.count('projekt.leitung_festgelegt') == 1 and a.count('projekt.archiviert') == 1 and a.count('projekt.wiederhergestellt') == 1 and a.count('projekt.geloescht') == 1
    e = next(x for x in eintraege(admin) if x['aktion'] == 'projekt.leitung_festgelegt')
    assert e['objekt'] == 'Projekt: Projekt ' + pk and e['details']['person_name'] == 'Neue Leitung' and e['akteur'] == au['name']


def test_umwandeln_in_firmenprojekt_und_automatische_nachfolge():
    f, admin, au = firma_mit_admin()
    pc, pu = firmen_mitglied(f, name='Leitung Eins')
    pk = 'PR' + uuid.uuid4().hex[:8]
    sync(pc, {'typ': 'proj', 'id': pk, 'daten': {'name': 'Mein Plan', 'art': 'privat'}})
    r = pc.post('/api/v1/projekte/' + pk + '/in-firma-umwandeln')
    assert r.status_code == 200, r.text
    assert aktionen(admin) == ['projekt.in_firma']
    # Nachfolge: Kollege im Projekt, Leitung wird gesperrt
    kc, ku = firmen_mitglied(f, name='Kollege Zwei')
    with db.tx() as cur:
        store.mitglied_dazu(cur, pk, ku['id'], 'Bearbeiter')
    r = ADMIN[0].post('/api/v1/admin/benutzer/' + pu['id'], json={'aktiv': False})
    assert r.status_code == 200, r.text
    a = eintraege(admin)
    assert [x['aktion'] for x in a][:3] == ['projekt.leitung_nachfolge', 'mitglied.gesperrt', 'projekt.in_firma'] or {'projekt.leitung_nachfolge', 'mitglied.gesperrt'} <= {x['aktion'] for x in a}
    nach = next(x for x in a if x['aktion'] == 'projekt.leitung_nachfolge')
    assert nach['akteur'] == 'System' and nach['details']['person_name'] == 'Kollege Zwei'


def test_export_und_loeschung_nach_dsgvo():
    f, admin, au = firma_mit_admin()
    mc, mu = firmen_mitglied(f, name='Wird Gelöscht')
    assert mc.get('/api/v1/ich/export').status_code == 200
    r = mc.post('/api/v1/ich/loeschen', json={'bestaetigung': mu['email']})
    assert r.status_code == 200, r.text
    es = eintraege(admin)
    assert [e['aktion'] for e in es] == ['konto.geloescht', 'daten.export']
    # der Name der gelöschten Person steht nirgends mehr im Firmenprotokoll
    assert 'Wird Gelöscht' not in json.dumps(es, ensure_ascii=False)
    assert es[0]['akteur'] == 'Gelöschte Person'
    with db.tx() as cur:  # und ihre Kontoaktivität ist gelöscht
        assert cur.execute('SELECT COUNT(*) FROM audit_log WHERE konto_id = ?', mu['id']).fetchone()[0] == 0


def test_api_schluessel_erstellt_und_widerrufen():
    f, admin, au = firma_mit_admin()
    k = admin.post('/api/v1/schluessel', json={'name': 'Excel Auswertung', 'rechte': 'firma'})
    assert k.status_code == 200, k.text
    assert admin.delete('/api/v1/schluessel/' + k.json()['id']).status_code == 200
    es = eintraege(admin)
    assert [e['aktion'] for e in es] == ['schluessel.widerrufen', 'schluessel.erstellt'] and es[1]['objekt'] == 'API-Schlüssel: Excel Auswertung' and es[1]['details']['rechte'] == 'firma'
    assert k.json()['schluessel'] not in json.dumps(es)  # nie der Schlüssel selbst


def test_mehrfach_fehlgeschlagene_anmeldung_ein_eintrag():
    f, admin, au = firma_mit_admin()
    mc, mu = firmen_mitglied(f, name='Vertippt Viola')
    from fastapi.testclient import TestClient
    import main
    c = TestClient(main.app)
    protokoll.fehlversuche_zuruecksetzen()
    for _ in range(4):
        assert c.post('/api/v1/auth/anmelden', json={'email': mu['email'], 'passwort': 'falsch-falsch1'}).status_code == 401
    assert aktionen(admin) == []
    assert c.post('/api/v1/auth/anmelden', json={'email': mu['email'], 'passwort': 'falsch-falsch1'}).status_code == 401
    assert aktionen(admin) == ['anmeldung.fehlversuche']
    # unbekannte Adresse: nichts (kein Konto, kein Eintrag)
    assert c.post('/api/v1/auth/anmelden', json={'email': 'gibt-es-nicht@test.de', 'passwort': 'x'}).status_code == 401


def test_oberflaeche_firmeneinstellungen_mit_gespeicherten_feldern():
    f, admin, au = firma_mit_admin()
    r = admin.put('/api/v1/firma/oberflaeche', json={'zweck': 'team', 'erfahrung': 'neu', 'arbeitsweise': 'liste', 'zeit': 'regel'})
    assert r.status_code == 200, r.text
    assert admin.delete('/api/v1/firma/oberflaeche').status_code == 200
    assert admin.delete('/api/v1/firma/oberflaeche').status_code == 200  # nichts mehr zu entfernen: kein zweiter Eintrag
    assert aktionen(admin) == ['firma.oberflaeche_entfernt', 'firma.oberflaeche']


# ---------- Datenschutz: keine Inhalte ----------

def test_keine_inhalte_im_protokoll():
    f, admin, au = firma_mit_admin()
    c, u, pk = neues_projekt(firma_von=f['id'])
    with db.tx() as cur:
        store.projekt_firma_setzen(cur, pk, f['id'])
    sync(c, {'typ': 'task', 'id': 'T' + pk, 'daten': {'title': 'GEHEIME Aufgabe Kunde Müller', 'desc': 'Vertraulicher Inhalt 4711', 'owner': u['kuerzel']}, 'projekt': pk},
         {'typ': 'proj', 'id': pk, 'daten': None})
    with db.tx() as cur:
        alles = json.dumps(db.rows(cur.execute('SELECT * FROM audit_log WHERE firma_id = ?', f['id'])), default=str, ensure_ascii=False)
    assert 'GEHEIME' not in alles and 'Vertraulich' not in alles and '4711' not in alles and 'Müller' not in alles
    assert 'projekt.geloescht' in alles
    # Details nehmen nur bekannte Kurzangaben auf, keine freien Texte
    protokoll.protokoll('firma.einstellungen', akteur=u['id'], firma=f['id'], details={'felder': ['ki'], 'text': 'frei erfundener Inhalt', 'beschreibung': 'noch mehr'})
    with db.tx() as cur:
        d = cur.execute("SELECT details FROM audit_log WHERE firma_id = ? ORDER BY id DESC LIMIT 1", f['id']).fetchone()[0]
    assert json.loads(d) == {'felder': 'ki'}


def test_fehler_beim_protokollieren_laesst_die_aktion_nicht_scheitern(monkeypatch):
    f, admin, au = firma_mit_admin()
    assert protokoll.protokoll('gibt-es-nicht', akteur=au['id'], firma=f['id']) is False  # unbekannte Aktion: nur Warnung
    # Datenbankfehler im Eintrag (zu langer Wert wird gekürzt; hier erzwingen wir einen Fehler über die Tabelle)
    with db.tx() as cur:
        cur.execute('ALTER TABLE audit_log RENAME TO audit_log_weg')
    try:
        r = admin.post('/api/v1/firma', json={'einstellungen': {'urlaub': False}})
        assert r.status_code == 200, r.text  # die Aktion gelingt trotz kaputtem Protokoll
        # auch innerhalb einer offenen Transaktion bleibt sie heil (Savepoint)
        with db.tx() as cur:
            assert protokoll.protokoll('firma.sso', akteur=au['id'], firma=f['id'], cur=cur) is False
            assert cur.execute('SELECT 1').fetchone()[0] == 1
    finally:
        with db.tx() as cur:
            cur.execute('ALTER TABLE audit_log_weg RENAME TO audit_log')


# ---------- Aufbewahrung ----------

def test_aufbewahrung_loescht_nur_altes():
    f, admin, au = firma_mit_admin()
    admin.post('/api/v1/firma', json={'einstellungen': {'ki': False}})
    with db.tx() as cur:
        cur.execute("INSERT INTO audit_log (zeit, firma_id, akteur_id, aktion) VALUES (jetzt_utc() - INTERVAL '366 days', ?, ?, 'firma.sso')", f['id'], au['id'])
        cur.execute("INSERT INTO audit_log (zeit, firma_id, akteur_id, aktion) VALUES (jetzt_utc() - INTERVAL '364 days', ?, ?, 'firma.sso')", f['id'], au['id'])
    assert len(eintraege(admin)) == 3
    assert protokoll.aufraeumen() >= 1
    a = aktionen(admin)
    assert len(a) == 2 and sorted(a) == ['firma.einstellungen', 'firma.sso']
    assert protokoll.aufraeumen() == 0


# ---------- CSV ----------

def test_csv_nur_admin_mit_filtern_und_ohne_formel_einschleusung():
    f, admin, au = firma_mit_admin()
    mc, mu = firmen_mitglied(f)
    assert mc.get('/api/v1/firma/protokoll.csv').status_code == 403
    protokoll.protokoll('projekt.geloescht', akteur=au['id'], firma=f['id'], ziel_id='x1', ziel_name='=HYPERLINK("http://boese.example")')
    admin.post('/api/v1/firma', json={'einstellungen': {'ki': False}})
    r = admin.get('/api/v1/firma/protokoll.csv')
    assert r.status_code == 200 and r.headers['content-type'].startswith('text/csv')
    assert 'attachment' in r.headers['content-disposition']
    txt = r.content.decode('utf-8')
    assert txt.startswith('\ufeffZeit (UTC);Person;Aktion;Objekt;Angaben')
    assert "'=HYPERLINK" in txt and ';=HYPERLINK' not in txt
    nur = admin.get('/api/v1/firma/protokoll.csv', params={'aktion': 'firma.einstellungen'}).content.decode('utf-8')
    assert 'Firmeneinstellungen geändert' in nur and 'Projekt gelöscht' not in nur
    assert 'protokoll.export' in aktionen(admin)  # der Abruf steht selbst im Protokoll


# ---------- Meine Kontoaktivität ----------

def test_privatperson_sieht_nur_die_eigene_kontoaktivitaet():
    a, au = neuer_nutzer('Aktiv Anna')
    b, bu = neuer_nutzer('Aktiv Bernd')
    from fastapi.testclient import TestClient
    import main
    ca = TestClient(main.app)
    assert ca.post('/api/v1/auth/anmelden', json={'email': au['email'], 'passwort': 'Geheim123!x'}).status_code == 200
    k = ca.post('/api/v1/schluessel', json={'name': 'Mein Skript', 'rechte': 'lesen'}).json()
    ca.delete('/api/v1/schluessel/' + k['id'])
    ca.get('/api/v1/ich/export')
    r = ca.get('/api/v1/ich/aktivitaet')
    assert r.status_code == 200
    es = r.json()['eintraege']
    assert [e['aktion'] for e in es] == ['daten.export', 'schluessel.widerrufen', 'schluessel.erstellt', 'anmeldung', 'konto.angelegt']
    assert [e['details'].get('anbieter') for e in es if e['aktion'] == 'anmeldung'] == ['E-Mail und Passwort']
    assert all(e['akteur'] == 'Aktiv Anna' for e in es)
    # Bernd sieht davon nichts; ein Privatkonto hat nie ein Firmenprotokoll
    assert [e['aktion'] for e in b.get('/api/v1/ich/aktivitaet').json()['eintraege']] == ['konto.angelegt']
    assert 'Aktiv Anna' not in b.get('/api/v1/ich/aktivitaet').text
    assert b.get('/api/v1/firma/protokoll').status_code == 403
    with db.tx() as cur:  # Privatkonto: Einträge ohne Firma
        assert cur.execute('SELECT COUNT(*) FROM audit_log WHERE konto_id = ? AND firma_id IS NOT NULL', au['id']).fetchone()[0] == 0
    from fastapi.testclient import TestClient as TC
    assert TC(main.app).get('/api/v1/ich/aktivitaet').status_code == 401


def test_kontoaktivitaet_zeigt_keine_firmenvorgaenge_anderer():
    f, admin, au = firma_mit_admin()
    mc, mu = firmen_mitglied(f, name='Nur Meine')
    admin.post('/api/v1/firma', json={'einstellungen': {'ki': False}})
    admin.post('/api/v1/firma/mitglieder/' + mu['id'], json={'firma_rolle': 'admin'})
    es = mc.get('/api/v1/ich/aktivitaet').json()['eintraege']
    assert [e['aktion'] for e in es] == ['mitglied.rolle', 'konto.angelegt']  # nur, was ihr Konto betrifft; keine Einstellungen der Firma
    assert es[0]['akteur'] == au['name']
