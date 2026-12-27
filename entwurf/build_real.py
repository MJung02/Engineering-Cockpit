"""Baut die echte App für den Cockpit-Server aus der Quelle (entwurf/src/ → Main.dc.html).
Aufruf:  python entwurf/build_real.py          -> schreibt web/ (index.html, app.js, dc-runtime.js, sync.js, boot.js, admin.html)

Die Quelle IST die echte App (seit 03.12.2026; vorher wurde sie hier mit über 200 Textersetzungen aus dem Entwurf erzeugt).
Hier passiert nur noch die Ausgabe: Vorlage und Skript aus Main.dc.html, dazu entwurf/real/reset.js, Anmeldeseite, CSS.
Die Vorschau mit Beispieldaten baut entwurf/build_pages.py aus dem Ergebnis in web/.
"""
import datetime
import io
import json
import os
import re
import shutil

E = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(E)
OUT = os.path.join(ROOT, 'web')
SRC = os.path.join(E, 'Main.dc.html')

import sys  # noqa: E402
# Quelle sind die Module unter entwurf/src/ – Main.dc.html muss dazu passen (sonst wurde die Ergebnisdatei direkt bearbeitet)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zusammenbauen  # noqa: E402
if zusammenbauen.zusammensetzen()[0] != io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Main.dc.html'), encoding='utf-8', newline='').read():
    sys.exit('Main.dc.html passt nicht zu entwurf/src/. Änderungen in entwurf/src/ machen und „python entwurf/zusammenbauen.py“ ausführen.')
s = io.open(SRC, encoding='utf-8').read()
a = s.index('<x-dc>') + len('<x-dc>')
b = s.index('</x-dc>')
tpl = s[a:b]
h0 = tpl.index('<helmet>')
h1 = tpl.index('</helmet>') + len('</helmet>')
helmet = tpl[h0 + len('<helmet>'):h1 - len('</helmet>')]
tpl = tpl[:h0] + tpl[h1:]
m = re.search(r"<script type=\"text/x-dc\" data-dc-script data-props='([^']*)'>", s)
props = {k: v.get('default') for k, v in json.loads(m.group(1)).items() if not k.startswith('$')}
code = s[m.end():s.index('</script>', m.end())]

# ---------- Ausgabe ----------
stamp = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
ver = stamp.replace(' ', '_').replace(':', '')
os.makedirs(OUT, exist_ok=True)
EXPORT = "window.__ec = { TASKS, TASK, ecEstInfo, ecPausiert, ecSpZyklus, ecGateOk, PMEMBERS, PK_OF, PL_OF, PCODE, PNAME_OF, NODE, PARENT, PTREE_OF, FILE_URL, AV, DIR, NT_PEOPLE, TEAMS, INBOX, WISSEN, reset: ecRealReset, EC_SC_LEHRBUCH, EC_SC_AKT, EC_SC_ROL, ecScRechteUI, VTYP, ecArt, ecPanelGo, ecStoryOffen, ecTaskBezug, ecRate, ecRateParse, ecFotoPush, ecSfAbleiten, ecSfListe, EC_DLAY, ecAnfStand, ecAnfCsv, ecAnfCsvText, ecAnfImportParse, ecAnfDeck, ecAnfAdd, ecAnfAmElement, ecAnfOf, ecTfOf };"
RESET = io.open(os.path.join(E, 'real', 'reset.js'), encoding='utf-8').read()
io.open(os.path.join(OUT, 'app.js'), 'w', encoding='utf-8', newline='\n').write(
    '/* Engineering Cockpit – App, Stand ' + stamp + ' */\nwindow.__dcComponent = (function () {\n' + code + '\n' + RESET + '\n' + EXPORT + '\nreturn Component;\n})();\n')
for f in ('dc-runtime.js',):
    shutil.copy(os.path.join(E, f), os.path.join(OUT, f))
# Fehler in der Oberfläche an den Server melden (Meldung, Stack, Ansicht), höchstens 5 je Seitenaufruf
_rt = io.open(os.path.join(OUT, 'dc-runtime.js'), encoding='utf-8').read()
_old = "    if (window.console) console.error(er);\n"
assert _rt.count(_old) == 1
_rt = _rt.replace(_old, _old + "    try { window.__ecErrN = (window.__ecErrN || 0) + 1; var k0 = String(er && er.message || er); window.__ecErrSeen = window.__ecErrSeen || {}; if (window.__ecErrN <= 5 && !window.__ecErrSeen[k0]) { window.__ecErrSeen[k0] = 1; var a0 = window.dcApp, s0 = a0 && a0.state || {}; var p0 = s0.proj || s0.upSel || ''; fetch('api/v1/clientfehler', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg: k0.slice(0, 500), stack: String(er && er.stack || '').slice(0, 2500), screen: s0.screen, proj: p0, ptab: s0.ptab, upTab: s0.upTab, planV: (s0.upPlanV || {})[p0], mview: JSON.stringify(s0.mview || {}).slice(0, 400), panel: JSON.stringify(s0.panel || null).slice(0, 200), url: location.hash }) }).catch(function () {}); } } catch (e2) { /* Meldung ist nur Hilfe */ }\n")
io.open(os.path.join(OUT, 'dc-runtime.js'), 'w', encoding='utf-8', newline='\n').write(_rt)
for f in ('sync.js', 'boot.js', 'admin.html', 'favicon.png', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'):
    shutil.copy(os.path.join(E, 'real', f), os.path.join(OUT, f))
# Verwaltung (admin.html): „Oberfläche für neue Mitarbeiter“ nutzt dieselben Fragen und Regeln wie die App (04_startfragen.js, plus STUFEN für die Vorschau)
_sf = io.open(os.path.join(E, 'src', 'skript', '04_startfragen.js'), encoding='utf-8').read()
_st = [l for l in io.open(os.path.join(E, 'src', 'skript', '00_konstanten.js'), encoding='utf-8').read().split('\n') if l.startswith('const STUFEN = ')]
assert len(_st) == 1 and '</script' not in _sf
_adm = io.open(os.path.join(OUT, 'admin.html'), encoding='utf-8').read()
assert _adm.count('/*__STARTFRAGEN__*/') == 1
io.open(os.path.join(OUT, 'admin.html'), 'w', encoding='utf-8', newline='\n').write(_adm.replace('/*__STARTFRAGEN__*/', _st[0] + '\n' + _sf))
vend = os.path.join(ROOT, 'vendor')
if os.path.isdir(vend):
    shutil.copytree(vend, os.path.join(OUT, 'vendor'), dirs_exist_ok=True)

LOGIN = '''<div id="login" hidden>
  <form id="lg-form" autocomplete="on" novalidate>
    <div class="lg-brand"><span class="lg-logo">EC</span></div>
    <h1 id="lg-title">Willkommen zurück</h1>
    <p id="lg-sub"></p>
    <div id="lg-who" hidden><span id="lg-who-mail"></span><button type="button" id="lg-who-edit" class="lg-link">Bearbeiten</button></div>
    <div id="lg-firmsso" hidden></div>
    <div id="lg-name-row" class="lg-field"><input id="lg-name" autocomplete="name" placeholder="Vor- und Nachname" aria-label="Vor- und Nachname"></div>
    <div id="lg-email-row" class="lg-field"><input id="lg-email" type="email" autocomplete="username" placeholder="E-Mail-Adresse" aria-label="E-Mail-Adresse"></div>
    <div id="lg-pw-row" class="lg-field"><input id="lg-pw" type="password" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort"></div>
    <div id="lg-pw2-row" class="lg-field"><input id="lg-pw2" type="password" autocomplete="new-password" placeholder="Passwort wiederholen" aria-label="Passwort wiederholen"></div>
    <label id="lg-stay-row" class="lg-ok"><input id="lg-stay" type="checkbox"> <span>Angemeldet bleiben (14 Tage) – <b>nicht</b> an fremden oder geteilten Rechnern</span></label>
    <label id="lg-ok-row" class="lg-ok"><input id="lg-ok" type="checkbox"> <span>Ich habe die <a href="datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a> und die <a href="nutzungsbedingungen" target="_blank" rel="noopener">Nutzungsbedingungen</a> gelesen und bin einverstanden.</span></label>
    <button id="lg-forgot" type="button" class="lg-link lg-left">Passwort vergessen?</button>
    <div id="lg-msg" role="alert"></div>
    <div id="lg-sso-out" role="status" hidden></div>
    <button id="lg-go" type="submit">Weiter</button>
    <p id="lg-switch-row" class="lg-alt"><span id="lg-switch-txt"></span> <button id="lg-switch" type="button" class="lg-link"></button></p>
    <p class="lg-alt lg-small">Mit der Anmeldung<span id="lg-via"></span> gelten <a href="datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a> und <a href="nutzungsbedingungen" target="_blank" rel="noopener">Nutzungsbedingungen</a>.</p>
    <div id="lg-sso" hidden></div>
    <p class="lg-foot">Engineering Cockpit · Version 1.0</p>
  </form>
  <section id="lg-info" aria-labelledby="lg-info-h">
    <h2 id="lg-info-h">Was ist das Engineering Cockpit?</h2>
    <p>Eine Web-App für Projektmanagement im Engineering (Maschinenbau, Anlagen, Software in Maschinen): Aufgaben, Kanban, Scrum, Gantt, V-Modell mit Anforderungen und Verfolgbarkeit, Meilensteine, Teamplanung, Berichte und ein KI-Assistent. Teams arbeiten auch über Firmengrenzen hinweg in gemeinsamen Projekten. Läuft im Browser und als Desktop-App.</p>
    <h3>Was wird verkauft?</h3>
    <p>Abonnements für den Zugang zu dieser Software als Dienst (keine Ware, kein Versand): <b>Free</b> (kostenlos), <b>Pro</b>, <b>Pro Plus</b> und <b>Business</b> (für Firmen), monatlich oder jährlich mit Ersparnis. Bezahlt wird beim Wiederverkäufer Paddle. Alle Preise: <a href="preise">Preise</a>.</p>
  </section>
  <nav id="lg-legal" aria-label="Preise und Rechtliches"><a href="preise">Preise</a><a href="nutzungsbedingungen">Nutzungsbedingungen (AGB)</a><a href="widerruf">Widerruf und Rückerstattung</a><a href="datenschutz">Datenschutz</a><a href="impressum">Impressum</a><a href="avv">AVV für Firmen</a><a href="von-jira">Von Jira wechseln</a><a class="ec-dl" href="https://engineering-cockpit.onrender.com/download">Desktop-App</a></nav>
</div>'''
CSS = '''<style>
body{background:#FFFFFF}
#dc-loading{font:15px 'Segoe UI',system-ui,sans-serif;color:#444;padding:40px}
#login{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font:15px 'Segoe UI',system-ui,sans-serif;color:#1B1B1B;padding:24px 16px;box-sizing:border-box;background:#FFFFFF}
#login[hidden],#app[hidden],#login [hidden]{display:none!important}
#lg-form{width:100%;max-width:340px;display:flex;flex-direction:column;gap:12px}
.lg-brand{display:flex;justify-content:center;margin-bottom:18px}.lg-logo{width:84px;height:84px;object-fit:contain;border-radius:16px;color:#0F6CBD;font-weight:700;font-size:28px;display:flex;align-items:center;justify-content:center}
#lg-title{margin:0 0 6px;font-size:30px;font-weight:700;text-align:center;letter-spacing:-.3px}
#lg-sub{margin:0 0 4px;color:#616161;text-align:center;font-size:14px;line-height:1.45}
#lg-sub:empty{display:none}
.lg-field input{width:100%;height:52px;padding:0 16px;border:1px solid #C2C2C2;border-radius:8px;font:inherit;box-sizing:border-box;background:#fff;color:#1B1B1B}
.lg-field input:focus{outline:none;border-color:#0F6CBD;box-shadow:0 0 0 1px #0F6CBD}
#lg-who{display:flex;align-items:center;gap:8px;height:52px;padding:0 16px;border:1px solid #C2C2C2;border-radius:8px;box-sizing:border-box}
#lg-who-mail{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lg-go{height:52px;border:0;border-radius:8px;background:#0F6CBD;color:#fff;font:inherit;font-weight:600;cursor:pointer;margin-top:4px}#lg-go:hover{background:#115EA3}#lg-go:disabled{opacity:.6}
.lg-link{border:0;background:none;color:#0F6CBD;font:inherit;cursor:pointer;padding:0}.lg-link:hover{text-decoration:underline}
.lg-left{align-self:flex-start;font-size:14px}
.lg-alt{margin:2px 0 0;text-align:center;font-size:14px;color:#424242}
.lg-ok{display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:1.4;text-align:left;cursor:pointer}.lg-ok input{margin-top:2px;width:16px;height:16px;flex-shrink:0}.lg-ok[hidden]{display:none}
#lg-msg{color:#C50F1F;font-size:14px;font-weight:600}#lg-msg:empty{display:none}#lg-msg.ok{color:#0E700E}
#lg-sso-out{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border:1px solid #C2C2C2;border-radius:8px;background:#F5F5F5;font-size:13px;line-height:1.45;text-align:left}#lg-sso-out[hidden]{display:none}.lg-sso-out-t{flex:1;min-width:0;overflow-wrap:anywhere}.lg-sso-out-t a{color:#0F6CBD;font-weight:600}.lg-sso-out-x{flex:none;width:32px;height:32px;margin:-6px -6px -6px 0;border:0;border-radius:6px;background:none;color:#424242;font-size:20px;line-height:1;cursor:pointer}.lg-sso-out-x:hover{background:#E0E0E0}
#lg-sso{display:flex;flex-direction:column;gap:10px}
.lg-or{display:flex;align-items:center;gap:12px;color:#616161;font-size:12px;margin:10px 0 4px;text-transform:uppercase}.lg-or:before,.lg-or:after{content:'';flex:1;height:1px;background:#D1D1D1}
.lg-sso-btn{display:flex;align-items:center;gap:14px;height:52px;padding:0 18px;border:1px solid #C2C2C2;border-radius:8px;color:#1B1B1B;background:#fff;text-decoration:none;font:inherit;box-sizing:border-box;cursor:pointer;width:100%;text-align:left}
.lg-sso-btn:hover{background:#F5F5F5}.lg-firm{border-color:#0F6CBD;font-weight:600}#lg-firmsso{display:flex;flex-direction:column;gap:8px}.lg-ic{width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex:none}
.lg-foot{margin:18px 0 0;color:#757575;font-size:12px;text-align:center}
.lg-small{font-size:13px;line-height:1.5}
#lg-info{width:100%;max-width:520px;margin:36px 0 0;padding:16px;border:1px solid #D1D1D1;border-radius:12px;background:#F5F5F5;box-sizing:border-box}
#lg-info h2{margin:0 0 8px;font-size:18px}#lg-info h3{margin:14px 0 4px;font-size:15px}#lg-info p{margin:0 0 8px;font-size:14px;line-height:1.55;color:#303030}#lg-info a{color:#0F6CBD}
#lg-legal{width:100%;max-width:520px;display:flex;flex-wrap:wrap;justify-content:center;gap:0 16px;margin:16px 0 8px;font-size:14px}#lg-legal a{color:#424242;padding:10px 0}#lg-legal a:hover{color:#0F6CBD}
@media (max-width:480px){#lg-info{margin-top:28px}}
.ec-priv .ec-firm-only{display:none!important}
.ec-no-abs .ec-abs{display:none!important}
body:not(.ec-is-admin) .ec-admin-only{display:none!important}
@media (prefers-color-scheme:dark){#lg-info{background:#292929;border-color:#5C5C5C}#lg-info p{color:#E0E0E0}#lg-info a,#lg-legal a:hover{color:#6CB8F6}#lg-legal a{color:#C8C8C8}.lg-foot{color:#ADADAD}body,#login{background:#1F1F1F;color:#F0F0F0}.lg-field input,#lg-who,.lg-sso-btn{background:#292929;color:#F0F0F0;border-color:#5C5C5C}.lg-sso-btn:hover{background:#333}#lg-sso-out{background:#292929;border-color:#5C5C5C}.lg-sso-out-t a{color:#6CB8F6}.lg-sso-out-x{color:#C8C8C8}.lg-sso-out-x:hover{background:#3A3A3A}#lg-sub,.lg-alt{color:#C8C8C8}.lg-apple{fill:#F0F0F0}}
</style>'''
CSS = CSS.replace('</style>', '.ec-l1 .ec-thead,.ec-l1 .ec-trow{grid-template-columns:48px 44px minmax(220px,1fr)!important}.ec-l1 .ec-thead>:nth-child(n+4),.ec-l1 .ec-trow>:nth-child(n+4){display:none!important}.ec-l1 .ec-tlist,.ec-l2 .ec-tlist{min-width:0!important}.ec-l2 .ec-thead,.ec-l2 .ec-trow{grid-template-columns:48px 44px minmax(220px,1fr) 150px 130px!important}.ec-l2 .ec-thead>:nth-child(5),.ec-l2 .ec-thead>:nth-child(6),.ec-l2 .ec-thead>:nth-child(7),.ec-l2 .ec-trow>:nth-child(5),.ec-l2 .ec-trow>:nth-child(6),.ec-l2 .ec-trow>:nth-child(7){display:none!important}</style>', 1)
CSS = CSS.replace('</style>', '.ec-desktop .ec-dl{display:none!important}</style>')
CSS = CSS.replace('</style>', '.lg-firm-hint{padding:10px 12px;border-radius:10px;border:1px solid #C19C00;background:rgba(193,156,0,.08);font-size:13px;line-height:1.45;margin-bottom:10px}</style>', 1)
CSS = CSS.replace('</style>', '''/* Touch-Geräte: Tippflächen mindestens 44 px (Handschuhe, Werkhalle); Desktop bleibt kompakt */
@media (pointer: coarse) {
  button, [role="tab"], select, a.lg-link, summary { min-height: 44px !important; }
  button { min-width: 44px !important; }
  input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea { min-height: 44px !important; font-size: 16px !important; }
  input[type="checkbox"], input[type="radio"] { width: 22px !important; height: 22px !important; }
  /* Runden-Marken der Spirale liegen eng beieinander: 24 px (WCAG 2.2) statt 44 px, sonst überdecken sie sich */
  button.ec-spmk { min-height: 24px !important; min-width: 0 !important; }
}
</style>''')
_lm = re.search(r'src="(data:image/[a-z]+;base64,[^"]+)"', tpl)
LOGO = _lm.group(1) if _lm else ''
if LOGO:
    LOGIN = LOGIN.replace('<span class="lg-logo">EC</span>', '<img class="lg-logo" src="' + LOGO + '" alt="Engineering Cockpit">')
html = '''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Engineering Cockpit</title>
<link rel="icon" type="image/png" href="favicon.png">
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#0F6CBD">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Cockpit">
''' + helmet.strip() + '\n' + CSS + '''
<script>window.EC_REAL = true; (function () { var d = new Date(); window.EC_TODAY = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(); window.__dcProps = ''' + json.dumps(props) + ''';</script>
</head>
<body>
''' + LOGIN + '''
<div id="app" hidden></div>
<template id="dc-template">''' + tpl + '''</template>
<script src="dc-runtime.js?v=''' + ver + '''"></script>
<script src="app.js?v=''' + ver + '''"></script>
<script src="sync.js?v=''' + ver + '''"></script>
<script src="boot.js?v=''' + ver + '''"></script>
</body>
</html>
'''
io.open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
# Service Worker mit Versionsstempel: jedes Update bekommt einen frischen Programm-Cache
io.open(os.path.join(OUT, 'sw.js'), 'w', encoding='utf-8', newline='\n').write(io.open(os.path.join(E, 'real', 'sw.js'), encoding='utf-8').read().replace('__VERSION__', ver))
print('web gebaut:', OUT, '| Stand', stamp, '| app.js', round(len(code) / 1e6, 2), 'MB')
# Speicher-Prüfung: jedes Zustandsfeld muss gespeichert werden oder als reine Anzeige markiert sein
import subprocess  # noqa: E402
import sys  # noqa: E402
_chk = subprocess.run([sys.executable, os.path.join(E, 'real', 'check_sync.py')], capture_output=True, text=True, encoding='utf-8')
print(('WARNUNG – ' if _chk.returncode else '') + 'Speicher-Prüfung: ' + (_chk.stdout or _chk.stderr).strip())
# Syntax-Prüfung von app.js (Node aus VS Code, falls vorhanden)
_code_exe = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'Microsoft VS Code', 'Code.exe')
if os.path.exists(_code_exe):
    _syn = subprocess.run([_code_exe, '--check', os.path.join(OUT, 'app.js')], capture_output=True, text=True, encoding='utf-8', errors='replace', env=dict(os.environ, ELECTRON_RUN_AS_NODE='1'))
    print('Syntax-Prüfung app.js: ' + ('ok' if _syn.returncode == 0 else 'FEHLER\n' + (_syn.stderr or _syn.stdout)[:800]))
    if _syn.returncode:
        sys.exit(1)
