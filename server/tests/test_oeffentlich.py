"""Öffentliche Seiten für die Website-Prüfung von Paddle: Preise, AGB, Widerruf, Datenschutz, Impressum, Fußzeile, Platzhalter."""
import re

from fastapi.testclient import TestClient

import abo
import main
import oeffentlich
import recht
import recht_en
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
    # Kurzadressen: deutsche Namen zeigen auf die deutschen Seiten, die englischen (terms, refund, privacy, pricing …) auf die englischen
    for alt, ziel in (('agb', 'nutzungsbedingungen'), ('rueckerstattung', 'widerruf'), ('terms', 'en/terms'), ('refund', 'en/refund'),
                      ('privacy', 'en/privacy'), ('pricing', 'en/pricing'), ('imprint', 'en/imprint'), ('dpa', 'en/dpa')):
        r = c.get('/' + alt, follow_redirects=False)
        assert r.status_code == 301 and r.headers['location'] == '/' + ziel, alt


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


# ---------- Englische Fassung (Website-Prüfung von Paddle) ----------
EN = ('/en/pricing', '/en/terms', '/en/refund', '/en/privacy', '/en/imprint', '/en/dpa')
PAARE = dict(zip(('/preise', '/nutzungsbedingungen', '/widerruf', '/datenschutz', '/impressum', '/avv'), EN))


def test_englische_seiten_200_und_sprache():
    for pfad in EN:
        r = c.get(pfad)
        assert r.status_code == 200, pfad
        assert '<html lang="en">' in r.text, pfad
        assert '<html lang="de">' in c.get([d for d, e in PAARE.items() if e == pfad][0]).text
    for pfad in PAARE:
        assert '<html lang="de">' in c.get(pfad).text


def test_englische_fusszeile_und_paddle():
    for pfad in EN:
        t = c.get(pfad).text
        for ziel in EN:
            assert 'href="%s"' % ziel in t, (pfad, ziel)                       # Fuß in der Sprache der Seite
        assert 'href="/preise"' not in t.split('<footer>')[1], pfad               # kein deutscher Fuß
        assert 'Paddle.com Market Ltd' in t and 'Merchant of Record' in t, pfad
    r = c.get('/en/refund').text
    assert '14 days' in r and 'right of withdrawal' in r.lower() and 'Model withdrawal form' in r and 'consumer' in r.lower()
    assert 'Paddle.com Market Ltd' in c.get('/en/terms').text and '/en/refund' in c.get('/en/terms').text
    assert 'Paddle' in c.get('/en/privacy').text


def test_englische_preise_passen_zu_tarife():
    t = c.get('/en/pricing').text
    for k, e in tarife.EURO.items():
        assert '%d\xa0€' % e in t and '%d\xa0€' % (e * tarife.JAHR_MONATE) in t, k
        assert 'You save %d\xa0€' % (e * (12 - tarife.JAHR_MONATE)) in t, k
    assert '2 months free, −17\xa0%' in t and 'Euro (EUR)' not in t and 'euros (EUR)' in t
    assert 'equals 2.50\xa0€ per month' in t
    for n in ('Free', 'Pro', 'Pro Plus', 'Business'):
        assert '>' + n in t
    # Nutzungsbedingungen nennen dieselben Preise und Grenzen wie tarife.py
    a = c.get('/en/terms').text
    assert 'Pro (%d € per month)' % tarife.EURO['pro'] in a and 'Business (%d € per user and month)' % tarife.EURO['business'] in a
    assert 'up to %d own projects' % tarife.GRENZEN['frei']['projekte'] in a


def test_sprachumschalter_und_hreflang():
    for de, en in PAARE.items():
        for pfad, hier, dort in ((de, 'de', en), (en, 'en', de)):
            t = c.get(pfad).text
            kopf = t.split('<main')[0]
            assert '>Deutsch<' in kopf and '>English<' in kopf, pfad
            assert 'href="%s" hreflang="%s"' % (dort, 'en' if hier == 'de' else 'de') in kopf or ('hreflang="%s" href="%s"' % ('en' if hier == 'de' else 'de', dort)) in kopf, pfad
            assert '<b lang="%s" aria-current="page">' % hier in kopf, pfad     # die eigene Sprache ist nicht verlinkt
            for lang, ziel in (('de', de), ('en', en)):
                assert '<link rel="alternate" hreflang="%s" href="%s">' % (lang, ziel) in kopf, (pfad, lang)
            assert 'hreflang="x-default"' in kopf


def test_englische_rechtsseiten_hinweise():
    for pfad in EN[1:]:
        t = c.get(pfad).text
        assert recht_en.HINWEIS_UEBERSETZUNG in t and t.index(recht_en.HINWEIS_UEBERSETZUNG) < t.index('<h1>'), pfad
        assert recht_en.ENTWURF_TITEL in t and 'Draft – legal review required before publication' in t, pfad    # Platzhalter offen: englischer Entwurfshinweis
        assert oeffentlich.ENTWURF_TITEL not in t, pfad
        assert 'Verbindlich' not in t
    assert recht_en.HINWEIS_UEBERSETZUNG not in c.get('/en/pricing').text


def test_keine_toten_links_englisch():
    for pfad in EN:
        for link in set(re.findall(r'href="(/[a-z/-]*)["#]', c.get(pfad).text)):
            assert c.get(link, follow_redirects=False).status_code in (200, 301, 302), (pfad, link)


def test_englische_vorlagen_gleiche_platzhalter_wie_deutsch():
    for art, text in recht.VORLAGEN.items():
        assert set(oeffentlich.platzhalter(recht_en.VORLAGEN[art])) == set(oeffentlich.platzhalter(text)), art
        assert not re.search(r'(?<!\[)\[[A-Za-zÄÖÜäöü][^\]\[]{2,}\](?!\])', recht_en.VORLAGEN[art]), art
        assert recht_en.TITEL[art] in recht_en.VORLAGEN[art].splitlines()[0]
    assert set(recht_en.VORLAGEN) == set(recht.VORLAGEN) == set(recht.SCHLUESSEL)


def test_englisch_fuellt_betreiberangaben_wie_deutsch():
    einst = {'betreiber_name': 'Muster <GmbH>', 'kontakt_email': 'a@muster.de'}
    t = recht.seite('widerruf', einstell=einst, text=recht_en.VORLAGEN['widerruf'], sprache='en')
    assert 'Muster &lt;GmbH&gt;' in t and 'a@muster.de' in t and '[[BETREIBER_NAME]]' not in t and '[[KONTAKT_EMAIL]]' not in t
    assert '<mark>[[BETREIBER_STRASSE]]</mark>' in t and recht_en.ENTWURF_TITEL in t


def test_admin_pflegt_englische_fassung_und_zeigt_veraltet_hinweis(admin):
    a, _ = admin
    d = a.get('/api/v1/admin/recht').json()
    assert 'widerruf_en' in d and d['widerruf_en']['vorlage'] == recht_en.VORLAGEN['widerruf'] and d['widerruf_en']['veraltet'] is False
    try:
        # 1) nur Deutsch gepflegt: englische Seite zeigt den Hinweis mit Link auf die deutsche Seite
        a.post('/api/v1/admin/recht', json={'widerruf': '# Widerruf\n\nEigener Text ohne Platzhalter.'})
        t = c.get('/en/refund').text
        assert 'The German version was updated; see <a lang="de" hreflang="de" href="/widerruf">the German version</a> for the current text.' in t
        assert a.get('/api/v1/admin/recht').json()['widerruf_en']['veraltet'] is True
        # 2) Deutsch ohne Änderung erneut gespeichert und Englisch nicht mitgeschickt: Hinweis bleibt
        a.post('/api/v1/admin/recht', json={'widerruf': '# Widerruf\n\nEigener Text ohne Platzhalter.'})
        assert 'The German version was updated' in c.get('/en/refund').text
        # 3) Englisch nachgezogen: Hinweis weg, englischer Text und kein Entwurfshinweis
        a.post('/api/v1/admin/recht', json={'widerruf': '# Widerruf\n\nEigener Text ohne Platzhalter.', 'widerruf_en': '# Refund\n\nCustom text without placeholders.'})
        t = c.get('/en/refund').text
        assert 'Custom text without placeholders.' in t and 'The German version was updated' not in t and recht_en.ENTWURF_TITEL not in t
        assert recht_en.HINWEIS_UEBERSETZUNG in t
        # 4) Deutsch erneut geändert: englisch wieder veraltet (Text bleibt, Hinweis kommt)
        a.post('/api/v1/admin/recht', json={'widerruf': '# Widerruf\n\nNoch ein neuer deutscher Text.'})
        t = c.get('/en/refund').text
        assert 'Custom text without placeholders.' in t and 'The German version was updated' in t
        # 5) Deutsch zurück auf die Vorlage: kein Hinweis mehr
        a.post('/api/v1/admin/recht', json={'widerruf': recht.VORLAGEN['widerruf']})
        assert 'The German version was updated' not in c.get('/en/refund').text
        assert 'Noch ein neuer' not in c.get('/en/refund').text
    finally:
        a.post('/api/v1/admin/recht', json={'widerruf': '', 'widerruf_en': ''})
    t = c.get('/en/refund').text
    assert 'The German version was updated' not in t and 'Model withdrawal form' in t
