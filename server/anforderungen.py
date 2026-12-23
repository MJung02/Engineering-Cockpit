"""Anforderungen und Testfälle mit Nachverfolgbarkeit (Listen „anf“ und „tf“, je Eintrag ein Objekt vom Typ li_anf / li_tf).

Was der Server selbst durchsetzt (die Oberfläche zeigt es nur an):

  Schreibrecht   Anlegen und Ändern: Projektleitung, Bearbeiter, Mitwirkende. Leser und Gäste nur lesen.
                 Löschen: Projektleitung und Bearbeiter (die Oberfläche fragt vorher und löst die Verknüpfungen, sie löscht keine Testfälle).
  Eintrag        Eigener Name als Verfasser (nicht unter fremdem Namen anlegen), Verfasser, Schlüssel „k“ und Projekt bleiben danach fest.
                 Aufzählungen (Art, Priorität, Status, Ergebnis) und Längen sind begrenzt; je Projekt höchstens MAX_JE_PROJEKT Einträge je Liste.
  Kennung        „REQ-001“ / „TF-001“ ist je Projekt eindeutig und wird nach dem Löschen nie neu vergeben. Der Browser schlägt die nächste Nummer vor
                 (damit sie sofort sichtbar ist), der Server vergibt sie endgültig: ist die Nummer schon belegt oder früher vergeben worden
                 (zwei Personen legen gleichzeitig an, oder ein Eintrag wurde gelöscht), bekommt der neue Eintrag die nächste freie. Es geht nichts
                 verloren: beide Einträge bleiben bestehen, der zweite trägt nur eine andere Nummer. Verknüpfungen laufen über den Schlüssel „k“,
                 nicht über die Nummer, bleiben also heil. Der Höchststand je Projekt steht im Objekt st_anfNr (vom Server geschrieben, vom Browser nur gelesen).
"""
import json
import re

ART = ('funktional', 'nichtfunktional', 'randbedingung')
PRIO = ('muss', 'soll', 'kann')
STATUS = ('entwurf', 'abgestimmt', 'umgesetzt', 'verifiziert', 'abgelehnt')
ERGEBNIS = ('offen', 'bestanden', 'nicht_bestanden', 'blockiert')
SCHREIBEN = ('Owner', 'Bearbeiter', 'Mitwirkender')
LOESCHEN = ('Owner', 'Bearbeiter')
PRAEFIX = {'li_anf': 'REQ', 'li_tf': 'TF'}
FELD = {'li_anf': 'anf', 'li_tf': 'tf'}
MAX_NR = 999999
MAX_JE_PROJEKT = 10000
LAENGE = {'titel': 200, 'text': 5000, 'quelle': 200, 'schritte': 5000, 'erwartet': 5000, 'notiz': 2000, 'ebene': 200, 'eltern': 40, 'von': 60, 'at': 40, 'datum': 10}
K_MUSTER = re.compile(r'^[A-Za-z0-9_-]{4,40}$')


def _int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _liste(daten, feld, wie, maximum):
    v = daten.get(feld, [])
    return isinstance(v, list) and len(v) <= maximum and all(isinstance(x, str) and 0 < len(x) <= wie for x in v)


def _verlauf(daten):
    v = daten.get('hist', [])
    return isinstance(v, list) and len(v) <= 60 and all(isinstance(z, list) and len(z) == 3 and all(isinstance(y, str) and len(y) <= 400 for y in z) for z in v)


def fehler_im_eintrag(typ, pk, daten):
    """None = gültig, sonst ein verständlicher Grund."""
    if not isinstance(daten, dict):
        return 'Der Eintrag ist ungültig.'
    pref = PRAEFIX[typ]
    if daten.get('proj') != pk:
        return 'Der Eintrag gehört zu einem anderen Projekt.'
    if not isinstance(daten.get('k'), str) or not K_MUSTER.match(daten['k']):
        return 'Der Eintrag hat keinen gültigen Schlüssel.'
    nr = daten.get('nr')
    if not (_int(nr) and 0 < nr <= MAX_NR) or daten.get('id') != '%s-%03d' % (pref, nr):
        return 'Die Kennung ist ungültig (erwartet: %s-001).' % pref
    for feld, grenze in LAENGE.items():
        v = daten.get(feld, '')
        if not isinstance(v, str):
            return 'Das Feld „%s“ ist ungültig.' % feld
        if len(v) > grenze:
            return 'Das Feld „%s“ ist zu lang (höchstens %d Zeichen).' % (feld, grenze)
    if not daten.get('titel', '').strip():
        return 'Ein Titel fehlt.'
    if not _verlauf(daten):
        return 'Der Verlauf ist ungültig.'
    if typ == 'li_anf':
        for feld, erlaubt in (('art', ART), ('prio', PRIO), ('status', STATUS)):
            if daten.get(feld) not in erlaubt:
                return 'Das Feld „%s“ hat einen ungültigen Wert.' % feld
        if not _liste(daten, 'aufgaben', 200, 200):
            return 'Die Aufgabenverknüpfungen sind ungültig oder zu viele (höchstens 200).'
    else:
        if daten.get('ergebnis') not in ERGEBNIS:
            return 'Das Ergebnis hat einen ungültigen Wert.'
        if not _liste(daten, 'anf', 40, 500):
            return 'Die Verknüpfungen zu Anforderungen sind ungültig oder zu viele (höchstens 500).'
    return None


def pruefen(user, p, typ, pk, daten, alt, hat_alt, anzahl):
    """Rechte und Inhalt eines Eintrags. p = regeln.Projekt; anzahl() = vorhandene Einträge dieser Liste im Projekt (nur beim Anlegen gefragt)."""
    if daten is None:
        return None if (p.leitung or p.rolle in LOESCHEN) else 'Anforderungen und Testfälle löschen Projektleitung und Bearbeiter.'
    if not p.leitung and p.rolle not in SCHREIBEN:
        return 'Anforderungen und Testfälle schreiben Projektleitung, Bearbeiter und Mitwirkende.'
    grund = fehler_im_eintrag(typ, pk, daten)
    if grund:
        return grund
    if hat_alt and isinstance(alt, dict):
        for fest in ('k', 'proj', 'von'):
            if alt.get(fest) != daten.get(fest):
                return 'Verfasser, Schlüssel und Projekt eines Eintrags bleiben, wie sie sind.'
        return None
    if daten.get('von') != user.get('kuerzel'):
        return 'Ein Eintrag trägt immer deinen eigenen Namen.'
    if anzahl() >= MAX_JE_PROJEKT:
        return 'Pro Projekt sind höchstens %d Einträge je Liste möglich.' % MAX_JE_PROJEKT
    return None


def _json(txt):
    try:
        return json.loads(txt) if txt else None
    except ValueError:
        return None


def zaehler_lesen(cur, pk):
    r = cur.execute("SELECT daten FROM objekte WHERE typ = 'st_anfNr' AND id = ? AND bereich = '' AND geloescht = 0", pk).fetchone()
    d = _json(r[0]) if r else None
    return d if isinstance(d, dict) else {}


def _zaehler_schreiben(cur, pk, zaehler, uid):
    ver = cur.execute("SELECT nextval('seq_version')").fetchone()[0]
    txt = json.dumps(zaehler, ensure_ascii=False, separators=(',', ':'))
    cur.execute('''INSERT INTO objekte (typ, id, projekt, besitzer, privat, daten, geloescht, version, geaendert_von, ersteller, bereich)
                   VALUES ('st_anfNr', ?, ?, ?, 0, ?, 0, ?, ?, ?, '')
                   ON CONFLICT (typ, id, bereich) DO UPDATE SET daten = EXCLUDED.daten, geloescht = 0, version = EXCLUDED.version, geaendert = jetzt_utc(),
                       geaendert_von = EXCLUDED.geaendert_von''', pk, pk, uid, txt, ver, uid, uid)
    cur.execute("INSERT INTO verlauf (typ, id, version, aktion, benutzer_id, daten) VALUES ('st_anfNr', ?, ?, 'aendern', ?, ?)", pk, ver, uid, txt)


def anzahl_je_projekt(cur, typ, pk):
    return cur.execute('SELECT COUNT(*) FROM objekte WHERE typ = ? AND projekt = ? AND geloescht = 0', typ, pk).fetchone()[0]


def nummer_vergeben(cur, typ, pk, oid, daten, alt, user):
    """Neu angelegter Eintrag: Kennung (REQ-001 / TF-001) eindeutig je Projekt und nie neu vergeben. Bestehende Einträge behalten ihre Kennung.
    Der Wunsch des Browsers gilt nur, wenn die Nummer frei und höher als jede bisher vergebene ist; sonst bekommt der Eintrag die nächste freie."""
    if not isinstance(daten, dict) or isinstance(alt, dict):
        return daten
    feld, pref = FELD[typ], PRAEFIX[typ]
    # Gleichzeitiges Anlegen durch zwei Personen: Sperre je Projekt bis zum Ende der Transaktion, damit nie zwei Einträge dieselbe Nummer bekommen
    cur.execute('SELECT pg_advisory_xact_lock(hashtext(?))', 'anfNr:' + str(pk))
    belegt, hoch = set(), 0
    for (txt,) in cur.execute('SELECT daten FROM objekte WHERE typ = ? AND projekt = ? AND id <> ? AND geloescht = 0', typ, pk, oid).fetchall():
        d = _json(txt)
        nr = d.get('nr') if isinstance(d, dict) else None
        if _int(nr):
            belegt.add(nr)
            hoch = max(hoch, nr)
    z = zaehler_lesen(cur, pk)
    bisher = z.get(feld) if _int(z.get(feld)) else 0
    hoch = max(hoch, bisher)
    wunsch = daten.get('nr')
    nr = wunsch if (_int(wunsch) and wunsch > bisher and wunsch not in belegt and wunsch <= MAX_NR) else hoch + 1
    daten['nr'], daten['id'] = nr, '%s-%03d' % (pref, nr)
    if nr > bisher:
        z[feld] = nr
        _zaehler_schreiben(cur, pk, z, user['id'])
    return daten
