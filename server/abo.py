"""Abo und Tarife (Paddle als Wiederverkäufer / Merchant of Record).

Tarife:
  frei      Kostenlos: Privatperson, eigene Projekte, nichts teilen.
  team      Firma: Projekte teilen (auch firmenübergreifend), Abwesenheiten, Organigramm, Freigabewege.
  business  wie Team, dazu Firmenanmeldung (Microsoft/SSO).
  test      Testphase einer neuen Firma (30 Tage, Umfang wie Business). Endet von selbst, wird nie automatisch bezahlt.

Regeln (nur wenn CFG['abo'] == '1'; auf eigenen Servern im Firmennetz ist alles frei):
  - Ein Projekt darf mehr als ein Mitglied haben, wenn eine Owner-Person zu einer Firma mit Team, Business oder Testphase gehört.
    Eingeladene Partner (andere Firmen, Privatpersonen) zahlen nichts.
  - Läuft Testphase oder Abo aus, bleiben geteilte Projekte lesbar und exportierbar, aber schreibgeschützt,
    bis die Firma bucht oder die Projektleitung die anderen Mitglieder entfernt.
  - Firmenmitglieder höchstens so viele wie gebuchte Plätze (in der Testphase ohne Grenze).

Paddle: Kasse über eine Transaktion (Server) und die Seite /abo/kasse (Paddle.js öffnet ?_ptxn=…),
Änderungen über die Paddle-API, Rechnungen/Zahlungsart/Kündigung im Paddle-Kundenportal, Stand über signierte Webhooks.
"""
import datetime as dt
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request

import db
from config import CFG

TARIFE = {'frei': 'Kostenlos', 'test': 'Testphase', 'team': 'Team', 'business': 'Business'}
TEILEN = {'test', 'team', 'business'}
SSO = {'test', 'business'}
LAUFEND = {'active', 'trialing', 'past_due'}  # Paddle-Status, in denen der Tarif gilt (past_due: Zahlung wird nachgeholt)
MAX_PLAETZE = 1000


class AboFehler(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code, self.text = code, text


def an():
    return str(CFG.get('abo', '0')) == '1'


def preise():
    """'team_monat=pri_1, team_jahr=pri_2' -> {('team','monat'): 'pri_1', …}"""
    out = {}
    for teil in str(CFG.get('paddle_preise') or '').replace(';', ',').split(','):
        if '=' not in teil:
            continue
        k, v = (x.strip() for x in teil.split('=', 1))
        if '_' in k and v:
            t, z = k.split('_', 1)
            if t in ('team', 'business') and z in ('monat', 'jahr'):
                out[(t, z)] = v
    return out


def kasse_bereit():
    return bool(CFG.get('paddle_api_key') and CFG.get('paddle_client_token') and preise())


def _jetzt():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def _zeit(txt):
    """Paddle-Zeit (RFC 3339, UTC) -> naive UTC-Zeit wie in der Datenbank."""
    if not txt:
        return None
    try:
        t = dt.datetime.fromisoformat(str(txt).replace('Z', '+00:00'))
    except ValueError:
        return None
    return t.astimezone(dt.timezone.utc).replace(tzinfo=None) if t.tzinfo else t


SPALTEN = 'id, name, test_bis, tarif, abo_status, abo_zyklus, abo_bis, abo_kuendigung, abo_stand, plaetze, paddle_kunde, paddle_abo'


def _firma(cur, fid):
    if not fid:
        return None
    r = db.rows(cur.execute('SELECT ' + SPALTEN + ' FROM firma WHERE id = ?', fid))
    return r[0] if r else None


def stufe(f, jetzt=None):
    """Wirksamer Tarif einer Firma (dict aus _firma) oder einer Privatperson (None)."""
    if f is None:
        return 'frei'
    jetzt = jetzt or _jetzt()
    if f.get('paddle_abo') and f.get('abo_status') in LAUFEND and f.get('tarif') in ('team', 'business'):
        return f['tarif']
    if f.get('test_bis') and f['test_bis'] > jetzt:
        return 'test'
    return 'frei'


def firma_von(cur, uid):
    r = cur.execute('SELECT firma_id FROM benutzer WHERE id = ?', uid).fetchone()
    return _firma(cur, r[0]) if r and r[0] else None


def darf(cur, uid, was='teilen'):
    if not an():
        return True
    return stufe(firma_von(cur, uid)) in (TEILEN if was == 'teilen' else SSO)


def darf_teilen(cur, projekt):
    """Darf das Projekt weitere Mitglieder haben? Entscheidend ist die Firma einer Owner-Person."""
    if not an():
        return True
    owner = [r[0] for r in cur.execute("SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ? AND rolle = 'Owner'", projekt).fetchall()]
    if not owner:  # Altbestand ohne Owner: alle Mitglieder zählen
        owner = [r[0] for r in cur.execute('SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ?', projekt).fetchall()]
    return any(darf(cur, u) for u in owner)


NICHT_TEILEN = ('Projekte mit anderen teilen geht in den Firmen-Tarifen Team und Business. '
                'Unter Profil › Firma legst du einen Firmenbereich an; die ersten 30 Tage sind kostenlos.')
GESPERRT = ('Dieses Projekt ist schreibgeschützt: Testphase oder Abo der Firma ist abgelaufen. '
            'Lesen und Exportieren geht weiter. Ein Firmen-Admin bucht unter Profil › Firma.')


def push_grund(cur, user, typ, pk, daten, cache):
    """Ablehnungsgrund für eine Änderung in einem Projekt (oder None). cache: dict je push()."""
    if not an() or not pk:
        return None
    if pk not in cache:
        n = cur.execute('SELECT COUNT(*) FROM projekt_mitglied WHERE projekt = ?', pk).fetchone()[0]
        cache[pk] = (n, darf_teilen(cur, pk))
    n, ok = cache[pk]
    if ok:
        return None
    if typ == 'pmem':
        if not isinstance(daten, list):
            return None
        ist = {r[0] for r in cur.execute('SELECT b.kuerzel FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE m.projekt = ?', pk).fetchall()}
        soll = {m[0] for m in daten if isinstance(m, list) and m and isinstance(m[0], str)}
        if soll - ist - {user.get('kuerzel')}:
            return NICHT_TEILEN
        return None  # Mitglieder entfernen geht immer (so wird ein geteiltes Projekt wieder ein eigenes)
    return GESPERRT if n > 1 else None


def _anzahl(cur, fid):
    return cur.execute('SELECT COUNT(*) FROM benutzer WHERE firma_id = ? AND aktiv = 1', fid).fetchone()[0] if fid else 0


def plaetze_frei(cur, fid):
    """Darf noch jemand in die Firma? Mit Abo höchstens so viele wie gebuchte Plätze; Testphase und ohne Abo frei
    (ohne Abo kann eine Firma Mitglieder haben, aber nichts teilen)."""
    if not an():
        return True
    f = _firma(cur, fid)
    if stufe(f) not in ('team', 'business'):
        return True
    return _anzahl(cur, fid) < int(f.get('plaetze') or 1)


def _iso(t):
    return t.replace(tzinfo=dt.timezone.utc).isoformat().replace('+00:00', 'Z') if t else None


def info(u):
    """Für Profil › Firma: Tarif, Status, Fristen, Plätze; Admins sehen, was sie buchen können."""
    with db.tx() as cur:
        f = _firma(cur, u.get('firma_id'))
        n = _anzahl(cur, u.get('firma_id'))
    s = stufe(f)
    jetzt = _jetzt()
    out = {'an': an(), 'tarif': s, 'tarifName': TARIFE[s], 'firma': bool(f), 'admin': bool(f) and u.get('firma_rolle') == 'admin',
           'teilen': (s in TEILEN) or not an(), 'sso': (s in SSO) or not an(), 'kasse': kasse_bereit(), 'mitglieder': n}
    if f:
        tb = f.get('test_bis')
        out.update({'testBis': _iso(tb), 'testTage': max(0, (tb - jetzt).days + 1) if tb and tb > jetzt else 0,
                    'abo': bool(f.get('paddle_abo')), 'status': f.get('abo_status') or '', 'zyklus': f.get('abo_zyklus') or '',
                    'bis': _iso(f.get('abo_bis')), 'kuendigung': _iso(f.get('abo_kuendigung')), 'plaetze': f.get('plaetze') or 0,
                    'gebucht': f.get('tarif') if f.get('paddle_abo') else '',
                    'angebot': [t for t in ('team', 'business') if any(k[0] == t for k in preise())],
                    'zyklen': [z for z in ('monat', 'jahr') if any(k[1] == z for k in preise())]})
    return out


# ---------- Paddle-API ----------

def _basis():
    return 'https://api.paddle.com' if CFG.get('paddle_umgebung') == 'live' else 'https://sandbox-api.paddle.com'


def _api(methode, pfad, body=None):
    """Aufruf der Paddle-API (in Tests ersetzt). Gibt data zurück oder wirft AboFehler."""
    req = urllib.request.Request(_basis() + pfad, method=methode, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + (CFG.get('paddle_api_key') or ''), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read() or b'{}').get('data')
    except urllib.error.HTTPError as e:
        try:
            det = json.loads(e.read()).get('error', {}).get('detail', '')
        except Exception:
            det = ''
        raise AboFehler(502, 'Paddle hat die Anfrage abgelehnt (' + str(e.code) + ')' + (': ' + det[:200] if det else '.'))
    except (urllib.error.URLError, TimeoutError, OSError):
        raise AboFehler(502, 'Paddle ist gerade nicht erreichbar. Bitte gleich noch einmal versuchen.')


def _admin_firma(u):
    if not u.get('firma_id') or u.get('firma_rolle') != 'admin':
        raise AboFehler(403, 'Das Abo verwalten nur Firmen-Admins.')
    with db.tx() as cur:
        return _firma(cur, u['firma_id']), _anzahl(cur, u['firma_id'])


def _preis(tarif, zyklus):
    p = preise().get((tarif, zyklus))
    if not p:
        raise AboFehler(400, 'Diesen Tarif gibt es (noch) nicht zu buchen.')
    return p


def _plaetze(wert, mindestens):
    try:
        n = int(wert or 0)
    except (TypeError, ValueError):
        n = 0
    n = max(n, mindestens, 1)
    if n > MAX_PLAETZE:
        raise AboFehler(400, 'Mehr als %d Plätze bitte direkt bei uns anfragen.' % MAX_PLAETZE)
    return n


def kasse(u, body):
    """Neue Bestellung: Transaktion bei Paddle anlegen, Adresse der Kasse zurück."""
    if not an() or not kasse_bereit():
        raise AboFehler(409, 'Die Kasse ist noch nicht eingerichtet.')
    f, n = _admin_firma(u)
    if f.get('paddle_abo') and f.get('abo_status') in LAUFEND:
        raise AboFehler(409, 'Die Firma hat schon ein Abo. Tarif und Plätze änderst du unter „Abo ändern“.')
    if body.get('unternehmer') is not True:
        raise AboFehler(400, 'Bitte bestätigen, dass du für eine Firma (als Unternehmer) bestellst.')
    tarif = body.get('tarif') if body.get('tarif') in ('team', 'business') else 'team'
    zyklus = body.get('zyklus') if body.get('zyklus') in ('monat', 'jahr') else 'monat'
    menge = _plaetze(body.get('plaetze'), n)
    req = {'items': [{'price_id': _preis(tarif, zyklus), 'quantity': menge}], 'custom_data': {'firma_id': f['id']}, 'collection_mode': 'automatic'}
    if f.get('paddle_kunde'):
        req['customer_id'] = f['paddle_kunde']
    d = _api('POST', '/transactions', req) or {}
    url = (d.get('checkout') or {}).get('url') or ''
    if not url:
        raise AboFehler(502, 'Paddle hat keine Kassen-Adresse geliefert. Ist in Paddle die Standard-Zahlungsadresse (…/abo/kasse) eingetragen?')
    return {'url': url, 'tarif': tarif, 'zyklus': zyklus, 'plaetze': menge}


def aendern(u, body):
    """Laufendes Abo: Plätze, Tarif oder Zyklus ändern (anteilig sofort verrechnet)."""
    f, n = _admin_firma(u)
    if not f.get('paddle_abo') or f.get('abo_status') not in LAUFEND:
        raise AboFehler(409, 'Es läuft kein Abo. Bitte zuerst buchen.')
    tarif = body.get('tarif') if body.get('tarif') in ('team', 'business') else f.get('tarif') or 'team'
    zyklus = body.get('zyklus') if body.get('zyklus') in ('monat', 'jahr') else f.get('abo_zyklus') or 'monat'
    menge = _plaetze(body.get('plaetze') or f.get('plaetze'), n)
    d = _api('PATCH', '/subscriptions/' + f['paddle_abo'], {'items': [{'price_id': _preis(tarif, zyklus), 'quantity': menge}],
                                                           'proration_billing_mode': 'prorated_immediately'})
    if d:
        uebernehmen(dict(d, custom_data={'firma_id': f['id']}), None)
    return info(u)


def portal(u):
    """Paddle-Kundenportal: Rechnungen, Zahlungsart, Rechnungsadresse, Kündigung."""
    f, _ = _admin_firma(u)
    if not f.get('paddle_kunde'):
        raise AboFehler(409, 'Es gibt noch keine Rechnungen. Nach der ersten Bestellung findest du sie hier.')
    d = _api('POST', '/customers/' + f['paddle_kunde'] + '/portal-sessions', {'subscription_ids': [f['paddle_abo']] if f.get('paddle_abo') else []}) or {}
    url = ((d.get('urls') or {}).get('general') or {}).get('overview')
    if not url:
        raise AboFehler(502, 'Paddle hat keine Portal-Adresse geliefert.')
    return {'url': url}


# ---------- Webhook ----------

def signatur_ok(roh, kopf, jetzt=None):
    """Paddle-Signature: ts=…;h1=… (HMAC-SHA256 über „ts:Body“), höchstens 5 Minuten alt."""
    geheim = CFG.get('paddle_webhook_secret') or ''
    if not geheim or not kopf:
        return False
    paare = [x.split('=', 1) for x in str(kopf).split(';') if '=' in x]
    ts = next((v for k, v in paare if k.strip() == 'ts'), '')
    h1 = [v.strip() for k, v in paare if k.strip() == 'h1']
    if not ts.isdigit() or not h1 or abs((jetzt or time.time()) - int(ts)) > 300:
        return False
    soll = hmac.new(geheim.encode(), ts.encode() + b':' + roh, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(soll, h) for h in h1)


def _tarif_von_preis(pid):
    for (t, z), p in preise().items():
        if p == pid:
            return t, z
    return None, None


def uebernehmen(d, zeit):
    """Abo-Daten von Paddle (subscription) in die Firma schreiben. Ältere Ereignisse als der letzte Stand werden ignoriert."""
    fid = (d.get('custom_data') or {}).get('firma_id')
    with db.tx() as cur:
        f = _firma(cur, fid) if isinstance(fid, str) else None
        if not f and d.get('id'):
            r = cur.execute('SELECT id FROM firma WHERE paddle_abo = ?', d['id']).fetchone()
            f = _firma(cur, r[0]) if r else None
        if not f:
            return False
        if zeit and f.get('abo_stand') and zeit <= f['abo_stand']:
            return False
        item = (d.get('items') or [{}])[0] or {}
        tarif, zyklus = _tarif_von_preis((item.get('price') or {}).get('id') or item.get('price_id'))
        sc = d.get('scheduled_change') or {}
        kuend = _zeit(sc.get('effective_at')) if sc.get('action') == 'cancel' else None
        cur.execute('''UPDATE firma SET tarif = COALESCE(?, tarif), abo_zyklus = COALESCE(?, abo_zyklus), abo_status = ?, abo_bis = ?, abo_kuendigung = ?,
                       plaetze = ?, paddle_kunde = COALESCE(?, paddle_kunde), paddle_abo = ?, abo_stand = COALESCE(?, abo_stand) WHERE id = ?''',
                    tarif, zyklus, str(d.get('status') or '')[:20], _zeit((d.get('current_billing_period') or {}).get('ends_at')), kuend,
                    int(item.get('quantity') or 1), d.get('customer_id'), d.get('id'), zeit, f['id'])
    return True


def webhook(roh, kopf):
    if not signatur_ok(roh, kopf):
        raise AboFehler(401, 'Signatur ungültig.')
    try:
        ev = json.loads(roh)
    except ValueError:
        raise AboFehler(400, 'Kein JSON.')
    if not str(ev.get('event_type') or '').startswith('subscription.'):
        return {'ok': True, 'ignoriert': True}
    return {'ok': True, 'uebernommen': uebernehmen(ev.get('data') or {}, _zeit(ev.get('occurred_at')))}


def kasse_seite(html):
    """Platzhalter der Kassenseite füllen (der Client-Token ist öffentlich, Paddle.js braucht ihn im Browser)."""
    return html.replace('"__TOKEN__"', json.dumps(CFG.get('paddle_client_token') or '')).replace('__SANDBOX__', 'false' if CFG.get('paddle_umgebung') == 'live' else 'true')
