"""Benutzer, Passwörter, Sitzungen, Einladungen."""
import datetime as dt
import hashlib
import hmac
import re
import secrets
import uuid

from config import CFG
import db

COOKIE = 'ec_sitzung'
_N, _R, _P = 2 ** 14, 8, 1


def hash_pw(pw: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(pw.encode('utf-8'), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return 'scrypt$%d$%d$%d$%s$%s' % (_N, _R, _P, salt.hex(), h.hex())


def check_pw(pw: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, h = stored.split('$')
        calc = hashlib.scrypt(pw.encode('utf-8'), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(calc.hex(), h)
    except Exception:
        return False


def kuerzel_of(name: str) -> str:
    """„Manuel Jung“ -> „M. Jung“ (Anzeigeform wie im Cockpit)."""
    w = [x for x in re.split(r'\s+', name.strip()) if x]
    if len(w) >= 2:
        return w[0][0].upper() + '. ' + ' '.join(w[1:])
    return name.strip()


def _now():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)  # UTC ohne Zeitzone (wie in der Datenbank)


def _tok_hash(tok: str) -> str:
    return hashlib.sha256((CFG['secret'] + tok).encode('utf-8')).hexdigest()


def pw_problem(pw: str):
    if len(pw or '') < 10:
        return 'Das Passwort braucht mindestens 10 Zeichen.'
    if not re.search(r'[A-Za-zÄÖÜäöüß]', pw) or not re.search(r'[0-9]', pw):
        return 'Bitte Buchstaben und mindestens eine Ziffer verwenden.'
    return None


def ist_hauptadmin(u):
    """Admin der ganzen Plattform: genau die hinterlegte Haupt-Adresse (Einstellung „hauptadmin“).
    Ohne Hinterlegung (frische Installation) gilt die Rolle 'admin'."""
    if not u:
        return False
    h = (db.get_setting('hauptadmin', '') or '').strip().lower()
    return (u.get('email') or '').strip().lower() == h if h else u.get('rolle') == 'admin'


def user_public(u):
    out = {'id': u['id'], 'email': u['email'], 'name': u['name'], 'kuerzel': u['kuerzel'], 'rolle': u['rolle'], 'firma': None, 'hauptadmin': ist_hauptadmin(u)}
    if u.get('firma_id'):
        import firmen
        f = firmen.hole(u['firma_id'])
        if f and f['aktiv']:
            c = f['einstellungen']
            out['firma'] = {'id': f['id'], 'name': f['name'], 'rolle': u.get('firma_rolle') or 'mitglied', 'freigeber': c['freigeber'], 'urlaub': c['urlaub'], 'feiertage': c['feiertage'], 'org': firmen.org_liste(f) if c.get('org') else []}
    return out


def user_count():
    with db.tx() as cur:
        return cur.execute('SELECT COUNT(*) FROM benutzer').fetchone()[0]


def find_user(email=None, uid=None):
    with db.tx() as cur:
        if email:
            cur.execute('SELECT * FROM benutzer WHERE LOWER(email) = LOWER(?)', email.strip())
        else:
            cur.execute('SELECT * FROM benutzer WHERE id = ?', uid)
        r = db.rows(cur)
    return r[0] if r else None


def all_users():
    with db.tx() as cur:
        cur.execute('SELECT id, email, name, kuerzel, rolle, aktiv, erstellt, letzter_login, firma_id, firma_rolle, foto_v FROM benutzer ORDER BY name')
        return db.rows(cur)


def create_user(email, name, pw, rolle='nutzer', zustimmung=False):
    uid = uuid.uuid4().hex[:16]
    k = kuerzel_of(name)
    with db.tx() as cur:
        taken = {r[0] for r in cur.execute('SELECT kuerzel FROM benutzer').fetchall()}
        base, i = k, 2
        while k in taken or k == 'Du':
            k = base + ' (' + str(i) + ')'
            i += 1
        cur.execute('INSERT INTO benutzer (id, email, name, kuerzel, pw_hash, rolle, zustimmung_am) VALUES (?, ?, ?, ?, ?, ?, ' + ('jetzt_utc()' if zustimmung else 'NULL') + ')',
                    uid, email.strip(), name.strip(), k, hash_pw(pw), rolle)
    return find_user(uid=uid)


def set_password(uid, pw):
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET pw_hash = ? WHERE id = ?', hash_pw(pw), uid)
        cur.execute('DELETE FROM sitzungen WHERE benutzer_id = ?', uid)


KURZ_STUNDEN = 12   # ohne „Angemeldet bleiben“: endet mit dem Browser, spätestens nach 12 Stunden


def new_session(uid, bleiben=True, anbieter=None):
    """-> (Token, Tage für das Cookie oder None = Sitzungs-Cookie, das mit dem Browser endet).
    anbieter: SSO-Anbieter, über den die Sitzung entstand (None = E-Mail und Passwort)."""
    tok = secrets.token_urlsafe(32)
    days = int(CFG['session_days']) if bleiben else None
    ablauf = _now() + (dt.timedelta(days=days) if bleiben else dt.timedelta(hours=KURZ_STUNDEN))
    with db.tx() as cur:
        cur.execute('INSERT INTO sitzungen (token_hash, benutzer_id, ablauf, anbieter) VALUES (?, ?, ?, ?)', _tok_hash(tok), uid, ablauf, anbieter or None)
        cur.execute('UPDATE benutzer SET letzter_login = jetzt_utc() WHERE id = ?', uid)
        cur.execute('DELETE FROM sitzungen WHERE ablauf < jetzt_utc()')
    return tok, days


def user_by_token(tok):
    if not tok:
        return None
    with db.tx() as cur:
        cur.execute('SELECT b.* FROM sitzungen s JOIN benutzer b ON b.id = s.benutzer_id WHERE s.token_hash = ? AND s.ablauf > jetzt_utc() AND b.aktiv = 1', _tok_hash(tok))
        r = db.rows(cur)
    return r[0] if r else None


def end_session(tok):
    """Beendet die Sitzung und gibt zurück, über welchen SSO-Anbieter sie entstand (oder None)."""
    if not tok:
        return None
    with db.tx() as cur:
        r = cur.execute('DELETE FROM sitzungen WHERE token_hash = ? RETURNING anbieter', _tok_hash(tok)).fetchone()
    return r[0] if r else None


# ---------- Einladungen ----------

# ---------- Anmeldung über SSO / Google / Apple / Facebook ----------

def sso_user(anbieter, sub):
    with db.tx() as cur:
        cur.execute('SELECT b.* FROM benutzer_sso s JOIN benutzer b ON b.id = s.benutzer_id WHERE s.anbieter = ? AND s.sub = ?', anbieter, sub)
        r = db.rows(cur)
        if r:
            cur.execute('UPDATE benutzer_sso SET zuletzt = jetzt_utc() WHERE anbieter = ? AND sub = ?', anbieter, sub)
    return r[0] if r else None


def sso_link(anbieter, sub, uid, email=None):
    with db.tx() as cur:
        cur.execute('INSERT INTO benutzer_sso (anbieter, sub, benutzer_id, email, zuletzt) VALUES (?, ?, ?, ?, jetzt_utc())', anbieter, sub, uid, email)


def sso_links(uid):
    with db.tx() as cur:
        cur.execute('SELECT anbieter, email, erstellt, zuletzt FROM benutzer_sso WHERE benutzer_id = ?', uid)
        return db.rows(cur)


# ---------- Passwort vergessen: Anfrage (art='anfrage') und einmaliger Link (art='link') ----------
RESET_STUNDEN = 24


def reset_request(uid):
    """Merkt eine Anfrage; höchstens eine offene je Person und Stunde. Liefert True, wenn neu."""
    with db.tx() as cur:
        cur.execute("SELECT 1 FROM pw_reset WHERE benutzer_id = ? AND art = 'anfrage' AND erledigt IS NULL AND erstellt > jetzt_utc() - INTERVAL '1 hour'", uid)
        if cur.fetchone():
            return False
        cur.execute("INSERT INTO pw_reset (id, benutzer_id, art) VALUES (?, ?, 'anfrage')", uuid.uuid4().hex, uid)
    return True


def reset_requests_open():
    with db.tx() as cur:
        cur.execute("""SELECT r.id, r.benutzer_id, r.erstellt, b.name, b.email FROM pw_reset r JOIN benutzer b ON b.id = r.benutzer_id
                       WHERE r.art = 'anfrage' AND r.erledigt IS NULL AND r.erstellt > jetzt_utc() - INTERVAL '14 days' ORDER BY r.erstellt DESC""")
        return db.rows(cur)


def reset_link(uid, by):
    """Neuer einmaliger Link; ältere Links derselben Person werden ungültig."""
    tok = secrets.token_urlsafe(32)
    with db.tx() as cur:
        cur.execute("UPDATE pw_reset SET erledigt = jetzt_utc() WHERE benutzer_id = ? AND art = 'link' AND erledigt IS NULL", uid)
        cur.execute("INSERT INTO pw_reset (id, benutzer_id, art, token_hash, ablauf, erstellt_von) VALUES (?, ?, 'link', ?, ?, ?)",
                    uuid.uuid4().hex, uid, _tok_hash(tok), _now() + dt.timedelta(hours=RESET_STUNDEN), by)
    return tok


def reset_check(tok):
    """Benutzer zum gültigen Link oder None."""
    if not tok or len(tok) > 100:
        return None
    with db.tx() as cur:
        cur.execute("""SELECT b.* FROM pw_reset r JOIN benutzer b ON b.id = r.benutzer_id
                       WHERE r.art = 'link' AND r.token_hash = ? AND r.erledigt IS NULL AND r.ablauf > jetzt_utc() AND b.aktiv = 1""", _tok_hash(tok))
        rs = db.rows(cur)
        return rs[0] if rs else None


def reset_use(tok, pw):
    u = reset_check(tok)
    if not u:
        return None
    set_password(u['id'], pw)
    with db.tx() as cur:
        cur.execute("UPDATE pw_reset SET erledigt = jetzt_utc() WHERE benutzer_id = ? AND erledigt IS NULL", u['id'])
    return u


# Projektrollen: überall dieselben fünf. „Owner“ heißt in der Oberfläche Projektleitung.
PROJEKTROLLEN = ('Owner', 'Bearbeiter', 'Mitwirkender', 'Leser', 'Gast')
ROLLE_NAME = {'Owner': 'Projektleitung', 'Bearbeiter': 'Bearbeiter', 'Mitwirkender': 'Mitwirkender', 'Leser': 'Leser', 'Gast': 'Gast (extern)'}
ROLLE_TEXT = {'Owner': 'Darf alles im Projekt, auch Einstellungen und Mitglieder.',
              'Bearbeiter': 'Darf Aufgaben, Planung und Dateien bearbeiten und weitere Personen einladen.',
              'Mitwirkender': 'Darf eigene Aufgaben bearbeiten und kommentieren.',
              'Leser': 'Darf nur lesen.',
              'Gast': 'Externe Person: sieht nur das, was für sie freigegeben ist.'}
# Frühere Schreibweisen (Verwaltung, alte Links, alte Datensätze) -> Projektrolle
_ALT = {'owner': 'Owner', 'projektleitung': 'Owner', 'bearbeiter': 'Bearbeiter', 'mitglied': 'Bearbeiter', 'mitwirkender': 'Mitwirkender',
        'leser': 'Leser', 'gast': 'Gast', 'gast (extern)': 'Gast', 'gast (extern, nur dieses projekt)': 'Gast'}


def projekt_rolle(wert, standard='Bearbeiter'):
    """Beliebige (auch alte) Schreibweise -> eine der fünf Projektrollen; leer -> Standard; unbekannt -> None."""
    if wert is None or not str(wert).strip():
        return standard
    return _ALT.get(str(wert).strip().lower())


def create_invite(by, rolle='nutzer', projekt=None, projekt_rolle=None, tage=7, max_nutzung=1, domain=None, code=None, firma_id=None,
                  email=None, ziel=None, ziel_name=None):
    code = code or secrets.token_urlsafe(12)
    with db.tx() as cur:
        cur.execute('INSERT INTO einladungen (code, erstellt_von, rolle, projekt, projekt_rolle, domain, max_nutzung, ablauf, firma_id, email, ziel, ziel_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    code, by, rolle, projekt, projekt_rolle, (domain or '').lstrip('@').lower() or None, max(0, int(max_nutzung)), _now() + dt.timedelta(days=max(1, int(tage))), firma_id,
                    (email or '').strip().lower() or None, ziel, (ziel_name or '')[:200] or None)
    return code


def get_invite(code):
    with db.tx() as cur:
        cur.execute('SELECT e.*, b.name AS von_name FROM einladungen e LEFT JOIN benutzer b ON b.id = e.erstellt_von WHERE e.code = ?', code)
        r = db.rows(cur)
    return r[0] if r else None


def mail_maske(adr):
    """max.mustermann@firma.de -> m***@firma.de"""
    n, _, d = (adr or '').partition('@')
    return (n[:1] + '***@' + d) if d else ''


def invite_problem(inv, email=None):
    if not inv:
        return 'Dieser Einladungslink ist ungültig.'
    von = inv.get('von_name') or 'der Person, die dich eingeladen hat'
    if inv['widerrufen']:
        return 'Diese Einladung wurde zurückgezogen. Bitte ' + von + ' um eine neue Einladung.'
    if inv['ablauf'] < _now():
        return 'Diese Einladung ist abgelaufen. Bitte ' + von + ' um einen neuen Link.'
    if inv['max_nutzung'] and inv['genutzt'] >= inv['max_nutzung']:
        return 'Diese Einladung wurde schon benutzt. Bitte ' + von + ' um einen neuen Link.'
    if email and inv.get('email') and email.strip().lower() != inv['email']:
        return 'Diese Einladung gilt nur für die Adresse ' + mail_maske(inv['email']) + '. Bitte mit dieser Adresse anmelden oder ein Konto anlegen, oder ' + von + ' um eine Einladung an deine Adresse bitten.'
    if email and inv['domain'] and (email.split('@')[-1].lower() != inv['domain']):
        return 'Diese Einladung gilt nur für Adressen @' + inv['domain'] + '.'
    return None


def use_invite(code):
    """Zählt eine Nutzung, atomar: klappt nur, solange die Einladung noch offen ist (zwei gleichzeitige Annahmen
    einer einmaligen Einladung gelingen nie beide). True, wenn gezählt wurde."""
    with db.tx() as cur:
        cur.execute('UPDATE einladungen SET genutzt = genutzt + 1 WHERE code = ? AND widerrufen = 0 AND ablauf > jetzt_utc() AND (max_nutzung = 0 OR genutzt < max_nutzung)', code)
        return cur.rowcount == 1


def unuse_invite(code):
    with db.tx() as cur:
        cur.execute('UPDATE einladungen SET genutzt = GREATEST(0, genutzt - 1) WHERE code = ?', code)


def list_invites():
    with db.tx() as cur:
        cur.execute('SELECT e.code, e.rolle, e.projekt, e.projekt_rolle, e.domain, e.max_nutzung, e.genutzt, e.ablauf, e.widerrufen, e.erstellt, e.erstellt_von, e.firma_id, e.email, e.ziel, e.ziel_name, b.name AS von FROM einladungen e LEFT JOIN benutzer b ON b.id = e.erstellt_von ORDER BY e.erstellt DESC')
        return db.rows(cur)


def offene_einladungen(projekt):
    """Noch gültige Einladungen eines Projekts: nicht zurückgezogen, nicht abgelaufen, nicht aufgebraucht."""
    with db.tx() as cur:
        cur.execute("SELECT e.code, e.projekt_rolle, e.max_nutzung, e.genutzt, e.ablauf, e.erstellt, e.erstellt_von, e.email, b.name AS von "
                    "FROM einladungen e LEFT JOIN benutzer b ON b.id = e.erstellt_von "
                    "WHERE e.projekt = ? AND e.widerrufen = 0 AND e.ablauf > jetzt_utc() AND (e.max_nutzung = 0 OR e.genutzt < e.max_nutzung) ORDER BY e.erstellt DESC", projekt)
        return db.rows(cur)


def revoke_invite(code):
    with db.tx() as cur:
        cur.execute('UPDATE einladungen SET widerrufen = 1 WHERE code = ?', code)
