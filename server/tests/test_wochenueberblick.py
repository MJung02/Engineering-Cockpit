"""Wochenüberblick per Mail (montags, nur mit ausdrücklichem Opt-in): Inhalt nur aus dem, was die Person sehen darf; Standard aus."""
import datetime as dt
import time
import uuid

import pytest

import auth
import benachrichtigung
import db
import firmen
import mail
from config import CFG
from conftest import neuer_nutzer

MONTAG = dt.datetime(2026, 12, 21, 8, 0)  # KW 52


@pytest.fixture
def postausgang(monkeypatch):
    gesendet = []
    monkeypatch.setitem(CFG, 'smtp_host', 'smtp.test')
    monkeypatch.setattr(mail, '_senden', lambda msg: gesendet.append(msg))
    monkeypatch.setattr(benachrichtigung, '_jetzt', lambda: MONTAG)
    db.set_setting('wochenueberblick_am', '')
    yield gesendet


def sync(c, *aenderungen):
    r = c.post('/api/v1/sync', json={'aenderungen': list(aenderungen)})
    assert r.status_code == 200, r.text
    assert not r.json().get('abgelehnt'), r.json()


def pref(c, u, **kw):
    sync(c, {'typ': 'pref', 'id': u['id'] + ':notif', 'privat': True, 'daten': dict({'mail': True}, **kw)})


def projekt(c, u, pk, name, **extra):
    daten = dict({'name': name, 'code': name[:2].upper(), 'pl': u['kuerzel']}, **extra)
    sync(c, {'typ': 'proj', 'id': pk, 'daten': daten}, {'typ': 'pmem', 'id': pk, 'daten': [[u['kuerzel'], 'Owner']]})


def aufgabe(c, u, tid, pk, titel, faellig):
    sync(c, {'typ': 'task', 'id': tid, 'projekt': pk, 'an': u['id'], 'daten': {'title': titel, 'due': faellig, 'owner': u['kuerzel'], 'proj': pk}})


def mails_an(postausgang, email, warten=True):
    for _ in range(60 if warten else 1):
        m = [x for x in postausgang if x['To'] == email]
        if m:
            return m
        time.sleep(0.02)
    return []


def eigenes_projekt_paket(name):
    """Eine Person mit drei Projekten: rot (überfällig), gelb (Budget 95 %), grün; dazu ein Meilenstein diese Woche."""
    c, u = neuer_nutzer(name)
    s = uuid.uuid4().hex[:5]
    projekt(c, u, 'WR' + s, 'Rotprojekt ' + s)
    aufgabe(c, u, 'WT' + s, 'WR' + s, 'Bericht zu spät ' + s, '2026-12-10')
    projekt(c, u, 'WG' + s, 'Gelbprojekt ' + s, budget=10000, costs=[['Material', 9500]])
    projekt(c, u, 'WN' + s, 'Gruenprojekt ' + s, budget=10000, costs=[['Material', 1000]],
            tree=[{'id': 'WM' + s, 'type': 'gate', 'name': 'Gate Weihnachten ' + s, 'start': '2026-12-23', 'end': '2026-12-23', 'children': []},
                  {'id': 'WL' + s, 'type': 'gate', 'name': 'Gate Januar ' + s, 'start': '2027-01-20', 'end': '2027-01-20', 'children': []}])
    return c, u, s


def test_inhalt_ampel_ueberfaellig_meilensteine():
    c, u, s = eigenes_projekt_paket('Wera Woche')
    betreff, text = benachrichtigung.wochenueberblick_fuer(auth.find_user(uid=u['id']), dt.date(2026, 12, 21))
    assert betreff == 'Wochenüberblick KW 52: 1 Projekt rot, 1 überfällig'
    assert 'KW 52, 21.12.–27.12.' in text
    assert '! ROT ' in text and 'Rotprojekt ' + s in text and '1 überfällig' in text
    assert '▲ GELB' in text and 'Gelbprojekt ' + s in text and 'Budget zu 95 % verbraucht' in text
    assert '✓ GRÜN' in text and 'Gruenprojekt ' + s in text
    assert 'Bericht zu spät ' + s in text
    assert 'Gate Weihnachten ' + s in text and 'Gate Januar ' + s not in text  # nur Meilensteine dieser Woche
    assert text.index('Rotprojekt') < text.index('Gelbprojekt') < text.index('Gruenprojekt')  # Rot zuerst


def test_nichts_zu_berichten_gibt_keinen_text():
    c, u = neuer_nutzer('Nina Nichts')
    assert benachrichtigung.wochenueberblick_fuer(auth.find_user(uid=u['id']), dt.date(2026, 12, 21)) is None


def test_ohne_opt_in_keine_mail(postausgang):
    c, u, s = eigenes_projekt_paket('Otto Ohne')
    assert _pref_ist_leer_oder_aus(u)
    benachrichtigung.wochenueberblick()
    assert mails_an(postausgang, u['email'], warten=False) == []
    pref(c, u)  # Mails an, Wochenüberblick nicht angegeben: weiter aus
    db.set_setting('wochenueberblick_am', '')
    benachrichtigung.wochenueberblick()
    assert mails_an(postausgang, u['email'], warten=False) == []


def _pref_ist_leer_oder_aus(u):
    return benachrichtigung._pref_notif(u['id']).get('wochen') is not True


def test_opt_in_einmal_pro_woche_und_nur_montags(postausgang, monkeypatch):
    c, u, s = eigenes_projekt_paket('Ida In')
    pref(c, u, wochen=True)
    benachrichtigung.wochenueberblick()
    m = mails_an(postausgang, u['email'])
    assert len(m) == 1 and m[0]['Subject'].startswith('Wochenüberblick KW 52')
    assert 'Rotprojekt ' + s in m[0].get_content()
    benachrichtigung.wochenueberblick()
    assert len(mails_an(postausgang, u['email'], warten=False)) == 1  # diese Woche schon verschickt
    monkeypatch.setattr(benachrichtigung, '_jetzt', lambda: dt.datetime(2026, 12, 22, 8, 0))  # Dienstag
    db.set_setting('wochenueberblick_am', '')
    assert benachrichtigung.wochenueberblick() == 0
    monkeypatch.setattr(benachrichtigung, '_jetzt', lambda: dt.datetime(2026, 12, 21, 6, 30))  # Montag vor 7:00
    assert benachrichtigung.wochenueberblick() == 0


def test_opt_out_und_mails_aus_werden_respektiert(postausgang):
    c1, u1, _ = eigenes_projekt_paket('Ole Aus')
    c2, u2, _ = eigenes_projekt_paket('Mia Mailsaus')
    pref(c1, u1, wochen=False)
    pref(c2, u2, wochen=True, mail=False)
    benachrichtigung.wochenueberblick()
    assert mails_an(postausgang, u1['email'], warten=False) == [] and mails_an(postausgang, u2['email'], warten=False) == []


def test_gaeste_bekommen_nie_einen_wochenueberblick(postausgang):
    c, u, _ = eigenes_projekt_paket('Gabi Gast')
    pref(c, u, wochen=True)
    with db.tx() as cur:
        cur.execute("UPDATE benutzer SET rolle = 'gast' WHERE id = ?", u['id'])
    benachrichtigung.wochenueberblick()
    assert mails_an(postausgang, u['email'], warten=False) == []


def test_nur_berechtigte_projekte_und_keine_fremden_aufgaben(postausgang):
    """Zwei Firmen, zwei Privatpersonen: jede Mail enthält nur Projekte und Aufgaben der Person selbst."""
    f1 = firmen.anlegen('Wo Eins ' + uuid.uuid4().hex[:5]); f2 = firmen.anlegen('Wo Zwei ' + uuid.uuid4().hex[:5])
    ca, ua = neuer_nutzer('Anke Eins'); cb, ub = neuer_nutzer('Bernd Zwei'); cp, up = neuer_nutzer('Paula Privat')
    firmen.zuordnen(ua['id'], f1['id'], 'mitglied'); firmen.zuordnen(ub['id'], f2['id'], 'mitglied')
    projekt(ca, ua, 'FA' + ua['id'][:5], 'Projekt Eins Geheim')
    aufgabe(ca, ua, 'TA' + ua['id'][:5], 'FA' + ua['id'][:5], 'Aufgabe Eins Geheim', '2026-12-01')
    projekt(cb, ub, 'FB' + ub['id'][:5], 'Projekt Zwei Geheim')
    aufgabe(cb, ub, 'TB' + ub['id'][:5], 'FB' + ub['id'][:5], 'Aufgabe Zwei Geheim', '2026-12-01')
    projekt(cp, up, 'FP' + up['id'][:5], 'Projekt Privat Geheim')
    for c, u in ((ca, ua), (cb, ub), (cp, up)):
        pref(c, u, wochen=True)
    benachrichtigung.wochenueberblick()
    texte = {}
    for u in (ua, ub, up):
        m = mails_an(postausgang, u['email'])
        assert len(m) == 1
        texte[u['name']] = m[0].get_content()
    a, b, p = texte['Anke Eins'], texte['Bernd Zwei'], texte['Paula Privat']
    assert 'Projekt Eins Geheim' in a and 'Aufgabe Eins Geheim' in a and 'Projekt Zwei' not in a and 'Aufgabe Zwei' not in a and 'Projekt Privat' not in a
    assert 'Projekt Zwei Geheim' in b and 'Aufgabe Zwei Geheim' in b and 'Projekt Eins' not in b and 'Aufgabe Eins' not in b and 'Projekt Privat' not in b
    assert 'Projekt Privat Geheim' in p and 'Projekt Eins' not in p and 'Projekt Zwei' not in p and 'Aufgabe' not in p


def test_ohne_smtp_passiert_nichts(monkeypatch):
    monkeypatch.setitem(CFG, 'smtp_host', '')
    assert benachrichtigung.wochenueberblick(erzwingen=True) == 0
