"""Abo und Tarife (Paddle als Wiederverkäufer / Merchant of Record).

Tarife (Preise je Monat; jährlich = 10 Monate):
  frei      Free, 0 €: allein arbeiten, höchstens 3 eigene Projekte, 100 MB, keine KI, keine Integrationen.
  pro       Pro, 3 €: eine weitere Person in deinen Projekten, unbegrenzt Projekte, 5 GB, KI, Git/API/Webhooks.
  proplus   Pro Plus, 6 €: Team aus bis zu 5 eingeladenen Personen (zahlen nichts), 10 GB.
  business  Business, 10 € je Nutzer: Firma, unbegrenzt Personen, 10 GB je Platz, Firmen-SSO, Organigramm.
  test      Testphase einer neuen Firma (30 Tage, Umfang wie Business). Endet von selbst, wird nie automatisch bezahlt.

Pro und Pro Plus bucht eine Person für sich (benutzer.*), Business ein Firmen-Admin für die Firma (firma.*).
Wirksam ist der höhere Tarif aus Firma und Person.

Teilen: Wie viele weitere Personen in Projekten mitarbeiten, richtet sich nach dem Tarif der Owner-Person
(gezählt über alle ihre Projekte). Ist die Grenze überschritten (Abo abgelaufen), sind ihre geteilten
Projekte lesbar und exportierbar, aber schreibgeschützt – bis gebucht oder Personen entfernt werden.

Alles gilt nur mit CFG['abo'] == '1'; auf eigenen Servern im Firmennetz ist alles frei.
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
from tarife import EURO, GRENZEN, MB  # noqa: F401  Preise und Grenzen: tarife.py (ohne Datenbank, auch für die statischen Seiten)

TARIFE = {'frei': 'Free', 'pro': 'Pro', 'proplus': 'Pro Plus', 'test': 'Testphase', 'business': 'Business'}
RANG = {'frei': 0, 'pro': 1, 'proplus': 2, 'test': 3, 'business': 3}
PRIVAT = ('pro', 'proplus')
LAUFEND = {'active', 'trialing', 'past_due'}  # Paddle-Status, in denen der Tarif gilt (past_due: Zahlung wird nachgeholt)
MAX_PLAETZE = 1000
ABO_SPALTEN = 'tarif, abo_status, abo_zyklus, abo_bis, abo_kuendigung, abo_stand, paddle_kunde, paddle_abo'


class AboFehler(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code, self.text = code, text


def an():
    return str(CFG.get('abo', '0')) == '1'


def preise():
    """'pro_monat=pri_1, business_jahr=pri_2' -> {('pro','monat'): 'pri_1', …}"""
    out = {}
    for teil in str(CFG.get('paddle_preise') or '').replace(';', ',').split(','):
        if '=' not in teil:
            continue
        k, v = (x.strip() for x in teil.split('=', 1))
        if '_' in k and v:
            t, z = k.rsplit('_', 1)
            if t in EURO and z in ('monat', 'jahr'):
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


def _iso(t):
    return t.replace(tzinfo=dt.timezone.utc).isoformat().replace('+00:00', 'Z') if t else None


# ---------- Wer hat welchen Tarif ----------

def _firma(cur, fid):
    if not fid:
        return None
    r = db.rows(cur.execute('SELECT id, name, test_bis, plaetze, ' + ABO_SPALTEN + ' FROM firma WHERE id = ?', fid))
    return r[0] if r else None


def _person(cur, uid):
    r = db.rows(cur.execute('SELECT id, firma_id, firma_rolle, ' + ABO_SPALTEN + ' FROM benutzer WHERE id = ?', uid))
    return r[0] if r else None


def _laeuft(x, erlaubt):
    return bool(x and x.get('paddle_abo') and x.get('abo_status') in LAUFEND and x.get('tarif') in erlaubt)


def stufe_firma(f, jetzt=None):
    if not f:
        return 'frei'
    if _laeuft(f, ('business',)):
        return 'business'
    if f.get('test_bis') and f['test_bis'] > (jetzt or _jetzt()):
        return 'test'
    return 'frei'


def stufe_person(p):
    return p['tarif'] if _laeuft(p, PRIVAT) else 'frei'


def stufe(cur, uid):
    """Wirksamer Tarif einer Person: der höhere aus eigenem Abo und Firma."""
    if not an():
        return 'business'
    p = _person(cur, uid)
    if not p:
        return 'frei'
    a, b = stufe_person(p), stufe_firma(_firma(cur, p.get('firma_id')))
    return a if RANG[a] > RANG[b] else b


def grenze(cur, uid, was):
    return GRENZEN[stufe(cur, uid)][was]


def darf(cur, uid, was):
    return not an() or bool(grenze(cur, uid, was))


SPERRE = {
    'ki': 'Der KI-Assistent ist ab dem Tarif Pro dabei (3 € im Monat). Buchen unter Profil › Abo.',
    'integration': 'Git, API-Schlüssel und Webhooks gibt es ab dem Tarif Pro (3 € im Monat). Buchen unter Profil › Abo.',
    'sso': 'Die Anmeldung mit dem Firmenkonto gibt es im Tarif Business.',
}


# ---------- Teilen ----------

def _owner(cur, projekt):
    o = [r[0] for r in cur.execute("SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ? AND rolle = 'Owner'", projekt).fetchall()]
    return o or [r[0] for r in cur.execute('SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ?', projekt).fetchall()]


def _andere(cur, owner):
    """Alle Personen außer owner, die in Projekten von owner (Owner) mitarbeiten."""
    return {r[0] for r in cur.execute('''SELECT DISTINCT b.benutzer_id FROM projekt_mitglied a JOIN projekt_mitglied b ON a.projekt = b.projekt
                                          WHERE a.benutzer_id = ? AND a.rolle = 'Owner' AND b.benutzer_id <> ?''', owner, owner).fetchall()}


def teilen_ok(cur, projekt, dazu=()):
    """Passen die Mitarbeitenden (plus dazu) in den Tarif einer Owner-Person des Projekts?"""
    if not an():
        return True
    for o in _owner(cur, projekt):
        lim = grenze(cur, o, 'personen')
        if lim is None or len((_andere(cur, o) | set(dazu)) - {o}) <= lim:
            return True
    return False


def teilen_text(cur, projekt):
    o = _owner(cur, projekt)
    s = stufe(cur, o[0]) if o else 'frei'
    if s == 'frei':
        return 'Mit Free arbeitest du allein. Ab Pro (3 €) kann eine weitere Person mitarbeiten, mit Pro Plus (6 €) ein Team aus 5 Personen, mit Business beliebig viele. Buchen unter Profil › Abo.'
    n = GRENZEN[s]['personen']
    return 'Im Tarif ' + TARIFE[s] + ' arbeiten höchstens ' + str(n) + (' weitere Person' if n == 1 else ' weitere Personen') + ' in deinen Projekten mit. ' + \
        ('Mit Pro Plus (6 €) sind es 5, mit Business beliebig viele.' if s == 'pro' else 'Mit Business (10 € je Nutzer) sind es beliebig viele.') + ' Buchen unter Profil › Abo.'


GESPERRT = ('Dieses Projekt ist schreibgeschützt: Der Tarif der Projektleitung reicht nicht mehr für alle Mitglieder '
            '(Abo oder Testphase abgelaufen). Lesen und Exportieren geht weiter. Buchen unter Profil › Abo oder Mitglieder entfernen.')


def push_grund(cur, user, typ, pk, daten, cache):
    """Ablehnungsgrund für eine Änderung in einem Projekt (oder None). cache: dict je push()."""
    if not an() or not pk:
        return None
    if typ == 'pmem':
        if not isinstance(daten, list):
            return None
        ist = {r[0]: r[1] for r in cur.execute('SELECT b.kuerzel, b.id FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE m.projekt = ?', pk).fetchall()}
        soll = {m[0] for m in daten if isinstance(m, list) and m and isinstance(m[0], str)}
        neu = soll - set(ist) - {user.get('kuerzel')}
        if not neu:
            return None  # Mitglieder entfernen geht immer (so wird ein geteiltes Projekt wieder beschreibbar)
        ids = {r[0] for r in cur.execute('SELECT id FROM benutzer WHERE kuerzel = ANY(?)', list(neu)).fetchall()}
        cache.pop(pk, None)
        return None if teilen_ok(cur, pk, ids) else teilen_text(cur, pk)
    if pk not in cache:
        n = cur.execute('SELECT COUNT(*) FROM projekt_mitglied WHERE projekt = ?', pk).fetchone()[0]
        cache[pk] = n <= 1 or teilen_ok(cur, pk)
    return None if cache[pk] else GESPERRT


def _eigene_projekte(cur, uid):
    return cur.execute('''SELECT COUNT(*) FROM projekt_mitglied m JOIN objekte o ON o.typ = 'proj' AND o.id = m.projekt AND o.bereich = ''
                          WHERE m.benutzer_id = ? AND m.rolle = 'Owner' AND o.geloescht = 0''', uid).fetchone()[0]


def neues_projekt_grund(cur, uid):
    if not an():
        return None
    lim = grenze(cur, uid, 'projekte')
    if lim is not None and _eigene_projekte(cur, uid) >= lim:
        return 'Mit Free hast du höchstens %d eigene Projekte. Ab Pro (3 €) sind es beliebig viele. Buchen unter Profil › Abo.' % lim
    return None


# ---------- Speicher und Plätze ----------

def _speicher(cur, uid):
    """(belegt, Grenze) in Bytes. Es zählt, wer den Speicher bezahlt:
    Dateien in einem Projekt zählen beim Projektinhaber (Owner), egal wer sie hochlädt; Dateien ohne Projekt bei der Person,
    die sie hochlädt. Firma mit Business/Testphase: ein gemeinsamer Speicher für die ganze Firma (Business: je gebuchtem Platz)."""
    p = _person(cur, uid)
    f = _firma(cur, p.get('firma_id')) if p else None
    s = stufe(cur, uid)
    if f and s in ('business', 'test') and stufe_firma(f) in ('business', 'test'):
        belegt = cur.execute(
            'SELECT COALESCE(SUM(d.groesse), 0) FROM dateien d '
            'WHERE (d.projekt IS NULL AND d.hochgeladen_von IN (SELECT id FROM benutzer WHERE firma_id = ?)) '
            "OR d.projekt IN (SELECT m.projekt FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE b.firma_id = ? AND m.rolle = 'Owner')",
            f['id'], f['id']).fetchone()[0]
        return int(belegt), GRENZEN[s]['speicher'] * (max(int(f.get('plaetze') or 1), 1) if s == 'business' else 1)
    belegt = cur.execute(
        'SELECT COALESCE(SUM(groesse), 0) FROM dateien WHERE (projekt IS NULL AND hochgeladen_von = ?) '
        "OR projekt IN (SELECT projekt FROM projekt_mitglied WHERE benutzer_id = ? AND rolle = 'Owner')", uid, uid).fetchone()[0]
    return int(belegt), GRENZEN[s]['speicher']


def speicher_grund(cur, uid, groesse, projekt=None):
    """Ablehnungsgrund für einen Upload (oder None). Mit Projekt zählt der Speicher der Projektleitung (Owner); es reicht,
    wenn eine Owner-Person noch Platz hat. Eingeladene verbrauchen in fremden Projekten nichts von ihrem eigenen Speicher."""
    if not an():
        return None
    owner = [r[0] for r in cur.execute("SELECT benutzer_id FROM projekt_mitglied WHERE projekt = ? AND rolle = 'Owner'", projekt).fetchall()] if projekt else []
    if owner:
        stand = [_speicher(cur, o) for o in owner]
        if any(b + groesse <= lim for b, lim in stand):
            return None
        belegt, lim = stand[0]
        if uid not in owner:
            return ('Der Speicher der Projektleitung ist voll (%s von %s belegt). Dateien in diesem Projekt zählen beim Tarif der Projektleitung; '
                    'mehr Platz bekommt sie mit einem höheren Tarif.') % (_gr(belegt), _gr(lim))
        return 'Speicher voll (%s von %s belegt). Mehr Platz gibt es mit einem höheren Tarif unter Profil › Abo.' % (_gr(belegt), _gr(lim))
    belegt, lim = _speicher(cur, uid)
    if belegt + groesse > lim:
        return 'Speicher voll (%s von %s belegt). Mehr Platz gibt es mit einem höheren Tarif unter Profil › Abo.' % (_gr(belegt), _gr(lim))
    return None


def _gr(b):
    return ('%.1f GB' % (b / 1024 / MB)).replace('.', ',') if b >= 1024 * MB else '%d MB' % round(b / MB)


def _anzahl(cur, fid):
    return cur.execute('SELECT COUNT(*) FROM benutzer WHERE firma_id = ? AND aktiv = 1', fid).fetchone()[0] if fid else 0


def plaetze_frei(cur, fid):
    """Business: höchstens so viele Firmenmitglieder wie gebuchte Plätze (Testphase und ohne Abo ohne Grenze)."""
    if not an():
        return True
    f = _firma(cur, fid)
    if stufe_firma(f) != 'business':
        return True
    return _anzahl(cur, fid) < int(f.get('plaetze') or 1)


# ---------- Übersicht für die Oberfläche ----------

def _abo_info(x):
    return {'abo': bool(x.get('paddle_abo')), 'status': x.get('abo_status') or '', 'zyklus': x.get('abo_zyklus') or '', 'tarif': x.get('tarif') or '',
            'laeuft': bool(x.get('paddle_abo')) and x.get('abo_status') in LAUFEND, 'bis': _iso(x.get('abo_bis')), 'kuendigung': _iso(x.get('abo_kuendigung'))}


def info(u):
    with db.tx() as cur:
        p = _person(cur, u['id']) or {}
        f = _firma(cur, p.get('firma_id'))
        s = stufe(cur, u['id']) if an() else 'frei'
        g = GRENZEN[s]
        belegt, lim = _speicher(cur, u['id'])
        andere = len(_andere(cur, u['id']))
        projekte = _eigene_projekte(cur, u['id'])
        n = _anzahl(cur, f['id']) if f else 0
    pr = preise()
    out = {'an': an(), 'tarif': s, 'tarifName': TARIFE[s], 'kasse': kasse_bereit(), 'euro': EURO,
           'grenzen': {'personen': g['personen'], 'projekte': g['projekte'], 'speicher': lim, 'ki': g['ki'], 'integration': g['integration'], 'sso': g['sso']},
           'nutzung': {'personen': andere, 'projekte': projekte, 'speicher': belegt, 'speicherText': _gr(belegt) + ' von ' + _gr(lim)},
           'privat': dict(_abo_info(p), angebot=[t for t in PRIVAT if (t, 'monat') in pr or (t, 'jahr') in pr]),
           'firma': None, 'zyklen': [z for z in ('monat', 'jahr') if any(k[1] == z for k in pr)]}
    if f:
        tb, jetzt = f.get('test_bis'), _jetzt()
        out['firma'] = dict(_abo_info(f), name=f['name'], admin=u.get('firma_rolle') == 'admin', stufe=stufe_firma(f), plaetze=f.get('plaetze') or 0, mitglieder=n,
                            testBis=_iso(tb), testTage=max(0, (tb - jetzt).days + 1) if tb and tb > jetzt else 0,
                            angebot=['business'] if any(k[0] == 'business' for k in pr) else [])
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


def _ziel(u, tarif=None, ziel=None):
    """('firma', dict) für Business (nur Firmen-Admins), sonst ('benutzer', dict) für Pro/Pro Plus."""
    firma = tarif == 'business' or ziel == 'firma'
    with db.tx() as cur:
        if firma:
            if not u.get('firma_id'):
                raise AboFehler(409, 'Business ist für Firmen. Leg zuerst unter Profil › Firma einen Firmenbereich an.')
            if u.get('firma_rolle') != 'admin':
                raise AboFehler(403, 'Das Firmen-Abo verwalten nur Firmen-Admins.')
            f = _firma(cur, u['firma_id'])
            return 'firma', f, _anzahl(cur, f['id'])
        return 'benutzer', _person(cur, u['id']), 1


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
    tarif = body.get('tarif') if body.get('tarif') in EURO else 'pro'
    zyklus = body.get('zyklus') if body.get('zyklus') in ('monat', 'jahr') else 'monat'
    art, x, n = _ziel(u, tarif)
    if _laeuft(x, (tarif,) + (PRIVAT if art == 'benutzer' else ())):
        raise AboFehler(409, 'Es läuft schon ein Abo. Tarif ändern geht unter „Abo ändern“.')
    if art == 'firma' and body.get('unternehmer') is not True:
        raise AboFehler(400, 'Bitte bestätigen, dass du für eine Firma (als Unternehmer) bestellst.')
    menge = _plaetze(body.get('plaetze'), n) if art == 'firma' else 1
    req = {'items': [{'price_id': _preis(tarif, zyklus), 'quantity': menge}], 'custom_data': {art + '_id': x['id']}, 'collection_mode': 'automatic'}
    if x.get('paddle_kunde'):
        req['customer_id'] = x['paddle_kunde']
    d = _api('POST', '/transactions', req) or {}
    url = (d.get('checkout') or {}).get('url') or ''
    if not url:
        raise AboFehler(502, 'Paddle hat keine Kassen-Adresse geliefert. Ist in Paddle die Standard-Zahlungsadresse (…/abo/kasse) eingetragen?')
    return {'url': url, 'tarif': tarif, 'zyklus': zyklus, 'plaetze': menge}


def aendern(u, body):
    """Laufendes Abo: Tarif (Pro <-> Pro Plus), Zyklus oder Plätze (Business) ändern, anteilig sofort verrechnet."""
    art, x, n = _ziel(u, ziel=body.get('ziel'))
    if not (x.get('paddle_abo') and x.get('abo_status') in LAUFEND):
        raise AboFehler(409, 'Es läuft kein Abo. Bitte zuerst buchen.')
    erlaubt = ('business',) if art == 'firma' else PRIVAT
    tarif = body.get('tarif') if body.get('tarif') in erlaubt else x.get('tarif')
    zyklus = body.get('zyklus') if body.get('zyklus') in ('monat', 'jahr') else x.get('abo_zyklus') or 'monat'
    menge = _plaetze(body.get('plaetze') or x.get('plaetze'), n) if art == 'firma' else 1
    d = _api('PATCH', '/subscriptions/' + x['paddle_abo'], {'items': [{'price_id': _preis(tarif, zyklus), 'quantity': menge}],
                                                           'proration_billing_mode': 'prorated_immediately'})
    if d:
        uebernehmen(dict(d, custom_data={art + '_id': x['id']}), None)
    return info(u)


def portal(u, body=None):
    """Paddle-Kundenportal: Rechnungen, Zahlungsart, Rechnungsadresse, Kündigung."""
    art, x, _ = _ziel(u, ziel=(body or {}).get('ziel'))
    if not x.get('paddle_kunde'):
        raise AboFehler(409, 'Es gibt noch keine Rechnungen. Nach der ersten Bestellung findest du sie hier.')
    d = _api('POST', '/customers/' + x['paddle_kunde'] + '/portal-sessions', {'subscription_ids': [x['paddle_abo']] if x.get('paddle_abo') else []}) or {}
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
    ts = next((v.strip() for k, v in paare if k.strip() == 'ts'), '')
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
    """Abo-Daten von Paddle (subscription) in Firma oder Person schreiben. Ältere Ereignisse als der letzte Stand werden ignoriert."""
    cd = d.get('custom_data') or {}
    with db.tx() as cur:
        art, x = None, None
        if isinstance(cd.get('firma_id'), str):
            art, x = 'firma', _firma(cur, cd['firma_id'])
        elif isinstance(cd.get('benutzer_id'), str):
            art, x = 'benutzer', _person(cur, cd['benutzer_id'])
        if not x and d.get('id'):
            for t in ('firma', 'benutzer'):
                r = cur.execute('SELECT id FROM ' + t + ' WHERE paddle_abo = ?', d['id']).fetchone()
                if r:
                    art, x = t, (_firma(cur, r[0]) if t == 'firma' else _person(cur, r[0]))
                    break
        if not x:
            return False
        if zeit and x.get('abo_stand') and zeit <= x['abo_stand']:
            return False
        item = (d.get('items') or [{}])[0] or {}
        tarif, zyklus = _tarif_von_preis((item.get('price') or {}).get('id') or item.get('price_id'))
        if tarif and (tarif == 'business') != (art == 'firma'):
            return False  # Business gehört zur Firma, Pro/Pro Plus zur Person
        sc = d.get('scheduled_change') or {}
        kuend = _zeit(sc.get('effective_at')) if sc.get('action') == 'cancel' else None
        werte = [tarif, zyklus, str(d.get('status') or '')[:20], _zeit((d.get('current_billing_period') or {}).get('ends_at')), kuend,
                 d.get('customer_id'), d.get('id'), zeit]
        extra = ''
        if art == 'firma':
            extra, werte = ', plaetze = ?', werte + [int(item.get('quantity') or 1)]
        cur.execute('UPDATE ' + art + ''' SET tarif = COALESCE(?, tarif), abo_zyklus = COALESCE(?, abo_zyklus), abo_status = ?, abo_bis = ?, abo_kuendigung = ?,
                       paddle_kunde = COALESCE(?, paddle_kunde), paddle_abo = ?, abo_stand = COALESCE(?, abo_stand)''' + extra + ' WHERE id = ?', *werte, x['id'])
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
