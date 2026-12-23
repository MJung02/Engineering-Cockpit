"""Austritt mit Übergabe (Offboarding) einer Person aus einer Firma.

Ein Firmen-Admin sieht zuerst die Vorschau (vorschau): Firmenprojekte der Person, in denen sie Projektleitung ist (mit vorgeschlagener Nachfolge
nach der bestehenden Regel store.nachfolger: Bearbeiter vor Mitwirkender vor Leser, dann längste Zugehörigkeit, sonst dienstältester Firmen-Admin),
und ihre offenen Aufgaben je Firmenprojekt. Dann führt er den Austritt durch (durchfuehren), alles in EINER Transaktion:
  1. Projektleitung je Firmenprojekt an die Nachfolge (der Server prüft: aktive Person derselben Firma, nie ein Gast; wer noch nicht im Projekt ist, wird Bearbeiter)
  2. offene Aufgaben je Firmenprojekt an die Nachfolge übergeben oder unzugewiesen lassen
  3. Person aus allen Firmenprojekten und aus der Firma nehmen (Konto bleibt als Privatperson bestehen)
  4. Sitzungen beenden, API-Schlüssel mit Firmenzugriff (Rechte „firma“) widerrufen, offene Firmen-Einladungen der Person zurückziehen, Verweise in den Firmeneinstellungen lösen
  5. protokollieren (protokoll.py)
Private Projekte der Person und alles in anderen Firmen bleiben unberührt (Privat und Firma bleiben getrennt).
Der letzte Firmen-Admin kann nicht ausgetragen werden.
"""
import json

import db
import protokoll
import store

UEBERGEBEN, UNZUGEWIESEN = 'uebergeben', 'unzugewiesen'
PRIVAT_HINWEIS = 'Private Projekte der Person bleiben bei ihr: Sie behält ihr Konto als Privatperson, mit allem, was nicht zur Firma gehört.'


NICHT_GEFUNDEN = 'Nicht gefunden.'


class AustrittFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def _person(cur, uid, fid):
    r = db.rows(cur.execute('SELECT id, name, kuerzel, aktiv, rolle, firma_id, firma_rolle FROM benutzer WHERE id = ?', uid))
    if not r or r[0]['firma_id'] != fid:
        raise AustrittFehler(404, NICHT_GEFUNDEN)  # fremde Firma und unbekannte Kennung sehen gleich aus: keine Auskunft, ob es die Person gibt
    return r[0]


def _weitere_admins(cur, fid, uid):
    return cur.execute("SELECT COUNT(*) FROM benutzer WHERE firma_id = ? AND firma_rolle = 'admin' AND aktiv = 1 AND id <> ?", fid, uid).fetchone()[0]


def _eigene_aufgaben(cur, fid, p):
    """Offene Aufgaben der Person je Firmenprojekt: {projekt: [(aufgabe, daten, hat_uebersteuerung)]}. Zuständig ist, wer in st_ownerOv (App-Zuweisung) oder im Feld owner steht."""
    namen = {p['kuerzel'], p['name']}
    zeilen = cur.execute("SELECT t.id, t.projekt, t.daten FROM objekte t JOIN projekt_firma f ON f.projekt = t.projekt AND f.firma_id = ? "
                         "WHERE t.typ = 'task' AND t.geloescht = 0 AND t.bereich = ''", fid).fetchall()
    if not zeilen:
        return {}
    ids = [z[0] for z in zeilen]
    ueber = {}
    for i, d in cur.execute("SELECT id, daten FROM objekte WHERE typ = 'st_ownerOv' AND geloescht = 0 AND bereich = '' AND id = ANY(?)", ids).fetchall():
        try:
            ueber[i] = json.loads(d) if d else None
        except ValueError:
            pass
    erledigt = {r[0] for r in cur.execute("SELECT id FROM objekte WHERE typ = 'st_done' AND geloescht = 0 AND daten = 'true' AND id = ANY(?)", ids).fetchall()}
    out = {}
    for tid, pk, txt in zeilen:
        if tid in erledigt:
            continue
        try:
            d = json.loads(txt) if txt else None
        except ValueError:
            continue
        if not isinstance(d, dict):
            continue
        ov = ueber.get(tid)
        wer = ov if isinstance(ov, str) and ov else d.get('owner')
        if wer in namen:
            out.setdefault(pk, []).append((tid, d, tid in ueber))
    return out


def _projekte_der_person(cur, fid, uid):
    """Firmenprojekte (existierend, nicht gelöscht), in denen die Person Mitglied ist: [(projekt, rolle)]."""
    return cur.execute("SELECT m.projekt, COALESCE(m.rolle, 'Bearbeiter') FROM projekt_mitglied m JOIN projekt_firma f ON f.projekt = m.projekt AND f.firma_id = ? "
                       "JOIN objekte o ON o.typ = 'proj' AND o.id = m.projekt AND o.bereich = '' AND o.geloescht = 0 WHERE m.benutzer_id = ? ORDER BY m.projekt", fid, uid).fetchall()


def _uebernehmer_vorschlag(cur, pk, uid):
    """Wer das Projekt übernimmt: besteht eine andere aktive Projektleitung, ist es die; sonst die Nachfolge nach der Regel."""
    weitere = store.aktive_leitung(cur, pk, (uid,))
    return (weitere[0], True) if weitere else (store.nachfolger(cur, pk, (uid,)), False)


def vorschau(cur, fid, uid):
    p = _person(cur, uid, fid)
    letzter = p['firma_rolle'] == 'admin' and p['aktiv'] and not _weitere_admins(cur, fid, uid)
    mitgl = _projekte_der_person(cur, fid, uid)
    aufg = _eigene_aufgaben(cur, fid, p)
    pks = [pk for pk, _ in mitgl] + [pk for pk in aufg if pk not in {m[0] for m in mitgl}]
    namen = {r['id']: r['name'] for r in db.rows(cur.execute('SELECT id, name FROM benutzer WHERE firma_id = ?', fid))}
    rollen = {pk: r for pk, r in mitgl}
    projekte = []
    for pk in pks:
        if not cur.execute("SELECT 1 FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone():
            continue
        leitung = rollen.get(pk) == 'Owner'
        vorschlag, bleibt = _uebernehmer_vorschlag(cur, pk, uid)
        im_projekt = {r[0]: (r[1] or 'Bearbeiter') for r in cur.execute('SELECT benutzer_id, rolle FROM projekt_mitglied WHERE projekt = ?', pk).fetchall()}
        projekte.append({'projekt': pk, 'name': store.projekt_name(cur, pk), 'rolle': rollen.get(pk), 'leitung': leitung,
                         'leitung_wechselt': bool(leitung and not bleibt), 'weitere_leitung': bool(bleibt),
                         'vorschlag': ({'id': vorschlag, 'name': namen.get(vorschlag, '')} if vorschlag else None),
                         'offene_aufgaben': len(aufg.get(pk, [])), 'im_projekt': {k: v for k, v in im_projekt.items() if k != uid}})
    projekte.sort(key=lambda x: (not x['leitung_wechselt'], not x['leitung'], x['name'].lower()))
    kandidaten = db.rows(cur.execute("SELECT id, name, kuerzel, firma_rolle FROM benutzer WHERE firma_id = ? AND aktiv = 1 AND rolle <> 'gast' AND id <> ? ORDER BY name", fid, uid))
    schluessel = cur.execute("SELECT COUNT(*) FROM api_schluessel WHERE benutzer_id = ? AND widerrufen = 0 AND rechte = 'firma'", uid).fetchone()[0]
    privat = cur.execute("SELECT COUNT(*) FROM projekt_mitglied m WHERE m.benutzer_id = ? AND NOT EXISTS (SELECT 1 FROM projekt_firma f WHERE f.projekt = m.projekt)", uid).fetchone()[0]
    return {'person': {'id': p['id'], 'name': p['name'], 'kuerzel': p['kuerzel'], 'firma_rolle': p['firma_rolle']}, 'projekte': projekte, 'kandidaten': kandidaten,
            'kann_austreten': not letzter, 'grund': ('Die Firma braucht mindestens einen Admin. Bitte vorher jemand anderen zum Firmen-Admin machen.' if letzter else None),
            'offene_aufgaben': sum(len(v) for v in aufg.values()), 'firmenschluessel': schluessel, 'private_projekte': privat, 'privat_hinweis': PRIVAT_HINWEIS}


def _uebernehmer_pruefen(cur, fid, pk, nuid, uid):
    r = db.rows(cur.execute('SELECT id, name, aktiv, rolle, firma_id FROM benutzer WHERE id = ?', nuid))
    if not r or not r[0]['aktiv'] or r[0]['firma_id'] != fid:
        raise AustrittFehler(400, 'Als Nachfolge kommt nur eine aktive Person deiner Firma infrage.')
    if nuid == uid:
        raise AustrittFehler(400, 'Die Nachfolge muss eine andere Person sein als die, die austritt.')
    if r[0]['rolle'] == 'gast' or store.rolle_im_projekt(cur, pk, nuid) == 'Gast':
        raise AustrittFehler(400, r[0]['name'] + ' ist Gast und kann nicht Projektleitung werden.')
    return r[0]


def durchfuehren(cur, fid, uid, wahl, akteur, neu_msg):
    """Führt den Austritt in der Transaktion von cur aus (bei einem Fehler rollt der Aufrufer ALLES zurück). wahl: {'projekte': {projekt: {'nachfolge': uid, 'aufgaben': 'uebergeben'|'unzugewiesen'}}}."""
    p = _person(cur, uid, fid)
    if p['firma_rolle'] == 'admin' and p['aktiv'] and not _weitere_admins(cur, fid, uid):
        raise AustrittFehler(400, 'Die Firma braucht mindestens einen Admin. Bitte vorher jemand anderen zum Firmen-Admin machen.')
    wahl = wahl if isinstance(wahl, dict) else {}
    pro = wahl.get('projekte') if isinstance(wahl.get('projekte'), dict) else {}
    for pk in pro:
        if store.projekt_firma(cur, pk) != fid:
            raise AustrittFehler(404, NICHT_GEFUNDEN)  # wie oben: kein Hinweis, ob das Projekt existiert oder zu einer anderen Firma gehört
    mitgl = dict(_projekte_der_person(cur, fid, uid))
    aufg = _eigene_aufgaben(cur, fid, p)
    pks = list(mitgl) + [pk for pk in aufg if pk not in mitgl and cur.execute("SELECT 1 FROM objekte WHERE typ = 'proj' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()]
    z = {'projekte': 0, 'aufgaben_uebergeben': 0, 'aufgaben_offen': 0, 'projekte_verlassen': 0}
    for pk in pks:
        w = pro.get(pk) if isinstance(pro.get(pk), dict) else {}
        modus = w.get('aufgaben') or UEBERGEBEN
        if modus not in (UEBERGEBEN, UNZUGEWIESEN):
            raise AustrittFehler(400, 'Aufgaben bitte „übergeben“ oder „unzugewiesen lassen“.')
        offene = aufg.get(pk, [])
        pname = store.projekt_name(cur, pk)
        leitung_wechselt = mitgl.get(pk) == 'Owner' and not store.aktive_leitung(cur, pk, (uid,))
        vorschlag, _ = _uebernehmer_vorschlag(cur, pk, uid)
        neu = w.get('nachfolge') or vorschlag
        braucht = leitung_wechselt or (offene and modus == UEBERGEBEN)
        if braucht:
            if not neu:
                raise AustrittFehler(400, 'Für „' + pname + '“ gibt es keine mögliche Nachfolge. Bitte eine Person wählen.')
            _uebernehmer_pruefen(cur, fid, pk, neu, uid)
        if leitung_wechselt:
            store._zur_leitung(cur, pk, neu, neu_msg, 'uebergabe')
            z['projekte'] += 1
            protokoll.protokoll('projekt.leitung_uebergabe', akteur=akteur, firma=fid, ziel_typ='projekt', ziel_id=pk, ziel_name=pname, details={'person': neu, 'zahl': 0}, cur=cur)
        elif braucht and store.rolle_im_projekt(cur, pk, neu) is None:  # Aufgaben gehen an jemanden, der noch nicht im Projekt ist: als Bearbeiter aufnehmen
            store.mitglied_dazu(cur, pk, neu, 'Bearbeiter')
            store._pmem_ergaenzen(cur, pk, neu, 'Bearbeiter')
        # offene Aufgaben
        if offene:
            ziel_kz = store._kuerzel(cur, neu) if (braucht and modus == UEBERGEBEN) else ''
            for tid, d, hat_ov in offene:
                d2 = dict(d)
                d2['owner'] = ziel_kz or ''
                d2['mine'] = False
                store._json_schreiben(cur, 'task', tid, d2)
                if hat_ov:  # eine App-Zuweisung (st_ownerOv) würde die neue Zuständigkeit überdecken: mitziehen
                    store._json_schreiben(cur, 'st_ownerOv', tid, ziel_kz or '')
            if ziel_kz:
                z['aufgaben_uebergeben'] += len(offene)
                store._nachricht(cur, store.SYSTEM, {'id': neu, 'kuerzel': ziel_kz}, 'projekt', str(len(offene)) + ' Aufgaben von ' + p['name'] + ' übernommen',
                                 str(len(offene)) + ' offene Aufgaben von ' + p['name'] + ' im Projekt ' + pname + ' liegen jetzt bei dir, weil ' + p['name'] + ' die Firma verlässt.', pname, {'proj': pk}, neu_msg)
            else:
                z['aufgaben_offen'] += len(offene)
        # die Person aus dem Projekt nehmen (erst nach der Nachfolge, sonst bliebe das Projekt kurz ohne Projektleitung)
        if pk in mitgl:
            store.pmem_entfernen(cur, pk, uid)
            store.mitglied_weg(cur, pk, uid)
            z['projekte_verlassen'] += 1
    # aus der Firma nehmen; Konto bleibt als Privatperson
    cur.execute('UPDATE benutzer SET firma_id = NULL, firma_rolle = NULL WHERE id = ?', uid)
    cur.execute('DELETE FROM sitzungen WHERE benutzer_id = ?', uid)
    cur.execute("UPDATE api_schluessel SET widerrufen = 1 WHERE benutzer_id = ? AND widerrufen = 0 AND rechte = 'firma'", uid)
    z['schluessel'] = cur.rowcount
    cur.execute('UPDATE einladungen SET widerrufen = 1 WHERE erstellt_von = ? AND firma_id = ? AND widerrufen = 0', uid, fid)
    z['einladungen'] = cur.rowcount
    _aus_einstellungen_loesen(cur, fid, uid, p['kuerzel'])
    protokoll.protokoll('mitglied.austritt', akteur=akteur, firma=fid, konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=p['name'],
                        details={'projekte': z['projekte_verlassen'], 'aufgaben_uebergeben': z['aufgaben_uebergeben'], 'aufgaben_offen': z['aufgaben_offen'],
                                 'schluessel': z['schluessel'], 'einladungen': z['einladungen']}, cur=cur)
    return dict(z, name=p['name'])


def _aus_einstellungen_loesen(cur, fid, uid, kuerzel):
    """Die Person verschwindet aus Organigramm, Vertretungen und Freigeber der Firma (sonst liefen Freigaben ins Leere)."""
    r = cur.execute('SELECT einstellungen FROM firma WHERE id = ?', fid).fetchone()
    try:
        c = json.loads(r[0]) if r and r[0] else {}
    except ValueError:
        return
    if not isinstance(c, dict):
        return
    geaendert = False
    if c.get('freigeber') == kuerzel:
        c['freigeber'] = ''; geaendert = True
    org = c.get('org')
    if isinstance(org, dict):
        if org.pop(uid, None) is not None:
            geaendert = True
        for e in org.values():
            if isinstance(e, dict):
                for k in ('chef', 'vertr'):
                    if e.get(k) == uid:
                        e.pop(k, None); geaendert = True
    if geaendert:
        cur.execute('UPDATE firma SET einstellungen = ? WHERE id = ?', json.dumps(c, ensure_ascii=False), fid)
