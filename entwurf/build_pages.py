"""Baut die Vorschau für GitHub Pages aus der Quelle (entwurf/src/ → Main.dc.html) – ohne Textersetzungen.

Aufruf:  python entwurf/build_pages.py [<ignoriert>] <Zielordner>
Ergebnis:
  <Ziel>/*.html  öffentliche Seiten ohne Anmeldung: preise, nutzungsbedingungen (AGB), widerruf, datenschutz, impressum, avv
                 (aus server/oeffentlich.py, server/recht.py und server/tarife.py, dieselben wie auf dem Server; auch in app/)
  <Ziel>/en/*.html  englische Fassung: pricing, terms, refund, privacy, imprint, dpa (aus server/recht_en.py; auch in app/en/);
                 Sprachumschalter „Deutsch | English“ und hreflang-Links führen jeweils zum Gegenstück
  <Ziel>/        Vorschau mit Beispieldaten (SM42, Retrofit, Prüfstand, Instandhaltung): dieselbe Quelle wie die echte App,
                 aber ohne Server (EC_REAL aus) – Stand 13.11.2026, nichts wird gespeichert
  <Ziel>/app/    echte App zum Ausprobieren mit eigenem Konto; entwurf/real/demo-server.js ersetzt den Server
                 (Daten nur im localStorage des Browsers, keine KI, keine Firmen, kein SSO)
"""
import datetime
import io
import json
import os
import re
import shutil
import subprocess
import sys

E = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(E)
WEB = os.path.join(ROOT, 'web')
out = os.path.abspath(sys.argv[-1]) if len(sys.argv) > 1 else ROOT
sys.path.insert(0, E)
import zusammenbauen  # noqa: E402

s = io.open(os.path.join(E, 'Main.dc.html'), encoding='utf-8', newline='').read()
if zusammenbauen.zusammensetzen()[0] != s:
    sys.exit('Main.dc.html passt nicht zu entwurf/src/. Änderungen in entwurf/src/ machen und „python entwurf/zusammenbauen.py“ ausführen.')
STIL = ('position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9999;padding:6px 14px;border-radius:999px;'
        'background:#3B2E00;color:#FFF4CE;font:12px Segoe UI,system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25)')
stamp = datetime.datetime.now().strftime('%d.%m.%Y %H:%M')
v = stamp.replace(' ', '_').replace(':', '')

# ---------- 1) Beispieldaten: dieselbe Quelle ohne Server ----------
a = s.index('<x-dc>') + len('<x-dc>')
b = s.index('</x-dc>')
tpl = s[a:b]
h0 = tpl.index('<helmet>')
h1 = tpl.index('</helmet>') + len('</helmet>')
helmet = tpl[h0 + len('<helmet>'):h1 - len('</helmet>')]
tpl = tpl[:h0] + tpl[h1:]
assert '</template>' not in tpl
m = re.search(r"<script type=\"text/x-dc\" data-dc-script data-props='([^']*)'>", s)
props = {k: x.get('default') for k, x in json.loads(m.group(1)).items() if not k.startswith('$')}
code = s[m.end():s.index('</script>', m.end())]
title = re.search(r'<title>(.*?)</title>', s).group(1)

os.makedirs(out, exist_ok=True)
io.open(os.path.join(out, 'app.js'), 'w', encoding='utf-8', newline='\n').write(
    '/* Engineering Cockpit – Vorschau mit Beispieldaten, Stand ' + stamp + ' */\nwindow.__dcComponent = (function () {\n' + code + '\n'
    # Hilfsfunktionen der echten App (ec…) wie dort mit einbinden; ohne EC_REAL bleiben die Beispieldaten erhalten
    + io.open(os.path.join(E, 'real', 'reset.js'), encoding='utf-8').read() + '\nreturn Component;\n})();\n')
shutil.copy(os.path.join(E, 'dc-runtime.js'), os.path.join(out, 'dc-runtime.js'))
io.open(os.path.join(out, '.nojekyll'), 'w').write('')
html = '''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>''' + title + '''</title>
<link rel="icon" type="image/png" href="app/favicon.png">
''' + helmet.strip() + '''
<style>body{background:#F5F5F5}#dc-loading{font:15px 'Segoe UI',system-ui,sans-serif;color:#444;padding:40px}
/* Handy: Hinweis als Leiste oben im Fluss, nie über dem Inhalt */
@media (max-width:999px){#ec-vorschau{position:static!important;transform:none!important;left:auto!important;bottom:auto!important;border-radius:0!important;box-shadow:none!important;text-align:center}body:has([role=dialog]) #ec-vorschau{display:none!important}}@media (min-width:1000px){#login{padding-bottom:72px!important}}</style>
</head>
<body>
<div id="ec-vorschau" style="''' + STIL + '''">Vorschau mit Beispieldaten · nichts wird gespeichert, Neu laden setzt alles zurück · <a href="app/" style="color:#FFF4CE">Mit eigenem Konto ausprobieren ›</a> · <a href="preise.html" style="color:#FFF4CE">Preise</a> · <a href="nutzungsbedingungen.html" style="color:#FFF4CE">AGB</a> · <a href="widerruf.html" style="color:#FFF4CE">Widerruf</a> · <a href="datenschutz.html" style="color:#FFF4CE">Datenschutz</a> · <a href="impressum.html" style="color:#FFF4CE">Impressum</a></div>
<div id="app"><div id="dc-loading">Engineering Cockpit wird geladen …</div></div>
<template id="dc-template">''' + tpl + '''</template>
<script>window.EC_CHEF = 'H. Lorenz';</script>
<script src="dc-runtime.js?v=''' + v + '''"></script>
<script src="app.js?v=''' + v + '''"></script>
<script>
(function () {
  var props = ''' + json.dumps(props) + ''';
  var app = document.getElementById('app'); app.innerHTML = '';
  dcMount(window.__dcComponent, props, document.getElementById('dc-template'), app);
  if (/[?&]selftest/.test(location.search)) { var t = document.createElement('script'); t.src = 'entwurf/selftest.js'; document.body.appendChild(t); }
})();
</script>
</body>
</html>
'''
io.open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)

# ---------- 2) echte App mit Demo-Server unter app/ ----------
subprocess.run([sys.executable, os.path.join(E, 'build_real.py')], check=True, stdout=subprocess.DEVNULL)
app = os.path.join(out, 'app')
os.makedirs(app, exist_ok=True)
for f in ('app.js', 'dc-runtime.js', 'sync.js', 'boot.js', 'favicon.png'):
    shutil.copy(os.path.join(WEB, f), os.path.join(app, f))
shutil.copy(os.path.join(E, 'real', 'demo-server.js'), os.path.join(app, 'demo-server.js'))
if os.path.isdir(os.path.join(WEB, 'vendor')):
    shutil.copytree(os.path.join(WEB, 'vendor'), os.path.join(app, 'vendor'), dirs_exist_ok=True)
h = io.open(os.path.join(WEB, 'index.html'), encoding='utf-8').read()
assert h.count('<script src="dc-runtime.js') == 1 and h.count('<body>') == 1
h = h.replace('<script src="dc-runtime.js', '<script src="demo-server.js"></script>\n<script src="dc-runtime.js', 1)
h = h.replace('<body>', '<body>\n<style>#ec-vorschau{position:static!important;transform:none!important;left:auto!important;bottom:auto!important;border-radius:0!important;box-shadow:none!important;text-align:center;font-size:12px!important}@media (max-width:999px){body:has([role=dialog]) #ec-vorschau{display:none!important}}</style>\n<div id="ec-vorschau" style="' + STIL + '">Vorschau: Daten bleiben nur in diesem Browser · KI, Firmen und Anmeldung '
              'mit Google &amp; Co. gibt es im echten Cockpit · <a href="../" style="color:#FFF4CE">Beispieldaten ansehen</a> · <a href="preise.html" style="color:#FFF4CE">Preise</a> · <a href="widerruf.html" style="color:#FFF4CE">Widerruf</a></div>', 1)
# Links der Anmeldeseite zeigen auf die statischen Seiten (Dateiendung, damit sie auch per file:// gehen)
for _n in ('preise', 'nutzungsbedingungen', 'widerruf', 'datenschutz', 'impressum', 'avv'):
    h = h.replace('href="' + _n + '"', 'href="' + _n + '.html"')
io.open(os.path.join(app, 'index.html'), 'w', encoding='utf-8', newline='\n').write(h)

# ---------- 3) Öffentliche Seiten: Preise, AGB, Widerruf, Datenschutz, Impressum, AVV ----------
sys.path.insert(0, os.path.join(ROOT, 'server'))
import oeffentlich  # noqa: E402  (ohne Datenbank: nur tarife.py)
import recht  # noqa: E402
import recht_en  # noqa: E402
# Betreiberangaben aus COCKPIT_BETREIBER_NAME, COCKPIT_KONTAKT_EMAIL … (wie auf dem Server); ohne sie bleiben die Platzhalter stehen
einst = {k[len('COCKPIT_'):].lower(): v for k, v in os.environ.items() if k.startswith('COCKPIT_')}
offen = {}
for ziel, ordner in ((oeffentlich.STATISCH, out), (oeffentlich.STATISCH_APP, app)):
    seiten = {'preise': oeffentlich.seite('Preise', oeffentlich.preise_inhalt(ziel), ziel, text=False, name='preise',
                                          beschreibung='Preise und Tarife von Engineering Cockpit: Free, Pro, Pro Plus und Business, monatlich oder jährlich.'),
              'en/pricing': oeffentlich.seite('Pricing', oeffentlich.preise_inhalt(ziel, sprache='en'), ziel, text=False, sprache='en', name='en/pricing',
                                              beschreibung='Prices and plans of Engineering Cockpit: Free, Pro, Pro Plus and Business, monthly or yearly.')}
    for art in recht.VORLAGEN:
        for sprache, vorlagen, pfad in (('de', recht.VORLAGEN, art), ('en', recht_en.VORLAGEN, oeffentlich.GEGENSTUECK[art])):
            seiten[pfad] = recht.seite(art, ziel, einst, vorlagen[art], sprache=sprache, veraltet=False)
            for ph in recht.offene_platzhalter(art, einst, vorlagen[art], sprache):
                offen.setdefault(ph, set()).add(pfad)
    for name, inhalt in seiten.items():
        os.makedirs(os.path.dirname(os.path.join(ordner, name)), exist_ok=True)
        io.open(os.path.join(ordner, name + '.html'), 'w', encoding='utf-8', newline='\n').write(inhalt)
if offen:
    print('WARNUNG: %d Platzhalter [[…]] in den Rechtstexten offen (deutsche Seiten: „%s“, englische: „%s“): %s' % (
        len(offen), oeffentlich.ENTWURF_TITEL, oeffentlich.ENTWURF_TITEL_EN, ', '.join('%s (%s)' % (k, ', '.join(sorted(v))) for k, v in sorted(offen.items()))))
print('ok', out, '| Beispieldaten: index.html | eigenes Konto: app/ | Stand', stamp)
