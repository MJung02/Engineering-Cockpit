"""Rückmeldungen (Feedback) der Nutzer: zentral sammeln, Doppelte vermeiden, Status zurückmelden, in großen Mengen auswerten.

Sichtbarkeit für Nutzer (Datenschutz, Mandantentrennung): Eine Meldung sehen und unterstützen darf nur
  - wer sie selbst geschrieben hat,
  - wer zur selben Firma gehört wie die Meldung (Firmenbereich), oder
  - jeder, wenn der Haupt-Admin sie als „öffentlich“ markiert hat (Feld oeffentlich).
Privatpersonen sehen also nur ihre eigenen Meldungen und die öffentlich markierten. Absender und Firma werden nie an andere Nutzer
geliefert; nur der Haupt-Admin der Plattform sieht sie (Admin-Liste). Der Export für die KI-gestützte Auswertung enthält keine Personendaten.
"""
import datetime as dt
import re

import db

ARTEN = ('fehler', 'verb', 'frage', 'lob')
STATUS = ('neu', 'geprueft', 'geplant', 'umgesetzt', 'abgelehnt', 'doppelt')
OFFEN = ('neu', 'geprueft', 'geplant')          # zählt für Export und Auswertung
SICHTBAR_STATUS = ('neu', 'geprueft', 'geplant')  # Vorschläge/Stimmen nur auf Meldungen, die noch nicht erledigt sind
PRIOS = ('P1', 'P2', 'P3')
STATUS_TEXT = {'neu': 'Neu', 'geprueft': 'Geprüft', 'geplant': 'Geplant', 'umgesetzt': 'Umgesetzt', 'abgelehnt': 'Abgelehnt', 'doppelt': 'Doppelt'}

LIMIT_STUNDE = 20  # Meldungen je Nutzer und Stunde
LAENGEN = {'titel': 120, 'was': 4000, 'erwartet': 2000, 'passiert': 2000, 'ort': 200, 'geraet': 300, 'version': 40, 'thema': 120, 'antwort': 2000}
MAX_SAMMEL = 200

SPALTEN = 'id, erstellt, geaendert, benutzer_id, firma_id, art, titel, was, erwartet, passiert, ort, geraet, version, status, prio, thema, doppelt_von, antwort, stimmen, oeffentlich'


class FeedbackFehler(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def _iso(d):
    return d.isoformat(timespec='seconds') + 'Z' if d else None


def _text(v, name, pflicht=False):
    s = v.strip() if isinstance(v, str) else ('' if v is None else str(v).strip())
    if pflicht and not s:
        raise FeedbackFehler(400, 'Bitte beschreibe kurz, worum es geht.')
    if len(s) > LAENGEN[name]:
        raise FeedbackFehler(400, 'Zu lang: „%s“ darf höchstens %d Zeichen haben.' % (name, LAENGEN[name]))
    return s


# ---------- Anlegen ----------

def anlegen(u, body):
    art = body.get('art') if body.get('art') in ARTEN else 'verb'
    was = _text(body.get('was'), 'was')
    titel = _text(body.get('titel'), 'titel') if body.get('titel') else ''
    if not titel:
        erste = next((z.strip() for z in was.splitlines() if z.strip()), '')
        titel = erste[:100] + ('…' if len(erste) > 100 else '')
    if not titel:
        raise FeedbackFehler(400, 'Bitte beschreibe kurz, worum es geht.')
    if len(was) + len(titel) < 5:
        raise FeedbackFehler(400, 'Bitte etwas ausführlicher beschreiben.')
    felder = {k: _text(body.get(k), k) for k in ('erwartet', 'passiert', 'ort', 'geraet', 'version')}
    with db.tx() as cur:
        n = cur.execute("SELECT COUNT(*) FROM feedback WHERE benutzer_id = ? AND erstellt > jetzt_utc() - INTERVAL '1 hour'", u['id']).fetchone()[0]
        if n >= LIMIT_STUNDE:
            raise FeedbackFehler(429, 'Zu viele Rückmeldungen in kurzer Zeit. Bitte in einer Stunde noch einmal versuchen.')
        fid = cur.execute('INSERT INTO feedback (benutzer_id, firma_id, art, titel, was, erwartet, passiert, ort, geraet, version, stimmen) '
                          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1) RETURNING id',
                          u['id'], u.get('firma_id') or None, art, titel, was, felder['erwartet'] or None, felder['passiert'] or None, felder['ort'] or None,
                          felder['geraet'] or None, felder['version'] or None).fetchone()[0]
        cur.execute('INSERT INTO feedback_stimme (feedback_id, benutzer_id) VALUES (?, ?)', fid, u['id'])  # die Person zählt als erste Stimme
    return {'id': fid, 'ok': True}


# ---------- Sichtbarkeit, Ähnliche, Stimmen ----------

def _darf_sehen(u):
    """SQL-Bedingung (mit Parametern) für Meldungen, die der Nutzer sehen darf. Alias f."""
    if u.get('firma_id'):
        return '(f.benutzer_id = ? OR f.oeffentlich = 1 OR f.firma_id = ?)', [u['id'], u['firma_id']]
    return '(f.benutzer_id = ? OR f.oeffentlich = 1)', [u['id']]


def _norm(s):
    return re.sub(r'[^0-9a-zäöüß]+', ' ', (s or '').lower().replace('ß', 'ss')).strip()


_STOP = {'und', 'oder', 'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einen', 'ist', 'sind', 'mit', 'für', 'fuer', 'auf', 'bei', 'nicht', 'kann', 'man', 'ich', 'wir',
         'wenn', 'aber', 'auch', 'nur', 'noch', 'wie', 'wird', 'werden', 'von', 'zum', 'zur', 'als', 'aus', 'nach', 'hat', 'habe', 'mehr', 'gibt', 'dass', 'es', 'im', 'in', 'am', 'an'}


def _stamm(w):
    return w[:6]


def _woerter(s):
    return {_stamm(w) for w in _norm(s).split() if len(w) >= 3 and w not in _STOP}


def _trigramme(s):
    t = ' ' + _norm(s) + ' '
    return {t[i:i + 3] for i in range(len(t) - 2)}


def aehnlichkeit(a, b):
    """0..1: Mischung aus Wortüberlappung (auf Wortstämmen) und Trigramm-Ähnlichkeit."""
    wa, wb = _woerter(a), _woerter(b)
    ueber = len(wa & wb) / min(len(wa), len(wb)) if wa and wb else 0.0
    ta, tb = _trigramme(a), _trigramme(b)
    tri = len(ta & tb) / len(ta | tb) if ta and tb else 0.0
    return 0.6 * ueber + 0.4 * tri


def aehnliche(u, q, anzahl=5):
    if len(_norm(q)) < 5:
        return []
    cond, par = _darf_sehen(u)
    with db.tx() as cur:
        rs = db.rows(cur.execute(
            'SELECT f.id, f.titel, f.was, f.art, f.stimmen, f.status, f.benutzer_id, '
            '(SELECT 1 FROM feedback_stimme s WHERE s.feedback_id = f.id AND s.benutzer_id = ?) AS gestimmt '
            'FROM feedback f WHERE f.status = ANY(?) AND ' + cond + ' ORDER BY f.erstellt DESC LIMIT 500',
            u['id'], list(SICHTBAR_STATUS), *par))
    erg = []
    for r in rs:
        s = max(aehnlichkeit(q, r['titel']), aehnlichkeit(q, (r['titel'] or '') + ' ' + (r['was'] or '')[:300]))
        if s >= 0.3:
            erg.append((s, r))
    erg.sort(key=lambda x: (-x[0], -x[1]['stimmen']))
    return [{'id': r['id'], 'titel': r['titel'], 'art': r['art'], 'stimmen': r['stimmen'], 'status': r['status'],
             'eigene': r['benutzer_id'] == u['id'], 'gestimmt': bool(r['gestimmt'])} for s, r in erg[:anzahl]]


def stimme(u, fid):
    cond, par = _darf_sehen(u)
    with db.tx() as cur:
        r = cur.execute('SELECT f.id FROM feedback f WHERE f.id = ? AND f.status = ANY(?) AND ' + cond, fid, list(SICHTBAR_STATUS), *par).fetchone()
        if not r:
            raise FeedbackFehler(404, 'Diese Meldung gibt es nicht (mehr).')
        cur.execute('INSERT INTO feedback_stimme (feedback_id, benutzer_id) VALUES (?, ?) ON CONFLICT DO NOTHING', fid, u['id'])
        neu = cur.rowcount == 1
        if neu:
            cur.execute('UPDATE feedback SET stimmen = stimmen + 1 WHERE id = ?', fid)
        n = cur.execute('SELECT stimmen FROM feedback WHERE id = ?', fid).fetchone()[0]
    return {'ok': True, 'neu': neu, 'stimmen': n}


def meine(u):
    with db.tx() as cur:
        rs = db.rows(cur.execute('SELECT id, erstellt, art, titel, was, status, antwort, stimmen, doppelt_von FROM feedback WHERE benutzer_id = ? ORDER BY erstellt DESC, id DESC LIMIT 200', u['id']))
    return [dict(r, erstellt=_iso(r['erstellt'])) for r in rs]


# ---------- Plattform-Admin ----------

def _admin_zeile(r):
    d = dict(r)
    d['erstellt'] = _iso(d.get('erstellt')); d['geaendert'] = _iso(d.get('geaendert'))
    return d


def admin_liste(status=None, art=None, seit=None, firma=None, thema=None, sort='datum', limit=100, offset=0):
    where, par = [], []
    if status:
        where.append('f.status = ANY(?)'); par.append([s for s in status.split(',') if s in STATUS] or ['-'])
    if art:
        where.append('f.art = ANY(?)'); par.append([a for a in art.split(',') if a in ARTEN] or ['-'])
    if seit:
        try:
            dt.datetime.fromisoformat(seit.replace('Z', ''))
        except ValueError:
            raise FeedbackFehler(400, '„seit“ als Datum angeben, z. B. 2026-12-01.')
        where.append('f.erstellt >= ?'); par.append(dt.datetime.fromisoformat(seit.replace('Z', '')))
    if firma:
        if firma == '-':
            where.append('f.firma_id IS NULL')
        else:
            where.append('f.firma_id = ?'); par.append(firma)
    if thema:
        where.append('f.thema = ?'); par.append(thema)
    w = (' WHERE ' + ' AND '.join(where)) if where else ''
    ordn = 'f.stimmen DESC, f.erstellt DESC' if sort == 'stimmen' else 'f.erstellt DESC, f.id DESC'
    limit = max(1, min(int(limit or 100), 500)); offset = max(0, int(offset or 0))
    with db.tx() as cur:
        gesamt = cur.execute('SELECT COUNT(*) FROM feedback f' + w, *par).fetchone()[0]
        rs = db.rows(cur.execute(
            'SELECT ' + ', '.join('f.' + c.strip() for c in SPALTEN.split(',')) + ', b.name AS absender_name, b.kuerzel AS absender_kuerzel, fi.name AS firma '
            'FROM feedback f LEFT JOIN benutzer b ON b.id = f.benutzer_id LEFT JOIN firma fi ON fi.id = f.firma_id' + w + ' ORDER BY ' + ordn + ' LIMIT ? OFFSET ?',
            *par, limit, offset))
    return {'gesamt': gesamt, 'eintraege': [_admin_zeile(r) for r in rs]}


_MAIL = re.compile(r'[\w.+-]+@[\w-]+(\.[\w-]+)+')


def admin_export():
    """Alle offenen Meldungen, kompakt und ohne Personen- und Firmendaten (für die KI-gestützte Auswertung)."""
    with db.tx() as cur:
        rs = db.rows(cur.execute('SELECT id, art, titel, was, erwartet, passiert, ort, stimmen, erstellt, status, prio, thema, doppelt_von '
                                 'FROM feedback WHERE status = ANY(?) ORDER BY stimmen DESC, erstellt', list(OFFEN)))
    sauber = lambda s: _MAIL.sub('[E-Mail]', s) if s else s  # noqa: E731  E-Mail-Adressen im Freitext entfernen
    return [dict(r, erstellt=_iso(r['erstellt']), titel=sauber(r['titel']), was=sauber(r['was']), erwartet=sauber(r['erwartet']), passiert=sauber(r['passiert'])) for r in rs]


def _wurzel(cur, fid):
    for _ in range(10):
        r = cur.execute('SELECT doppelt_von FROM feedback WHERE id = ?', fid).fetchone()
        if not r or not r[0]:
            return fid
        fid = r[0]
    return fid


def _stimmen_uebertragen(cur, von, nach):
    """Stimmen der Doppelten auf das Original: jede Person zählt dort einmal."""
    cur.execute('INSERT INTO feedback_stimme (feedback_id, benutzer_id) SELECT ?, benutzer_id FROM feedback_stimme WHERE feedback_id = ? ON CONFLICT DO NOTHING', nach, von)
    cur.execute('UPDATE feedback SET stimmen = stimmen + ? WHERE id = ?', cur.rowcount, nach)


def aendern(admin, fid, felder, nachrichten):
    """Eine Meldung bearbeiten. nachrichten: Liste, in die Benachrichtigungen (Empfänger, Daten, Absender) gelegt werden."""
    if not isinstance(felder, dict):
        raise FeedbackFehler(400, 'Ungültige Änderung.')
    with db.tx() as cur:
        alt = db.rows(cur.execute('SELECT ' + SPALTEN + ' FROM feedback WHERE id = ?', fid))
        if not alt:
            raise FeedbackFehler(404, 'Meldung %s nicht gefunden.' % fid)
        alt = alt[0]
        neu = {}
        if 'status' in felder:
            if felder['status'] not in STATUS:
                raise FeedbackFehler(400, 'Status: ' + ', '.join(STATUS))
            neu['status'] = felder['status']
        if 'prio' in felder:
            if felder['prio'] not in (None, '') + PRIOS:
                raise FeedbackFehler(400, 'Priorität: P1, P2, P3 oder leer.')
            neu['prio'] = felder['prio'] or None
        if 'thema' in felder:
            neu['thema'] = _text(felder['thema'], 'thema') or None
        if 'antwort' in felder:
            neu['antwort'] = _text(felder['antwort'], 'antwort') or None
        if 'oeffentlich' in felder:
            neu['oeffentlich'] = 1 if felder['oeffentlich'] else 0
        wurzel = None
        if 'doppelt_von' in felder:
            if felder['doppelt_von'] in (None, '', 0):
                neu['doppelt_von'] = None
            else:
                try:
                    ziel = int(felder['doppelt_von'])
                except (TypeError, ValueError):
                    raise FeedbackFehler(400, 'doppelt_von: Nummer der Original-Meldung.')
                if not cur.execute('SELECT 1 FROM feedback WHERE id = ?', ziel).fetchone():
                    raise FeedbackFehler(400, 'Original-Meldung %s gibt es nicht.' % ziel)
                wurzel = _wurzel(cur, ziel)
                if wurzel == fid:
                    raise FeedbackFehler(400, 'Eine Meldung kann nicht Doppelt von sich selbst sein.')
                neu['doppelt_von'] = wurzel
                if 'status' not in felder:
                    neu['status'] = 'doppelt'
        if neu:
            sets = ', '.join('%s = ?' % k for k in neu)
            cur.execute('UPDATE feedback SET ' + sets + ', geaendert = jetzt_utc() WHERE id = ?', *neu.values(), fid)
        if wurzel and wurzel != alt['doppelt_von']:
            _stimmen_uebertragen(cur, fid, wurzel)
            cur.execute('UPDATE feedback SET doppelt_von = ? WHERE doppelt_von = ?', wurzel, fid)  # bisherige Doppelte zeigen auf das neue Original (ihre Stimmen zählen schon bei dieser Meldung)
        # Rückmeldung an die Person (Glocke), wenn es eine Antwort gibt und sich Status oder Antwort geändert haben
        neuer_status = neu.get('status', alt['status'])
        neue_antwort = neu.get('antwort', alt['antwort'])
        if neue_antwort and alt['benutzer_id'] and (neuer_status != alt['status'] or neue_antwort != alt['antwort']):
            an = db.rows(cur.execute('SELECT id, kuerzel, name, aktiv FROM benutzer WHERE id = ?', alt['benutzer_id']))
            if an and an[0]['aktiv']:
                import store
                store._nachricht(cur, admin, an[0], 'system', 'Rückmeldung zu deiner Meldung: ' + alt['titel'][:120],
                                 'Status: %s\n%s' % (STATUS_TEXT.get(neuer_status, neuer_status), neue_antwort), 'Rückmeldung', {}, nachrichten)
    return {'ok': True, 'id': fid}


def sammel(admin, aenderungen):
    if not isinstance(aenderungen, list) or not aenderungen:
        raise FeedbackFehler(400, 'Liste „aenderungen“ fehlt.')
    if len(aenderungen) > MAX_SAMMEL:
        raise FeedbackFehler(400, 'Höchstens %d Änderungen auf einmal.' % MAX_SAMMEL)
    ok, fehler, nachrichten = 0, [], []
    for a in aenderungen:
        try:
            if not isinstance(a, dict) or 'id' not in a:
                raise FeedbackFehler(400, 'Eintrag ohne id.')
            try:
                fid = int(a['id'])
            except (TypeError, ValueError):
                raise FeedbackFehler(400, 'Ungültige id.')
            aendern(admin, fid, {k: v for k, v in a.items() if k != 'id'}, nachrichten)
            ok += 1
        except FeedbackFehler as e:
            fehler.append({'id': a.get('id') if isinstance(a, dict) else None, 'fehler': str(e)})
    if nachrichten:
        import benachrichtigung
        benachrichtigung.neue_nachrichten(nachrichten)
    return {'ok': ok, 'fehler': fehler}


# ---------- Datenschutz ----------

def export_eigene(cur, uid):
    rs = db.rows(cur.execute('SELECT id, erstellt, art, titel, was, erwartet, passiert, ort, geraet, version, status, antwort, stimmen FROM feedback WHERE benutzer_id = ? ORDER BY id', uid))
    return rs


def anonymisieren(cur, uid):
    """Kontolöschung: Text bleibt (anonym, ohne Bezug zu Person und Firma), Stimmen der Person entfallen."""
    cur.execute('UPDATE feedback SET benutzer_id = NULL, firma_id = NULL WHERE benutzer_id = ?', uid)
    cur.execute('DELETE FROM feedback_stimme WHERE benutzer_id = ?', uid)
