"""Änderungsprotokoll (Audit-Log): wer hat wann was in der Firma oder am eigenen Konto getan.

Datenschutz (DSGVO, Datensparsamkeit):
  - Gespeichert wird nur: Zeit (UTC), wer (Konto-Kennung), welche Aktion, welches Objekt (Art, Kennung, Name) und wenige Kurzangaben
    (Rolle, Anbieter, Zahlen). Nie Inhalte von Aufgaben, Projekten, Kommentaren oder Dateien, keine IP-Adressen.
  - Namen von Personen werden beim Lesen aus dem Konto geholt, nicht gespeichert: Wer sein Konto löscht, erscheint als „Gelöschte Person“.
  - Aufbewahrung: 365 Tage, danach löscht der Wartungslauf (aufraeumen) die Einträge.
Wer liest was:
  - Firmenprotokoll (firma_id gesetzt): nur Firmen-Admins der eigenen Firma, GET /api/v1/firma/protokoll (und .csv).
  - Meine Kontoaktivität (konto_id gesetzt, nur Aktionen aus KONTO_AKTIONEN): nur die Person selbst, GET /api/v1/ich/aktivitaet.
    Privatkonten haben keinen Admin und damit nie ein Firmenprotokoll; ihre Einträge haben firma_id NULL.
protokoll() ist die EINZIGE Stelle, die schreibt. Ein Fehler beim Protokollieren lässt die eigentliche Aktion nie scheitern (er wird nur auf stderr gemeldet).
"""
import csv
import datetime as dt
import io
import json
import sys
import threading
import time
from collections import defaultdict, deque

import db

AUFBEWAHRUNG_TAGE = 365
MAX_CSV_ZEILEN = 20000

# Aktion -> Klartext (so steht es im Protokoll)
AKTIONEN = {
    'mitglied.eingeladen': 'Zur Firma eingeladen',
    'mitglied.beigetreten': 'Der Firma beigetreten',
    'mitglied.entfernt': 'Aus der Firma genommen',
    'mitglied.austritt': 'Austritt mit Übergabe durchgeführt',
    'mitglied.rolle': 'Rolle in der Firma geändert',
    'mitglied.gesperrt': 'Konto gesperrt',
    'mitglied.entsperrt': 'Konto entsperrt',
    'firma.gegruendet': 'Firma angelegt',
    'firma.einstellungen': 'Firmeneinstellungen geändert',
    'firma.oberflaeche': 'Standard-Oberfläche für neue Mitarbeiter festgelegt',
    'firma.oberflaeche_entfernt': 'Standard-Oberfläche für neue Mitarbeiter entfernt',
    'firma.sso': 'Firmenanmeldung (SSO) geändert',
    'firma.scim': 'Benutzerabgleich (SCIM) geändert',
    'projekt.leitung_festgelegt': 'Projektleitung festgelegt',
    'projekt.leitung_nachfolge': 'Projektleitung automatisch nachbesetzt',
    'projekt.leitung_uebergabe': 'Projektleitung beim Austritt übergeben',
    'projekt.in_firma': 'Projekt in Firmenprojekt umgewandelt',
    'projekt.geloescht': 'Projekt gelöscht',
    'projekt.archiviert': 'Projekt archiviert',
    'projekt.wiederhergestellt': 'Projekt aus dem Archiv geholt',
    'daten.export': 'Eigene Daten exportiert (Datenauskunft)',
    'konto.geloescht': 'Konto gelöscht (DSGVO)',
    'konto.angelegt': 'Konto angelegt',
    'konto.passwort': 'Passwort geändert',
    'konto.passwort_zurueck': 'Passwort per Link zurückgesetzt',
    'schluessel.erstellt': 'API-Schlüssel erstellt',
    'schluessel.widerrufen': 'API-Schlüssel widerrufen',
    'anmeldung': 'Angemeldet',
    'anmeldung.fehlversuche': 'Mehrfach fehlgeschlagene Anmeldung',
    'protokoll.export': 'Änderungsprotokoll als CSV exportiert',
}
ZIEL_ARTEN = {'person': 'Person', 'projekt': 'Projekt', 'firma': 'Firma', 'schluessel': 'API-Schlüssel', 'einladung': 'Einladung', 'konto': 'Konto', 'protokoll': 'Protokoll'}
ANBIETER = {'passwort': 'E-Mail und Passwort', 'google': 'Google', 'microsoft': 'Microsoft', 'facebook': 'Facebook', 'apple': 'Apple', 'firma': 'Firmenanmeldung (SSO)'}
# Was „Meine Kontoaktivität“ der Person selbst zeigt: nur sicherheitsrelevante Ereignisse am eigenen Konto (Anmeldungen, API-Schlüssel, Export, Konto-Änderungen)
KONTO_AKTIONEN = ('anmeldung', 'anmeldung.fehlversuche', 'konto.angelegt', 'konto.passwort', 'konto.passwort_zurueck', 'schluessel.erstellt', 'schluessel.widerrufen',
                  'daten.export', 'mitglied.beigetreten', 'mitglied.entfernt', 'mitglied.austritt', 'mitglied.rolle')
# In Details dürfen nur diese Schlüssel stehen (keine freien Texte); „person“ und „neu“ sind Konto-Kennungen und werden beim Lesen zum Namen
DETAIL_SCHLUESSEL = ('person', 'neu', 'rolle', 'anbieter', 'rechte', 'felder', 'projekte', 'aufgaben_uebergeben', 'aufgaben_offen', 'schluessel', 'einladungen', 'versuche', 'zahl')
PERSON_SCHLUESSEL = ('person', 'neu')


def _warn(*a):
    print('Protokoll:', *a, file=sys.stderr)


def _details(d):
    if not isinstance(d, dict):
        return None
    out = {}
    for k, v in d.items():
        if k not in DETAIL_SCHLUESSEL:
            continue
        if isinstance(v, (list, tuple)):
            v = ', '.join(str(x)[:40] for x in v[:20])
        if isinstance(v, (str, int, float, bool)) and v is not None:
            out[k] = v[:200] if isinstance(v, str) else v
    return json.dumps(out, ensure_ascii=False) if out else None


def protokoll(aktion, akteur=None, firma=None, konto=None, ziel_typ=None, ziel_id=None, ziel_name=None, details=None, cur=None, entprellen=0):
    """Schreibt einen Eintrag. akteur: Konto-Kennung (None = das System, z. B. automatische Nachfolge). firma: Eintrag fürs Firmenprotokoll.
    konto: Eintrag für „Meine Kontoaktivität“ dieser Person. cur: läuft der Aufruf in einer offenen Transaktion, deren Cursor übergeben
    (der Eintrag gehört dann zur selben Transaktion; ein Fehler beim Schreiben macht nur den Eintrag rückgängig, nie die Aktion).
    entprellen: derselbe Eintrag (Aktion, Ziel, Akteur) innerhalb dieser Sekunden zählt nur einmal. Gibt True zurück, wenn geschrieben wurde."""
    try:
        if aktion not in AKTIONEN:
            _warn('unbekannte Aktion', aktion)
            return False
        if not firma and not konto:
            return False
        args = (firma or None, konto or None, akteur or None, aktion, ziel_typ, str(ziel_id)[:200] if ziel_id is not None else None,
                (str(ziel_name)[:200] if ziel_name is not None else None), _details(details))

        def schreiben(c):
            if entprellen and c.execute("SELECT 1 FROM audit_log WHERE aktion = ? AND COALESCE(ziel_id, '') = ? AND COALESCE(akteur_id, '') = ? AND COALESCE(firma_id, '') = ? "
                                        "AND zeit > jetzt_utc() - make_interval(secs => ?) LIMIT 1", aktion, args[5] or '', args[2] or '', args[0] or '', float(entprellen)).fetchone():
                return False
            c.execute('INSERT INTO audit_log (firma_id, konto_id, akteur_id, aktion, ziel_typ, ziel_id, ziel_name, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', *args)
            return True

        if cur is None:
            with db.tx() as c:
                return schreiben(c)
        cur.execute('SAVEPOINT protokoll_sp')
        try:
            ok = schreiben(cur)
            cur.execute('RELEASE SAVEPOINT protokoll_sp')
            return ok
        except Exception:
            try:
                cur.execute('ROLLBACK TO SAVEPOINT protokoll_sp')
            except Exception:
                pass
            raise
    except Exception as e:  # Protokollieren darf die eigentliche Aktion nie stören
        _warn('Eintrag nicht geschrieben:', aktion, str(e)[:200])
        return False


# ---------- Mehrfach fehlgeschlagene Anmeldungen ----------

_FEHL = defaultdict(deque)
_FEHL_SPERRE = threading.Lock()
FEHL_SCHWELLE, FEHL_FENSTER = 5, 900  # ab 5 Fehlversuchen innerhalb von 15 Minuten ein Eintrag


def fehlversuch(konto_id, firma_id=None):
    """Zählt einen fehlgeschlagenen Passwort-Versuch für ein bestehendes Konto (nur im Arbeitsspeicher). Beim 5. Versuch im Zeitfenster entsteht EIN Eintrag."""
    if not konto_id:
        return False
    jetzt = time.monotonic()
    with _FEHL_SPERRE:
        q = _FEHL[konto_id]
        while q and jetzt - q[0] > FEHL_FENSTER:
            q.popleft()
        q.append(jetzt)
        if len(q) < FEHL_SCHWELLE:
            return False
        n = len(q)
        q.clear()
    return protokoll('anmeldung.fehlversuche', akteur=None, firma=firma_id, konto=konto_id, ziel_typ='konto', ziel_id=konto_id, details={'versuche': n})


def fehlversuche_zuruecksetzen():
    with _FEHL_SPERRE:
        _FEHL.clear()


# ---------- Aufbewahrung und Löschen von Personen ----------

def aufraeumen(tage=AUFBEWAHRUNG_TAGE):
    """Löscht Einträge, die älter als die Aufbewahrungsfrist sind. Gibt die Zahl der gelöschten Einträge zurück."""
    with db.tx() as cur:
        cur.execute('DELETE FROM audit_log WHERE zeit < jetzt_utc() - make_interval(days => ?)', int(tage))
        return cur.rowcount


_letzter_lauf = [0.0]


def wartung():
    """Aus dem Hintergrundlauf (alle 5 Minuten aufgerufen): höchstens einmal pro Stunde aufräumen."""
    if time.monotonic() - _letzter_lauf[0] < 3600:
        return 0
    _letzter_lauf[0] = time.monotonic()
    try:
        return aufraeumen()
    except Exception as e:
        _warn('Aufräumen fehlgeschlagen:', str(e)[:200])
        return 0


def person_anonymisieren(cur, uid):
    """Konto gelöscht (DSGVO): eigene Kontoaktivität weg, Verweise auf die Person gelöst, Name im Ziel ersetzt. Firmeneinträge bleiben (ohne Namen)."""
    cur.execute('DELETE FROM audit_log WHERE konto_id = ? AND firma_id IS NULL', uid)
    cur.execute('UPDATE audit_log SET konto_id = NULL WHERE konto_id = ?', uid)
    cur.execute("UPDATE audit_log SET ziel_name = 'Gelöschte Person' WHERE ziel_typ = 'person' AND ziel_id = ?", uid)
    cur.execute("UPDATE audit_log SET ziel_name = 'Gelöschte Person' WHERE ziel_typ = 'konto' AND ziel_id = ?", uid)


# ---------- Lesen ----------

class FilterFehler(ValueError):
    pass


def _tag(txt, name):
    if not txt:
        return None
    try:
        return dt.date.fromisoformat(str(txt)[:10])
    except ValueError:
        raise FilterFehler('„' + name + '“ ist kein Datum (Beispiel: 2026-12-31).')


def _iso(z):
    return z.isoformat(timespec='seconds') + 'Z' if z else None


def _bedingungen(firma=None, konto=None, von=None, bis=None, person=None, aktion=None):
    w, p = [], []
    if firma:
        w.append('l.firma_id = ?'); p.append(firma)
    if konto:
        w.append('l.konto_id = ?'); p.append(konto)
        w.append('l.aktion = ANY(?)'); p.append(list(KONTO_AKTIONEN))
    v, b = _tag(von, 'von'), _tag(bis, 'bis')
    if v:
        w.append('l.zeit >= ?'); p.append(dt.datetime.combine(v, dt.time.min))
    if b:
        w.append('l.zeit < ?'); p.append(dt.datetime.combine(b + dt.timedelta(days=1), dt.time.min))
    if person:
        w.append("(l.akteur_id = ? OR (l.ziel_typ = 'person' AND l.ziel_id = ?))"); p += [str(person)[:40], str(person)[:40]]
    if aktion:
        a = str(aktion)[:40]
        if '.' in a or a in AKTIONEN:
            w.append('l.aktion = ?'); p.append(a)
        else:  # Gruppe, z. B. „projekt“ = alle Aktionen, die mit „projekt.“ beginnen
            w.append('l.aktion LIKE ?'); p.append(a.replace('%', '').replace('_', '') + '.%')
    return (' WHERE ' + ' AND '.join(w)) if w else '', p


def _zeilen(cur, where, params, limit, offset):
    cur.execute('SELECT l.id, l.zeit, l.akteur_id, a.name AS akteur_name, l.aktion, l.ziel_typ, l.ziel_id, COALESCE(z.name, l.ziel_name) AS ziel_name, l.details '
                'FROM audit_log l LEFT JOIN benutzer a ON a.id = l.akteur_id LEFT JOIN benutzer z ON l.ziel_typ = \'person\' AND z.id = l.ziel_id'
                + where + ' ORDER BY l.zeit DESC, l.id DESC LIMIT ? OFFSET ?', *params, limit, offset)
    rs = db.rows(cur)
    ids = set()
    for r in rs:
        try:
            r['details'] = json.loads(r['details']) if r['details'] else {}
        except ValueError:
            r['details'] = {}
        ids |= {r['details'][k] for k in PERSON_SCHLUESSEL if isinstance(r['details'].get(k), str)}
    namen = {}
    if ids:
        namen = {i: n for i, n in cur.execute('SELECT id, name FROM benutzer WHERE id = ANY(?)', list(ids)).fetchall()}
    out = []
    for r in rs:
        d = {k: v for k, v in r['details'].items() if k not in PERSON_SCHLUESSEL}
        for k in PERSON_SCHLUESSEL:
            if isinstance(r['details'].get(k), str):
                d[k + '_name'] = namen.get(r['details'][k], 'Gelöschte Person')
        if d.get('anbieter') in ANBIETER:
            d['anbieter'] = ANBIETER[d['anbieter']]
        out.append({'id': r['id'], 'zeit': _iso(r['zeit']), 'akteur_id': r['akteur_id'], 'akteur': r['akteur_name'] if r['akteur_id'] else 'System',
                    'aktion': r['aktion'], 'text': AKTIONEN.get(r['aktion'], r['aktion']), 'ziel_typ': r['ziel_typ'], 'ziel_id': r['ziel_id'],
                    'objekt': ((ZIEL_ARTEN.get(r['ziel_typ'], '') + ': ') if r['ziel_typ'] and r['ziel_name'] else '') + (r['ziel_name'] or ''), 'details': d})
    return out


def firma_liste(fid, von=None, bis=None, person=None, aktion=None, seite=1, pro_seite=50):
    """Firmenprotokoll, neueste zuerst, seitenweise. Der Aufrufer prüft vorher, dass die anfragende Person Firmen-Admin von fid ist."""
    pro_seite = max(1, min(int(pro_seite or 50), 200))
    seite = max(1, int(seite or 1))
    where, p = _bedingungen(firma=fid, von=von, bis=bis, person=person, aktion=aktion)
    with db.tx() as cur:
        gesamt = cur.execute('SELECT COUNT(*) FROM audit_log l' + where, *p).fetchone()[0]
        eintraege = _zeilen(cur, where, p, pro_seite, (seite - 1) * pro_seite)
        personen = db.rows(cur.execute('SELECT DISTINCT b.id, b.name FROM benutzer b WHERE b.firma_id = ? OR b.id IN (SELECT akteur_id FROM audit_log WHERE firma_id = ?) ORDER BY b.name', fid, fid))
    return {'eintraege': eintraege, 'gesamt': gesamt, 'seite': seite, 'pro_seite': pro_seite, 'seiten': max(1, -(-gesamt // pro_seite)),
            'aktionen': [{'code': k, 'text': v} for k, v in AKTIONEN.items() if k not in ('anmeldung', 'konto.angelegt', 'konto.passwort', 'konto.passwort_zurueck')],
            'personen': personen, 'aufbewahrung_tage': AUFBEWAHRUNG_TAGE}


def _zelle(x):
    s = '' if x is None else str(x)
    return "'" + s if s[:1] in ('=', '+', '-', '@', '\t', '\r') else s  # kein Excel-Formel-Einschleusen über Namen


def firma_csv(fid, von=None, bis=None, person=None, aktion=None):
    """Dieselben Filter wie firma_liste, alle Treffer (höchstens MAX_CSV_ZEILEN) als CSV (Semikolon, UTF-8 mit BOM für Excel)."""
    where, p = _bedingungen(firma=fid, von=von, bis=bis, person=person, aktion=aktion)
    with db.tx() as cur:
        zeilen = _zeilen(cur, where, p, MAX_CSV_ZEILEN, 0)
    f = io.StringIO()
    w = csv.writer(f, delimiter=';', lineterminator='\r\n')
    w.writerow(['Zeit (UTC)', 'Person', 'Aktion', 'Objekt', 'Angaben'])
    for z in zeilen:
        w.writerow([_zelle(z['zeit']), _zelle(z['akteur']), _zelle(z['text']), _zelle(z['objekt']), _zelle('; '.join(str(k) + '=' + str(v) for k, v in z['details'].items()))])
    return '\ufeff' + f.getvalue()


def konto_liste(uid, seite=1, pro_seite=50):
    """Meine Kontoaktivität: nur eigene sicherheitsrelevante Ereignisse (KONTO_AKTIONEN), neueste zuerst."""
    pro_seite = max(1, min(int(pro_seite or 50), 200))
    seite = max(1, int(seite or 1))
    where, p = _bedingungen(konto=uid)
    with db.tx() as cur:
        gesamt = cur.execute('SELECT COUNT(*) FROM audit_log l' + where, *p).fetchone()[0]
        eintraege = _zeilen(cur, where, p, pro_seite, (seite - 1) * pro_seite)
    return {'eintraege': eintraege, 'gesamt': gesamt, 'seite': seite, 'pro_seite': pro_seite, 'seiten': max(1, -(-gesamt // pro_seite)), 'aufbewahrung_tage': AUFBEWAHRUNG_TAGE}
