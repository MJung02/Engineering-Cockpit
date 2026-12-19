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
STANDARD = {'freigeber': '', 'urlaub': True, 'ki': True, 'feiertage': ['NW', 'HE', 'BW', 'TH', 'SN', 'AT', 'CZ'], 'domains': '', 'org': {}, 'pfrei': 'bl'}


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
    dom = domains_pruefen(domains or '')
    fid = uuid.uuid4().hex[:16]
    with db.tx() as cur:
        cur.execute('INSERT INTO firma (id, name, einstellungen) VALUES (?, ?, ?)', fid, name.strip()[:120], json.dumps(dict(STANDARD, domains=dom), ensure_ascii=False))
    return hole(fid)


OEFFENTLICH = {'gmail.com', 'googlemail.com', 'outlook.com', 'outlook.de', 'hotmail.com', 'hotmail.de', 'live.com', 'live.de', 'msn.com',
               'yahoo.com', 'yahoo.de', 'icloud.com', 'me.com', 'mac.com', 'gmx.de', 'gmx.net', 'gmx.at', 'gmx.ch', 'web.de', 't-online.de',
               'freenet.de', 'aol.com', 'aol.de', 'posteo.de', 'mail.de', 'proton.me', 'protonmail.com', 'yandex.com', 'mail.ru', 'online.de', 'arcor.de'}


class DomainFehler(ValueError):
    pass


def domains_pruefen(txt, fid=None):
    """„ejot.com; @ejot.de“ → „ejot.com, ejot.de“. Öffentliche Mail-Anbieter und Domains anderer Firmen werden abgelehnt."""
    import re
    ds = []
    for x in str(txt or '').replace(';', ',').replace(' ', ',').split(','):
        x = x.strip().lower().lstrip('@')
        if not x:
            continue
        if not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+', x):
            raise DomainFehler('„' + x + '“ ist keine gültige Domain (Beispiel: ejot.com).')
        if x in OEFFENTLICH:
            raise DomainFehler('„' + x + '“ ist ein öffentlicher Mail-Anbieter und kann keiner Firma gehören.')
        if x not in ds:
            ds.append(x)
    for f in alle():
        if f['id'] == fid:
            continue
        frei = {y.strip() for y in (f['einstellungen'].get('domains') or '').split(',') if y.strip()}
        doppelt = [x for x in ds if x in frei]
        if doppelt:
            raise DomainFehler('Die Domain ' + ', '.join(doppelt) + ' gehört schon zur Firma „' + f['name'] + '“.')
    return ', '.join(ds)[:500]


def org_pruefen(fid, org):
    """Organigramm je Mitglied: abt (Abteilung), lead (Teamleitung), chef (uid), vertr (uid), vvon/vbis (Vertretungszeitraum)."""
    import datetime as _dt
    ids = {m['id'] for m in mitglieder(fid)}
    out = {}
    for uid, e in org.items():
        if uid not in ids or not isinstance(e, dict):
            continue
        d = {'abt': str(e.get('abt') or '').strip()[:80], 'lead': bool(e.get('lead')), 'ort': str(e.get('ort') or '').strip()[:80],
             'fkt': e.get('fkt') if e.get('fkt') in ('bl', 'fl') else ''}
        for k in ('chef', 'vertr'):
            v = e.get(k)
            if v in ids and v != uid:
                d[k] = v
        for k in ('vvon', 'vbis'):
            try:
                if e.get(k):
                    d[k] = _dt.date.fromisoformat(str(e[k])[:10]).isoformat()
            except ValueError:
                pass
        out[uid] = d
    # keine Ringe in der Vorgesetzten-Kette
    for uid in list(out):
        seen, cur = set(), uid
        while cur in out and out[cur].get('chef'):
            if cur in seen:
                raise DomainFehler('Das Organigramm hat einen Ring (jemand ist indirekt sein eigener Vorgesetzter).')
            seen.add(cur)
            cur = out[cur]['chef']
    return out


def _vertreten(org, uid, heute=None):
    """Person oder – im Vertretungszeitraum – ihre Vertretung."""
    import datetime as _dt
    e = org.get(uid) or {}
    h = (heute or _dt.date.today()).isoformat()
    if e.get('vertr') and e.get('vvon') and e.get('vbis') and e['vvon'] <= h <= e['vbis']:
        return e['vertr']
    return uid


def projekt_freigeber(f, uid, heute=None):
    """Projektfreigabe nach Standort: Fertigungsleiter in der eigenen Linie (falls erlaubt), sonst Betriebsleiter des Standorts.
    Wer selbst Betriebsleiter ist, braucht die Freigabe der/des eigenen Vorgesetzten. Vertretung wird berücksichtigt."""
    c = (f or {}).get('einstellungen', {})
    org = c.get('org') or {}
    me = org.get(uid) or {}
    ort = me.get('ort')
    if not ort:
        return None
    if me.get('fkt') == 'bl':
        return chef_von(f, uid, heute)
    kette, cur, seen = [], me.get('chef'), set()
    while cur and cur not in seen:
        seen.add(cur); kette.append(cur); cur = (org.get(cur) or {}).get('chef')
    if c.get('pfrei') == 'bl_fl' and me.get('fkt') != 'fl':
        fl = next((k for k in kette if (org.get(k) or {}).get('fkt') == 'fl' and (org.get(k) or {}).get('ort') == ort), None)
        if fl:
            return _vertreten(org, fl, heute)
    bl = next((k for k in kette if (org.get(k) or {}).get('fkt') == 'bl' and (org.get(k) or {}).get('ort') == ort), None) \
        or next((k for k, e in sorted(org.items()) if e.get('fkt') == 'bl' and e.get('ort') == ort and k != uid), None)
    return _vertreten(org, bl, heute) if bl else None


def chef_von(f, uid, heute=None):
    """Zuständig für Freigaben einer Person: Vorgesetzte(r), während deren Vertretungszeitraum die Vertretung."""
    import datetime as _dt
    org = (f or {}).get('einstellungen', {}).get('org') or {}
    c = (org.get(uid) or {}).get('chef')
    if not c:
        return None
    e = org.get(c) or {}
    h = (heute or _dt.date.today()).isoformat()
    if e.get('vertr') and e.get('vvon') and e.get('vbis') and e['vvon'] <= h <= e['vbis']:
        return e['vertr']
    return c


def org_liste(f):
    """Für die Oberfläche: Mitglieder mit Kürzel, Abteilung, Teamleitung, Vorgesetzten-Kürzel."""
    org = (f or {}).get('einstellungen', {}).get('org') or {}
    ms = [m for m in mitglieder(f['id']) if m['aktiv']] if f else []
    kz = {m['id']: m['kuerzel'] for m in ms}
    return [{'k': m['kuerzel'], 'n': m['name'], 'abt': (org.get(m['id']) or {}).get('abt', ''), 'lead': bool((org.get(m['id']) or {}).get('lead')), 'ort': (org.get(m['id']) or {}).get('ort', ''), 'fkt': (org.get(m['id']) or {}).get('fkt', ''),
             'vertr': kz.get((org.get(m['id']) or {}).get('vertr'), ''), 'vvon': (org.get(m['id']) or {}).get('vvon', ''), 'vbis': (org.get(m['id']) or {}).get('vbis', ''),
             'chef': kz.get((org.get(m['id']) or {}).get('chef'), '')} for m in ms]


def vertretung_setzen(f, uid, kuerzel, von, bis):
    """Eigene Vertretung (Selbstbedienung): Kollegin/Kollege derselben Firma und Zeitraum; leer = keine Vertretung."""
    import datetime as _dt
    org = dict((f['einstellungen'].get('org') or {}))
    e = dict(org.get(uid) or {})
    if not kuerzel:
        for k in ('vertr', 'vvon', 'vbis'):
            e.pop(k, None)
    else:
        m = next((x for x in mitglieder(f['id']) if x['kuerzel'] == kuerzel and x['aktiv'] and x['id'] != uid), None)
        if not m:
            raise DomainFehler('Die Vertretung muss eine aktive Person aus der eigenen Firma sein.')
        try:
            v, b = _dt.date.fromisoformat(str(von)[:10]), _dt.date.fromisoformat(str(bis)[:10])
        except ValueError:
            raise DomainFehler('Bitte Zeitraum (von und bis) angeben.')
        if b < v:
            raise DomainFehler('„bis“ liegt vor „von“.')
        e.update({'vertr': m['id'], 'vvon': v.isoformat(), 'vbis': b.isoformat()})
    org[uid] = e
    return aendern(f['id'], einstellungen={'org': org})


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
        if 'ki' in einstellungen:  # KI-Hilfe (Server-KI, Mail-Entwürfe) für die ganze Firma an/aus
            cfg['ki'] = bool(einstellungen['ki'])
        if 'feiertage' in einstellungen and isinstance(einstellungen['feiertage'], list):
            ok = {k for k, _ in REGIONEN}
            cfg['feiertage'] = [x for x in einstellungen['feiertage'] if x in ok]
        if 'domains' in einstellungen:
            cfg['domains'] = domains_pruefen(einstellungen['domains'], fid)
        if einstellungen.get('pfrei') in ('bl', 'bl_fl'):
            cfg['pfrei'] = einstellungen['pfrei']
        if 'org' in einstellungen and isinstance(einstellungen['org'], dict):
            cfg['org'] = org_pruefen(fid, einstellungen['org'])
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


# ---------- Standard-Oberfläche der Firma (optional) ----------
# Die vier Startfragen der Oberfläche (entwurf/src/skript/04_startfragen.js: EC_SF_ZWECK, EC_SF_ERF, EC_SF_ARB, EC_SF_ZEIT). Nur ein Startwert für neue Mitarbeiter, keine Sperre.
OBERFLAECHE_WERTE = {
    'zweck': ('privat', 'studium', 'verein', 'handwerk', 'team', 'leitung'),
    'erfahrung': ('neu', 'etwas', 'viel'),
    'arbeitsweise': ('liste', 'kanban', 'scrum', 'phasen', 'unsicher'),
    'zeit': ('wenig', 'regel', 'viel'),
}


def oberflaeche_pruefen(daten):
    """Nur die vier bekannten Schlüssel mit bekannten Werten, alle vier Pflicht. Gibt die bereinigten Daten zurück oder wirft DomainFehler."""
    if not isinstance(daten, dict):
        raise DomainFehler('Die Vorgabe muss die vier Antworten enthalten.')
    fremd = [k for k in daten if k not in OBERFLAECHE_WERTE]
    if fremd:
        raise DomainFehler('Unbekannte Angabe: ' + ', '.join(str(k)[:30] for k in fremd[:3]) + '.')
    out = {}
    for k, erlaubt in OBERFLAECHE_WERTE.items():
        v = daten.get(k)
        if not isinstance(v, str) or v not in erlaubt:
            raise DomainFehler('Bitte „' + k + '“ mit einem bekannten Wert angeben.')
        out[k] = v
    return out


def oberflaeche_lesen(fid):
    """Vorgabe der Firma oder None. geaendert_von ist der Name der Person, die zuletzt gespeichert hat."""
    if not fid:
        return None
    with db.tx() as cur:
        r = cur.execute('SELECT o.daten, o.geaendert_am, b.name FROM firma_oberflaeche o LEFT JOIN benutzer b ON b.id = o.geaendert_von WHERE o.firma_id = ?', fid).fetchone()
    if not r:
        return None
    try:
        d = oberflaeche_pruefen(json.loads(r[0]))
    except (ValueError, DomainFehler):
        return None  # beschädigter oder veralteter Eintrag zählt als „keine Vorgabe“
    return {'daten': d, 'geaendert_am': r[1].isoformat() if r[1] else None, 'geaendert_von': r[2]}


def oberflaeche_setzen(fid, daten, uid):
    d = oberflaeche_pruefen(daten)
    j = json.dumps(d, ensure_ascii=False)
    with db.tx() as cur:
        cur.execute('UPDATE firma_oberflaeche SET daten = ?, geaendert_von = ?, geaendert_am = jetzt_utc() WHERE firma_id = ?', j, uid, fid)
        if cur.rowcount == 0:
            cur.execute('INSERT INTO firma_oberflaeche (firma_id, daten, geaendert_von) VALUES (?, ?, ?)', fid, j, uid)
    return oberflaeche_lesen(fid)


def oberflaeche_loeschen(fid):
    """Vorgabe entfernen (True, wenn es eine gab)."""
    with db.tx() as cur:
        cur.execute('DELETE FROM firma_oberflaeche WHERE firma_id = ?', fid)
        return cur.rowcount > 0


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
