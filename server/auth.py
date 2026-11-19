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
    return dt.datetime.utcnow()


def _tok_hash(tok: str) -> str:
    return hashlib.sha256((CFG['secret'] + tok).encode('utf-8')).hexdigest()


def pw_problem(pw: str):
    if len(pw or '') < 10:
        return 'Das Passwort braucht mindestens 10 Zeichen.'
    if not re.search(r'[A-Za-zÄÖÜäöüß]', pw) or not re.search(r'[0-9]', pw):
        return 'Bitte Buchstaben und mindestens eine Ziffer verwenden.'
    return None


def user_public(u):
    return {'id': u['id'], 'email': u['email'], 'name': u['name'], 'kuerzel': u['kuerzel'], 'rolle': u['rolle']}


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
        cur.execute('SELECT id, email, name, kuerzel, rolle, aktiv, erstellt, letzter_login FROM benutzer ORDER BY name')
        return db.rows(cur)


def create_user(email, name, pw, rolle='nutzer'):
    uid = uuid.uuid4().hex[:16]
    k = kuerzel_of(name)
    with db.tx() as cur:
        taken = {r[0] for r in cur.execute('SELECT kuerzel FROM benutzer').fetchall()}
        base, i = k, 2
        while k in taken or k == 'Du':
            k = base + ' (' + str(i) + ')'
            i += 1
        cur.execute('INSERT INTO benutzer (id, email, name, kuerzel, pw_hash, rolle) VALUES (?, ?, ?, ?, ?, ?)', uid, email.strip(), name.strip(), k, hash_pw(pw), rolle)
    return find_user(uid=uid)


def set_password(uid, pw):
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET pw_hash = ? WHERE id = ?', hash_pw(pw), uid)
        cur.execute('DELETE FROM sitzungen WHERE benutzer_id = ?', uid)


def new_session(uid):
    tok = secrets.token_urlsafe(32)
    days = int(CFG['session_days'])
    with db.tx() as cur:
        cur.execute('INSERT INTO sitzungen (token_hash, benutzer_id, ablauf) VALUES (?, ?, ?)', _tok_hash(tok), uid, _now() + dt.timedelta(days=days))
        cur.execute('UPDATE benutzer SET letzter_login = SYSUTCDATETIME() WHERE id = ?', uid)
        cur.execute('DELETE FROM sitzungen WHERE ablauf < SYSUTCDATETIME()')
    return tok, days


def user_by_token(tok):
    if not tok:
        return None
    with db.tx() as cur:
        cur.execute('SELECT b.* FROM sitzungen s JOIN benutzer b ON b.id = s.benutzer_id WHERE s.token_hash = ? AND s.ablauf > SYSUTCDATETIME() AND b.aktiv = 1', _tok_hash(tok))
        r = db.rows(cur)
    return r[0] if r else None


def end_session(tok):
    if tok:
        with db.tx() as cur:
            cur.execute('DELETE FROM sitzungen WHERE token_hash = ?', _tok_hash(tok))


# ---------- Einladungen ----------

def create_invite(by, rolle='nutzer', projekt=None, projekt_rolle=None, tage=7, max_nutzung=1, domain=None, code=None):
    code = code or secrets.token_urlsafe(12)
    with db.tx() as cur:
        cur.execute('INSERT INTO einladungen (code, erstellt_von, rolle, projekt, projekt_rolle, domain, max_nutzung, ablauf) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    code, by, rolle, projekt, projekt_rolle, (domain or '').lstrip('@').lower() or None, max(0, int(max_nutzung)), _now() + dt.timedelta(days=max(1, int(tage))))
    return code


def get_invite(code):
    with db.tx() as cur:
        cur.execute('SELECT e.*, b.name AS von_name FROM einladungen e LEFT JOIN benutzer b ON b.id = e.erstellt_von WHERE e.code = ?', code)
        r = db.rows(cur)
    return r[0] if r else None


def invite_problem(inv, email=None):
    if not inv:
        return 'Dieser Einladungslink ist ungültig.'
    if inv['widerrufen']:
        return 'Diese Einladung wurde widerrufen.'
    if inv['ablauf'] < _now():
        return 'Diese Einladung ist abgelaufen. Bitte nach einem neuen Link fragen.'
    if inv['max_nutzung'] and inv['genutzt'] >= inv['max_nutzung']:
        return 'Diese Einladung ist aufgebraucht.'
    if email and inv['domain'] and (email.split('@')[-1].lower() != inv['domain']):
        return 'Diese Einladung gilt nur für Adressen @' + inv['domain'] + '.'
    return None


def use_invite(code):
    with db.tx() as cur:
        cur.execute('UPDATE einladungen SET genutzt = genutzt + 1 WHERE code = ?', code)


def list_invites():
    with db.tx() as cur:
        cur.execute('SELECT e.code, e.rolle, e.projekt, e.projekt_rolle, e.domain, e.max_nutzung, e.genutzt, e.ablauf, e.widerrufen, e.erstellt, b.name AS von FROM einladungen e LEFT JOIN benutzer b ON b.id = e.erstellt_von ORDER BY e.erstellt DESC')
        return db.rows(cur)


def revoke_invite(code):
    with db.tx() as cur:
        cur.execute('UPDATE einladungen SET widerrufen = 1 WHERE code = ?', code)
