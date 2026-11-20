"""Firmenbereiche: Firmen, Mitglieder (firma_id, firma_rolle am Benutzer) und Firmen-Einstellungen.

Kontoarten: Privatperson (firma_id leer) oder Mitglied genau einer Firma (firma_rolle 'admin' oder 'mitglied').
Einstellungen je Firma (JSON): freigeber (Kürzel), urlaub (Abwesenheiten erlaubt), feiertage (Liste der Regionen), domains.
"""
import json
import uuid

import db

REGIONEN = [('NW', 'Nordrhein-Westfalen'), ('HE', 'Hessen'), ('BW', 'Baden-Württemberg'), ('BY', 'Bayern'), ('TH', 'Thüringen'), ('SN', 'Sachsen'), ('NI', 'Niedersachsen'),
            ('RP', 'Rheinland-Pfalz'), ('BE', 'Berlin'), ('HH', 'Hamburg'), ('ST', 'Sachsen-Anhalt'), ('BB', 'Brandenburg'), ('MV', 'Mecklenburg-Vorpommern'), ('SH', 'Schleswig-Holstein'),
            ('SL', 'Saarland'), ('HB', 'Bremen'), ('AT', 'Österreich'), ('CZ', 'Tschechien'), ('CH', 'Schweiz')]
STANDARD = {'freigeber': '', 'urlaub': True, 'feiertage': ['NW', 'HE', 'BW', 'TH', 'SN', 'AT', 'CZ'], 'domains': ''}


def _cfg(raw):
    try:
        c = json.loads(raw or '{}')
    except ValueError:
        c = {}
    return dict(STANDARD, **{k: v for k, v in c.items() if k in STANDARD})


def alle():
    with db.tx() as cur:
        cur.execute('''SELECT f.id, f.name, f.aktiv, f.erstellt, f.einstellungen,
                              (SELECT COUNT(*) FROM benutzer b WHERE b.firma_id = f.id) AS mitglieder,
                              (SELECT COUNT(*) FROM benutzer b WHERE b.firma_id = f.id AND b.firma_rolle = 'admin') AS admins
                       FROM firma f ORDER BY f.name''')
        rs = db.rows(cur)
    for r in rs:
        r['einstellungen'] = _cfg(r['einstellungen'])
        r['erstellt'] = r['erstellt'].isoformat() if r['erstellt'] else None
        r['aktiv'] = bool(r['aktiv'])
    return rs


def hole(fid):
    if not fid:
        return None
    with db.tx() as cur:
        cur.execute('SELECT id, name, aktiv, einstellungen FROM firma WHERE id = ?', fid)
        r = db.rows(cur)
    if not r:
        return None
    r = r[0]
    r['einstellungen'] = _cfg(r['einstellungen'])
    r['aktiv'] = bool(r['aktiv'])
    return r


def anlegen(name, domains=''):
    fid = uuid.uuid4().hex[:16]
    with db.tx() as cur:
        cur.execute('INSERT INTO firma (id, name, einstellungen) VALUES (?, ?, ?)', fid, name.strip()[:120], json.dumps(dict(STANDARD, domains=domains or ''), ensure_ascii=False))
    return hole(fid)


def aendern(fid, name=None, aktiv=None, einstellungen=None):
    f = hole(fid)
    if not f:
        return None
    cfg = f['einstellungen']
    if einstellungen:
        if 'freigeber' in einstellungen:
            cfg['freigeber'] = str(einstellungen['freigeber'] or '').strip()[:80]
        if 'urlaub' in einstellungen:
            cfg['urlaub'] = bool(einstellungen['urlaub'])
        if 'feiertage' in einstellungen and isinstance(einstellungen['feiertage'], list):
            ok = {k for k, _ in REGIONEN}
            cfg['feiertage'] = [x for x in einstellungen['feiertage'] if x in ok]
        if 'domains' in einstellungen:
            cfg['domains'] = ', '.join(x.strip().lower().lstrip('@') for x in str(einstellungen['domains'] or '').replace(';', ',').split(',') if x.strip())[:500]
    with db.tx() as cur:
        cur.execute('UPDATE firma SET name = COALESCE(?, name), aktiv = COALESCE(?, aktiv), einstellungen = ? WHERE id = ?',
                    name.strip()[:120] if name else None, None if aktiv is None else (1 if aktiv else 0), json.dumps(cfg, ensure_ascii=False), fid)
    return hole(fid)


def mitglieder(fid):
    with db.tx() as cur:
        cur.execute('SELECT id, name, kuerzel, email, rolle, aktiv, firma_rolle, letzter_login FROM benutzer WHERE firma_id = ? ORDER BY name', fid)
        rs = db.rows(cur)
    for r in rs:
        r['aktiv'] = bool(r['aktiv'])
        r['letzter_login'] = r['letzter_login'].isoformat() if r['letzter_login'] else None
    return rs


def zuordnen(uid, fid, rolle='mitglied'):
    """Person einer Firma zuordnen (fid None = Privatperson)."""
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET firma_id = ?, firma_rolle = ? WHERE id = ?', fid, (rolle if rolle in ('admin', 'mitglied') else 'mitglied') if fid else None, uid)


def migrieren():
    """Altbestand: war für die ganze Instanz eine Firma eingetragen, wird daraus ein Firmenbereich mit allen Personen."""
    name = (db.get_setting('firma', '') or '').strip()
    with db.tx() as cur:
        if not name or cur.execute('SELECT COUNT(*) FROM firma').fetchone()[0]:
            return None
    f = anlegen(name)
    frei = (db.get_setting('freigeber', '') or '').strip()
    if frei:
        aendern(f['id'], einstellungen={'freigeber': frei})
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET firma_id = ?, firma_rolle = CASE WHEN rolle = 'admin' THEN 'admin' ELSE 'mitglied' END WHERE firma_id IS NULL", f['id'])
    db.set_setting('firma', '')
    return f
