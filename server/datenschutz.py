"""Datenschutz (DSGVO): eigene Daten exportieren (Art. 15/20) und Konto löschen (Art. 17).

Löschen entfernt: private Einträge, den Privatbereich, Nachrichten an die Person, Sitzungen, Anmeldeverknüpfungen,
API-Schlüssel, eigene Dateien ohne Projekt und Projekte, in denen die Person allein war.
Rückmeldungen (Feedback) bleiben als anonymer Text ohne Bezug zur Person und Firma. Das Änderungsprotokoll der Firma behält seine Einträge ohne Namen („Gelöschte Person“), die eigene Kontoaktivität wird gelöscht. Gemeinsame Projektarbeit bleibt dem Team erhalten; das Konto wird anonymisiert (Name, E-Mail, Passwort).
"""
import json
import os
import secrets
import uuid

import auth
import db
import feedback
import protokoll
import store
from config import FILES_DIR


class DatenschutzFehler(Exception):
    pass


def _iso(v):
    return v.isoformat() if hasattr(v, 'isoformat') else v


def export(uid):
    with db.tx() as cur:
        u = db.rows(cur.execute('SELECT id, email, name, kuerzel, rolle, aktiv, erstellt, letzter_login, firma_id, firma_rolle, zustimmung_am, foto FROM benutzer WHERE id = ?', uid))[0]
        mitglied = db.rows(cur.execute('SELECT projekt, rolle FROM projekt_mitglied WHERE benutzer_id = ? ORDER BY projekt', uid))
        obj = db.rows(cur.execute(
            "SELECT typ, id, projekt, privat, daten, geaendert FROM objekte WHERE geloescht = 0 AND "
            "((privat = 1 AND besitzer = ?) OR ersteller = ? OR empfaenger = ? OR bereich = ?) ORDER BY typ, id", uid, uid, uid, 'u:' + uid))
        dateien = db.rows(cur.execute('SELECT id, name, mime, groesse, projekt, zeit FROM dateien WHERE hochgeladen_von = ?', uid))
        sso = db.rows(cur.execute('SELECT anbieter, email, erstellt, zuletzt FROM benutzer_sso WHERE benutzer_id = ?', uid))
        schluessel = db.rows(cur.execute('SELECT name, anfang, rechte, erstellt, zuletzt, widerrufen FROM api_schluessel WHERE benutzer_id = ?', uid))
        einl = db.rows(cur.execute('SELECT code, rolle, projekt, ablauf, genutzt, widerrufen FROM einladungen WHERE erstellt_von = ?', uid))
        aenderungen = cur.execute('SELECT COUNT(*) FROM verlauf WHERE benutzer_id = ?', uid).fetchone()[0]
        rueckmeldungen = feedback.export_eigene(cur, uid)
    for r in obj:
        try:
            r['daten'] = json.loads(r['daten']) if r['daten'] else None
        except ValueError:
            pass
    alle = [u, *mitglied, *obj, *dateien, *sso, *schluessel, *einl, *rueckmeldungen]
    for r in alle:
        for k, v in list(r.items()):
            r[k] = _iso(v)
    return {'hinweis': 'Export deiner Daten aus dem Engineering Cockpit (Art. 15 und 20 DSGVO). Gemeinsame Projektdaten anderer sind nicht enthalten.',
            'konto': u, 'projekt_mitgliedschaften': mitglied, 'eintraege': obj, 'dateien': dateien, 'anmeldungen_ueber': sso,
            'api_schluessel': schluessel, 'erstellte_einladungen': einl, 'aenderungen_im_verlauf': aenderungen, 'rueckmeldungen': rueckmeldungen}


def loeschen(u, bestaetigung):
    uid = u['id']
    if (bestaetigung or '').strip().lower() != (u.get('email') or '').strip().lower():
        raise DatenschutzFehler('Zur Bestätigung bitte genau deine E-Mail-Adresse eintragen.')
    if auth.ist_hauptadmin(u):
        raise DatenschutzFehler('Der Haupt-Admin der Plattform kann sein Konto nicht selbst löschen. Erst einen anderen Haupt-Admin festlegen.')
    neu_msg = []  # Nachrichten über die neue Projektleitung: nach dem Speichern auch per Mail
    with db.tx() as cur:
        if u.get('firma_id') and u.get('firma_rolle') == 'admin':
            n = cur.execute("SELECT COUNT(*) FROM benutzer WHERE firma_id = ? AND firma_rolle = 'admin' AND aktiv = 1 AND id <> ?", u['firma_id'], uid).fetchone()[0]
            if not n:
                raise DatenschutzFehler('Du bist der einzige Admin deiner Firma. Bitte zuerst eine andere Person zum Firmen-Admin machen.')
        # Projekte, in denen die Person allein ist, ganz entfernen
        allein = [r[0] for r in cur.execute('SELECT projekt FROM projekt_mitglied a WHERE benutzer_id = ? AND NOT EXISTS '
                                            '(SELECT 1 FROM projekt_mitglied b WHERE b.projekt = a.projekt AND b.benutzer_id <> a.benutzer_id)', uid).fetchall()]
        if allein:
            cur.execute('DELETE FROM objekte WHERE projekt = ANY(?)', allein)
        # Projekte, die bleiben: Person aus der Mitgliederliste streichen; war sie die letzte Projektleitung, folgt automatisch jemand anderes
        bleiben = [r[0] for r in cur.execute('SELECT projekt FROM projekt_mitglied WHERE benutzer_id = ? AND projekt <> ALL(?)', uid, allein).fetchall()]
        leitung = [r[0] for r in cur.execute("SELECT projekt FROM projekt_mitglied WHERE benutzer_id = ? AND rolle = 'Owner' AND projekt <> ALL(?)", uid, allein).fetchall()]
        for pk in bleiben:
            store.pmem_entfernen(cur, pk, uid)
        cur.execute('DELETE FROM projekt_mitglied WHERE benutzer_id = ?', uid)
        cur.execute('DELETE FROM objekte WHERE (privat = 1 AND besitzer = ?) OR bereich = ?', uid, 'u:' + uid)
        cur.execute("DELETE FROM objekte WHERE empfaenger = ? AND projekt IS NULL AND (typ = 'msg' OR ersteller = ? OR ersteller IS NULL)", uid, uid)
        cur.execute('UPDATE objekte SET empfaenger = ersteller WHERE empfaenger = ? AND projekt IS NULL', uid)  # von anderen zugewiesen: zurück an sie
        dat = [r[0] for r in cur.execute('SELECT id FROM dateien WHERE hochgeladen_von = ? AND (projekt IS NULL OR projekt = ANY(?))', uid, allein).fetchall()]
        if dat:
            cur.execute('DELETE FROM dateien WHERE id = ANY(?)', dat)
        for t in ('sitzungen', 'benutzer_sso', 'api_schluessel', 'pw_reset', 'push_abo'):
            cur.execute('DELETE FROM %s WHERE benutzer_id = ?' % t, uid)
        cur.execute('DELETE FROM mail_warteschlange WHERE an = ?', uid)
        feedback.anonymisieren(cur, uid)  # Rückmeldungen bleiben als anonymer Text
        protokoll.protokoll('konto.geloescht', akteur=uid, firma=u.get('firma_id'), ziel_typ='konto', ziel_id=uid, ziel_name='Gelöschte Person', cur=cur)  # Firmenprotokoll: ohne Namen
        protokoll.person_anonymisieren(cur, uid)  # eigene Kontoaktivität weg, Name in alten Einträgen ersetzt
        cur.execute('DELETE FROM einstellungen WHERE schluessel = ?', 'gcal_' + uid)  # Zugang zum Google Kalender
        cur.execute('UPDATE einladungen SET widerrufen = 1 WHERE erstellt_von = ?', uid)
        cur.execute("UPDATE benutzer SET name = 'Gelöschte Person', email = ?, pw_hash = ?, aktiv = 0, firma_id = NULL, firma_rolle = NULL, letzter_login = NULL, foto = NULL, foto_v = NULL WHERE id = ?",
                    'geloescht-' + uuid.uuid4().hex[:12] + '@invalid', auth.hash_pw(secrets.token_urlsafe(32) + 'A1'), uid)
        store.nachfolge_fuer_konto(cur, uid, neu_msg, leitung)
    store.nachrichten_senden(neu_msg)
    for fid in dat:
        try:
            os.remove(os.path.join(FILES_DIR, os.path.basename(fid)))
        except OSError:
            pass
    return {'ok': True, 'projekte_entfernt': len(allein), 'dateien_entfernt': len(dat)}
