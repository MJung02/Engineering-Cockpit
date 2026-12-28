"""Engineering Cockpit – Server (Release 1).

Start:  python server\\main.py      (oder START_COCKPIT.bat)
Liefert die Oberfläche aus web/ und die REST-API unter /api/v1.
"""
import base64
import binascii
import datetime as dt
import hashlib
import json
import mimetypes
import os
import re
import sys
import threading
import time
import secrets
import urllib.parse
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import Body, Depends, FastAPI, File, HTTPException, Request, Response, UploadFile  # noqa: E402
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from fastapi.middleware.gzip import GZipMiddleware  # noqa: E402

import abo  # noqa: E402
import auth  # noqa: E402
import austritt  # noqa: E402
import db  # noqa: E402
import datenschutz  # noqa: E402
import downloads  # noqa: E402
import kalender  # noqa: E402
import feedback  # noqa: E402
import firmen  # noqa: E402
import mail  # noqa: E402
import oeffentlich  # noqa: E402
import protokoll  # noqa: E402
import recht  # noqa: E402
import recht_en  # noqa: E402
import schutz  # noqa: E402
import ki  # noqa: E402
import schnittstelle as sst  # noqa: E402
import oauth  # noqa: E402
import scim  # noqa: E402
import sso  # noqa: E402
import store  # noqa: E402
from config import BACKUP_DIR, CFG, DATA_DIR, FILES_DIR, ROOT  # noqa: E402

VERSION = '1.0.0'
WEB = os.path.join(ROOT, 'web')
MAX_FILE = 50 * 1024 * 1024

app = FastAPI(title='Engineering Cockpit', version=VERSION, docs_url=None, redoc_url=None, openapi_url=None)  # API-Doku nur angemeldet, siehe api_doku()
app.add_middleware(GZipMiddleware, minimum_size=1000)  # app.js 1 MB -> ca. 250 KB


# ---------- Hilfen ----------

def current_user(request: Request):
    u = auth.user_by_token(request.cookies.get(auth.COOKIE))
    if not u:
        raise HTTPException(401, 'Bitte anmelden.')
    return u


def admin_user(u=Depends(current_user)):
    if not auth.ist_hauptadmin(u):
        raise HTTPException(403, 'Nur für den Haupt-Admin der Plattform.')
    return u


def hauptadmin_pruefen(u):
    """Die in der Datenbank hinterlegte Haupt-Admin-Adresse (Einstellung „hauptadmin“) ist immer Admin der Plattform."""
    h = (db.get_setting('hauptadmin', '') or '').strip().lower()
    if u and h and (u.get('email') or '').strip().lower() == h and u.get('rolle') != 'admin':
        with db.tx() as cur:
            cur.execute("UPDATE benutzer SET rolle = 'admin' WHERE id = ?", u['id'])
        return auth.find_user(uid=u['id'])
    return u


def _set_cookie(resp: Response, tok, days):
    # hinter HTTPS (Caddy) nur über verschlüsselte Verbindungen senden: COCKPIT_COOKIE_SECURE=1
    resp.set_cookie(auth.COOKIE, tok, max_age=days * 86400 if days else None, httponly=True, secure=CFG['cookie_secure'] == '1', samesite='lax', path='/')


def _beigetreten(u, fid, rolle, akteur):
    """Änderungsprotokoll: Person ist Mitglied der Firma geworden (Einladung, SSO, Zuordnung)."""
    protokoll.protokoll('mitglied.beigetreten', akteur=akteur, firma=fid, konto=u['id'], ziel_typ='person', ziel_id=u['id'], ziel_name=u['name'], details={'rolle': rolle})


# ---------- Anmeldung ----------

@app.get('/api/v1/status')
def status():
    return {'version': VERSION, 'ersterStart': auth.user_count() == 0, 'heute': dt.date.today().isoformat(), 'firma': db.get_setting('firma', '') or '', 'freigeber': freigeber(), 'sso': sso.aktive(), 'ssoAlle': sso.alle(), 'mail': mail.aktiv()}


def freigeber(u=None):
    """Freigeber (Chef) für Anträge: je Firma eingestellt, sonst der erste Firmen-Admin; ohne Firma: Instanz-Einstellung bzw. erster Admin."""
    f = firmen.hole(u.get('firma_id')) if u else None
    if f:
        c = firmen.projekt_freigeber(f, u['id']) or firmen.chef_von(f, u['id'])
        if c:
            cu = auth.find_user(uid=c)
            if cu and cu.get('aktiv'):
                return cu['kuerzel']
        if f['einstellungen']['freigeber']:
            return f['einstellungen']['freigeber']
        ad = [m for m in firmen.mitglieder(f['id']) if m['firma_rolle'] == 'admin' and m['aktiv']]
        return ad[0]['kuerzel'] if ad else ''
    k = db.get_setting('freigeber', '') or ''
    if k:
        return k
    admins = [x for x in auth.all_users() if x['rolle'] == 'admin' and x['aktiv']]
    return admins[0]['kuerzel'] if admins else ''


@app.post('/api/v1/auth/registrieren')
def registrieren(resp: Response, request: Request, body: dict = Body(...)):
    schutz.pruefen('registrieren_ip', schutz.ip(request))
    email = (body.get('email') or '').strip()
    name = (body.get('name') or '').strip()
    pw = body.get('passwort') or ''
    code = (body.get('einladung') or '').strip() or None
    if '@' not in email or len(email) > 200:
        raise HTTPException(400, 'Bitte eine gültige E-Mail-Adresse eingeben.')
    if len(name) < 3:
        raise HTTPException(400, 'Bitte Vor- und Nachnamen eingeben.')
    p = auth.pw_problem(pw)
    if p:
        raise HTTPException(400, p)
    if auth.find_user(email=email):
        raise HTTPException(409, 'Zu dieser Adresse gibt es schon ein Konto. Bitte anmelden.')
    first = auth.user_count() == 0
    inv = None
    if not first:
        inv = auth.get_invite(code) if code else None
        if not inv and db.get_setting('offene_registrierung', '1') != '1':
            raise HTTPException(403, 'Registrierung nur mit Einladungslink. Bitte bei einem Kollegen oder Admin nach einem Link fragen.')
        if inv:
            prob = auth.invite_problem(inv, email)
            if prob:
                raise HTTPException(403, prob)
    if body.get('zustimmung') is not True:
        raise HTTPException(400, 'Bitte bestätige, dass du die Datenschutzerklärung und die Nutzungsbedingungen gelesen hast.')
    ohne_haupt = not (db.get_setting('hauptadmin', '') or '').strip()
    if inv and not auth.use_invite(inv['code']):  # zählt atomar: eine einmalige Einladung gilt nur für die erste Person
        raise HTTPException(403, auth.invite_problem(auth.get_invite(inv['code']), email) or 'Diese Einladung wurde schon benutzt.')
    try:
        u = auth.create_user(email, name, pw, 'admin' if first and ohne_haupt else (inv['rolle'] if inv and inv['rolle'] in ('nutzer', 'gast') else 'nutzer'), zustimmung=True)
    except Exception:
        if inv:
            auth.unuse_invite(inv['code'])
        raise
    protokoll.protokoll('konto.angelegt', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'])
    if inv:
        if inv.get('firma_id'):
            firmen.zuordnen(u['id'], inv['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied')
            u = auth.find_user(uid=u['id'])
            _beigetreten(u, u['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied', u['id'])
        if inv['projekt']:
            store.mitglied_aufnehmen(inv['projekt'], u['id'], auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter')
    u = hauptadmin_pruefen(u)
    tok, days = auth.new_session(u['id'], body.get('bleiben') is not False)
    _set_cookie(resp, tok, days)
    out = {'benutzer': auth.user_public(u), 'erster': first}
    if inv and inv['projekt']:
        out['projekt'] = {'key': inv['projekt'], 'rolle': auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter'}
    return out


@app.post('/api/v1/auth/anmelden')
def anmelden(resp: Response, request: Request, body: dict = Body(...)):
    schutz.pruefen('anmelden_ip', schutz.ip(request))
    schutz.pruefen('anmelden_mail', (body.get('email') or '').strip()[:200])
    u = auth.find_user(email=(body.get('email') or '').strip())
    if not u or not u['aktiv'] or not auth.check_pw(body.get('passwort') or '', u['pw_hash']):
        if u and u['aktiv']:
            protokoll.fehlversuch(u['id'], u.get('firma_id'))  # ab 5 Fehlversuchen in 15 Minuten ein Eintrag
        time.sleep(0.6)
        raise HTTPException(401, 'E-Mail oder Passwort stimmt nicht.')
    u = hauptadmin_pruefen(u)
    tok, days = auth.new_session(u['id'], body.get('bleiben') is True)
    _set_cookie(resp, tok, days)
    protokoll.protokoll('anmeldung', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'], details={'anbieter': 'passwort'})
    return {'benutzer': auth.user_public(u)}


@app.post('/api/v1/auth/abmelden')
def abmelden(request: Request, resp: Response):
    anbieter = auth.end_session(request.cookies.get(auth.COOKIE))
    resp.delete_cookie(auth.COOKIE, path='/')
    # Wer sich über Google, Microsoft oder Facebook angemeldet hat, bleibt dort im Browser angemeldet: die Oberfläche weist darauf hin
    return {'ok': True, 'sso': anbieter} if anbieter in ('google', 'microsoft', 'facebook') else {'ok': True}


@app.get('/api/v1/auth/ich')
def ich(u=Depends(current_user)):
    return {'benutzer': auth.user_public(u), 'freigeber': freigeber(u),
            'firma_gruenden': db.get_setting('firmen_selbst', '0') == '1' or abo.an() or auth.ist_hauptadmin(u)}


@app.post('/api/v1/auth/passwort')
def passwort(body: dict = Body(...), u=Depends(current_user)):
    if not auth.check_pw(body.get('alt') or '', u['pw_hash']):
        raise HTTPException(403, 'Das bisherige Passwort stimmt nicht.')
    p = auth.pw_problem(body.get('neu') or '')
    if p:
        raise HTTPException(400, p)
    auth.set_password(u['id'], body['neu'])
    protokoll.protokoll('konto.passwort', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'])
    return {'ok': True, 'hinweis': 'Passwort geändert. Bitte neu anmelden.'}


# ---------- Datenschutz: eigene Daten exportieren, Konto löschen ----------

@app.get('/api/v1/ich/export')
def ich_export(u=Depends(current_user)):
    d = datenschutz.export(u['id'])
    protokoll.protokoll('daten.export', akteur=u['id'], firma=u.get('firma_id'), konto=u['id'], ziel_typ='konto', ziel_id=u['id'])
    return JSONResponse(d, headers={'Content-Disposition': 'attachment; filename="engineering-cockpit-meine-daten.json"'})


@app.post('/api/v1/ich/loeschen')
def ich_loeschen(resp: Response, body: dict = Body(...), u=Depends(current_user)):
    try:
        r = datenschutz.loeschen(u, body.get('bestaetigung'))
    except datenschutz.DatenschutzFehler as e:
        raise HTTPException(400, str(e))
    resp.delete_cookie(auth.COOKIE, path='/')
    return r


# ---------- Rückmeldungen (Feedback): Nutzer ----------

def _fb(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except feedback.FeedbackFehler as e:
        raise HTTPException(e.status, str(e))


@app.post('/api/v1/feedback')
def feedback_neu(body: dict = Body(...), u=Depends(current_user)):
    return _fb(feedback.anlegen, u, body)


@app.get('/api/v1/feedback/aehnlich')
def feedback_aehnlich(q: str = '', u=Depends(current_user)):
    schutz.pruefen('feedback_suche', u['id'])
    return _fb(feedback.aehnliche, u, q[:500])


@app.get('/api/v1/feedback/meine')
def feedback_meine(u=Depends(current_user)):
    return feedback.meine(u)


@app.post('/api/v1/feedback/{fid}/stimme')
def feedback_stimme(fid: int, u=Depends(current_user)):
    return _fb(feedback.stimme, u, fid)


# ---------- Rückmeldungen: Plattform-Admin (Anmeldung oder API-Schlüssel des Haupt-Admins) ----------

def feedback_admin(request: Request):
    """Haupt-Admin per Sitzung oder per API-Schlüssel (Authorization: Bearer ec_…). Schlüssel mit „lesen“ dürfen nur lesen."""
    if (request.headers.get('authorization') or '').lower().startswith('bearer '):
        try:
            u, rechte = sst.nutzer_zum_schluessel(request.headers.get('authorization'))
        except sst.SchnittstellenFehler as e:
            raise HTTPException(e.status, str(e), headers={'WWW-Authenticate': 'Bearer'})
        if not auth.ist_hauptadmin(u):
            raise HTTPException(403, 'Nur für den Haupt-Admin der Plattform.')
        return u, rechte
    u = current_user(request)
    if not auth.ist_hauptadmin(u):
        raise HTTPException(403, 'Nur für den Haupt-Admin der Plattform.')
    return u, 'schreiben'


def feedback_admin_schreiben(ur=Depends(feedback_admin)):
    if ur[1] != 'schreiben':
        raise HTTPException(403, 'Dieser Schlüssel darf nur lesen.')
    return ur[0]


@app.get('/api/v1/admin/feedback')
def admin_feedback(status: str = '', art: str = '', seit: str = '', firma: str = '', thema: str = '', sort: str = 'datum', limit: int = 100, offset: int = 0, ur=Depends(feedback_admin)):
    return _fb(feedback.admin_liste, status, art, seit, firma, thema, sort, limit, offset)


@app.get('/api/v1/admin/feedback/export')
def admin_feedback_export(ur=Depends(feedback_admin)):
    return feedback.admin_export()


@app.post('/api/v1/admin/feedback/sammel')
def admin_feedback_sammel(body: dict = Body(...), u=Depends(feedback_admin_schreiben)):
    return _fb(feedback.sammel, u, body.get('aenderungen'))


@app.patch('/api/v1/admin/feedback/{fid}')
def admin_feedback_aendern(fid: int, body: dict = Body(...), u=Depends(feedback_admin_schreiben)):
    nachrichten = []
    r = _fb(feedback.aendern, u, fid, body, nachrichten)
    if nachrichten:
        import benachrichtigung
        benachrichtigung.neue_nachrichten(nachrichten)
    return r


# ---------- Anmeldung über Microsoft / Google / Apple / Facebook ----------

SSO_COOKIE = 'ec_sso'
_EINLADUNGSCODE = re.compile(r'[A-Za-z0-9_-]{1,80}')


def _sso_fehler_redirect(msg):
    r = RedirectResponse('/#anmeldefehler=' + urllib.parse.quote(str(msg)[:300]), status_code=303)
    r.delete_cookie(SSO_COOKIE, path='/api/v1/auth/sso')
    return r


@app.get('/api/v1/auth/anmeldewege')
def anmeldewege(email: str = ''):
    """Nach Eingabe der E-Mail: gibt es für diese Domain ein Firmen-SSO?"""
    f, k = sso.fuer_email(email)
    if not f:
        fo = sso.firma_zur_email(email)
        if fo:  # Domain gehört einer Firma, deren Admin das Microsoft-SSO noch nicht eingerichtet hat
            return {'firma': fo['name'], 'sso': False, 'domain': email.split('@')[-1].lower()}
        return {'firma': None}
    return {'firma': f['name'], 'sso': True, 'anbieter': k, 'label': sso.ANBIETER[k]['label'], 'start': 'api/v1/auth/sso/firma/start?email=' + urllib.parse.quote(email)}


@app.get('/api/v1/auth/sso/firma/start')
def sso_firma_start(email: str = '', einladung: str = '', bleiben: str = ''):
    f, k = sso.fuer_email(email)
    if not f:
        return _sso_fehler_redirect('Für diese E-Mail-Adresse ist kein Firmen-SSO eingerichtet.')
    return sso_start(k, einladung, f['id'], bleiben)


@app.get('/api/v1/auth/sso/{k}/start')
def sso_start(k: str, einladung: str = '', fid: str = None, bleiben: str = ''):
    try:
        url, cookie = sso.start_url(k, einladung or None, fid, bleiben == '1')
    except sso.SsoFehler as e:
        return _sso_fehler_redirect(e)
    r = RedirectResponse(url, status_code=303)
    https = (sso.einstellungen().get('basis_url') or '').startswith('https://')
    r.set_cookie(SSO_COOKIE, cookie, max_age=sso.STATE_MIN * 60, httponly=True, secure=https, samesite='none' if https else 'lax', path='/api/v1/auth/sso')
    return r


@app.api_route('/api/v1/auth/sso/{k}/rueckruf', methods=['GET', 'POST'])
async def sso_rueckruf(k: str, request: Request):
    params = dict(request.query_params)
    if request.method == 'POST':
        params.update({a: str(b) for a, b in (await request.form()).items()})
    try:
        info = sso.rueckruf(k, params, request.cookies.get(SSO_COOKIE))
        if not info.get('sub'):
            raise sso.SsoFehler('Der Anbieter hat keine Kennung mitgeschickt.')
        u = auth.sso_user(k, info['sub'])
        projekt = None
        einl_offen = info.get('einladung') or None  # Einladungscode aus dem signierten SSO-Zustand; wird unten eingelöst oder an die App weitergereicht
        if not u:
            email = info.get('email') or ''
            vorhanden = auth.find_user(email=email) if email else None
            if vorhanden:
                if not info.get('email_ok'):
                    raise sso.SsoFehler('Zu ' + email + ' gibt es schon ein Konto. Bitte mit E-Mail und Passwort anmelden; die Verknüpfung mit ' + sso.ANBIETER[k]['label'] + ' kommt im Profil.')
                auth.sso_link(k, info['sub'], vorhanden['id'], email)
                u = vorhanden
            else:
                if '@' not in email:
                    raise sso.SsoFehler(sso.ANBIETER[k]['label'] + ' hat keine E-Mail-Adresse mitgeschickt. Bitte die Freigabe der E-Mail erlauben oder mit E-Mail und Passwort registrieren.')
                first = auth.user_count() == 0
                inv = auth.get_invite(info.get('einladung')) if info.get('einladung') else None
                einl_offen = None  # neues Konto: die Einladung wird gleich hier eingelöst (wie bei der Registrierung)
                if inv:
                    prob = auth.invite_problem(inv, email)
                    if prob:
                        raise sso.SsoFehler(prob)
                frei = info.get('firma') or sso.einstellungen().get('auto_anlegen') or db.get_setting('offene_registrierung', '1') == '1'
                if not (first or inv or frei):
                    raise sso.SsoFehler('Für ' + email + ' gibt es noch kein Konto. Bitte über einen Einladungslink registrieren oder einen Admin fragen.')
                if not (first or inv or info.get('firma') or sso.domain_ok(email)):
                    raise sso.SsoFehler('Mit dieser Adresse ist hier keine Registrierung möglich (nur ' + sso.einstellungen().get('domains') + ').')
                name = (info.get('name') or '').strip() or email.split('@')[0].replace('.', ' ').title()
                rolle = 'admin' if first and not (db.get_setting('hauptadmin', '') or '').strip() else (inv['rolle'] if inv and inv['rolle'] in ('nutzer', 'gast') else 'nutzer')
                u = auth.create_user(email, name, secrets.token_urlsafe(24) + 'a1', rolle, zustimmung=True)  # Hinweis steht an den Anmelde-Knöpfen
                auth.sso_link(k, info['sub'], u['id'], email)
                protokoll.protokoll('konto.angelegt', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'], details={'anbieter': k})
                if inv and auth.use_invite(inv['code']):
                    if inv.get('firma_id'):
                        firmen.zuordnen(u['id'], inv['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied')
                        _beigetreten(u, inv['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied', u['id'])
                    if inv['projekt']:
                        prolle = auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter'
                        store.mitglied_aufnehmen(inv['projekt'], u['id'], prolle)
                        projekt = inv['projekt'] + ':' + prolle
        if not u['aktiv']:
            raise sso.SsoFehler('Dieses Konto ist gesperrt. Bitte einen Admin fragen.')
        # über das SSO einer Firma angemeldet: wer noch zu keiner Firma gehört, wird Mitglied
        if info.get('firma') and not u.get('firma_id'):
            firmen.zuordnen(u['id'], info['firma'], 'mitglied')
            u = auth.find_user(uid=u['id'])
            _beigetreten(u, info['firma'], 'mitglied', u['id'])
    except sso.SsoFehler as e:
        return _sso_fehler_redirect(e)
    u = hauptadmin_pruefen(u)
    tok, days = auth.new_session(u['id'], bool(info.get('bleiben')), anbieter=k)
    protokoll.protokoll('anmeldung', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'], details={'anbieter': k})
    # Bestehendes Konto mit Einladungslink: Der Code darf beim SSO-Umweg nicht verloren gehen. Die App löst ihn danach genauso ein wie nach der
    # Passwort-Anmeldung (Bestätigung, dann /einladungen/<code>/annehmen mit denselben Prüfungen: Adresse, einmalig, Ablauf).
    # Hier wird nichts eingelöst und nichts geprüft außer: Der Code ist wohlgeformt und existiert.
    einl = einl_offen if (einl_offen and _EINLADUNGSCODE.fullmatch(einl_offen) and auth.get_invite(einl_offen)) else None
    r = RedirectResponse('/#sso-ok' + ('=' + urllib.parse.quote(projekt) if projekt else '') + ('&einladung=' + einl if einl else ''), status_code=303)
    _set_cookie(r, tok, days)
    r.delete_cookie(SSO_COOKIE, path='/api/v1/auth/sso')
    return r


@app.get('/api/v1/auth/verknuepfungen')
def sso_verknuepfungen(u=Depends(current_user)):
    return [{'anbieter': x['anbieter'], 'label': sso.ANBIETER.get(x['anbieter'], {}).get('label', x['anbieter']), 'email': x['email']} for x in auth.sso_links(u['id'])]


@app.get('/api/v1/admin/sso')
def admin_sso(u=Depends(admin_user)):
    return sso.fuer_admin()


@app.post('/api/v1/admin/sso')
def admin_sso_set(body: dict = Body(...), u=Depends(admin_user)):
    try:
        return sso.speichern(body)
    except sso.SsoFehler as e:
        raise HTTPException(400, str(e))


# ---------- Passwort vergessen (ohne Mailversand: Admin erzeugt einen einmaligen Link) ----------

VERGESSEN_TEXT = 'Wenn es zu dieser E-Mail ein Konto gibt, bekommt ein Admin jetzt Bescheid und schickt dir einen Link zum Zurücksetzen (z. B. per Teams).'
VERGESSEN_MAIL = 'Wenn es zu dieser E-Mail ein Konto gibt, kommt gleich eine Mail mit einem Link zum Zurücksetzen (gilt 24 Stunden). Bitte auch im Spam-Ordner nachsehen.'


@app.post('/api/v1/auth/passwort-vergessen')
def passwort_vergessen(request: Request, body: dict = Body(...)):
    email = (body.get('email') or '').strip()[:200]
    schutz.pruefen('passwort_ip', schutz.ip(request))
    schutz.pruefen('passwort_mail', email)
    time.sleep(0.4)  # gleiche Antwortzeit, ob es das Konto gibt oder nicht
    u = auth.find_user(email=email)
    if mail.aktiv():
        # mit Mailversand: Link direkt an die Person, kein Admin nötig
        if u and u['aktiv']:
            tok = auth.reset_link(u['id'], u['id'])
            mail.senden(u['email'], 'Passwort zurücksetzen – Engineering Cockpit',
                        'Hallo ' + u['name'] + ',\n\nmit diesem Link setzt du ein neues Passwort (gilt %d Stunden, nur einmal):\n%s/#neues-passwort=%s\n\n'
                        'Wenn du das nicht angefordert hast, ignoriere diese Mail. Dein Passwort bleibt dann unverändert.' % (auth.RESET_STUNDEN, mail.basis_url(), tok))
        return {'ok': True, 'hinweis': VERGESSEN_MAIL}
    if u and u['aktiv'] and auth.reset_request(u['id']):
        now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        msgs = []
        for a in auth.all_users():
            # Bescheid bekommen: Firmen-Admins der eigenen Firma, sonst (Privatperson) der Haupt-Admin
            zust = (a.get('firma_id') == u.get('firma_id') and a.get('firma_rolle') == 'admin') if u.get('firma_id') else auth.ist_hauptadmin(a)
            if zust and a.get('aktiv', 1) and a['id'] != u['id']:
                mid = 'pw' + uuid.uuid4().hex[:12]
                msgs.append({'typ': 'msg', 'id': mid, 'an': a['id'], 'daten': {
                    'id': mid, 'an': a['kuerzel'], 'von': u['kuerzel'], 'typ': 'system', 'at': now, 'ctx': 'Verwaltung', 'ref': {},
                    'titel': u['kuerzel'] + ' hat das Passwort vergessen',
                    'text': 'Erzeuge in der Verwaltung (Profil › Verwaltung › Passwort-Anfragen) einen Link zum Zurücksetzen und schicke ihn an ' + u['name'] + ' (' + u['email'] + '). Der Link gilt 24 Stunden und nur einmal.'}})
        if msgs:
            store.push(u, msgs)
    return {'ok': True, 'hinweis': VERGESSEN_TEXT}


@app.get('/api/v1/auth/passwort-link')
def passwort_link_pruefen(token: str = ''):
    u = auth.reset_check(token)
    if not u:
        raise HTTPException(400, 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte beim Admin einen neuen anfordern.')
    return {'name': u['name'], 'email': u['email']}


@app.post('/api/v1/auth/passwort-neu')
def passwort_neu(body: dict = Body(...)):
    p = auth.pw_problem(body.get('passwort') or '')
    if p:
        raise HTTPException(400, p)
    u = auth.reset_use(body.get('token') or '', body['passwort'])
    if not u:
        raise HTTPException(400, 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte beim Admin einen neuen anfordern.')
    protokoll.protokoll('konto.passwort_zurueck', akteur=u['id'], konto=u['id'], ziel_typ='konto', ziel_id=u['id'])
    return {'ok': True, 'email': u['email'], 'hinweis': 'Neues Passwort gespeichert. Du kannst dich jetzt anmelden.'}


def pw_zustaendig(u):
    """Wer darf für wen einen Link zum Zurücksetzen erzeugen?"""
    haupt = auth.ist_hauptadmin(u)
    fa = u.get('firma_id') if u.get('firma_rolle') == 'admin' else None
    if not haupt and not fa:
        raise HTTPException(403, 'Nur für Admins.')

    def ok(uid):
        t = auth.find_user(uid=uid)
        return bool(t) and (haupt or t.get('firma_id') == fa)
    return ok


@app.get('/api/v1/admin/passwort-anfragen')
def admin_pw_anfragen(u=Depends(current_user)):
    zust = pw_zustaendig(u)
    return [{'id': r['id'], 'benutzer': r['benutzer_id'], 'name': r['name'], 'email': r['email'], 'am': r['erstellt'].isoformat(timespec='minutes') + 'Z'} for r in auth.reset_requests_open() if zust(r['benutzer_id'])]


@app.post('/api/v1/admin/passwort-link/{uid}')
def admin_pw_link(uid: str, u=Depends(current_user)):
    if not pw_zustaendig(u)(uid):
        raise HTTPException(403, 'Dafür ist der Admin der Firma bzw. der Haupt-Admin zuständig.')
    t = auth.find_user(uid=uid)
    if not t or not t['aktiv']:
        raise HTTPException(404, 'Unbekannte oder gesperrte Person.')
    tok = auth.reset_link(uid, u['id'])
    return {'pfad': '#neues-passwort=' + tok, 'name': t['name'], 'email': t['email'], 'stunden': auth.RESET_STUNDEN}


# ---------- Benutzer und Einladungen ----------

@app.get('/api/v1/benutzer')
def benutzer(u=Depends(current_user)):
    with db.tx() as cur:
        kr = store.kreis(cur, u['id'])
    return [{'id': x['id'], 'name': x['name'], 'kuerzel': x['kuerzel'], 'email': x['email'], 'rolle': x['rolle'], 'aktiv': bool(x['aktiv']),
             'foto': _foto_url(x)} for x in auth.all_users() if x['id'] in kr]


# ---------- Profilbild: sehen alle, mit denen man zusammenarbeitet (gemeinsames Projekt oder gleiche Firma) ----------

FOTO_MAX = 300 * 1024  # Bytes nach dem Dekodieren; die Oberfläche schickt 256 × 256 Pixel als JPEG (meist unter 30 KB)
FOTO_ARTEN = {'data:image/jpeg;base64,': 'image/jpeg', 'data:image/png;base64,': 'image/png', 'data:image/webp;base64,': 'image/webp'}


def _foto_url(x):
    """Relative Bildadresse (wie die übrigen API-Aufrufe der Oberfläche) mit Versionsteil, oder ''."""
    return 'api/v1/benutzer/%s/foto?v=%s' % (x['id'], x['foto_v']) if x.get('foto_v') else ''


@app.put('/api/v1/ich/foto')
def foto_setzen(body: dict = Body(...), u=Depends(current_user)):
    """Eigenes Profilbild setzen ({foto: 'data:image/jpeg;base64,…'}) oder entfernen ({foto: ''})."""
    foto = body.get('foto') or ''
    if not isinstance(foto, str):
        raise HTTPException(400, 'Ungültiges Bild.')
    if not foto:
        with db.tx() as cur:
            cur.execute('UPDATE benutzer SET foto = NULL, foto_v = NULL WHERE id = ?', u['id'])
        return {'foto': ''}
    art = next((a for a in FOTO_ARTEN if foto.startswith(a)), None)
    if not art:
        raise HTTPException(400, 'Bitte ein Bild als JPEG, PNG oder WebP hochladen.')
    try:
        roh = base64.b64decode(foto[len(art):], validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(400, 'Ungültiges Bild.')
    if not roh or len(roh) > FOTO_MAX:
        raise HTTPException(413, 'Das Bild ist zu groß (höchstens 300 KB).')
    v = hashlib.sha256(roh).hexdigest()[:12]
    with db.tx() as cur:
        cur.execute('UPDATE benutzer SET foto = ?, foto_v = ? WHERE id = ?', foto, v, u['id'])
    return {'foto': _foto_url({'id': u['id'], 'foto_v': v})}


@app.get('/api/v1/benutzer/{bid}/foto')
def foto_holen(bid: str, u=Depends(current_user)):
    """Profilbild einer Person aus dem eigenen Kreis (gemeinsames Projekt oder gleiche Firma); sonst 404."""
    with db.tx() as cur:
        if bid not in store.kreis(cur, u['id']):
            raise HTTPException(404, 'Kein Bild.')
        r = cur.execute('SELECT foto FROM benutzer WHERE id = ?', bid).fetchone()
    foto = r[0] if r else None
    art = next((a for a in FOTO_ARTEN if foto and foto.startswith(a)), None)
    if not art:
        raise HTTPException(404, 'Kein Bild.')
    return Response(base64.b64decode(foto[len(art):]), media_type=FOTO_ARTEN[art],
                    headers={'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff'})


@app.get('/api/v1/admin/benutzer')
def admin_benutzer(u=Depends(admin_user)):
    fn = {f['id']: f['name'] for f in firmen.alle()}
    return [{'id': x['id'], 'name': x['name'], 'kuerzel': x['kuerzel'], 'email': x['email'], 'rolle': x['rolle'], 'aktiv': bool(x['aktiv']), 'hauptadmin': auth.ist_hauptadmin(x),
             'firma_id': x.get('firma_id'), 'firma': fn.get(x.get('firma_id'), ''), 'firma_rolle': x.get('firma_rolle'), 'letzter_login': x['letzter_login'].isoformat() if x.get('letzter_login') else None} for x in auth.all_users()]


EINLADER = ('Owner', 'Bearbeiter')  # wer in ein Projekt einladen darf; Leser, Gäste und Mitwirkende nie
_MAILRE = re.compile(r'^[^@\s]{1,100}@[^@\s]{1,100}\.[^@\s]{2,}$')


def _zahl(wert, standard, lo, hi):
    try:
        return max(lo, min(hi, int(wert)))
    except (TypeError, ValueError):
        return standard


def _adressen(body):
    roh = body.get('emails') if body.get('emails') is not None else body.get('an')
    teile = roh if isinstance(roh, list) else re.split(r'[,;\s]+', str(roh or ''))
    out, seen = [], set()
    for x in teile:
        x = str(x).strip().strip('<>').lower()
        if x and x not in seen:
            seen.add(x); out.append(x)
    return out[:20]


def _link(code):
    return mail.basis_url() + '/#einladung=' + code


def _ziel_text(inv):
    """„Projekt „X“ als Bearbeiter“ bzw. „Firma „X““ – für Mail und Annahmeseite."""
    if inv['projekt']:
        return 'Projekt „' + (inv.get('ziel_name') or inv['projekt']) + '“ als ' + auth.ROLLE_NAME.get(auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter', 'Bearbeiter')
    if inv.get('firma_id') or inv.get('ziel') == 'firma':
        return 'die Firma „' + (inv.get('ziel_name') or 'im Engineering Cockpit') + '“'
    if inv.get('ziel') == 'team':
        return 'das Team „' + (inv.get('ziel_name') or '') + '“'
    return 'das Engineering Cockpit'


def _mail_senden(von, an, code, inv, nachricht=None):
    """Schickt die Einladung an genau eine Adresse. False, wenn kein SMTP eingerichtet ist."""
    tage = max(1, round((inv['ablauf'] - auth._now()).total_seconds() / 86400)) if isinstance(inv.get('ablauf'), dt.datetime) else 7
    zeilen = ['Hallo,', '', von + ' lädt dich ein: ' + _ziel_text(inv) + '.']
    if inv['projekt']:
        zeilen.append('Das darfst du dort: ' + auth.ROLLE_TEXT[auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter'])
    if nachricht:
        zeilen += ['', von + ' schreibt dir:', '„' + nachricht + '“']
    zeilen += ['', 'Zum Annehmen diesen Link öffnen:', _link(code), '',
               'Die Einladung gilt nur für diese Mail-Adresse, ist einmal nutzbar und läuft in ' + str(tage) + (' Tag' if tage == 1 else ' Tagen') + ' ab.']
    return mail.senden(an, von + ' lädt dich ins Engineering Cockpit ein', '\n'.join(zeilen))


def _darf_verwalten(u, inv, rolle_im_projekt=None):
    """Erneut senden und zurückziehen: wer eingeladen hat, die Projektleitung, Firmen-Admins der Firma, Hauptadmin."""
    return (inv['erstellt_von'] == u['id'] or auth.ist_hauptadmin(u) or rolle_im_projekt == 'Owner'
            or bool(inv.get('firma_id') and inv['firma_id'] == u.get('firma_id') and u.get('firma_rolle') == 'admin'))


def _teilen_pruefen(cur, projekt, anzahl):
    if anzahl and not abo.teilen_ok(cur, projekt, {'(neu%d)' % i for i in range(anzahl)}):
        raise HTTPException(403, abo.teilen_text(cur, projekt))


def _antwort(code, inv_row, gesendet=False, extra=None):
    d = {'code': code, 'link': _link(code), 'pfad': '#einladung=' + code, 'gesendet': 1 if gesendet else 0, 'mail': mail.aktiv(),
         'ablauf': inv_row['ablauf'].isoformat() if inv_row else None}
    d.update(extra or {})
    return d


@app.post('/api/v1/einladungen')
def einladung_neu(body: dict = Body(...), u=Depends(current_user)):
    if u['rolle'] == 'gast':
        raise HTTPException(403, 'Gäste können niemanden einladen.')
    fid = None
    if body.get('firma'):
        if not u.get('firma_id') or u.get('firma_rolle') != 'admin':
            raise HTTPException(403, 'In die Firma einladen dürfen nur Firmen-Admins.')
        fid = u['firma_id']
    pk = (body.get('projekt') or '').strip() or None
    prolle = None
    if pk:
        prolle = auth.projekt_rolle(body.get('projektRolle'))
        if not prolle:
            raise HTTPException(400, 'Diese Projektrolle gibt es nicht. Möglich sind: Projektleitung, Bearbeiter, Mitwirkender, Leser, Gast.')
    adr = _adressen(body)
    tage = _zahl(body.get('tage'), 7, 1, 90)
    maxn = 1 if adr else _zahl(body.get('max'), 1, 0, 1000)
    ziel = 'projekt' if pk else ('firma' if fid else (body.get('ziel') if body.get('ziel') in ('team', 'firma') else None))
    ziel_name = str(body.get('zielName') or body.get('projektName') or '')[:200] or None
    nachricht = str(body.get('nachricht') or '').strip()[:1000] or None
    domain = body.get('domain')
    frolle = 'admin' if (fid and body.get('firmaRolle') == 'admin') else None  # Rolle in der Firma (nur Firmen-Admins können sie vergeben)
    konto = 'gast' if (prolle == 'Gast' or body.get('rolle') == 'gast') else 'nutzer'
    direkt = {}  # Adresse -> Konto, das sofort ins Projekt kommt (gleiche Firma)
    with db.tx() as cur:
        if pk:
            meine = store.rolle_im_projekt(cur, pk, u['id'])
            if meine is None:
                if store.mitglieder(cur, pk):
                    raise HTTPException(403, 'Einladen dürfen nur die Projektleitung und Bearbeiter dieses Projekts.')
                # Projekt ohne Mitglieder: übernehmen darf nur, wer es angelegt hat (bei Firmenprojekten auch ein Firmen-Admin der Firma).
                # Projekt, das noch nicht beim Server ist (gerade erst angelegt, nicht synchronisiert): Der Schlüssel entsteht zufällig in der App
                # (Zeitstempel plus Zufallsanteil) und ist nur Mitgliedern bekannt, daher wird die einladende Person Projektleitung.
                nein = store.uebernehmen_darf(cur, u, pk)
                if nein:
                    raise HTTPException(403, nein)
                store.mitglied_dazu(cur, pk, u['id'], 'Owner'); meine = 'Owner'
                # Firma nur setzen, wenn das Projekt schon beim Server liegt und nicht bewusst privat ist; ein noch nicht synchronisiertes Projekt
                # bekommt seine Art beim ersten Speichern (store.push, Wahl im Assistenten „Neues Projekt“)
                vorhanden = store._json_objekt(cur, 'proj', pk)
                if vorhanden is not None and store.art_aus_daten(vorhanden) != 'privat':
                    store.projekt_firma_setzen(cur, pk, u.get('firma_id'))
            if meine not in EINLADER:
                raise HTTPException(403, 'Als ' + auth.ROLLE_NAME.get(meine, meine) + ' darfst du niemanden einladen. Das dürfen die Projektleitung und Bearbeiter.')
            if prolle == 'Owner' and meine != 'Owner':
                raise HTTPException(403, 'Die Rolle Projektleitung vergibt nur die Projektleitung.')
            ziel_name = ziel_name or store.projekt_name(cur, pk)
        for a in adr:
            b = auth.find_user(email=a) if _MAILRE.match(a) else None
            if pk and b and b['aktiv'] and u.get('firma_id') and b.get('firma_id') == u['firma_id'] and b['id'] != u['id']:
                direkt[a] = b
        if pk:
            _teilen_pruefen(cur, pk, (len(adr) - len(direkt)) if adr else 1)
            for a, b in direkt.items():
                if store.rolle_im_projekt(cur, pk, b['id']) is None and not abo.teilen_ok(cur, pk, {b['id']}):
                    raise HTTPException(403, abo.teilen_text(cur, pk))
    if not adr:  # Link teilen
        code = auth.create_invite(u['id'], konto, pk, prolle or frolle, tage, maxn, domain, firma_id=fid, ziel=ziel, ziel_name=ziel_name)
        if fid:
            protokoll.protokoll('mitglied.eingeladen', akteur=u['id'], firma=fid, ziel_typ='einladung', ziel_name='Einladungslink', details={'rolle': frolle or 'mitglied'})
        return _antwort(code, auth.get_invite(code), False, {'einladungen': []})
    # Je Adresse eine eigene Einladung: einmal nutzbar und an die Adresse gebunden
    erg, gesendet = [], 0
    for a in adr:
        if not _MAILRE.match(a):
            erg.append({'email': a, 'status': 'ungueltig', 'text': 'Das ist keine gültige Mail-Adresse.'})
            continue
        if fid and (auth.find_user(email=a) or {}).get('firma_id') == fid:
            erg.append({'email': a, 'status': 'schon_mitglied', 'text': 'Ist schon in der Firma.'})
            continue
        if a in direkt:
            b = direkt[a]
            with db.tx() as cur2:
                schon = store.rolle_im_projekt(cur2, pk, b['id'])
            if schon:
                erg.append({'email': a, 'status': 'schon_mitglied', 'text': b['name'] + ' ist schon im Projekt.'})
            else:
                store.mitglied_aufnehmen(pk, b['id'], prolle)
                erg.append({'email': a, 'status': 'hinzugefuegt', 'text': b['name'] + ' ist jetzt im Projekt (gleiche Firma, ohne Einladungslink).'})
            continue
        code = auth.create_invite(u['id'], konto, pk, prolle or frolle, tage, 1, domain, firma_id=fid, email=a, ziel=ziel, ziel_name=ziel_name)
        inv = auth.get_invite(code)
        ok = _mail_senden(u['name'], a, code, inv, nachricht)
        if fid:
            protokoll.protokoll('mitglied.eingeladen', akteur=u['id'], firma=fid, ziel_typ='einladung', ziel_name=auth.mail_maske(a), details={'rolle': frolle or 'mitglied'})
        gesendet += 1 if ok else 0
        erg.append({'email': a, 'status': 'eingeladen', 'code': code, 'link': _link(code), 'pfad': '#einladung=' + code, 'gesendet': bool(ok), 'ablauf': inv['ablauf'].isoformat()})
    erste = next((e for e in erg if e.get('code')), None)
    return {'code': erste['code'] if erste else None, 'gesendet': gesendet, 'mail': mail.aktiv(), 'einladungen': erg}


@app.post('/api/v1/einladungen/{code}/annehmen')
def einladung_annehmen(code: str, u=Depends(current_user)):
    inv = auth.get_invite(code)
    if not inv:
        raise HTTPException(404, 'Diese Einladung gibt es nicht (mehr).')
    prob = auth.invite_problem(inv, u['email'])
    if prob:
        raise HTTPException(403, prob)
    if inv.get('firma_id'):
        if u.get('firma_id') and u['firma_id'] != inv['firma_id']:
            raise HTTPException(409, 'Du gehörst schon zu einer anderen Firma. Bitte dort austreten oder einen Admin fragen.')
        if u.get('firma_id') != inv['firma_id']:
            with db.tx() as cur:
                if not abo.plaetze_frei(cur, inv['firma_id']):
                    raise HTTPException(409, 'Alle gebuchten Plätze der Firma sind belegt. Bitte einen Firmen-Admin, unter Profil › Firma Plätze dazuzubuchen.')
            if not auth.use_invite(inv['code']):
                raise HTTPException(403, 'Diese Einladung wurde schon benutzt. Bitte ' + (inv.get('von_name') or 'die einladende Person') + ' um einen neuen Link.')
            firmen.zuordnen(u['id'], inv['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied')
            _beigetreten(u, inv['firma_id'], 'admin' if inv['projekt_rolle'] == 'admin' else 'mitglied', u['id'])
        f = firmen.hole(inv['firma_id'])
        return {'ok': True, 'firma': f['name'] if f else ''}
    if not inv['projekt']:
        auth.use_invite(inv['code'])
        return {'ok': True}
    prolle = auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter'
    with db.tx() as cur:
        schon = u['id'] in store.mitglieder(cur, inv['projekt'])
        if not schon and not abo.teilen_ok(cur, inv['projekt'], {u['id']}):
            raise HTTPException(403, 'Dieses Projekt kann gerade niemanden mehr aufnehmen: Der Tarif der Projektleitung ist ausgeschöpft. Bitte sie, unter Profil › Abo aufzustocken.')
    if not schon:
        if not auth.use_invite(inv['code']):
            raise HTTPException(403, 'Diese Einladung wurde schon benutzt. Bitte ' + (inv.get('von_name') or 'die einladende Person') + ' um einen neuen Link.')
        store.mitglied_aufnehmen(inv['projekt'], u['id'], prolle)
    return {'ok': True, 'projekt': {'key': inv['projekt'], 'rolle': prolle}}


@app.get('/api/v1/einladungen')
def einladungen(projekt: str = '', u=Depends(current_user)):
    if projekt:  # offene Einladungen eines Projekts: nur für Projektleitung und Bearbeiter (die einladen dürfen)
        with db.tx() as cur:
            meine = store.rolle_im_projekt(cur, projekt, u['id'])
        if meine not in EINLADER:
            raise HTTPException(403, 'Offene Einladungen sehen nur die Projektleitung und Bearbeiter dieses Projekts.')
        out = []
        for r in auth.offene_einladungen(projekt):
            darf = _darf_verwalten(u, r, meine)
            out.append({'code': r['code'] if darf else None, 'art': 'mail' if r['email'] else 'link', 'email': r['email'],
                        'rolle': auth.projekt_rolle(r['projekt_rolle']) or 'Bearbeiter', 'von': r['von'], 'max': r['max_nutzung'], 'genutzt': r['genutzt'],
                        'erstellt': r['erstellt'].isoformat(), 'ablauf': r['ablauf'].isoformat(), 'darf': darf, 'ich': r['erstellt_von'] == u['id']})
        return out
    rs = [r for r in auth.list_invites() if auth.ist_hauptadmin(u) or r['erstellt_von'] == u['id']]
    for r in rs:
        r.pop('erstellt_von', None)
        r['ablauf'] = r['ablauf'].isoformat()
        r['erstellt'] = r['erstellt'].isoformat()
    return rs


@app.get('/api/v1/einladungen/{code}')
def einladung_pruefen(code: str):
    inv = auth.get_invite(code)
    prob = auth.invite_problem(inv)
    if prob:
        return {'ok': False, 'grund': prob}
    prolle = auth.projekt_rolle(inv['projekt_rolle']) or 'Bearbeiter' if inv['projekt'] else None
    ziel = 'projekt' if inv['projekt'] else ('firma' if inv.get('firma_id') else (inv.get('ziel') or None))
    zname = inv.get('ziel_name')
    if inv['projekt'] and not zname:
        with db.tx() as cur:
            zname = store.projekt_name(cur, inv['projekt'])
    return {'ok': True, 'von': inv['von_name'], 'rolle': inv['rolle'], 'projekt': inv['projekt'], 'projektRolle': prolle, 'domain': inv['domain'],
            'ziel': ziel, 'zielName': zname, 'rolleName': auth.ROLLE_NAME.get(prolle) if prolle else None, 'rolleText': auth.ROLLE_TEXT.get(prolle) if prolle else None,
            'email': inv.get('email'), 'ablauf': inv['ablauf'].isoformat(), 'einmalig': inv['max_nutzung'] == 1}


def _rolle_fuer(u, inv):
    if not inv['projekt']:
        return None
    with db.tx() as cur:
        return store.rolle_im_projekt(cur, inv['projekt'], u['id'])


@app.delete('/api/v1/einladungen/{code}')
def einladung_widerrufen(code: str, u=Depends(current_user)):
    inv = auth.get_invite(code)
    if not inv:
        raise HTTPException(404, 'Diese Einladung gibt es nicht.')
    if not _darf_verwalten(u, inv, _rolle_fuer(u, inv)):
        raise HTTPException(403, 'Zurückziehen dürfen nur, wer eingeladen hat, die Projektleitung und die Admins.')
    auth.revoke_invite(code)
    return {'ok': True}


@app.post('/api/v1/einladungen/{code}/erneut')
def einladung_erneut(code: str, body: dict = Body(default={}), u=Depends(current_user)):
    """Neuer Code mit denselben Angaben, der alte wird widerrufen; bei Einladung an eine Adresse geht die Mail noch einmal raus."""
    inv = auth.get_invite(code)
    if not inv:
        raise HTTPException(404, 'Diese Einladung gibt es nicht.')
    meine = _rolle_fuer(u, inv)
    if not _darf_verwalten(u, inv, meine):
        raise HTTPException(403, 'Erneut senden dürfen nur, wer eingeladen hat, die Projektleitung und die Admins.')
    if inv['widerrufen']:
        raise HTTPException(409, 'Diese Einladung wurde schon zurückgezogen. Bitte eine neue erstellen.')
    if inv['max_nutzung'] and inv['genutzt'] >= inv['max_nutzung']:
        raise HTTPException(409, 'Diese Einladung wurde schon benutzt.')
    if inv['projekt']:
        if meine not in EINLADER and not auth.ist_hauptadmin(u):
            raise HTTPException(403, 'Als ' + auth.ROLLE_NAME.get(meine or '', 'Nicht-Mitglied') + ' darfst du niemanden einladen.')
        with db.tx() as cur:
            _teilen_pruefen(cur, inv['projekt'], 1)
    tage = _zahl((body or {}).get('tage'), 7, 1, 90)
    neu = auth.create_invite(inv['erstellt_von'], inv['rolle'], inv['projekt'], inv['projekt_rolle'], tage, inv['max_nutzung'], inv['domain'],
                             firma_id=inv.get('firma_id'), email=inv.get('email'), ziel=inv.get('ziel'), ziel_name=inv.get('ziel_name'))
    auth.revoke_invite(code)
    n = auth.get_invite(neu)
    ok = bool(inv.get('email') and _mail_senden(inv.get('von_name') or u['name'], inv['email'], neu, n, str((body or {}).get('nachricht') or '').strip()[:1000] or None))
    return _antwort(neu, n, ok, {'email': inv.get('email')})


# ---------- Abgleich ----------

@app.get('/api/v1/sync')
def sync_pull(seit: int = 0, u=Depends(current_user)):
    return store.pull(u, seit)


@app.post('/api/v1/clientfehler')
def clientfehler(body: dict = Body(...), request: Request = None):
    """Fehler aus der Oberfläche festhalten (server/ueberwachung.py): gleiche zusammengefasst, Neues per Mail an den Betreiber."""
    u = auth.user_by_token(request.cookies.get(auth.COOKIE)) if request else None
    import ueberwachung
    b = {k: str(v)[:2500] for k, v in (body or {}).items() if k in ('msg', 'stack', 'screen', 'proj', 'ptab', 'upTab', 'planV', 'mview', 'panel', 'url')} if isinstance(body, dict) else {}
    ort = ' › '.join(x for x in (b.get('screen'), b.get('ptab') or b.get('upTab'), b.get('planV')) if x) or b.get('url', '')[:100]
    ueberwachung.melden('browser', b.get('msg'), b.get('stack'), ('angemeldet · ' if u else '') + ort)
    return {'ok': True}


# ---------- Web-Push (PWA): Mitteilungen aufs Handy oder an den Rechner ----------

def _push(fn, *a):
    import push
    try:
        return fn(*a)
    except push.PushFehler as e:
        raise HTTPException(e.status, str(e))


@app.get('/api/v1/push/schluessel')
def push_schluessel(u=Depends(current_user)):
    """Öffentlicher VAPID-Schlüssel für pushManager.subscribe; verfuegbar False = auf diesem Server kein Push."""
    import push
    ok = push.verfuegbar()
    return {'verfuegbar': ok, 'schluessel': push.oeffentlich() if ok else None, 'geraete': push.geraete(u['id'])}


@app.post('/api/v1/push/abo')
def push_abo(body: dict = Body(...), u=Depends(current_user)):
    import push
    return _push(push.abonnieren, u, body)


@app.post('/api/v1/push/abo/loeschen')
def push_abo_loeschen(body: dict = Body(default={}), u=Depends(current_user)):
    """Ein Gerät ({endpoint}) oder alle Geräte der Person abmelden."""
    import push
    return _push(push.abbestellen, u, body)


@app.post('/api/v1/push/test')
def push_test(u=Depends(current_user)):
    import push
    n = push.senden(u['id'], 'Mitteilungen sind an', 'So meldet sich das Cockpit, wenn etwas für dich ansteht.', '/', 'test')
    return {'ok': n > 0, 'geraete': n}


@app.post('/api/v1/sync')
def sync_push(body: dict = Body(...), u=Depends(current_user)):
    ch = body.get('aenderungen') or []
    if not isinstance(ch, list) or len(ch) > 2000:
        raise HTTPException(400, 'Ungültige Änderungsliste.')
    if u['rolle'] == 'gast':
        ch = [c for c in ch if c.get('typ') in ('task', 'state_comments', 'state_done', 'state_bk')]
    return store.push(u, ch)


@app.post('/api/v1/sync-beacon')
async def sync_beacon(request: Request):
    """Letzte Änderungen beim Schließen des Fensters (navigator.sendBeacon)."""
    u = current_user(request)
    try:
        body = json.loads(await request.body())
    except ValueError:
        raise HTTPException(400, 'Ungültig.')
    return sync_push(body, u)


# ---------- Dateien ----------

@app.post('/api/v1/dateien')
async def datei_hoch(datei: UploadFile = File(...), projekt: str = '', u=Depends(current_user)):
    if projekt:
        with db.tx() as cur:
            if projekt not in store.projekte_von(cur, u['id']):
                raise HTTPException(403, 'Hochladen in ein Projekt dürfen nur dessen Mitglieder.')
    data = await datei.read()
    if len(data) > MAX_FILE:
        raise HTTPException(413, 'Datei zu groß (max. 50 MB).')
    with db.tx() as cur:
        voll = abo.speicher_grund(cur, u['id'], len(data), projekt or None)
    if voll:
        raise HTTPException(413, voll)
    fid = uuid.uuid4().hex
    with open(os.path.join(FILES_DIR, fid), 'wb') as f:
        f.write(data)
    name = os.path.basename(datei.filename or 'datei')[:250]
    with db.tx() as cur:
        cur.execute('INSERT INTO dateien (id, name, mime, groesse, sha256, projekt, hochgeladen_von) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    fid, name, datei.content_type or mimetypes.guess_type(name)[0], len(data), hashlib.sha256(data).hexdigest(), projekt or None, u['id'])
    return {'id': fid, 'name': name, 'groesse': len(data), 'url': '/api/v1/dateien/' + fid}


# ---------- Schnittstellen: API-Schlüssel, REST für andere Programme, MCP ----------

def _integration(u):
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'integration'):
            raise HTTPException(403, abo.SPERRE['integration'])


def _sst(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except sst.SchnittstellenFehler as e:
        raise HTTPException(e.status, str(e))


@app.get('/api/v1/schluessel')
def schluessel_liste(u=Depends(current_user)):
    return sst.liste(u['id'])


@app.post('/api/v1/schluessel')
def schluessel_neu(body: dict = Body(...), u=Depends(current_user)):
    _integration(u)
    return _sst(sst.erzeugen, u['id'], body.get('name'), body.get('rechte') or 'lesen')


@app.delete('/api/v1/schluessel/{kid}')
def schluessel_weg(kid: str, u=Depends(current_user)):
    _sst(sst.widerrufen, u['id'], kid)
    return {'ok': True}


def ext_user(request: Request):
    try:
        ur = sst.nutzer_zum_schluessel(request.headers.get('authorization'))
    except sst.SchnittstellenFehler as e:
        raise HTTPException(e.status, str(e), headers={'WWW-Authenticate': 'Bearer'})
    _integration(ur[0])
    return ur


def _schreiben(ur):
    if ur[1] != 'schreiben':
        raise HTTPException(403, 'Dieser Schlüssel darf nur lesen.')
    return ur[0]


@app.get('/api/v1/ext/ich')
def ext_ich(ur=Depends(ext_user)):
    u, r = ur
    return {'id': u['id'], 'name': u['name'], 'kuerzel': u['kuerzel'], 'email': u['email'], 'rechte': r}


@app.get('/api/v1/ext/projekte')
def ext_projekte(archivierte: bool = False, ur=Depends(ext_user)):
    return sst.projekte(ur[0], archivierte)


@app.get('/api/v1/ext/aufgaben')
def ext_aufgaben(projekt: str = None, nur_offen: bool = True, nur_meine: bool = False, suche: str = None, limit: int = 200, typ: str = None, version: str = None, ur=Depends(ext_user)):
    return sst.aufgaben(ur[0], projekt, nur_offen, nur_meine, suche, limit, typ, version)


@app.get('/api/v1/ext/releases')
def ext_releases(projekt: str = None, ur=Depends(ext_user)):
    return sst.releases(ur[0], projekt)


@app.post('/api/v1/ext/aufgaben')
def ext_aufgabe_neu(body: dict = Body(...), ur=Depends(ext_user)):
    return _sst(sst.aufgabe_anlegen, _schreiben(ur), body.get('titel'), body.get('projekt'), body.get('faellig'), body.get('prioritaet'), body.get('beschreibung'), body.get('typ'), body.get('schweregrad'))


@app.post('/api/v1/ext/aufgaben/{tid}/erledigt')
def ext_aufgabe_erledigt(tid: str, body: dict = Body(default={}), ur=Depends(ext_user)):
    return _sst(sst.aufgabe_erledigen, _schreiben(ur), tid, (body or {}).get('erledigt', True) is not False)


@app.post('/mcp')
async def mcp_post(request: Request):
    try:
        u, r = sst.nutzer_zum_schluessel(request.headers.get('authorization'))
    except sst.SchnittstellenFehler as e:
        return JSONResponse({'jsonrpc': '2.0', 'id': None, 'error': {'code': -32001, 'message': str(e)}}, status_code=e.status,
                            headers={'WWW-Authenticate': oauth.www_authenticate(request)} if e.status == 401 else None)
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'integration'):
            return JSONResponse({'jsonrpc': '2.0', 'id': None, 'error': {'code': -32003, 'message': abo.SPERRE['integration']}}, status_code=403)
    try:
        msg = await request.json()
    except Exception:
        return JSONResponse({'jsonrpc': '2.0', 'id': None, 'error': {'code': -32700, 'message': 'Kein gültiges JSON'}}, status_code=400)
    import starlette.concurrency as _sc
    if isinstance(msg, list):
        res = [x for x in [await _sc.run_in_threadpool(sst.mcp, u, r, m1) for m1 in msg] if x is not None]
        return JSONResponse(res) if res else Response(status_code=202)
    res = await _sc.run_in_threadpool(sst.mcp, u, r, msg)
    return JSONResponse(res) if res is not None else Response(status_code=202)


oauth.einhaengen(app)  # OAuth für claude.ai, ChatGPT & Co. (MCP-Anmeldung ohne Schlüssel kopieren)


@app.get('/mcp')
def mcp_get():
    return Response(status_code=405, headers={'Allow': 'POST'})


def ki_nutzer(u=Depends(current_user)):
    """KI nur ab Tarif Pro und wenn die Firma der Person sie nicht abgeschaltet hat (Datenschutz-Vorgabe der Firma)."""
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'ki'):
            raise HTTPException(403, abo.SPERRE['ki'])
    if u.get('firma_id'):
        f = firmen.hole(u['firma_id'])
        if f and not f['einstellungen'].get('ki', True):
            raise HTTPException(403, 'Die KI-Hilfe ist für deine Firma ausgeschaltet.')
    return u


@app.get('/api/v1/ki/status')
def ki_status(u=Depends(current_user)):
    st = ki.status()
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'ki'):
            return dict(st, verfuegbar=False, fehler=abo.SPERRE['ki'], tarif=True)
    if u.get('firma_id'):
        f = firmen.hole(u['firma_id'])
        if f and not f['einstellungen'].get('ki', True):
            st = dict(st, verfuegbar=False, fehler='Die KI-Hilfe ist für deine Firma ausgeschaltet.', firma_aus=True)
    return st


@app.post('/api/v1/ki/protokoll')
def ki_protokoll(body: dict = Body(...), u=Depends(ki_nutzer)):
    """Besprechungs-Mitschrift → Beschlüsse, Informationen, Maßnahmen (wer, bis wann)."""
    try:
        return ki.protokoll(str(body.get('notizen') or ''), body.get('teilnehmer') or [], str(body.get('datum') or ''))
    except ki.KiFehler as e:
        return JSONResponse({'fehler': str(e)}, status_code=503)


@app.post('/api/v1/ki/risiken')
def ki_risiken(body: dict = Body(...), u=Depends(ki_nutzer)):
    try:
        return ki.risiken(str(body.get('projekt') or ''), body.get('vorhanden') or [])
    except ki.KiFehler as e:
        return JSONResponse({'fehler': str(e)}, status_code=503)


@app.post('/api/v1/ki/aufgabe')
def ki_aufgabe(body: dict = Body(...), u=Depends(ki_nutzer)):
    """Freitext → Titel, Datum, Person einer Aufgabe."""
    try:
        return ki.aufgabe(str(body.get('text') or ''))
    except ki.KiFehler as e:
        return JSONResponse({'fehler': str(e)}, status_code=503)


@app.post('/api/v1/ki/plan')
def ki_plan(body: dict = Body(...), u=Depends(ki_nutzer)):
    """Fachinterview → Planentwurf (Phasen, Meilensteine, Aufgaben, Risiken, Dokumente). Nur ein Vorschlag, gespeichert wird nichts."""
    phasen = body.get('phasen') if isinstance(body.get('phasen'), list) else []
    try:
        return ki.plan(str(body.get('interview') or ''), str(body.get('modell') or '')[:80], phasen)
    except ki.KiFehler as e:
        return JSONResponse({'fehler': str(e)}, status_code=503)


@app.post('/api/v1/ki/text')
def ki_text(body: dict = Body(...), u=Depends(ki_nutzer)):
    """KI-Auftrag: aufgabe = zusammenfassung | antwort | glaetten | protokoll | risiken | test."""
    try:
        return ki.ausfuehren(str(body.get('aufgabe') or ''), str(body.get('eingabe') or ''))
    except ki.KiFehler as e:
        return JSONResponse({'fehler': str(e)}, status_code=503)


def _git(fn, *a):
    import git
    try:
        return fn(*a)
    except git.GitFehler as e:
        raise HTTPException(e.status, str(e))


@app.get('/api/v1/projekte/{pk}/git')
def git_liste(pk: str, u=Depends(current_user)):
    import git
    return _git(git.liste, u, pk)


@app.post('/api/v1/projekte/{pk}/git')
def git_anlegen(pk: str, body: dict = Body(...), u=Depends(current_user)):
    _integration(u)
    import git
    return _git(git.anlegen, u, pk, str(body.get('anbieter') or ''))


@app.delete('/api/v1/projekte/{pk}/git/{vid}')
def git_entfernen(pk: str, vid: str, u=Depends(current_user)):
    import git
    return _git(git.entfernen, u, pk, vid)


# ---------- Ausgehende Webhooks (Teams, Slack, Discord, Google Chat, JSON) ----------

def _wh(fn, *a):
    import webhooks
    try:
        return fn(*a)
    except webhooks.WebhookFehler as e:
        raise HTTPException(e.status, str(e))


@app.get('/api/v1/projekte/{pk}/webhooks')
def webhooks_liste(pk: str, u=Depends(current_user)):
    import webhooks
    return _wh(webhooks.liste, u, pk)


@app.post('/api/v1/projekte/{pk}/webhooks')
def webhook_anlegen(pk: str, body: dict = Body(...), u=Depends(current_user)):
    _integration(u)
    import webhooks
    return _wh(webhooks.anlegen, u, pk, body or {})


@app.patch('/api/v1/projekte/{pk}/webhooks/{hid}')
def webhook_aendern(pk: str, hid: str, body: dict = Body(...), u=Depends(current_user)):
    import webhooks
    return _wh(webhooks.aendern, u, pk, hid, body or {})


@app.delete('/api/v1/projekte/{pk}/webhooks/{hid}')
def webhook_entfernen(pk: str, hid: str, u=Depends(current_user)):
    import webhooks
    return _wh(webhooks.entfernen, u, pk, hid)


@app.post('/api/v1/projekte/{pk}/webhooks/{hid}/test')
def webhook_testen(pk: str, hid: str, u=Depends(current_user)):
    import webhooks
    return _wh(webhooks.testen, u, pk, hid)


@app.post('/api/v1/git/{vid}')
async def git_webhook(vid: str, request: Request):
    """Webhook von GitHub/GitLab (ohne Anmeldung; geprüft per Signatur bzw. Token)."""
    import git
    roh = await request.body()
    if len(roh) > 5 * 1024 * 1024:
        raise HTTPException(413, 'Zu groß.')
    return _git(git.webhook, vid, dict(request.headers), roh)


@app.post('/api/v1/import/projekt')
async def import_projekt(datei: UploadFile = File(...), u=Depends(current_user)):
    """Projekt aus MS Project (XML) oder Jira (CSV-Export) übernehmen; die Person wird Owner."""
    import fremdimport
    daten = await datei.read()
    if len(daten) > 20 * 1024 * 1024:
        raise HTTPException(413, 'Datei zu groß (höchstens 20 MB).')
    with db.tx() as cur:
        kreis = store.kreis(cur, u['id'])
        bekannte = [(r['kuerzel'], r['name']) for r in db.rows(cur.execute('SELECT id, kuerzel, name FROM benutzer WHERE id = ANY(?) AND aktiv = 1', list(kreis)))]
    try:
        umwandler = fremdimport.erkennen(datei.filename, daten)
        erg = umwandler(daten, bekannte)
    except fremdimport.ImportFehler as e:
        raise HTTPException(400, str(e))
    me = u['kuerzel']

    def mine(v):
        if isinstance(v, str):
            return me if v == 'Du' else v
        if isinstance(v, list):
            return [mine(x) for x in v]
        if isinstance(v, dict):
            return {k: mine(x) for k, x in v.items()}
        return v
    p = dict(erg['projects'][0], pl=me)
    ch = [{'typ': 'proj', 'id': p['key'], 'daten': mine(p), 'projekt': p['key']},
          {'typ': 'pmem', 'id': p['key'], 'daten': [[me, 'Owner', '', '–']], 'projekt': p['key']}]
    for t in erg['tasks']:
        done = t.pop('done', False)
        ch.append({'typ': 'task', 'id': t['id'], 'daten': mine(dict(t, mine=t.get('owner') == 'Du')), 'projekt': p['key']})
        ch.append({'typ': 'st_bk', 'id': t['id'], 'daten': t['bucket'], 'projekt': p['key']})
        ch.append({'typ': 'st_done', 'id': t['id'], 'daten': bool(done), 'projekt': p['key']})
    for r in erg.get('releases') or []:
        ch.append({'typ': 'st_rel', 'id': r['id'], 'daten': dict(r, pk=p['key']), 'projekt': p['key']})
    for knoten, vorg in erg['deps'].items():
        ch.append({'typ': 'st_deps', 'id': knoten, 'daten': vorg, 'projekt': p['key']})
    res = store.push(u, ch)
    if res.get('abgelehnt'):
        raise HTTPException(500, 'Import unvollständig: ' + '; '.join(res.get('gruende') or []))
    z = erg['zahlen']
    return {'ok': True, 'projekt': {'key': p['key'], 'name': p['name'], 'model': p['model']}, 'zahlen': z, 'hinweise': erg['hinweise'],
            'hinweis': '„%s“ übernommen: %d Aufgaben, %d Phasen, %d Meilensteine, %d Abhängigkeiten.' % (p['name'], z['aufgaben'], z['phasen'], z['meilensteine'], z['abhaengigkeiten'])}


@app.post('/api/v1/import/xlsx')
async def import_xlsx(datei: UploadFile = File(...), blatt: str = '', u=Depends(current_user)):
    import xlsx
    data = await datei.read()
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(413, 'Excel-Datei zu groß (max. 20 MB).')
    try:
        return xlsx.als_text(data, blatt or None)
    except xlsx.XlsxFehler as e:
        raise HTTPException(400, str(e))
    except Exception:
        raise HTTPException(400, 'Die Excel-Datei konnte nicht gelesen werden.')


@app.get('/api/v1/dateien/{fid}')
def datei_holen(fid: str, u=Depends(current_user)):
    with db.tx() as cur:
        cur.execute('SELECT name, mime, projekt, hochgeladen_von FROM dateien WHERE id = ?', fid)
        r = cur.fetchone()
        if r and not store.darf_datei(cur, u['id'], r[2], r[3]):
            r = None
    p = os.path.join(FILES_DIR, os.path.basename(fid))
    if not r or not os.path.exists(p):
        raise HTTPException(404, 'Datei nicht gefunden.')
    # Nur Bilder und PDF im Browser anzeigen; alles andere (HTML, SVG, Skripte …) als Download – sonst liefe hochgeladener
    # Code im Ursprung der App (Stored XSS). nosniff sorgt dafür, dass der Browser den gespeicherten Typ nicht „errät“.
    mime = (r[1] or 'application/octet-stream').split(';')[0].strip().lower()
    inline = mime in DATEI_INLINE
    return FileResponse(p, media_type=mime if inline else 'application/octet-stream', filename=r[0], content_disposition_type='inline' if inline else 'attachment',
                        headers={'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox"} if inline and mime != 'application/pdf' else {'X-Content-Type-Options': 'nosniff'})


DATEI_INLINE = {'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'}


# ---------- Verwaltung ----------

def firma_admin(u=Depends(current_user)):
    if not u.get('firma_id') or u.get('firma_rolle') != 'admin':
        raise HTTPException(403, 'Nur für Firmen-Admins.')
    return u


@app.get('/api/v1/firma')
def firma_info(u=Depends(firma_admin)):
    f = firmen.hole(u['firma_id'])
    return {'firma': f, 'mitglieder': firmen.mitglieder(f['id']), 'regionen': firmen.REGIONEN,
            'einladungen': [dict(r, ablauf=r['ablauf'].isoformat(), erstellt=r['erstellt'].isoformat()) for r in auth.list_invites() if r.get('firma_id') == f['id']]}


@app.post('/api/v1/firma')
def firma_setzen(body: dict = Body(...), u=Depends(firma_admin)):
    ein = dict(body.get('einstellungen') or {})
    ein.pop('domains', None)  # Domains legt nur der Haupt-Admin fest (Microsoft-SSO hängt daran)
    try:
        f = firmen.aendern(u['firma_id'], name=body.get('name') or None, einstellungen=ein)
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    felder = [k for k in ('freigeber', 'urlaub', 'ki', 'feiertage', 'pfrei', 'org') if k in ein] + (['name'] if body.get('name') else [])
    protokoll.protokoll('firma.einstellungen', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'], ziel_name=(f or {}).get('name'), details={'felder': felder})
    return f


@app.get('/api/v1/firma/oberflaeche')
def firma_oberflaeche_lesen(u=Depends(current_user)):
    """Optionale Standard-Oberfläche der eigenen Firma (nur die vier Startantworten). Lesbar für jedes Mitglied derselben Firma, nie für andere.
    Privatkonten haben keine Firma und damit nie eine Vorgabe (403). Gäste (Konto-Rolle gast, auch wenn sie einer Firma zugeordnet sind) bekommen immer {'vorhanden': False}. Den Namen der Person, die zuletzt gespeichert hat, sehen nur Firmen-Admins."""
    f = firmen.hole(u.get('firma_id'))
    if not f or not f['aktiv']:
        raise HTTPException(403, 'Nur für Mitglieder einer Firma.')
    if u['rolle'] == 'gast':
        return {'vorhanden': False}  # Gäste (Externe) bekommen die Firmen-Vorgabe nie: sie gehört zur Oberfläche der Mitarbeiter
    r = firmen.oberflaeche_lesen(f['id'])
    if not r:
        return {'vorhanden': False}
    out = {'vorhanden': True, 'daten': r['daten'], 'geaendert_am': r['geaendert_am']}
    if u.get('firma_rolle') == 'admin':
        out['geaendert_von'] = r['geaendert_von']
    return out


@app.put('/api/v1/firma/oberflaeche')
def firma_oberflaeche_setzen(body: dict = Body(...), u=Depends(firma_admin)):
    """Nur Firmen-Admins: Standard-Oberfläche für neue Mitarbeiter der eigenen Firma festlegen. body: zweck, erfahrung, arbeitsweise, zeit (alle vier, nur bekannte Werte).
    Es ist ein Startwert: bestehende Einstellungen der Mitarbeiter werden nicht angefasst, jede Person ändert alles weiter selbst."""
    try:
        r = firmen.oberflaeche_setzen(u['firma_id'], body, u['id'])
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    protokoll.protokoll('firma.oberflaeche', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'])
    return {'ok': True, 'vorhanden': True, 'daten': r['daten'], 'geaendert_am': r['geaendert_am'], 'geaendert_von': r['geaendert_von']}


@app.delete('/api/v1/firma/oberflaeche')
def firma_oberflaeche_loeschen(u=Depends(firma_admin)):
    """Nur Firmen-Admins: Vorgabe entfernen. Neue Mitarbeiter beantworten die Startfragen dann wieder selbst; bereits übernommene Einstellungen bleiben."""
    entfernt = firmen.oberflaeche_loeschen(u['firma_id'])
    if entfernt:
        protokoll.protokoll('firma.oberflaeche_entfernt', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'])
    return {'ok': True, 'entfernt': entfernt}


@app.post('/api/v1/firma/vertretung')
def firma_vertretung(body: dict = Body(...), u=Depends(current_user)):
    """Eigene Vertretung setzen oder löschen (jedes Firmenmitglied für sich selbst)."""
    f = firmen.hole(u.get('firma_id'))
    if not f:
        raise HTTPException(403, 'Nur für Mitglieder einer Firma.')
    try:
        firmen.vertretung_setzen(f, u['id'], (body.get('kuerzel') or '').strip(), body.get('von'), body.get('bis'))
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    return {'ok': True}


@app.get('/api/v1/firma/sso')
def firma_sso(u=Depends(firma_admin)):
    return sso.fuer_admin(u['firma_id'])


@app.post('/api/v1/firma/sso')
def firma_sso_setzen(body: dict = Body(...), u=Depends(firma_admin)):
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'sso'):
            raise HTTPException(403, abo.SPERRE['sso'])
    r = sso.speichern(body, u['firma_id'])
    protokoll.protokoll('firma.sso', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'])
    return r


# ---------- SCIM 2.0: Benutzerabgleich aus dem Verzeichnis der Firma (server/scim.py) ----------

def _scim_basis(request: Request):
    return (CFG.get('basis_url') or str(request.base_url)).rstrip('/')


def _scim_json(daten, status=200):
    return JSONResponse(daten, status_code=status, media_type='application/scim+json', headers={'Cache-Control': 'no-store'})


async def _scim(request: Request, tun):
    """Schlüssel prüfen, Körper lesen (application/scim+json), Fehler im SCIM-Format."""
    try:
        f = scim.firma_zum_token(request.headers.get('authorization'))
        body = None
        if request.method in ('POST', 'PUT', 'PATCH'):
            try:
                body = json.loads((await request.body()) or b'{}')
            except ValueError:
                raise scim.ScimFehler(400, 'Der Inhalt ist kein gültiges JSON.', 'invalidSyntax')
            if not isinstance(body, dict):
                raise scim.ScimFehler(400, 'Erwartet wird ein JSON-Objekt.', 'invalidSyntax')
        return tun(f, body, _scim_basis(request))
    except scim.ScimFehler as e:
        return _scim_json(e.antwort(), e.status)


@app.get('/scim/v2/ServiceProviderConfig', include_in_schema=False)
async def scim_dienst(request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.dienst(basis)))


@app.get('/scim/v2/ResourceTypes', include_in_schema=False)
async def scim_typen(request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.typen(basis)))


@app.get('/scim/v2/Schemas', include_in_schema=False)
async def scim_schemata(request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.schemata()))


@app.get('/scim/v2/Users', include_in_schema=False)
async def scim_liste(request: Request, filter: str = None, startIndex: int = 1, count: int = 100):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.liste(f, basis, filter, startIndex, count)))


@app.post('/scim/v2/Users', include_in_schema=False)
async def scim_anlegen(request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.anlegen(f, b, basis), 201))


@app.get('/scim/v2/Users/{uid}', include_in_schema=False)
async def scim_lesen(uid: str, request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.lesen(f, uid, basis)))


@app.put('/scim/v2/Users/{uid}', include_in_schema=False)
async def scim_ersetzen(uid: str, request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.ersetzen(f, uid, b, basis)))


@app.patch('/scim/v2/Users/{uid}', include_in_schema=False)
async def scim_patchen(uid: str, request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.patchen(f, uid, b, basis)))


@app.delete('/scim/v2/Users/{uid}', include_in_schema=False)
async def scim_loeschen(uid: str, request: Request):
    return await _scim(request, lambda f, b, basis: (scim.loeschen(f, uid), Response(status_code=204))[1])


@app.get('/scim/v2/Groups', include_in_schema=False)
async def scim_gruppen(request: Request):
    return await _scim(request, lambda f, b, basis: _scim_json({'schemas': [scim.S_LISTE], 'totalResults': 0, 'startIndex': 1, 'itemsPerPage': 0, 'Resources': []}))


@app.api_route('/scim/v2/Groups/{rest:path}', methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], include_in_schema=False)
@app.post('/scim/v2/Groups', include_in_schema=False)
async def scim_gruppen_nein(request: Request, rest: str = ''):
    return await _scim(request, lambda f, b, basis: _scim_json(scim.ScimFehler(501, 'Gruppen gleicht das Cockpit (noch) nicht ab. Bitte in der Zuordnung nur Benutzer übertragen.').antwort(), 501))


@app.get('/api/v1/firma/scim')
def firma_scim(request: Request, u=Depends(firma_admin)):
    return dict(scim.schluessel_status(u['firma_id']), url=_scim_basis(request) + '/scim/v2')


@app.post('/api/v1/firma/scim')
def firma_scim_neu(request: Request, u=Depends(firma_admin)):
    with db.tx() as cur:
        if not abo.darf(cur, u['id'], 'sso'):
            raise HTTPException(403, abo.SPERRE['sso'])
    tok = scim.schluessel_neu(u['firma_id'])
    protokoll.protokoll('firma.scim', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'], details={'schritt': 'schluessel_neu'})
    return dict(scim.schluessel_status(u['firma_id']), url=_scim_basis(request) + '/scim/v2', schluessel=tok)


@app.delete('/api/v1/firma/scim')
def firma_scim_weg(u=Depends(firma_admin)):
    scim.schluessel_weg(u['firma_id'])
    protokoll.protokoll('firma.scim', akteur=u['id'], firma=u['firma_id'], ziel_typ='firma', ziel_id=u['firma_id'], details={'schritt': 'schluessel_weg'})
    return {'aktiv': False}


def _firma_verlassen(uid, firma_id):
    """Person hat die Firma verlassen: für Firmenprojekte, deren letzte Projektleitung sie war, greift die Firmen-Nachfolge."""
    neu_msg = []
    with db.tx() as cur:
        store.firma_verlassen(cur, uid, firma_id, neu_msg)
    store.nachrichten_senden(neu_msg)


@app.get('/api/v1/projekte/{pk}/art')
def projekt_art_lesen(pk: str, u=Depends(current_user)):
    """Gehört das Projekt zu einer Firma oder ist es privat? kann_umwandeln: die Projektleitung darf ein privates Projekt in das Firmenprojekt ihrer Firma umwandeln."""
    with db.tx() as cur:
        rolle = store.rolle_im_projekt(cur, pk, u['id'])
        if rolle is None:
            raise HTTPException(403, 'Du bist kein Mitglied dieses Projekts.')
        fid = store.projekt_firma(cur, pk)
    f = firmen.hole(fid) if fid else None
    return {'art': 'firma' if fid else 'privat', 'firma': (f or {}).get('name') if fid else None,
            'kann_umwandeln': bool(not fid and rolle == 'Owner' and u.get('firma_id'))}


@app.post('/api/v1/projekte/{pk}/in-firma-umwandeln')
def projekt_in_firma(pk: str, u=Depends(current_user)):
    """Projektleitung macht ein privates Projekt zum Firmenprojekt der eigenen Firma. Zurück (Firma zu Privat) gibt es bewusst nicht."""
    with db.tx() as cur:
        code, text = store.projekt_in_firma_umwandeln(cur, u, pk)
    if code:
        raise HTTPException(code, text)
    return {'ok': True, 'hinweis': text, 'art': 'firma'}


@app.get('/api/v1/firma/projekte')
def firma_projekte(u=Depends(firma_admin)):
    """Firmenprojekte der eigenen Firma mit ihrer Projektleitung (für die Verwaltung)."""
    with db.tx() as cur:
        out = []
        for (pk,) in cur.execute("SELECT f.projekt FROM projekt_firma f JOIN objekte o ON o.typ = 'proj' AND o.id = f.projekt AND o.bereich = '' AND o.geloescht = 0 WHERE f.firma_id = ? ORDER BY f.projekt", u['firma_id']).fetchall():
            leitung = db.rows(cur.execute("SELECT b.id, b.name, b.aktiv FROM projekt_mitglied m JOIN benutzer b ON b.id = m.benutzer_id WHERE m.projekt = ? AND m.rolle = 'Owner'", pk))
            out.append({'projekt': pk, 'name': store.projekt_name(cur, pk), 'leitung': leitung, 'mitglieder': len(store.mitglieder(cur, pk))})
    return out


@app.post('/api/v1/firma/projekte/{pk}/leitung')
def firma_projekt_leitung(pk: str, body: dict = Body(...), u=Depends(firma_admin)):
    """Firmen-Admin legt die Projektleitung eines Firmenprojekts seiner Firma neu fest (jederzeit).
    body: benutzer (Kennung, Mitglied derselben Firma), bisherigeBehalten (Standard nein: die bisherige Projektleitung wird Bearbeiter)."""
    neu_msg = []
    with db.tx() as cur:
        if store.projekt_firma(cur, pk) != u['firma_id']:
            raise HTTPException(404, 'Nicht gefunden.')  # Projekt einer anderen Firma, privat oder unbekannt: gleiche Antwort, keine Auskunft
        b = auth.find_user(uid=str(body.get('benutzer') or ''))
        if not b or not b['aktiv'] or b.get('firma_id') != u['firma_id']:
            raise HTTPException(400, 'Als Projektleitung kommen nur aktive Personen deiner Firma infrage.')
        store.leitung_festlegen(cur, pk, b['id'], neu_msg, bisherige_behalten=bool(body.get('bisherigeBehalten')))
        protokoll.protokoll('projekt.leitung_festgelegt', akteur=u['id'], firma=u['firma_id'], ziel_typ='projekt', ziel_id=pk, ziel_name=store.projekt_name(cur, pk), details={'person': b['id']}, cur=cur)
    store.nachrichten_senden(neu_msg)
    return {'ok': True, 'hinweis': b['name'] + ' ist jetzt Projektleitung.'}


@app.post('/api/v1/firma/mitglieder/{uid}')
def firma_mitglied(uid: str, body: dict = Body(...), u=Depends(firma_admin)):
    m = auth.find_user(uid=uid)
    if not m or m.get('firma_id') != u['firma_id']:
        raise HTTPException(404, 'Nicht gefunden.')  # gleiche Antwort für fremde und unbekannte Personen
    admins = [x for x in firmen.mitglieder(u['firma_id']) if x['firma_rolle'] == 'admin' and x['aktiv']]
    letzter = len(admins) == 1 and admins[0]['id'] == uid
    if body.get('entfernen'):
        if letzter:
            raise HTTPException(400, 'Die Firma braucht mindestens einen Admin. Bitte vorher jemand anderen zum Admin machen.')
        firmen.zuordnen(uid, None)
        _firma_verlassen(uid, u['firma_id'])
        protokoll.protokoll('mitglied.entfernt', akteur=u['id'], firma=u['firma_id'], konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=m['name'])
        return {'ok': True, 'hinweis': m['name'] + ' ist jetzt Privatperson; eigene Projekte bleiben erhalten.'}
    if body.get('firma_rolle') in ('admin', 'mitglied'):
        if letzter and body['firma_rolle'] != 'admin':
            raise HTTPException(400, 'Die Firma braucht mindestens einen Admin.')
        firmen.zuordnen(uid, u['firma_id'], body['firma_rolle'])
        if (m.get('firma_rolle') or 'mitglied') != body['firma_rolle']:
            protokoll.protokoll('mitglied.rolle', akteur=u['id'], firma=u['firma_id'], konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=m['name'], details={'rolle': body['firma_rolle']})
    return {'ok': True}


@app.get('/api/v1/firma/mitglieder/{uid}/austritt')
def firma_austritt_vorschau(uid: str, u=Depends(firma_admin)):
    """Austritt vorbereiten (nur Firmen-Admins, nur Personen der eigenen Firma): Firmenprojekte der Person mit vorgeschlagener Nachfolge und offenen Aufgaben."""
    try:
        with db.tx() as cur:
            return austritt.vorschau(cur, u['firma_id'], uid)
    except austritt.AustrittFehler as e:
        raise HTTPException(e.status, str(e))


@app.post('/api/v1/firma/mitglieder/{uid}/austritt')
def firma_austritt(uid: str, body: dict = Body(...), u=Depends(firma_admin)):
    """Austritt durchführen (alles oder nichts in EINER Transaktion). body: bestaetigt (muss true sein), projekte: {Projekt: {nachfolge: Kennung, aufgaben: 'uebergeben'|'unzugewiesen'}}.
    Ohne Angabe gilt die vorgeschlagene Nachfolge und die Übergabe der offenen Aufgaben."""
    if body.get('bestaetigt') is not True:
        raise HTTPException(400, 'Bitte den Austritt bestätigen.')
    neu_msg = []
    try:
        with db.tx() as cur:
            r = austritt.durchfuehren(cur, u['firma_id'], uid, body, u['id'], neu_msg)
    except austritt.AustrittFehler as e:
        raise HTTPException(e.status, str(e))
    store.nachrichten_senden(neu_msg)
    return {'ok': True, 'hinweis': r['name'] + ' ist aus der Firma ausgetreten und nutzt das Cockpit jetzt als Privatperson. Private Projekte bleiben bei ihr.', 'ergebnis': r}


# ---------- Änderungsprotokoll (Audit-Log) ----------

def _protokoll_filter(von, bis, person, aktion):
    return dict(von=von or None, bis=bis or None, person=person or None, aktion=aktion or None)


@app.get('/api/v1/firma/protokoll')
def firma_protokoll(von: str = '', bis: str = '', person: str = '', aktion: str = '', seite: int = 1, pro_seite: int = 50, u=Depends(firma_admin)):
    """Änderungsprotokoll der eigenen Firma, nur für Firmen-Admins: wer hat wann was geändert. Filter: Zeitraum (von, bis als JJJJ-MM-TT), Person, Aktion (Code oder Gruppe wie „projekt“). Seitenweise."""
    try:
        return protokoll.firma_liste(u['firma_id'], seite=seite, pro_seite=pro_seite, **_protokoll_filter(von, bis, person, aktion))
    except protokoll.FilterFehler as e:
        raise HTTPException(400, str(e))


@app.get('/api/v1/firma/protokoll.csv')
def firma_protokoll_csv(von: str = '', bis: str = '', person: str = '', aktion: str = '', u=Depends(firma_admin)):
    """Dasselbe als CSV (Semikolon, UTF-8). Der Abruf selbst steht im Protokoll."""
    try:
        txt = protokoll.firma_csv(u['firma_id'], **_protokoll_filter(von, bis, person, aktion))
    except protokoll.FilterFehler as e:
        raise HTTPException(400, str(e))
    protokoll.protokoll('protokoll.export', akteur=u['id'], firma=u['firma_id'], ziel_typ='protokoll')
    return Response(txt.encode('utf-8'), media_type='text/csv; charset=utf-8', headers={'Content-Disposition': 'attachment; filename="aenderungsprotokoll.csv"'})


@app.get('/api/v1/ich/aktivitaet')
def ich_aktivitaet(seite: int = 1, pro_seite: int = 50, u=Depends(current_user)):
    """Meine Kontoaktivität: meine eigenen sicherheitsrelevanten Ereignisse (Anmeldungen, API-Schlüssel, Export, Konto-Änderungen). Nur für mich selbst, gilt für Privat- und Firmenkonten."""
    return protokoll.konto_liste(u['id'], seite=seite, pro_seite=pro_seite)


@app.get('/api/v1/admin/uebersicht')
def admin_uebersicht(u=Depends(admin_user)):
    us = auth.all_users()
    with db.tx() as cur:
        np_ = cur.execute("SELECT COUNT(*) FROM objekte WHERE typ = 'proj' AND geloescht = 0").fetchone()[0]
        nt = cur.execute("SELECT COUNT(*) FROM objekte WHERE typ = 'task' AND geloescht = 0").fetchone()[0]
    return {'nutzer': len(us), 'privat': len([x for x in us if not x.get('firma_id')]), 'firmennutzer': len([x for x in us if x.get('firma_id')]),
            'firmen': len(firmen.alle()), 'aktiv': len([x for x in us if x['aktiv']]), 'projekte': np_, 'aufgaben': nt}


@app.get('/api/v1/admin/firmen')
def admin_firmen(u=Depends(admin_user)):
    return firmen.alle()


@app.post('/api/v1/firma/gruenden')
def firma_gruenden(body: dict = Body(...), u=Depends(current_user)):
    """Selbstbedienung: Eine Privatperson legt einen Firmenbereich an und wird dessen Admin.
    Domains (für Microsoft-SSO) bestätigt danach der Haupt-Admin der Plattform."""
    if db.get_setting('firmen_selbst', '0') != '1' and not abo.an() and not auth.ist_hauptadmin(u):
        raise HTTPException(403, 'Firmenbereiche legt auf dieser Plattform der Betreiber an. Bitte dort anfragen.')
    if u.get('firma_id'):
        raise HTTPException(400, 'Du gehörst schon zu einer Firma.')
    if u['rolle'] == 'gast':
        raise HTTPException(403, 'Gäste können keine Firma anlegen.')
    name = (body.get('name') or '').strip()
    if len(name) < 2:
        raise HTTPException(400, 'Bitte den Namen der Firma eingeben.')
    try:
        f = firmen.anlegen(name[:120], '')
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    firmen.zuordnen(u['id'], f['id'], 'admin')
    protokoll.protokoll('firma.gegruendet', akteur=u['id'], firma=f['id'], konto=u['id'], ziel_typ='firma', ziel_id=f['id'], ziel_name=f['name'])
    # Haupt-Admin informieren (Glocke)
    jetzt = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    msgs = []
    for a in auth.all_users():
        if auth.ist_hauptadmin(a) and a['id'] != u['id']:
            mid = 'fg' + uuid.uuid4().hex[:12]
            msgs.append({'typ': 'msg', 'id': mid, 'an': a['id'], 'daten': {'id': mid, 'an': a['kuerzel'], 'von': u['kuerzel'], 'typ': 'system', 'at': jetzt, 'ctx': 'Verwaltung', 'ref': {},
                         'titel': 'Neue Firma: ' + f['name'], 'text': u['name'] + ' (' + u['email'] + ') hat den Firmenbereich „' + f['name'] + '“ angelegt. Domains für Microsoft-SSO bestätigst du unter Verwaltung › Firmen.'}})
    if msgs:
        store.push(u, msgs)
    return {'ok': True, 'firma': f}


@app.post('/api/v1/admin/firmen')
def admin_firma_neu(body: dict = Body(...), u=Depends(admin_user)):
    name = (body.get('name') or '').strip()
    if len(name) < 2:
        raise HTTPException(400, 'Bitte einen Firmennamen eingeben.')
    try:
        f = firmen.anlegen(name, body.get('domains') or '')
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    if body.get('admin'):
        a = auth.find_user(email=body['admin']) or auth.find_user(uid=body['admin'])
        if not a:
            raise HTTPException(404, 'Für den Firmen-Admin gibt es kein Konto. Bitte erst registrieren lassen oder per Einladungslink einladen.')
        firmen.zuordnen(a['id'], f['id'], 'admin')
    return f


@app.post('/api/v1/admin/firmen/{fid}')
def admin_firma_aendern(fid: str, body: dict = Body(...), u=Depends(admin_user)):
    ein = dict(body.get('einstellungen') or {})
    if 'domains' in body:
        ein['domains'] = body['domains']
    try:
        f = firmen.aendern(fid, name=body.get('name') or None, aktiv=body.get('aktiv'), einstellungen=ein)
    except firmen.DomainFehler as e:
        raise HTTPException(400, str(e))
    if not f:
        raise HTTPException(404, 'Firma nicht gefunden.')
    return f


@app.get('/api/v1/admin/einstellungen')
def admin_settings(u=Depends(admin_user)):
    return {'offeneRegistrierung': db.get_setting('offene_registrierung', '1') == '1', 'v2Import': db.get_setting('v2_import', ''), 'firma': db.get_setting('firma', '') or '', 'freigeber': freigeber()}


@app.post('/api/v1/admin/einstellungen')
def admin_settings_set(body: dict = Body(...), u=Depends(admin_user)):
    if 'freigeber' in body:
        db.set_setting('freigeber', str(body['freigeber'] or '').strip()[:80])
    if 'firma' in body:
        db.set_setting('firma', str(body['firma'] or '').strip()[:120])
    if 'offeneRegistrierung' in body:
        db.set_setting('offene_registrierung', '1' if body['offeneRegistrierung'] else '0')
    return admin_settings(u)


@app.post('/api/v1/admin/benutzer/{uid}')
def admin_user_set(uid: str, body: dict = Body(...), u=Depends(admin_user)):
    neu_msg = []
    ziel = auth.find_user(uid=uid) or {}
    with db.tx() as cur:
        if 'rolle' in body and body['rolle'] in ('nutzer', 'gast') and uid != u['id']:
            cur.execute('UPDATE benutzer SET rolle = ? WHERE id = ?', body['rolle'], uid)
        if 'aktiv' in body and uid != u['id']:
            cur.execute('UPDATE benutzer SET aktiv = ? WHERE id = ?', 1 if body['aktiv'] else 0, uid)
            if bool(ziel.get('aktiv')) != bool(body['aktiv']):
                protokoll.protokoll('mitglied.gesperrt' if not body['aktiv'] else 'mitglied.entsperrt', akteur=u['id'], firma=ziel.get('firma_id'), ziel_typ='person', ziel_id=uid, ziel_name=ziel.get('name'), cur=cur)
            if not body['aktiv']:
                cur.execute('DELETE FROM sitzungen WHERE benutzer_id = ?', uid)
                cur.execute('DELETE FROM push_abo WHERE benutzer_id = ?', uid)  # gesperrt: keine Mitteilungen mehr aufs Handy
                store.nachfolge_fuer_konto(cur, uid, neu_msg)  # war das die letzte Projektleitung, folgt automatisch jemand anderes
    alte_firma = (auth.find_user(uid=uid) or {}).get('firma_id')
    if 'firma_id' in body:
        if body['firma_id'] and not firmen.hole(body['firma_id']):
            raise HTTPException(404, 'Firma nicht gefunden.')
        firmen.zuordnen(uid, body['firma_id'] or None, body.get('firma_rolle') or 'mitglied')
        if alte_firma != (body['firma_id'] or None):
            if alte_firma:
                protokoll.protokoll('mitglied.entfernt', akteur=u['id'], firma=alte_firma, konto=uid, ziel_typ='person', ziel_id=uid, ziel_name=ziel.get('name'))
            if body['firma_id']:
                _beigetreten(ziel, body['firma_id'], body.get('firma_rolle') or 'mitglied', u['id'])
        if alte_firma and alte_firma != (body['firma_id'] or None):
            with db.tx() as cur:
                store.firma_verlassen(cur, uid, alte_firma, neu_msg)
    store.nachrichten_senden(neu_msg)
    if body.get('passwortZuruecksetzen'):
        tmp = 'Start-' + uuid.uuid4().hex[:8] + '1'
        auth.set_password(uid, tmp)
        protokoll.protokoll('konto.passwort_zurueck', akteur=u['id'], konto=uid, ziel_typ='konto', ziel_id=uid)
        return {'ok': True, 'einmalPasswort': tmp}
    return {'ok': True}


@app.get('/api/v1/admin/sicherungen')
def admin_backups(u=Depends(admin_user)):
    return sorted((x for x in os.listdir(BACKUP_DIR) if x.startswith('cockpit_')), reverse=True)


@app.post('/api/v1/admin/sicherung')
def admin_backup(u=Depends(admin_user)):
    return {'datei': backup_now()}


@app.post('/api/v1/admin/v2-import')
def admin_v2_import(u=Depends(admin_user)):
    """Übernimmt Projekte und Aufgaben aus der v2.0-Datenbank (nur lesend). Vorhandenes bleibt unverändert."""
    import v2import
    try:
        data = v2import.load()
    except Exception as e:
        raise HTTPException(502, 'v2.0-Datenbank nicht lesbar: ' + str(e)[:200])
    me = u['kuerzel']

    def mine(v):
        if isinstance(v, str):
            return me if v == 'Du' else v
        if isinstance(v, list):
            return [mine(x) for x in v]
        if isinstance(v, dict):
            return {(me if k == 'Du' else k): mine(x) for k, x in v.items()}
        return v
    with db.tx() as cur:
        have = {(r[0], r[1]) for r in cur.execute("SELECT typ, id FROM objekte WHERE geloescht = 0 AND (id LIKE 'v2p%' OR id LIKE 'v2t%')").fetchall()}
    ch = []
    for p in data['projects']:
        if ('proj', p['key']) in have:
            continue
        p = dict(p, pl=me)
        ch.append({'typ': 'proj', 'id': p['key'], 'daten': mine(p), 'projekt': p['key']})
        ch.append({'typ': 'pmem', 'id': p['key'], 'daten': [[me, 'Owner', '', '–']], 'projekt': p['key']})
    pkey = {p['name']: p['key'] for p in data['projects']}
    nt = 0
    for t in data['tasks']:
        if ('task', t['id']) in have:
            continue
        done = t.pop('done', False)
        t.pop('mine', None)
        ch.append({'typ': 'task', 'id': t['id'], 'daten': mine(t), 'projekt': pkey.get(t['proj'])})
        ch.append({'typ': 'st_bk', 'id': t['id'], 'daten': t['bucket']})
        ch.append({'typ': 'st_done', 'id': t['id'], 'daten': bool(done)})
        nt += 1
    res = store.push(u, ch) if ch else {'n': 0}
    np_ = sum(1 for c in ch if c['typ'] == 'proj')
    db.set_setting('v2_import', dt.datetime.now().isoformat(timespec='minutes') + ' von ' + u['name'])
    return {'projekte': np_, 'aufgaben': nt, 'gespeichert': res.get('n', 0),
            'hinweis': (str(np_) + ' Projekte und ' + str(nt) + ' Aufgaben übernommen.') if ch else 'Alles war schon übernommen.'}


def backup_now():
    name = 'cockpit_' + dt.datetime.now().strftime('%Y-%m-%d_%H%M') + '.json'
    path = os.path.join(BACKUP_DIR, name)
    data = {'version': VERSION, 'zeit': dt.datetime.now().isoformat(), 'benutzer': [{k: (v.isoformat() if isinstance(v, dt.datetime) else v) for k, v in x.items()} for x in auth.all_users()], 'objekte': store.export_all()}
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    # nur die letzten 30 Sicherungen behalten
    files = sorted(x for x in os.listdir(BACKUP_DIR) if x.startswith('cockpit_'))
    for old in files[:-30]:
        try:
            os.remove(os.path.join(BACKUP_DIR, old))
        except OSError:
            pass
    return name


def _backup_loop():
    while True:
        try:
            today = 'cockpit_' + dt.date.today().isoformat()
            if not any(x.startswith(today) for x in os.listdir(BACKUP_DIR)):
                backup_now()
        except Exception as e:  # Sicherung darf den Server nie stoppen
            print('Sicherung fehlgeschlagen:', e)
        time.sleep(3600)


def _mail_loop():
    """Gesammelte Benachrichtigungen (Ruhezeit) morgens verschicken."""
    import benachrichtigung
    while True:
        try:
            benachrichtigung.warteschlange_senden()
            benachrichtigung.tagesuebersicht()
            benachrichtigung.wochenueberblick()
            import automatik
            automatik.zeitregeln()
        except Exception as e:
            print('Mail-Warteschlange:', e)
        import ueberwachung
        ueberwachung.puls()
        protokoll.wartung()  # Änderungsprotokoll: Einträge nach 365 Tagen löschen (höchstens einmal pro Stunde)
        time.sleep(300)


@app.exception_handler(Exception)
def unerwartet(request: Request, exc: Exception):
    """Unerwarteter Fehler: festhalten und dem Betreiber melden; die Person bekommt eine verständliche Antwort ohne Interna."""
    import traceback
    import ueberwachung
    ueberwachung.melden('server', type(exc).__name__ + ': ' + str(exc)[:400], ''.join(traceback.format_exception(type(exc), exc, exc.__traceback__))[-6000:],
                        request.method + ' ' + request.url.path[:200])
    return JSONResponse({'fehler': 'Unerwarteter Fehler auf dem Server. Er wurde gemeldet; bitte später noch einmal versuchen.'}, status_code=500)


@app.exception_handler(HTTPException)
def http_err(request: Request, exc: HTTPException):
    return JSONResponse({'fehler': exc.detail}, status_code=exc.status_code)


# ---------- Oberfläche ----------

@app.get('/api/v1/gesund')
def gesund():
    """Für Uptime-Checks (ohne Anmeldung): 200 = Datenbank erreichbar, sonst 503. Keine vertraulichen Angaben."""
    out = {'version': VERSION, 'datenbank': False, 'mail': mail.aktiv()}
    try:
        with db.tx() as cur:
            cur.execute('SELECT 1').fetchone()
        out['datenbank'] = True
    except Exception:
        return JSONResponse(out, status_code=503)
    import ueberwachung
    out['hintergrund'] = ueberwachung.puls_ok()  # False: Mails, Automatik und Erinnerungen laufen nicht (None: noch nicht gestartet)
    return out


@app.get('/api/v1/admin/zustand')
def admin_zustand(u=Depends(admin_user)):
    """Betrieb auf einen Blick: Datenbank, KI, Mail, Sicherung, letzte Fehlermeldungen aus der Oberfläche."""
    import ueberwachung
    fehler = ueberwachung.liste(30)
    bk = sorted((x for x in os.listdir(BACKUP_DIR) if x.startswith('cockpit_')), reverse=True)
    with db.tx() as cur:
        groesse = cur.execute('SELECT pg_size_pretty(pg_database_size(current_database()))').fetchone()[0]
        warte = cur.execute('SELECT COUNT(*) FROM mail_warteschlange').fetchone()[0]
    k = ki.status()
    return {'version': VERSION, 'datenbank': groesse, 'ki': {'verfuegbar': k.get('verfuegbar'), 'modell': k.get('modell'), 'fehler': k.get('fehler')},
            'mail': mail.aktiv(), 'mail_warteschlange': warte, 'sicherung_letzte': bk[0] if bk else None, 'fehler': fehler,
            'hintergrund': ueberwachung.puls_ok(), 'alarm_an': ueberwachung.empfaenger() if mail.aktiv() else []}


@app.post('/api/v1/admin/fehler/erledigt')
def admin_fehler_erledigt(body: dict = Body(default={}), u=Depends(admin_user)):
    """Einen Fehler ({sig}) oder alle offenen als erledigt markieren; kommt er wieder, wird er erneut gemeldet."""
    import ueberwachung
    sig = (body or {}).get('sig')
    if sig is not None and (not isinstance(sig, str) or len(sig) != 16):
        raise HTTPException(400, 'Unbekannter Fehler.')
    return ueberwachung.erledigt(sig)


# ---------- Abwesenheiten aus dem Kalender (Google; Outlook und Apple kommen über die Desktop-App) ----------

KAL_COOKIE = 'ec_kal'


@app.get('/api/v1/kalender/status')
def kalender_status(u=Depends(current_user)):
    return kalender.status(u['id'])


@app.get('/api/v1/kalender/google/start')
def kalender_google_start(request: Request):
    u = auth.user_by_token(request.cookies.get(auth.COOKIE))
    if not u:
        return RedirectResponse('/#kalender-fehler=' + urllib.parse.quote('Bitte zuerst anmelden.'), status_code=303)
    try:
        url, cookie = kalender.start_url(u['id'])
    except kalender.KalenderFehler as e:
        return RedirectResponse('/#kalender-fehler=' + urllib.parse.quote(str(e)[:300]), status_code=303)
    r = RedirectResponse(url, status_code=303)
    https = kalender.rueckruf_url().startswith('https://')
    r.set_cookie(KAL_COOKIE, cookie, max_age=sso.STATE_MIN * 60, httponly=True, secure=https, samesite='lax', path='/api/v1/kalender')
    return r


@app.get('/api/v1/kalender/google/rueckruf')
def kalender_google_rueckruf(request: Request):
    u = auth.user_by_token(request.cookies.get(auth.COOKIE))
    try:
        if not u:
            raise kalender.KalenderFehler('Bitte zuerst anmelden.')
        kalender.rueckruf(u['id'], dict(request.query_params), request.cookies.get(KAL_COOKIE))
        r = RedirectResponse('/#kalender-ok=google', status_code=303)
    except kalender.KalenderFehler as e:
        r = RedirectResponse('/#kalender-fehler=' + urllib.parse.quote(str(e)[:300]), status_code=303)
    r.delete_cookie(KAL_COOKIE, path='/api/v1/kalender')
    return r


@app.get('/api/v1/kalender/google/abwesenheiten')
def kalender_google_abwesenheiten(u=Depends(current_user)):
    try:
        return {'abwesenheiten': kalender.abwesenheiten(u['id'])}
    except kalender.KalenderFehler as e:
        raise HTTPException(409, str(e))


@app.delete('/api/v1/kalender/google')
def kalender_google_trennen(u=Depends(current_user)):
    kalender.trennen(u['id'])
    return {'ok': True}


# ---------- Desktop-App: Downloads und Updates (Code-Repo privat, Dateien über signierte GitHub-Links) ----------

@app.get('/download', response_class=HTMLResponse)
def download_seite():
    return HTMLResponse(downloads.seite(), headers={'Cache-Control': 'no-cache'})


@app.get('/download/{system}')
def download_system(system: str):
    try:
        return RedirectResponse(downloads.signierter_link(downloads.datei_fuer(system)), status_code=302)
    except downloads.DownloadFehler as e:
        raise HTTPException(e.status, e.text)


@app.get('/api/v1/desktop/{datei}')
def desktop_update(datei: str):
    if not downloads.ERLAUBT.match(datei):
        raise HTTPException(400, 'Ungültiger Dateiname.')
    try:
        if datei.endswith('.yml'):
            return Response(downloads.text(datei), media_type='text/yaml', headers={'Cache-Control': 'no-cache'})
        return RedirectResponse(downloads.signierter_link(datei), status_code=302)
    except downloads.DownloadFehler as e:
        raise HTTPException(e.status, e.text)


@app.get('/impressum', response_class=HTMLResponse)
def impressum_seite():
    return HTMLResponse(recht.seite('impressum', basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'no-cache'})


@app.get('/datenschutz', response_class=HTMLResponse)
def datenschutz_seite():
    return HTMLResponse(recht.seite('datenschutz', basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'no-cache'})


@app.get('/nutzungsbedingungen', response_class=HTMLResponse)
def nutzungsbedingungen_seite():
    return HTMLResponse(recht.seite('nutzungsbedingungen', basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'no-cache'})


@app.get('/avv', response_class=HTMLResponse)
def avv_seite():
    return HTMLResponse(recht.seite('avv', basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'no-cache'})


@app.get('/widerruf', response_class=HTMLResponse)
def widerruf_seite():
    return HTMLResponse(recht.seite('widerruf', basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'no-cache'})


# Englische Fassung der öffentlichen Seiten (Website-Prüfung von Paddle): /en/terms, /en/refund, /en/privacy, /en/imprint, /en/dpa, /en/pricing.
# Verbindlich ist die deutsche Fassung (steht oben auf jeder englischen Rechtsseite); Sprachumschalter und hreflang führen zum Gegenstück.
for _de, _en in oeffentlich.PAARE:
    if _de == 'preise':
        continue
    app.add_api_route('/' + _en, (lambda art: (lambda: HTMLResponse(recht.seite(art, sprache='en', basis_url=CFG.get('basis_url')),
                                                                       headers={'Cache-Control': 'no-cache'})))(_de),
                      methods=['GET'], response_class=HTMLResponse, include_in_schema=False)


@app.get('/en/pricing', response_class=HTMLResponse)
def pricing_seite():
    """English pricing page. Same data as /preise (tarife.py), euro prices and annual saving."""
    inhalt = oeffentlich.preise_inhalt(testtage=int(CFG.get('abo_testtage') or 30), sprache='en')
    return HTMLResponse(oeffentlich.seite('Pricing', inhalt, beschreibung='Prices and plans of Engineering Cockpit: Free, Pro, Pro Plus and Business, '
                                          'monthly or yearly, with savings on annual billing.', text=False, sprache='en', name='en/pricing',
                                          basis_url=CFG.get('basis_url')), headers={'Cache-Control': 'public, max-age=300'})


# Gängige Adressen für dieselben Seiten (Prüfer und Links von außen suchen oft /agb, /terms, /refund):
# die englischen Namen zeigen auf die englischen Seiten, die deutschen auf die deutschen.
for _alt, _ziel in (('agb', 'nutzungsbedingungen'), ('rueckerstattung', 'widerruf'),
                    ('terms', 'en/terms'), ('refund', 'en/refund'), ('privacy', 'en/privacy'), ('pricing', 'en/pricing'),
                    ('imprint', 'en/imprint'), ('dpa', 'en/dpa')):
    app.add_api_route('/' + _alt, (lambda z: (lambda: RedirectResponse('/' + z, status_code=301)))(_ziel), methods=['GET'], include_in_schema=False)


@app.get('/preise', response_class=HTMLResponse)
def preise_seite():
    """Öffentliche Preisübersicht (ohne Anmeldung). Preise und Grenzen kommen aus tarife.py (wie abo.py), Aufbau aus oeffentlich.py."""
    inhalt = oeffentlich.preise_inhalt(testtage=int(CFG.get('abo_testtage') or 30))
    return HTMLResponse(oeffentlich.seite('Preise', inhalt, beschreibung='Preise und Tarife von Engineering Cockpit: Free, Pro, Pro Plus und Business, '
                                          'monatlich oder jährlich, mit Ersparnis im Jahresabo.', text=False, name='preise',
                                          basis_url=CFG.get('basis_url')),
                        headers={'Cache-Control': 'public, max-age=300'})


@app.get('/api/v1/admin/recht')
def recht_lesen(u=Depends(admin_user)):
    """Deutsche Texte unter dem Namen der Seite, englische unter '<name>_en' (mit veraltet = deutscher Text gepflegt, englischer nicht nachgezogen)."""
    out = {k: {'text': recht.lesen(k), 'vorlage': recht.VORLAGEN[k]} for k in recht.SCHLUESSEL}
    out.update({k + '_en': {'text': recht.lesen(k, 'en'), 'vorlage': recht_en.VORLAGEN[k], 'veraltet': recht.en_veraltet(k)} for k in recht.SCHLUESSEL})
    return out


@app.post('/api/v1/admin/recht')
def recht_setzen(body: dict = Body(...), u=Depends(admin_user)):
    for k in recht.SCHLUESSEL:
        if isinstance(body.get(k), str):
            recht.speichern(k, body[k])
    for k in recht.SCHLUESSEL:   # englisch nach dem deutschen Text, damit der Stand zum gerade gespeicherten deutschen Text passt
        if isinstance(body.get(k + '_en'), str):
            recht.speichern_en(k, body[k + '_en'])
    return {'ok': True}


# ---------- Öffentliche Seiten: „Von Jira wechseln“ und Demo mit Beispieldaten ----------
SEITEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seiten')
WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


@app.get('/von-jira', response_class=HTMLResponse)
def von_jira():
    return FileResponse(os.path.join(SEITEN, 'von_jira.html'), media_type='text/html; charset=utf-8', headers={'Cache-Control': 'public, max-age=300'})


# ---------- Abo (Paddle) ----------

def _abo(fn, *a):
    try:
        return fn(*a)
    except abo.AboFehler as e:
        raise HTTPException(e.code, e.text)


@app.get('/api/v1/abo')
def abo_info(u=Depends(current_user)):
    return abo.info(u)


@app.post('/api/v1/abo/kasse')
def abo_kasse(body: dict = Body(...), u=Depends(current_user)):
    return _abo(abo.kasse, u, body)


@app.post('/api/v1/abo/aendern')
def abo_aendern(body: dict = Body(...), u=Depends(current_user)):
    return _abo(abo.aendern, u, body)


@app.post('/api/v1/abo/portal')
def abo_portal(body: dict = Body(default={}), u=Depends(current_user)):
    return _abo(abo.portal, u, body)


@app.post('/api/v1/abo/paddle')
async def abo_paddle(request: Request):
    """Webhook von Paddle (subscription.*), signiert mit dem Webhook-Geheimnis."""
    roh = await request.body()
    return _abo(abo.webhook, roh, request.headers.get('paddle-signature'))


@app.get('/abo/kasse', response_class=HTMLResponse)
def abo_kasse_seite():
    """Standard-Zahlungsadresse in Paddle: Paddle.js öffnet die Kasse für ?_ptxn=… (eigene Seite, nicht in der App)."""
    with open(os.path.join(SEITEN, 'kasse.html'), encoding='utf-8') as f:
        return HTMLResponse(abo.kasse_seite(f.read()), headers={'Cache-Control': 'no-store'})


@app.get('/jira')
def von_jira_kurz():
    return RedirectResponse('/von-jira', status_code=301)


def _demo_datei(*teile):
    """Demo liegt im Image unter web/demo/ (Dockerfile), lokal im Projektordner (build_pages.py)."""
    for basis in (os.path.join(WEB, 'demo'), WURZEL):
        p = os.path.join(basis, *teile)
        if os.path.isfile(p):
            return p
    raise HTTPException(404, 'Demo nicht vorhanden.')


@app.get('/demo')
def demo_umleiten():
    return RedirectResponse('/demo/', status_code=301)


@app.get('/demo/')
def demo():
    return FileResponse(_demo_datei('index.html'), headers={'Cache-Control': 'no-cache'})


@app.get('/demo/app/favicon.png')
def demo_favicon():
    return FileResponse(os.path.join(WEB, 'favicon.png'))


@app.get('/demo/{datei}')
def demo_datei(datei: str):
    if datei not in ('app.js', 'dc-runtime.js'):
        raise HTTPException(404, 'Nicht gefunden.')
    return FileResponse(_demo_datei(datei), headers={'Cache-Control': 'no-cache'})


@app.get('/demo/app/{pfad:path}')
def demo_app(pfad: str = ''):
    # Auf dem Server gibt es keine Browser-Speicher-Variante (gleiche Domain wie die echte App): gleich ein echtes Konto
    return RedirectResponse('/#registrieren', status_code=302)


@app.get('/')
def index():
    return FileResponse(os.path.join(WEB, 'index.html'), headers={'Cache-Control': 'no-cache'})


# Sicherheits-Header für jede Antwort (auf Render gibt es kein Caddy davor). Inline-Skripte braucht die Oberfläche;
# Paddle nur für die Kasse. frame-ancestors 'self': die App bettet die Verwaltung (admin.html) selbst ein.
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.paddle.com; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.paddle.com; "
       "frame-src 'self' https://*.paddle.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'")
SICHER = {'Content-Security-Policy': CSP, 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'}


@app.get('/api/v1/openapi.json', include_in_schema=False)
def api_schema(u=Depends(current_user)):
    return app.openapi()


@app.get('/api/v1/docs', include_in_schema=False)
def api_doku(u=Depends(current_user)):
    from fastapi.openapi.docs import get_swagger_ui_html
    r = get_swagger_ui_html(openapi_url='/api/v1/openapi.json', title='Engineering Cockpit – API')
    r.headers['Content-Security-Policy'] = CSP.replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net").replace("style-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net")
    return r


@app.middleware('http')
async def kein_altes_programm(request: Request, call_next):
    """Oberfläche nach jedem Update sofort neu: der Browser fragt nach (ETag), lädt aber nur Geändertes."""
    resp = await call_next(request)
    for k, v in SICHER.items():
        if k.lower() not in resp.headers:
            resp.headers[k] = v
    https = request.url.scheme == 'https' or (CFG.get('proxy') == '1' and request.headers.get('x-forwarded-proto', '').split(',')[0].strip() == 'https')
    if https and 'strict-transport-security' not in resp.headers:
        resp.headers['Strict-Transport-Security'] = 'max-age=31536000'
    if 'cache-control' not in resp.headers:
        # API-Antworten (persönliche Daten) nie zwischenspeichern; Oberfläche nach jedem Update neu prüfen
        resp.headers['Cache-Control'] = 'no-store' if request.url.path.startswith('/api/') else 'no-cache'
    return resp


if os.path.isdir(WEB):
    app.mount('/', StaticFiles(directory=WEB), name='web')


def main():
    import uvicorn
    from config import DATA_DIR
    if sys.stdout is None or sys.stderr is None:  # unsichtbar gestartet (pythonw): Ausgaben ins Protokoll
        log = open(os.path.join(DATA_DIR, 'server.log'), 'a', encoding='utf-8', buffering=1)
        sys.stdout = sys.stderr = log
    db.ensure_database()
    firmen.migrieren()
    sst.migrieren()
    store.migrieren()
    store.projekt_zuordnen()
    store.bereiche_setzen()
    store.projekt_firma_nachtragen()
    store.leitung_reparieren()
    threading.Thread(target=_backup_loop, daemon=True).start()
    threading.Thread(target=_mail_loop, daemon=True).start()
    print('Engineering Cockpit', VERSION, 'läuft auf http://localhost:' + CFG['port'], '(im Netz: http://' + os.environ.get('COMPUTERNAME', 'rechner') + ':' + CFG['port'] + ')')
    uvicorn.run(app, host=CFG['host'], port=int(CFG['port']), log_level='warning')


if __name__ == '__main__':
    main()
