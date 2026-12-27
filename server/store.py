"""Objektspeicher: Änderungen schreiben (push) und seit einer Version lesen (pull) – mit Datentrennung.

Wer sieht was (der Server entscheidet, nie die Oberfläche):
  privat         -> nur der Besitzer
  empfaenger     -> nur Empfänger und Ersteller (Nachrichten, Aufgaben ohne Projekt)
  projekt        -> nur Mitglieder dieses Projekts (Tabelle projekt_mitglied)
  sonst          -> nur der eigene Bereich: alle Mitglieder derselben Firma, bei Privatpersonen nur die Person selbst
                    (nie firmenfremde Projektpartner; der Bereich ist Teil des Schlüssels, Firmen überschreiben sich nie)
Schreiben in ein Projekt dürfen nur dessen Mitglieder; ein neues Projekt legt den Ersteller als Owner an.
Kommt jemand neu in ein Projekt (oder zu meinem Projekt hinzu), bekommt der Betroffene beim nächsten Abruf alles neu.
"""
import json
import sys

import abo
import db
import protokoll
import regeln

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


def rolle_im_projekt(cur, projekt, uid):
    """Projektrolle der Person (Owner, Bearbeiter, Mitwirkender, Leser, Gast) oder None, wenn sie nicht Mitglied ist."""
    r = cur.execute('SELECT rolle FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', projekt, uid).fetchone()
    return (r[0] or 'Bearbeiter') if r else None


def projekt_name(cur, projekt):
    row = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", projekt).fetchone()
    try:
        d = json.loads(row[0]) if row and row[0] else {}
    except ValueError:
        d = {}
    return (d.get('name') if isinstance(d, dict) else None) or projekt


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


def bereich_von(cur, uid):
    """Bereich einer Person: ihre Firma, sonst ihr Privatbereich."""
    cur.execute('SELECT firma_id FROM benutzer WHERE id = ?', uid)
    f = cur.fetchone()
    return f[0] if f and f[0] else 'u:' + uid


def mitglied_dazu(cur, projekt, uid, rolle=None):
    cur.execute('SELECT 1 FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', projekt, uid)
    if cur.fetchone():
        return False
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    cur.execute('INSERT INTO projekt_mitglied (projekt, benutzer_id, rolle, version) VALUES (?, ?, ?, ?)', projekt, uid, (rolle or 'Bearbeiter')[:30], ver)
    return True


def mitglied_weg(cur, projekt, uid):
    cur.execute('DELETE FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', projekt, uid)


def mitglied_aufnehmen(projekt, uid, rolle=None):
    """Beitritt (Einladung): Tabelle UND Mitgliederliste des Projekts, sonst entfernt die nächste Speicherung
    der Liste durch die Projektleitung die neue Person wieder."""
    with db.tx() as cur:
        neu = mitglied_dazu(cur, projekt, uid, rolle)
        _pmem_ergaenzen(cur, projekt, uid, rolle)
        return neu


def _pmem_ergaenzen(cur, projekt, uid, rolle):
    r = cur.execute('SELECT kuerzel FROM benutzer WHERE id = ?', uid).fetchone()
    row = cur.execute("SELECT daten FROM objekte WHERE typ = 'pmem' AND id = ? AND bereich = '' AND geloescht = 0", projekt).fetchone()
    if not r or not row:
        return
    try:
        liste = json.loads(row[0]) if row[0] else []
    except ValueError:
        return
    if not isinstance(liste, list) or any(isinstance(m, list) and m and m[0] == r[0] for m in liste):
        return
    liste.append([r[0], (rolle or 'Bearbeiter')[:30]])
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(liste, ensure_ascii=False, separators=(',', ':'))
    cur.execute("UPDATE objekte SET daten = ?, version = ?, geaendert = jetzt_utc(), geaendert_von = ? WHERE typ = 'pmem' AND id = ? AND bereich = ''", txt, ver, uid, projekt)
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES ('pmem', ?, ?, 'aendern', ?, ?)", projekt, ver, uid, txt)


FREMD_HINWEIS = 'Neue Personen kommen nur über eine Einladung ins Projekt. Wer noch nicht mit dir zusammenarbeitet, wurde nicht aufgenommen: lade die Person über „Einladen“ ein.'


def pmem_ohne_fremde(cur, user, projekt, daten):
    """Mitgliederliste vor dem Speichern: Ein echtes Konto, das weder schon Mitglied ist noch mit der speichernden Person
    zusammenarbeitet (gemeinsames Projekt oder gleiche Firma), wird aus der Liste genommen. Wer neu ist, kommt nur per
    Einladung ins Projekt. Sonst würde ein Platzhalter-Name („M. Müller“) einen Fremden aufnehmen, der sich später mit
    genau diesem Namen registriert, und der sähe das ganze Projekt."""
    if not isinstance(daten, list):
        return daten
    cur.execute('SELECT id, kuerzel FROM benutzer')
    by_k = {k: i for i, k in cur.fetchall()}
    ok = mitglieder(cur, projekt) | kreis(cur, user['id'])
    raus = [m for m in daten if isinstance(m, list) and m and isinstance(m[0], str) and m[0] in by_k and by_k[m[0]] not in ok]
    if raus:
        _warn('Mitgliederliste %s: fremde Konten nicht aufgenommen (nur per Einladung): %s' % (projekt, ', '.join(m[0] for m in raus)[:200]))
    return [m for m in daten if m not in raus]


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


# ---------- Projektleitung: ein Projekt hat nie keine, und die Projektleitung hat immer alle Rechte ----------

LEITUNG_MELDUNG = 'Ein Projekt braucht immer eine Projektleitung. Übergib die Rolle zuerst an jemand anderen.'
SYSTEM = {'id': 'system', 'kuerzel': 'System'}  # Absender automatischer Nachrichten
NACHFOLGE_RANG = {'Bearbeiter': 0, 'Mitwirkender': 1, 'Leser': 2}  # Gast wird nie automatisch Projektleitung


def projekt_firma(cur, projekt):
    """Firma des Projekts oder None (Privatprojekt). Ein Firmenprojekt hat die Firma der Person, die es angelegt hat (Tabelle projekt_firma)."""
    r = cur.execute('SELECT firma_id FROM projekt_firma WHERE projekt = ?', projekt).fetchone()
    return r[0] if r else None


def projekt_firma_setzen(cur, projekt, firma_id):
    if firma_id:
        cur.execute('INSERT INTO projekt_firma (projekt, firma_id) VALUES (?, ?) ON CONFLICT (projekt) DO NOTHING', projekt, firma_id)


def projekt_firma_nachtragen():
    """Altbestand: Projekte von Firmenpersonen bekommen ihre Firma (läuft bei jedem Start, ergänzt nur Fehlendes).
    Ein bewusst privates Projekt (art 'privat' im Projektobjekt) bleibt privat: es wird nie zur Firma gemacht."""
    with db.tx() as cur:
        zeilen = cur.execute("""SELECT o.id, b.firma_id, o.daten FROM objekte o JOIN benutzer b ON b.id = COALESCE(o.ersteller, o.besitzer)
                                WHERE o.typ = 'proj' AND o.bereich = '' AND b.firma_id IS NOT NULL
                                  AND NOT EXISTS (SELECT 1 FROM projekt_firma f WHERE f.projekt = o.id)""").fetchall()
        n = 0
        for pk, fid, txt in zeilen:
            try:
                daten = json.loads(txt) if txt else None
            except ValueError:
                daten = None
            if art_aus_daten(daten) == 'privat':
                continue
            cur.execute('INSERT INTO projekt_firma (projekt, firma_id) VALUES (?, ?) ON CONFLICT (projekt) DO NOTHING', pk, fid)
            n += cur.rowcount
        return n


# ---------- Projektart: Firmenprojekt oder privates Projekt ----------

def art_aus_daten(daten):
    """'privat', 'firma' oder None (Altbestand ohne Angabe) aus dem Projektobjekt."""
    a = daten.get('art') if isinstance(daten, dict) else None
    return a if a in ('privat', 'firma') else None


def projekt_art_neu(user, daten):
    """Art beim ERSTEN Anlegen: Personen ohne Firma legen immer private Projekte an. Mit Firma gilt die Wahl 'privat', sonst Firmenprojekt (Standard)."""
    if not user.get('firma_id') or art_aus_daten(daten) == 'privat':
        return 'privat'
    return 'firma'


def projekt_art(cur, projekt):
    """Art eines bestehenden Projekts: 'firma', wenn es in projekt_firma steht, sonst 'privat'. Die Tabelle ist maßgeblich."""
    return 'firma' if projekt_firma(cur, projekt) else 'privat'


def projekt_in_firma_umwandeln(cur, user, projekt):
    """Projektleitung macht ein privates Projekt zum Firmenprojekt ihrer eigenen Firma. Nur von Privat zu Firma, nie zurück (Firmendaten bleiben der Firma).
    Gibt (None, Hinweis) bei Erfolg zurück, sonst (Statuscode, Grund)."""
    if not user.get('firma_id'):
        return 403, 'Du gehörst zu keiner Firma. Nur Mitglieder einer Firma können ein Projekt in ein Firmenprojekt umwandeln.'
    daten = _json_objekt(cur, 'proj', projekt)
    if daten is None:
        return 404, 'Dieses Projekt gibt es nicht.'
    if rolle_im_projekt(cur, projekt, user['id']) != 'Owner':
        return 403, 'Das darf nur die Projektleitung.'
    if projekt_firma(cur, projekt):
        return 409, 'Dieses Projekt gehört schon zu einer Firma. Ein Firmenprojekt wird nie wieder privat, damit Firmendaten der Firma bleiben.'
    projekt_firma_setzen(cur, projekt, user['firma_id'])
    daten['art'] = 'firma'
    _json_schreiben(cur, 'proj', projekt, daten)
    protokoll.protokoll('projekt.in_firma', akteur=user['id'], firma=user['firma_id'], ziel_typ='projekt', ziel_id=projekt, ziel_name=daten.get('name') or projekt, cur=cur)
    return None, 'Das Projekt gehört jetzt zur Firma.'


def ist_firmen_admin(user, firma_id):
    return bool(firma_id) and user.get('firma_id') == firma_id and user.get('firma_rolle') == 'admin'


def uebernehmen_darf(cur, user, pk, ersteller=None, besitzer=None, gefunden=None):
    """Ein Projekt ohne Mitglieder übernimmt nur, wer es angelegt hat (oder bei Firmenprojekten ein Firmen-Admin derselben Firma).
    Gibt None zurück, wenn es erlaubt ist, sonst den Grund. Existiert das Projekt auf dem Server noch gar nicht (gefunden=False),
    ist es erlaubt: Projektschlüssel entstehen zufällig in der App, nur Mitglieder und Eingeladene kennen sie."""
    if gefunden is None:
        r = cur.execute("SELECT ersteller, besitzer FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
        gefunden = bool(r)
        ersteller, besitzer = (r[0], r[1]) if r else (None, None)
    if not gefunden or user['id'] in (ersteller, besitzer) or ist_firmen_admin(user, projekt_firma(cur, pk)):
        return None
    return 'Dieses Projekt hat keine Mitglieder mehr. Übernehmen kann es nur, wer es angelegt hat' + (', oder ein Firmen-Admin.' if projekt_firma(cur, pk) else '.')


def aktive_leitung(cur, projekt, ausser=()):
    """Personen mit Rolle Projektleitung (Owner), deren Konto aktiv ist."""
    return [r[0] for r in cur.execute("SELECT m.benutzer_id FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id "
                                      "WHERE m.projekt = ? AND m.rolle = 'Owner' AND b.aktiv = 1 AND m.benutzer_id <> ALL(?)", projekt, list(ausser)).fetchall()]


def leitung_grund(cur, projekt, daten):
    """Prüft eine neue Mitgliederliste (pmem) VOR dem Speichern: bliebe das Projekt ohne Projektleitung, kommt der Ablehnungsgrund zurück."""
    if not isinstance(daten, list):
        return None
    cur.execute('SELECT id, kuerzel, aktiv FROM benutzer')
    bekannt = {k: (i, a) for i, k, a in cur.fetchall()}
    soll = {}
    for m in daten:
        if isinstance(m, list) and m and isinstance(m[0], str) and m[0] in bekannt:
            soll[bekannt[m[0]][0]] = (m[1] if len(m) > 1 and isinstance(m[1], str) else None, bool(bekannt[m[0]][1]))
    if not soll:
        return None  # _pmem_abgleichen ändert bei einer Liste ohne bekannte Personen nichts
    return None if any(r == 'Owner' and aktiv for r, aktiv in soll.values()) else LEITUNG_MELDUNG


def _json_objekt(cur, typ, pk):
    row = cur.execute("SELECT daten FROM objekte WHERE typ = ? AND id = ? AND bereich = '' AND geloescht = 0", typ, pk).fetchone()
    try:
        return json.loads(row[0]) if row and row[0] else None
    except ValueError:
        return None


def _json_schreiben(cur, typ, pk, daten):
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
    cur.execute("UPDATE objekte SET daten = ?, version = ?, geaendert = jetzt_utc(), geaendert_von = NULL WHERE typ = ? AND id = ? AND bereich = ''", txt, ver, typ, pk)
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, 'aendern', NULL, ?)", typ, pk, ver, txt)


def _kuerzel(cur, uid):
    r = cur.execute('SELECT kuerzel FROM benutzer WHERE id = ?', uid).fetchone()
    return r[0] if r else None


def _pmem_rolle(cur, projekt, uid, rolle):
    """Rolle einer Person in der Mitgliederliste (pmem) des Projekts setzen; fehlt sie dort, wird sie ergänzt."""
    kz, liste = _kuerzel(cur, uid), _json_objekt(cur, 'pmem', projekt)
    if not kz or not isinstance(liste, list):
        return
    gefunden = False
    for m in liste:
        if isinstance(m, list) and m and m[0] == kz:
            while len(m) < 2:
                m.append('')
            m[1] = rolle; gefunden = True
    if not gefunden:
        liste.append([kz, rolle])
    _json_schreiben(cur, 'pmem', projekt, liste)


def pmem_entfernen(cur, projekt, uid):
    """Person aus der Mitgliederliste (pmem) streichen (Konto gelöscht), damit die nächste Speicherung sie nicht wieder einträgt."""
    kz, liste = _kuerzel(cur, uid), _json_objekt(cur, 'pmem', projekt)
    if kz and isinstance(liste, list):
        neu = [m for m in liste if not (isinstance(m, list) and m and m[0] == kz)]
        if len(neu) != len(liste):
            _json_schreiben(cur, 'pmem', projekt, neu)


def rolle_setzen(cur, projekt, uid, rolle):
    """Rolle in Tabelle UND Mitgliederliste ändern (Person wird bei Bedarf Mitglied)."""
    if not mitglied_dazu(cur, projekt, uid, rolle):
        cur.execute('UPDATE projekt_mitglied SET rolle = ? WHERE projekt = ? AND benutzer_id = ?', rolle[:30], projekt, uid)
    _pmem_rolle(cur, projekt, uid, rolle)


def _leitung_nachricht(cur, projekt, neu_uid, neu_msg, firma_id):
    pname = projekt_name(cur, projekt)
    neu = db.rows(cur.execute('SELECT id, kuerzel, name FROM benutzer WHERE id = ?', neu_uid))
    if not neu:
        return
    neu = neu[0]
    grund = 'weil die bisherige Projektleitung nicht mehr dabei ist.'
    _nachricht(cur, SYSTEM, neu, 'projekt', 'Du bist jetzt Projektleitung von „' + pname + '“', 'Du bist jetzt Projektleitung von ' + pname + ', ' + grund, pname, {'proj': projekt}, neu_msg)
    if firma_id:
        for a in db.rows(cur.execute("SELECT id, kuerzel, name FROM benutzer WHERE firma_id = ? AND firma_rolle = 'admin' AND aktiv = 1 AND id <> ?", firma_id, neu_uid)):
            _nachricht(cur, SYSTEM, a, 'projekt', neu['name'] + ' ist jetzt Projektleitung von „' + pname + '“',
                       neu['name'] + ' ist jetzt Projektleitung von ' + pname + ', ' + grund + ' Du kannst das ändern.', pname, {'proj': projekt}, neu_msg)


def _leitung_verlauf(cur, projekt, uid, art, daten=None):
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES ('projektleitung', ?, ?, 'aendern', NULL, ?)", projekt, ver,
                json.dumps(dict(daten or {}, neu=uid, art=art), ensure_ascii=False))


def _zur_leitung(cur, projekt, uid, neu_msg, art, melden=True):
    rolle_setzen(cur, projekt, uid, 'Owner')
    kz = _kuerzel(cur, uid)
    p = _json_objekt(cur, 'proj', projekt)
    if isinstance(p, dict) and kz and p.get('pl') != kz:  # die Anzeige „Projektleitung“ im Projekt folgt
        p['pl'] = kz
        _json_schreiben(cur, 'proj', projekt, p)
    _leitung_verlauf(cur, projekt, uid, art)
    fid = projekt_firma(cur, projekt)
    if fid and art == 'nachfolge':  # automatisch nachbesetzt (kein Mensch als Akteur); Festlegen und Übergabe protokolliert der Aufrufer mit seinem Namen
        protokoll.protokoll('projekt.leitung_nachfolge', firma=fid, ziel_typ='projekt', ziel_id=projekt, ziel_name=projekt_name(cur, projekt), details={'person': uid}, cur=cur)
    if melden:
        _leitung_nachricht(cur, projekt, uid, neu_msg, projekt_firma(cur, projekt))


def nachfolger(cur, projekt, ausser=()):
    """Wer Projektleitung wird, wenn sie fehlt: höchste Rolle zuerst (Bearbeiter, Mitwirkender, Leser; nie Gast), bei Gleichstand wer am längsten Mitglied ist.
    Firmenprojekt: nur aktive Mitglieder derselben Firma, sonst der dienstälteste aktive Firmen-Admin. Privatprojekt: jedes aktive Mitglied."""
    fid = projekt_firma(cur, projekt)
    q = ("SELECT m.benutzer_id FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE m.projekt = ? AND b.aktiv = 1 AND b.rolle <> 'gast' "
         "AND COALESCE(m.rolle, 'Bearbeiter') IN ('Bearbeiter', 'Mitwirkender', 'Leser') AND m.benutzer_id <> ALL(?)" + (' AND b.firma_id = ?' if fid else '')
         + " ORDER BY CASE COALESCE(m.rolle, 'Bearbeiter') WHEN 'Bearbeiter' THEN 0 WHEN 'Mitwirkender' THEN 1 ELSE 2 END, m.seit, m.version, b.erstellt, b.id LIMIT 1")
    r = cur.execute(q, *([projekt, list(ausser)] + ([fid] if fid else []))).fetchone()
    if r:
        return r[0]
    if fid:
        r = cur.execute("SELECT id FROM benutzer WHERE firma_id = ? AND firma_rolle = 'admin' AND aktiv = 1 AND rolle <> 'gast' AND id <> ALL(?) ORDER BY erstellt, id LIMIT 1", fid, list(ausser)).fetchone()
        return r[0] if r else None
    return None


def nachfolge(cur, projekt, neu_msg, ausser=(), abstufen=()):
    """Hat das Projekt keine aktive Projektleitung (außer den Personen in ausser), wird jemand anderes Projektleitung.
    abstufen: Personen, die dabei Bearbeiter werden (sie bleiben Mitglied). Gibt die neue Projektleitung zurück oder None."""
    if aktive_leitung(cur, projekt, ausser):
        return None
    neu = nachfolger(cur, projekt, ausser)
    if not neu:
        return None
    for uid in abstufen:
        rolle_setzen(cur, projekt, uid, 'Bearbeiter')
    _zur_leitung(cur, projekt, neu, neu_msg, 'nachfolge')
    return neu


def nachfolge_fuer_konto(cur, uid, neu_msg, projekte=None):
    """Konto gelöscht oder deaktiviert (danach aufrufen): in allen Projekten, in denen die Person Projektleitung war, für Ersatz sorgen."""
    if projekte is None:
        projekte = [r[0] for r in cur.execute("SELECT projekt FROM projekt_mitglied WHERE benutzer_id = ? AND rolle = 'Owner'", uid).fetchall()]
    return [pk for pk in projekte if nachfolge(cur, pk, neu_msg)]


def firma_verlassen(cur, uid, firma_id, neu_msg):
    """Person verlässt die Firma (danach aufrufen): ist sie die letzte Projektleitung eines Firmenprojekts dieser Firma, folgt die Firmen-Nachfolge.
    Sie bleibt Mitglied des Projekts, aber als Bearbeiter."""
    pks = [r[0] for r in cur.execute("SELECT m.projekt FROM projekt_mitglied m JOIN projekt_firma f ON f.projekt = m.projekt "
                                     "WHERE m.benutzer_id = ? AND m.rolle = 'Owner' AND f.firma_id = ?", uid, firma_id).fetchall()]
    return [pk for pk in pks if nachfolge(cur, pk, neu_msg, ausser=(uid,), abstufen=(uid,))]


def leitung_festlegen(cur, projekt, uid, neu_msg, bisherige_behalten=False):
    """Firmen-Admin legt die Projektleitung eines Firmenprojekts neu fest: uid wird Projektleitung, die bisherigen werden Bearbeiter (oder bleiben)."""
    if not bisherige_behalten:
        for alt in aktive_leitung(cur, projekt, (uid,)) + [r[0] for r in cur.execute("SELECT m.benutzer_id FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id "
                                                                                    "WHERE m.projekt = ? AND m.rolle = 'Owner' AND b.aktiv = 0", projekt).fetchall()]:
            rolle_setzen(cur, projekt, alt, 'Bearbeiter')
    _zur_leitung(cur, projekt, uid, neu_msg, 'festgelegt', melden=True)


def leitung_reparieren():
    """Altbestand: Projekte mit Mitgliedern, aber ohne aktive Projektleitung, bekommen nach derselben Regel eine (läuft bei jedem Start)."""
    neu_msg, n = [], 0
    with db.tx() as cur:
        pks = [r[0] for r in cur.execute("SELECT DISTINCT m.projekt FROM projekt_mitglied m JOIN objekte o ON o.typ = 'proj' AND o.id = m.projekt AND o.bereich = '' AND o.geloescht = 0 "
                                         "WHERE NOT EXISTS (SELECT 1 FROM projekt_mitglied l JOIN benutzer b ON b.id = l.benutzer_id WHERE l.projekt = m.projekt AND l.rolle = 'Owner' AND b.aktiv = 1)").fetchall()]
        for pk in pks:
            n += 1 if nachfolge(cur, pk, neu_msg) else 0
    nachrichten_senden(neu_msg)
    if n:
        _warn('Projekte ohne Projektleitung repariert:', n)
    return n


def nachrichten_senden(neu_msg):
    if neu_msg:
        import benachrichtigung
        benachrichtigung.neue_nachrichten(neu_msg)


# ---------- Schreiben ----------

# ---------- Zuweisung und @-Erwähnung: der Server benachrichtigt (nicht mehr der Browser) ----------

def _person(cur, uid_writer, name):
    """Kürzel, Name oder „Nachname, Vorname“ → Benutzer im Kreis der schreibenden Person (Firma, gemeinsame Projekte)."""
    n = (name or '').strip().lower()
    if not n or n == 'du':
        return None
    kr = kreis(cur, uid_writer)
    for u in db.rows(cur.execute('SELECT id, kuerzel, name, email FROM benutzer WHERE id = ANY(?) AND aktiv = 1', list(kr))):
        teile = (u['name'] or '').split()
        varianten = {u['kuerzel'].lower(), (u['name'] or '').lower(), (u['email'] or '').lower()}
        if len(teile) > 1:
            varianten.add((teile[-1] + ', ' + ' '.join(teile[:-1])).lower())
        if n in varianten:
            return u
    return None


def _nachricht(cur, von, an, typ, titel, text, ctx, ref, neu_msg):
    import uuid as _u
    mid = 'm' + _u.uuid4().hex[:14]
    d = {'id': mid, 'an': an['kuerzel'], 'von': von['kuerzel'], 'typ': typ, 'titel': titel[:300], 'text': (text or '')[:2000], 'ctx': ctx or '', 'ref': ref or {},
         'at': cur.execute('SELECT jetzt_utc()').fetchone()[0].isoformat(timespec='seconds') + 'Z'}
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    cur.execute("INSERT INTO objekte (typ, id, besitzer, privat, daten, geloescht, version, geaendert_von, empfaenger, ersteller, bereich) VALUES ('msg', ?, ?, 0, ?, 0, ?, ?, ?, ?, '')",
                mid, von['id'], txt, ver, von['id'], an['id'], von['id'])
    neu_msg.append((an['id'], d, von['id']))


ERWAEHNUNG = __import__('re').compile(r'@([^\s@,;:!?()]+(?:,\s*[^\s@,;:!?()]+)?(?:\s+[A-ZÄÖÜ][^\s@,;:!?()]*)?)')


def _zuweisung_und_erwaehnung(cur, user, typ, oid, pk, daten, alt, neu_msg):
    if typ == 'task' and isinstance(daten, dict):
        ow = daten.get('owner')
        alt_ow = alt.get('owner') if isinstance(alt, dict) else None
        if ow and ow != user.get('kuerzel') and ow != alt_ow:
            p = _person(cur, user['id'], ow)
            if p and p['id'] != user['id']:
                pname = ''
                if pk:
                    if p['id'] not in mitglieder(cur, pk):
                        r = cur.execute('SELECT rolle FROM projekt_mitglied WHERE projekt = ? AND benutzer_id = ?', pk, user['id']).fetchone()
                        if r and r[0] in ('Owner', 'Bearbeiter') and abo.teilen_ok(cur, pk, {p['id']}):
                            mitglied_dazu(cur, pk, p['id'], 'Bearbeiter')
                            _pmem_ergaenzen(cur, pk, p['id'], 'Bearbeiter')
                    pr = cur.execute("SELECT daten FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = ''", pk).fetchone()
                    try:
                        pname = (json.loads(pr[0]) or {}).get('name', '') if pr and pr[0] else ''
                    except ValueError:
                        pname = ''
                t = daten.get('title') or 'Aufgabe'
                due = daten.get('due') or ''
                _nachricht(cur, user, p, 'zuweisung', user['kuerzel'] + ' hat dir eine Aufgabe gegeben: ' + t,
                           'Aufgabe „' + t + '“' + (' im Projekt „' + pname + '“' if pname else '') + (', fällig ' + due[8:10] + '.' + due[5:7] + '.' if len(due) >= 10 else '') + '.',
                           pname, {'task': oid}, neu_msg)
    elif typ == 'st_comments' and isinstance(daten, list):
        alt_s = {json.dumps(z, sort_keys=True) for z in (alt or [])} if isinstance(alt, list) else set()
        task, _ = _aufgabe(cur, oid, user['id'])
        tt = (task or {}).get('title', '')
        for cm in daten:
            if json.dumps(cm, sort_keys=True) in alt_s:
                continue
            text = cm[2] if isinstance(cm, list) and len(cm) > 2 else (cm.get('text') or cm.get('t') or '') if isinstance(cm, dict) else ''
            gesehen = {user['id']}
            for treffer in ERWAEHNUNG.findall(str(text)):
                p = _person(cur, user['id'], treffer) or _person(cur, user['id'], treffer.split()[0] if treffer.split() else '')
                if p and p['id'] not in gesehen:
                    gesehen.add(p['id'])
                    _nachricht(cur, user, p, 'erwaehnung', user['kuerzel'] + ' hat dich erwähnt' + (': ' + tt if tt else ''), str(text), '', {'task': oid} if tt else {}, neu_msg)
            # Zuständige und Mitwirkende der Aufgabe erfahren von neuen Kommentaren (ohne Doppelte)
            if task:
                for k in [task.get('owner')] + list(task.get('co') or []):
                    p = _person(cur, user['id'], k) if isinstance(k, str) else None
                    if p and p['id'] not in gesehen:
                        gesehen.add(p['id'])
                        _nachricht(cur, user, p, 'kommentar', user['kuerzel'] + ' hat kommentiert: ' + tt, str(text), '', {'task': oid}, neu_msg)
    elif typ == 'st_done' and daten is True and alt is not True:
        task, ersteller = _aufgabe(cur, oid, user['id'])
        if task and ersteller and ersteller != user['id']:
            r = db.rows(cur.execute('SELECT id, kuerzel, name, email FROM benutzer WHERE id = ? AND aktiv = 1', ersteller))
            if r:
                _nachricht(cur, user, r[0], 'erledigt', user['kuerzel'] + ' hat erledigt: ' + (task.get('title') or 'Aufgabe'),
                           'Die Aufgabe „' + (task.get('title') or '') + '“, die du angelegt hast, ist erledigt.', '', {'task': oid}, neu_msg)


def _aufgabe(cur, oid, uid):
    tr = cur.execute("SELECT daten, ersteller FROM objekte WHERE typ = 'task' AND id = ? AND bereich IN (?, '') ORDER BY bereich DESC LIMIT 1", oid, bereich_von(cur, uid)).fetchone()
    try:
        d = json.loads(tr[0]) if tr and tr[0] else None
    except ValueError:
        d = None
    return (d if isinstance(d, dict) else None), (tr[1] if tr else None)


def zusammenfuehren(basis, theirs, mine):
    """Drei-Wege-Abgleich für Objekte (dict): Felder, die ich gegenüber meinem Ausgangsstand geändert habe,
    kommen von mir, alle anderen vom neueren Stand auf dem Server. Sonst (keine dicts) gewinnt mein Stand."""
    if not (isinstance(basis, dict) and isinstance(theirs, dict) and isinstance(mine, dict)) or theirs == basis:
        return mine, False
    out = dict(theirs)
    for k in set(mine) | set(basis):
        if mine.get(k, _FEHLT) != basis.get(k, _FEHLT):
            if k in mine:
                out[k] = mine[k]
            else:
                out.pop(k, None)
    return out, True


_FEHLT = object()


def _protokoll_projekt(cur, user, typ, oid, gel, daten, alt, hat_alt):
    """Änderungsprotokoll: Firmenprojekt gelöscht, archiviert oder aus dem Archiv geholt (nur Art, Name und Person, nie Inhalte). Archiv steht im Projekt
    (archived) und in den Projekteinstellungen (st_psetBy); wer beides in einem Zug ändert, steht nur einmal im Protokoll."""
    fid = projekt_firma(cur, oid)
    if not fid:
        return
    name = (alt.get('name') if typ == 'proj' and isinstance(alt, dict) else None) or projekt_name(cur, oid)
    if typ == 'proj' and gel:
        if hat_alt:
            protokoll.protokoll('projekt.geloescht', akteur=user['id'], firma=fid, ziel_typ='projekt', ziel_id=oid, ziel_name=name, cur=cur)
    elif isinstance(daten, dict) and bool(daten.get('archived')) != bool(alt.get('archived') if isinstance(alt, dict) else False):
        protokoll.protokoll('projekt.archiviert' if daten.get('archived') else 'projekt.wiederhergestellt', akteur=user['id'], firma=fid,
                            ziel_typ='projekt', ziel_id=oid, ziel_name=name, cur=cur, entprellen=15)


def push(user, changes):
    """changes: [{typ, id, daten (None = gelöscht), projekt?, privat?, an?}] -> {version, n, abgelehnt}"""
    n, abgelehnt, last, zusammen = 0, 0, None, 0
    hinweise, pmem_korrigiert = [], []  # Mitgliederliste vom Server gekürzt: Hinweis und gültiger Stand zurück
    gruende, zurueck = [], []  # abgelehnte Änderungen: Grund für die Anzeige, gültiger Stand für den Browser

    def ablehnen(grund, typ, oid, alt_daten=None, alt_version=None):
        nonlocal abgelehnt
        abgelehnt += 1
        if grund and grund not in gruende:
            gruende.append(grund)
        # gültigen Stand zurück; ohne Inhalt, wenn die Person ihn nicht sehen darf (alt_daten None)
        zurueck.append({'typ': typ, 'id': oid, 'daten': alt_daten, 'version': alt_version} if alt_daten is not None else {'typ': typ, 'id': oid, 'geloescht': True})

    neu_msg = []  # neue Nachrichten -> nach dem Speichern auch per Mail
    import webhooks
    hk = webhooks.Sammler()  # Ereignisse für Teams/Slack/… -> nach dem Speichern
    import automatik
    ak = automatik.Sammler()  # Automatisierungen des Projekts -> nach dem Speichern
    abo_cache = {}
    with db.tx() as cur:
        meine = projekte_von(cur, user['id'])
        mein_bereich = bereich_von(cur, user['id'])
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
            projekt = ch.get('projekt') if isinstance(ch.get('projekt'), str) and ch.get('projekt') else None
            if typ in ('proj', 'pmem'):
                projekt = oid
            an0 = ch.get('an') if isinstance(ch.get('an'), str) and len(ch.get('an')) <= 40 else None
            # vorhandener Eintrag: zuerst im eigenen Bereich, sonst ohne Bereich (Projekt, privat, Empfänger)
            cur.execute("SELECT besitzer, privat, empfaenger, ersteller, projekt, bereich, daten, geloescht, version FROM objekte WHERE typ = ? AND id = ? AND bereich IN (?, '') ORDER BY bereich DESC LIMIT 1",
                        typ, oid, mein_bereich)
            row = cur.fetchone()
            bereich = row[5] if row else ('' if (privat or projekt or an0) else mein_bereich)
            # private Objekte darf nur der Besitzer ändern
            if row and row[1] and row[0] and row[0] != user['id']:
                ablehnen('Private Einträge kann nur ihr Besitzer ändern.', typ, oid); continue
            # Nachrichten und Aufgaben ohne Projekt: nur Empfänger und Ersteller
            if row and row[2] and not row[4] and user['id'] not in (row[2], row[3]):
                ablehnen('Diesen Eintrag sehen nur Empfänger und Ersteller.', typ, oid); continue
            # Projektdaten: nur Mitglieder (bisheriges und neues Projekt)
            neues_projekt = typ == 'proj' and not row
            for pk in {p for p in (projekt, row[4] if row else None) if p}:
                if pk in meine or (neues_projekt and pk == oid):
                    continue
                # Altbestand: Projekt ohne Mitglieder übernimmt nur, wer es angelegt hat (oder ein Firmen-Admin der Firma des Projekts)
                if typ == 'proj' and pk == oid and not mitglieder(cur, pk) and uebernehmen_darf(cur, user, pk, row[3] if row else None, row[0] if row else None, gefunden=bool(row)) is None:
                    mitglied_dazu(cur, pk, user['id'], 'Owner'); meine.add(pk); continue
                _warn('Änderung abgelehnt (kein Mitglied von %s): %s|%s von %s' % (pk, typ, oid[:40], user['id']))
                ablehnen('Ohne Berechtigung: du bist kein Mitglied dieses Projekts.', typ, oid)
                break
            else:
                an = an0
                if typ == 'msg' and row and row[2]:
                    an = row[2]  # Empfänger einer Nachricht ändert sich nie
                besitzer = user['id'] if privat else (row[0] if row else user['id'])
                hat_alt = bool(row) and not row[7]
                try:
                    alt = json.loads(row[6]) if hat_alt and row[6] else None
                except ValueError:
                    alt = None
                # gleichzeitige Änderung eines anderen: feldweise zusammenführen statt überschreiben
                z = 0
                if hat_alt and not gel and alt is not None and 'vorher' in ch:
                    daten, z = zusammenfuehren(ch.get('vorher'), alt, daten)
                # Abo: Projekte teilen nur mit Firmen-Tarif; abgelaufen -> geteilte Projekte schreibgeschützt
                grund = abo.neues_projekt_grund(cur, user['id']) if neues_projekt else abo.push_grund(cur, user, typ, projekt or (row[4] if row else None), daten, abo_cache)
                if grund:
                    ablehnen(grund, typ, oid, alt if hat_alt else None, row[8] if hat_alt else None)
                    continue
                # Geschäftsregeln (Termin-Toleranz, Leitungsentscheidungen, Mitglieder, Projektplan)
                grund = regeln.pruefen(cur, user, typ, oid, projekt or (row[4] if row else None), daten, alt, hat_alt) \
                    or automatik.pruefen(cur, user, typ, projekt or (row[4] if row else None), daten, alt)
                if grund:
                    ablehnen(grund, typ, oid, alt if hat_alt else None, row[8] if hat_alt else None)
                    continue
                # Letzte Projektleitung schützen: prüfen, bevor die Mitgliederliste gespeichert wird (Objekt und Tabelle bleiben stimmig)
                if typ == 'pmem' and not gel:
                    vorher_n = len(daten) if isinstance(daten, list) else 0
                    daten = pmem_ohne_fremde(cur, user, oid, daten)
                    if isinstance(daten, list) and len(daten) < vorher_n:
                        pmem_korrigiert.append(oid)
                        if FREMD_HINWEIS not in hinweise:
                            hinweise.append(FREMD_HINWEIS)
                    grund = leitung_grund(cur, oid, daten)
                    if grund:
                        ablehnen(grund, typ, oid, alt if hat_alt else None, row[8] if hat_alt else None)
                        continue
                zusammen += z
                if typ == 'st_rulesBy' and not gel:
                    daten = automatik.normalisieren(user, daten, alt)
                # Projektart (Firma oder privat): der Server entscheidet beim ersten Anlegen; später ändert sich das Feld nie über die Synchronisierung
                art = None
                if typ == 'proj' and not gel and isinstance(daten, dict):
                    art = projekt_art_neu(user, daten) if neues_projekt else projekt_art(cur, oid)
                    daten['art'] = art
                # Aufgaben-Kennung („RP-101“) vergibt der Server: eindeutig je Projekt, danach unveränderlich (Grundlage für Git)
                pk_eff = projekt or (row[4] if row else None)
                if typ == 'task' and pk_eff and not gel:
                    import git
                    daten = git.kennung_vergeben(cur, pk_eff, oid, daten, alt)
                # Anforderungen und Testfälle: Kennung („REQ-001“, „TF-001“) eindeutig je Projekt, nach dem Löschen nie neu vergeben
                if typ in ('li_anf', 'li_tf') and pk_eff and not gel:
                    import anforderungen
                    daten = anforderungen.nummer_vergeben(cur, typ, pk_eff, oid, daten, alt if hat_alt else None, user)
                ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
                txt = None if gel else json.dumps(daten, ensure_ascii=False, separators=(',', ':'))
                if row:
                    cur.execute('UPDATE objekte SET daten = ?, geloescht = ?, privat = ?, besitzer = ?, projekt = ?, version = ?, geaendert = jetzt_utc(), geaendert_von = ?, empfaenger = ? WHERE typ = ? AND id = ? AND bereich = ?',
                                txt, 1 if gel else 0, privat, besitzer, projekt or (row[4] if gel else None), ver, user['id'], an if not gel else row[2], typ, oid, bereich)
                else:
                    if gel:
                        continue
                    # Neu anlegen; hat ein gleichzeitiger Speichervorgang (zweiter Tab) den Eintrag gerade angelegt, stattdessen aktualisieren
                    cur.execute('''INSERT INTO objekte (typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert_von, empfaenger, ersteller, bereich)
                                   VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
                                   ON CONFLICT (typ, id, bereich) DO UPDATE SET daten = EXCLUDED.daten, geloescht = 0, privat = EXCLUDED.privat,
                                       projekt = EXCLUDED.projekt, version = EXCLUDED.version, geaendert = jetzt_utc(),
                                       geaendert_von = EXCLUDED.geaendert_von, empfaenger = EXCLUDED.empfaenger''',
                                typ, oid, projekt, besitzer, privat, txt, ver, user['id'], an, user['id'], bereich)
                cur.execute('INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES (?, ?, ?, ?, ?, ?)',
                            typ, oid, ver, 'loeschen' if gel else ('neu' if not row else 'aendern'), user['id'], txt)
                if typ in ('proj', 'st_psetBy'):
                    _protokoll_projekt(cur, user, typ, oid, gel, daten, alt, hat_alt)
                if typ == 'msg' and not row and not gel and an:
                    neu_msg.append((an, daten, user['id']))
                if not gel and typ in ('task', 'st_comments', 'st_done'):
                    _zuweisung_und_erwaehnung(cur, user, typ, oid, pk_eff, daten, alt, neu_msg)
                if not gel:
                    hk.pruefen(cur, user, typ, oid, pk_eff, daten, alt, not hat_alt)
                    ak.pruefen(cur, user, typ, oid, pk_eff, daten, alt, not hat_alt)
                if typ == 'st_rulesBy' and not gel and daten != ch.get('daten'):
                    zurueck.append({'typ': typ, 'id': oid, 'daten': daten, 'version': ver})  # Kennung und „von“ vom Server zurück in den Browser
                if neues_projekt:
                    mitglied_dazu(cur, oid, user['id'], 'Owner'); meine.add(oid)
                    if art == 'firma':
                        projekt_firma_setzen(cur, oid, user.get('firma_id'))
                if typ == 'pmem' and not gel:
                    _pmem_abgleichen(cur, oid, daten, user); meine = projekte_von(cur, user['id'])
                    if oid in pmem_korrigiert:
                        zurueck.append({'typ': typ, 'id': oid, 'daten': daten, 'version': ver})
                n += 1
                last = ver
    if neu_msg:
        import benachrichtigung
        benachrichtigung.neue_nachrichten(neu_msg)
    try:
        webhooks.ausloesen(hk.ev)
    except Exception as e:  # Webhooks dürfen das Speichern nie stören
        _warn('Webhooks nicht ausgelöst:', str(e)[:200])
    try:
        automatik.ausfuehren(ak.ev)
    except Exception as e:  # Automatisierungen dürfen das Speichern nie stören
        _warn('Automatisierungen nicht ausgeführt:', str(e)[:200])
    return {'version': last, 'n': n, 'abgelehnt': abgelehnt, 'zusammengefuehrt': zusammen, 'gruende': gruende[:5], 'zurueck': zurueck[:200], 'hinweise': hinweise[:5]}


# ---------- Lesen ----------

def sichtbar(r, uid, meine, mein_bereich):
    """Zweite Prüfung in Python (die erste macht die SQL-Abfrage in pull)."""
    if r['privat']:
        return r['besitzer'] == uid
    if r['empfaenger'] and not r['projekt']:
        return uid in (r['empfaenger'], r['ersteller'])
    if r['projekt']:
        return r['projekt'] in meine
    return bool(r.get('bereich')) and r['bereich'] == mein_bereich


# Sichtbarkeit als SQL (gleiche Regeln wie sichtbar); Parameter: uid, meine (Liste), uid, uid, mein_bereich
SICHTBAR_SQL = '''((privat = 1 AND besitzer = ?)
    OR (privat = 0 AND projekt IS NOT NULL AND projekt = ANY(?))
    OR (privat = 0 AND projekt IS NULL AND empfaenger IS NOT NULL AND (empfaenger = ? OR ersteller = ?))
    OR (privat = 0 AND projekt IS NULL AND empfaenger IS NULL AND bereich <> '' AND bereich = ?))'''


def pull(user, seit=0):
    uid = user['id']
    with db.tx() as cur:
        meine = projekte_von(cur, uid)
        mein_bereich = bereich_von(cur, uid)
        seit = int(seit or 0)
        # neue Mitgliedschaft bei mir oder in meinen Projekten: alles Sichtbare neu schicken
        if seit and meine:
            q = 'SELECT MAX(version) FROM projekt_mitglied WHERE projekt IN (' + ','.join('?' * len(meine)) + ')'
            mv = cur.execute(q, *meine).fetchone()[0]
            if mv and mv > seit:
                seit = 0
        # nur Sichtbares aus der Datenbank holen (nicht alle Mandanten lesen und in Python filtern)
        cur.execute('SELECT typ, id, daten, geloescht, privat, besitzer, empfaenger, ersteller, projekt, bereich, geaendert_von, geaendert, version FROM objekte '
                    'WHERE version > ? AND ' + SICHTBAR_SQL + ' ORDER BY version LIMIT ?', seit, uid, list(meine), uid, uid, mein_bereich, MAX_PULL)
        rs = db.rows(cur)
        maxv = cur.execute('SELECT COALESCE(MAX(version), 0) FROM objekte').fetchone()[0]
        mmax = cur.execute('SELECT COALESCE(MAX(version), 0) FROM projekt_mitglied').fetchone()[0]
    out = []
    for r in rs:
        if not sichtbar(r, uid, meine, mein_bereich):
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
    return hochgeladen_von == uid or bereich_von(cur, hochgeladen_von) == bereich_von(cur, uid)


# ---------- Übernahme des Altbestands (einmalig beim Start) ----------

def migrieren():
    with db.tx() as cur:
        if cur.execute('SELECT COUNT(*) FROM projekt_mitglied').fetchone()[0]:
            return 0
        cur.execute("SELECT id FROM benutzer WHERE rolle = 'admin' ORDER BY erstellt LIMIT 1")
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


def bereiche_setzen():
    """Altbestand: gemeinsame Einträge ohne Projekt bekommen den Bereich ihres Erstellers (Firma oder Privatperson).
    Läuft bei jedem Start, ändert nur Einträge ohne Bereich."""
    with db.tx() as cur:
        cur.execute("""UPDATE objekte o SET bereich = COALESCE(
                           (SELECT b.firma_id FROM benutzer b WHERE b.id = COALESCE(o.ersteller, o.besitzer)),
                           'u:' || COALESCE(o.ersteller, o.besitzer, 'unbekannt'))
                       WHERE o.bereich = '' AND o.projekt IS NULL AND o.empfaenger IS NULL AND o.privat = 0 AND o.typ NOT IN ('proj', 'pmem')""")
        n = cur.rowcount
    if n:
        _warn('Altdaten ihrem Bereich zugeordnet:', n)
    return n


def projekt_zuordnen():
    """Altdaten ohne Projektbezug nachträglich zuordnen (läuft bei jedem Start, ändert nur Fehlendes):
    Einträge gemeinsamer Ablagen, deren Kennung ein Projekt oder eine Aufgabe eines Projekts ist."""
    with db.tx() as cur:
        cur.execute("""UPDATE objekte o SET projekt = o.id
                       WHERE o.typ LIKE 'st\\_%' AND o.projekt IS NULL AND EXISTS (SELECT 1 FROM objekte p WHERE p.typ = 'proj' AND p.id = o.id)""")
        n = cur.rowcount
        cur.execute("""UPDATE objekte o SET projekt = t.projekt FROM objekte t
                       WHERE t.typ = 'task' AND (t.id = o.id OR 't:' || t.id = o.id)
                         AND o.typ LIKE 'st\\_%' AND o.projekt IS NULL AND t.projekt IS NOT NULL""")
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
