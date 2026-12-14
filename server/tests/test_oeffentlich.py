"""Öffentliche Seiten für die Website-Prüfung von Paddle: Preise, AGB, Widerruf, Datenschutz, Impressum, Fußzeile, Platzhalter."""
import re

from fastapi.testclient import TestClient

import abo
import main
import oeffentlich
import recht
import tarife

c = TestClient(main.app)
FUSS = ('/preise', '/nutzungsbedingungen', '/widerruf', '/datenschutz', '/impressum', '/avv')
SEITEN = ('/preise', '/nutzungsbedingungen', '/widerruf', '/datenschutz', '/impressum', '/avv', '/download', '/von-jira')


def test_tarife_eine_quelle():
    assert abo.EURO is tarife.EURO and abo.GRENZEN is tarife.GRENZEN


def test_preise_oeffentlich_mit_ersparnis():
    r = c.get('/preise')
    assert r.status_code == 200
    t = r.text
    for k, e in tarife.EURO.items():
        assert '%d €' % e in t and '%d €' % (e * tarife.JAHR_MONATE) in t, k          # Monats- und Jahrespreis
        assert 'Du sparst %d €' % (e * (12 - tarife.JAHR_MONATE)) in t, k                  # Ersparnis im Jahresabo
    assert 'Euro (EUR)' in t and 'Paddle.com Market Ltd' in t and 'Merchant of Record' in t
    for n in ('Free', 'Pro', 'Pro Plus', 'Business'):
        assert '>' + n in t


def test_von_jira_preise_passen_zur_quelle():
    t = c.get('/von-jira').text
    for e in tarife.EURO.values():
        assert '%d €' % e in t


def test_fuss_auf_jeder_oeffentlichen_seite():
    for pfad in SEITEN:
        r = c.get(pfad)
        assert r.status_code == 200, pfad
        for ziel in FUSS:
            assert 'href="%s"' % ziel in r.text, (pfad, ziel)
        assert 'coming soon' not in r.text.lower()


def test_keine_toten_links():
    for pfad in SEITEN:
        for link in set(re.findall(r'href="(/[a-z-]*)["#]', c.get(pfad).text)):
            assert c.get(link, follow_redirects=False).status_code in (200, 301, 302), (pfad, link)


def test_widerruf_und_agb_nennen_paddle():
    w = c.get('/widerruf').text
    assert '14 Tagen' in w and 'Paddle' in w and 'Muster-Widerrufsformular' in w and 'Merchant of Record' in w
    a = c.get('/nutzungsbedingungen').text
    assert 'Paddle.com Market Ltd' in a and 'Merchant of Record' in a and '/widerruf' in a
    assert 'Paddle' in c.get('/datenschutz').text
    for alt, ziel in (('agb', 'nutzungsbedingungen'), ('refund', 'widerruf'), ('pricing', 'preise')):
        r = c.get('/' + alt, follow_redirects=False)
        assert r.status_code == 301 and r.headers['location'] == '/' + ziel


def test_entwurfshinweis_haengt_an_platzhaltern():
    vorlage = 'Anbieter ist [[BETREIBER_NAME]], E-Mail [[KONTAKT_EMAIL]].'
    leer = recht.seite('impressum', einstell={}, text=vorlage)
    assert oeffentlich.ENTWURF_TITEL in leer and '<mark>[[BETREIBER_NAME]]</mark>' in leer
    voll = recht.seite('impressum', einstell={'betreiber_name': 'Muster <GmbH>', 'kontakt_email': 'a@muster.de'}, text=vorlage)
    assert oeffentlich.ENTWURF_TITEL not in voll and 'Muster &lt;GmbH&gt;' in voll and '[[' not in voll
    teil = recht.seite('impressum', einstell={'betreiber_name': 'X'}, text=vorlage)
    assert oeffentlich.ENTWURF_TITEL in teil and '[[KONTAKT_EMAIL]]' in teil and '[[BETREIBER_NAME]]' not in teil


def test_alle_vorlagen_nur_bekannte_schreibweise():
    for art, text in recht.VORLAGEN.items():
        assert oeffentlich.platzhalter(text), art
        assert not re.search(r'(?<!\[)\[[A-Za-zÄÖÜäöü][^\]\[]{2,}\](?!\])', text), art   # keine alten [Platzhalter] mit einfacher Klammer


def test_admin_pflegt_widerruf(admin):
    a, _ = admin
    assert 'widerruf' in a.get('/api/v1/admin/recht').json()
    a.post('/api/v1/admin/recht', json={'widerruf': '# Widerruf\n\nEigener Text ohne Platzhalter.'})
    t = c.get('/widerruf').text
    assert 'Eigener Text ohne Platzhalter.' in t and oeffentlich.ENTWURF_TITEL not in t
    a.post('/api/v1/admin/recht', json={'widerruf': ''})
