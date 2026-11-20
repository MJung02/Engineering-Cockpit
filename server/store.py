"""Objektspeicher: Änderungen schreiben (push) und seit einer Version lesen (pull) – mit Datentrennung.

Wer sieht was (der Server entscheidet, nie die Oberfläche):
  privat         -> nur der Besitzer
  empfaenger     -> nur Empfänger und Ersteller (Nachrichten, Aufgaben ohne Projekt)
  projekt        -> nur Mitglieder dieses Projekts (Tabelle projekt_mitglied)
  sonst          -> der Ersteller und alle, die mit ihm ein gemeinsames Projekt haben
Schreiben in ein Projekt dürfen nur dessen Mitglieder; ein neues Projekt legt den Ersteller als Owner an.
Kommt jemand neu in ein Projekt (oder zu meinem Projekt hinzu), bekommt der Betroffene beim nächsten Abruf alles neu.
"""
import json
import sys

import db

MAX_PULL = 5000
TYP_OK = set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-')


def _valid_typ(t):
    return isinstance(t, str) and 0 < len(t) <= 40 and set(t) <= TYP_OK


def _warn(*a):
    print('Sync:', *a, file=sys.stderr)


# ---------- Mitgliedschaften ----------

def projekte_von(cur, uid):
    cur.execute('SELECT projekt FROM projekt_mitglied WHERE benutzer_id = ?', uid)
    return {r[0] for r in cur.fetchall()}


def mitglieder(cur, projekt):
    cur.execute('SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ?', projekt)
    return {r[0] for r in cur.fetchall()}


def kreis(cur, uid):
    """Alle, die mit uid mindestens ein Projekt teilen, dazu die ganze eigene Firma (Freigaben, Anträge, Teams); inkl. uid."""
    out = {uid}
    cur.execute('SELECT firma_id FROM benutzer WHERE id = ?', uid)
    f = cur.fetchone()
    if f and f[0]:
        cur.execute('SELECT id FROM benutzer WHERE firma_id = ? AND aktiv = 1', f[0])
        out |= {r[0] for r in cur.fetchall()}
    cur.execute('SELECT DISTINCT b.benutzer_id FROM projekt_mitglied a JOIN projekt_mitglied b ON a.projekt = b.projekt WHERE a.benutzer_id = ?', uid)
    return {r[0] for r in cur.fetchall()} | out


def mitglied_dazu(cur, projekt, uid, rolle=None):
    cur.execute('SELECT 1 FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', projekt, uid)
    if cur.fetchone():
        return False
    ver = cur.execute('SELECT NEXT VALUE FOR seq_version').fetchone()[0]
    cur.execute('INSERT INTO projekt_mitglied (projekt, benutzer_id, rolle, version) VALUES (?, ?, ?, ?)', projekt, uid, (rolle or 'Bearbeiter')[:30], ver)
    return True


def mitglied_weg(cur, projekt, uid):
    cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', projekt, uid)


def mitglied_aufnehmen(projekt, uid, rolle=None):
    with db.tx() as cur:
        return mitglied_dazu(cur, projekt, uid, rolle)


def _pmem_abgleichen(cur, projekt, daten, user):
    """Mitgliederliste aus der App (Kürzel) -> Tabelle. Kürzel sind eindeutig (siehe auth.create_user)."""
    if not isinstance(daten, list):
        return
    cur.execute('SELECT id, kuerzel FROM benutzer')
    by_k = {k: i for i, k in cur.fetchall()}
    soll = {}
    for m in daten:
        if isinstance(m, list) and m and isinstance(m[0], str) and m[0] in by_k:
            soll[by_k[m[0]]] = m[1] if len(m) > 1 and isinstance(m[1], str) else None
    if not soll:
        return
    ist = mitglieder(cur, projekt)
    for uid, rolle in soll.items():
        if uid not in ist:
            mitglied_dazu(cur, projekt, uid, rolle)
        else:
            cur.execute('UPDATE projekt_mitglied SET rolle = ? WHERE projekt = ? AND benutzer_id = ?', (rolle or 'Bearbeiter')[:30], projekt, uid)
    for uid in ist - set(soll):
        mitglied_weg(cur, projekt, uid)


# ---------- Schreiben ----------

def push(user, changes):
    """changes: [{typ, id, daten (None = gelöscht), projekt?, privat?, an?}] -> {version, n, abgelehnt}"""
    n, abgelehnt, last = 0, 0, None
    with db.tx() as cur:
        meine = projekte_von(cur, user['id'])
        # neue Projekte zuerst, dann Mitgliederlisten, dann der Rest (sonst wird die erste Aufgabe eines neuen Projekts abgewiesen)
        rang = {'proj': 0, 'pmem': 1}
        changes = sorted(changes, key=lambda c: rang.get(c.get('typ'), 2) if isinstance(c, dict) else 3)
        for ch in changes:
            typ, oid = ch.get('typ'), ch.get('id')
            if not _valid_typ(typ) or not isinstance(oid, str) or not 0 < len(oid) <= 200:
                _warn('Änderung abgelehnt (Typ/Kennung ungültig):', repr(typ)[:60], repr(oid)[:60]); abgelehnt += 1
                continue
            daten = ch.get('daten')
            gel = daten is None
            privat = 1 if ch.get('privat') else 0
            cur.execute('SELECT besitzer, privat, empfaenger, ersteller, projekt FROM objekte WHERE typ = ? AND id = ?', typ, oid)
            row = cur.fetchone()
            projekt = ch.get('projekt') if isinstance(ch.get('projekt'), str) and ch.get('projekt') else None
            if typ in ('proj', 'pmem'):
                projekt = oid
            # private Objekte darf nur der Besitzer ändern
            if row and row[1] and row[0] and row[0] != user['id']:
                abgelehnt += 1; continue
            # Nachrichten und Aufgaben ohne Projekt: nur Empfänger und Ersteller
            if row and row[2] and not row[4] and user['id'] not in (row[2], row[3]):
                abgelehnt += 1; continue
            # Projektdaten: nur Mitglieder (bisheriges und neues Projekt)
            neues_projekt = typ == 'proj' and not row
            for pk in {p for p in (projekt, row[4] if row else None) if p}:
                if pk in meine or (neues_projekt and pk == oid):
                    continue
                # Altbestand: Projekt ohne Mitglieder übernimmt, wer es zuerst wieder schreibt
                if typ == 'proj' and pk == oid and not mitglieder(cur, pk):
                    mitglied_dazu(cur, pk, user['id'], 'Owner'); meine.add(pk); continue
                _warn('Änderung abgelehnt (kein Mitglied von %s): %s|%s von %s' % (pk, typ, oid[:40], user['id'])); abgelehnt += 1
                break
            else:
                an = ch.get('an') if isinstance(ch.get('an'), str) and len(ch.get('an')) <= 40 else None
                if typ == 'msg' and row and row[2]:
                    an = row[2]  # Empfänger einer Nachricht ändert sich nie
                besitzer = user['id'] if privat else (row[0] if row else user['id'])
                ver = cur.execute('SELECT NEXT VALUE FOR seq_version').fetchone()[0]
                txt = None if gel else json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
                if row:
                    cur.execute('UPDATE objekte SET daten = ?, geloescht = ?, privat = ?, besitzer = ?, projekt = ?, version = ?, geaendert = SYSUTCDATETIME(), geaendert_von = ?, empfaenger = ? WHERE typ = ? AND id = ?',
                                txt, 1 if gel else 0, privat, besitzer, projekt or (row[4] if gel else None), ver, user['id'], an if not gel else row[2], typ, oid)
                else:
                    if gel:
                        continue
                    # Neu anlegen; hat ein gleichzeitiger Speichervorgang (zweiter Tab) den Eintrag gerade angelegt, stattdessen aktualisieren
                    cur.execute('''IF EXISTS (SELECT 1 FROM objekte WITH (UPDLOCK, HOLDLOCK) WHERE typ = ? AND id = ?)
                                       UPDATE objekte SET daten = ?, geloescht = 0, privat = ?, projekt = ?, version = ?, geaendert = SYSUTCDATETIME(), geaendert_von = ?, empfaenger = ? WHERE typ = ? AND id = ?
                                   ELSE
                                       INSERT INTO objekte (typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert_von, empfaenger, ersteller) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)''',
                                typ, oid, txt, privat, projekt, ver, user['id'], an, typ, oid,
                                typ, oid, projekt, besitzer, privat, txt, ver, user['id'], an, user['id'])
                cur.execute('INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, ?, ?, ?)',
                            typ, oid, ver, 'loeschen' if gel else ('neu' if not row else 'aendern'), user['id'], txt)
                if neues_projekt:
                    mitglied_dazu(cur, oid, user['id'], 'Owner'); meine.add(oid)
                if typ == 'pmem' and not gel:
                    _pmem_abgleichen(cur, oid, daten, user); meine = projekte_von(cur, user['id'])
                n += 1
                last = ver
    return {'version': last, 'n': n, 'abgelehnt': abgelehnt}


# ---------- Lesen ----------

def sichtbar(r, uid, meine, kr):
    if r['privat']:
        return r['besitzer'] == uid
    if r['empfaenger'] and not r['projekt']:
        return uid in (r['empfaenger'], r['ersteller'])
    if r['projekt']:
        return r['projekt'] in meine
    return (r['ersteller'] or r['besitzer']) in kr


def pull(user, seit=0):
    uid = user['id']
    with db.tx() as cur:
        meine = projekte_von(cur, uid)
        kr = kreis(cur, uid)
        seit = int(seit or 0)
        # neue Mitgliedschaft bei mir oder in meinen Projekten: alles Sichtbare neu schicken
        if seit and meine:
            q = 'SELECT MAX(version) FROM projekt_mitglied WHERE projekt IN (' + ','.join('?' * len(meine)) + ')'
            mv = cur.execute(q, *meine).fetchone()[0]
            if mv and mv > seit:
                seit = 0
        cur.execute('SELECT TOP (?) typ, id, daten, geloescht, privat, besitzer, empfaenger, ersteller, projekt, geaendert_von, geaendert, version FROM objekte WHERE version > ? ORDER BY version', MAX_PULL, seit)
        rs = db.rows(cur)
        maxv = cur.execute('SELECT ISNULL(MAX(version), 0) FROM objekte').fetchone()[0]
        mmax = cur.execute('SELECT ISNULL(MAX(version), 0) FROM projekt_mitglied').fetchone()[0]
    out = []
    for r in rs:
        if not sichtbar(r, uid, meine, kr):
            continue
        if r['geloescht']:
            out.append({'typ': r['typ'], 'id': r['id'], 'geloescht': True, 'version': r['version']})
        else:
            out.append({'typ': r['typ'], 'id': r['id'], 'daten': json.loads(r['daten']) if r['daten'] else None, 'version': r['version'], 'von': r['geaendert_von'], 'zeit': r['geaendert'].isoformat() + 'Z' if r['geaendert'] else None})
    last = rs[-1]['version'] if len(rs) == MAX_PULL else max(maxv, mmax)
    return {'version': last, 'mehr': len(rs) == MAX_PULL, 'objekte': out}


def darf_datei(cur, uid, projekt, hochgeladen_von):
    if projekt:
        return projekt in projekte_von(cur, uid)
    return hochgeladen_von in kreis(cur, uid)


# ---------- Übernahme des Altbestands (einmalig beim Start) ----------

def migrieren():
    with db.tx() as cur:
        if cur.execute('SELECT COUNT(*) FROM projekt_mitglied').fetchone()[0]:
            return 0
        cur.execute("SELECT TOP 1 id FROM benutzer WHERE rolle = 'admin' ORDER BY erstellt")
        adm = cur.fetchone()
        if not adm:
            return 0
        adm = adm[0]
        cur.execute('UPDATE objekte SET ersteller = COALESCE(geaendert_von, besitzer, ?) WHERE ersteller IS NULL', adm)
        cur.execute('SELECT id, kuerzel FROM benutzer')
        by_k = {k: i for i, k in cur.fetchall()}
        n = 0
        cur.execute("SELECT typ, id, daten, ersteller FROM objekte WHERE typ IN ('proj', 'pmem') AND geloescht = 0")
        for typ, oid, daten, erst in cur.fetchall():
            if typ == 'proj':
                n += mitglied_dazu(cur, oid, erst or adm, 'Owner')
                try:
                    pl = json.loads(daten).get('pl')
                    if pl in by_k:
                        n += mitglied_dazu(cur, oid, by_k[pl], 'Owner')
                except (ValueError, AttributeError):
                    pass
            else:
                try:
                    for m in json.loads(daten):
                        if isinstance(m, list) and m and m[0] in by_k:
                            n += mitglied_dazu(cur, oid, by_k[m[0]], m[1] if len(m) > 1 else None)
                except (ValueError, TypeError):
                    pass
        # Aufgaben ohne Projekt: nur Ersteller und Verantwortlicher
        cur.execute("SELECT id, daten FROM objekte WHERE typ = 'task' AND projekt IS NULL AND empfaenger IS NULL AND geloescht = 0")
        for oid, daten in cur.fetchall():
            try:
                ow = json.loads(daten).get('owner')
            except (ValueError, AttributeError):
                ow = None
            if ow in by_k:
                cur.execute("UPDATE objekte SET empfaenger = ? WHERE typ = 'task' AND id = ?", by_k[ow], oid)
    _warn('Altbestand übernommen:', n, 'Mitgliedschaften')
    return n


def projekt_zuordnen():
    """Altdaten ohne Projektbezug nachträglich zuordnen (läuft bei jedem Start, ändert nur Fehlendes):
    Einträge gemeinsamer Ablagen, deren Kennung ein Projekt oder eine Aufgabe eines Projekts ist."""
    with db.tx() as cur:
        cur.execute("""UPDATE o SET projekt = o.id FROM objekte o
                       WHERE o.typ LIKE 'st[_]%' AND o.projekt IS NULL AND EXISTS (SELECT 1 FROM objekte p WHERE p.typ = 'proj' AND p.id = o.id)""")
        n = cur.rowcount
        cur.execute("""UPDATE o SET projekt = t.projekt FROM objekte o JOIN objekte t ON t.typ = 'task' AND (t.id = o.id OR 't:' + t.id = o.id)
                       WHERE o.typ LIKE 'st[_]%' AND o.projekt IS NULL AND t.projekt IS NOT NULL""")
        n += cur.rowcount
    if n:
        _warn('Altdaten ihrem Projekt zugeordnet:', n)
    return n


def export_all():
    with db.tx() as cur:
        cur.execute('SELECT typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert, geaendert_von FROM objekte')
        rs = db.rows(cur)
    for r in rs:
        r['geaendert'] = r['geaendert'].isoformat() if r['geaendert'] else None
    return rs
