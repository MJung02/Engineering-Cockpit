"""GitHub-Pages-Vorschau des echten Cockpits (ohne Server).

Aufruf:  python entwurf\\build_pages_app.py <Zielordner>
Voraussetzung: vorher `python entwurf\\build_real.py` (erzeugt web\\).
Ergebnis: <Ziel>/app/ mit dem echten Cockpit; die REST-API ersetzt demo-server.js im Browser
(Konten und Daten nur im localStorage des jeweiligen Browsers, keine KI, keine Firmen, kein SSO).
Zusätzlich baut es die bisherige Entwurfs-Vorschau (Beispieldaten) nach <Ziel>/ und verlinkt beide.
"""
import io
import os
import shutil
import subprocess
import sys

E = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(E)
WEB = os.path.join(ROOT, 'web')
out = os.path.abspath(sys.argv[1])
app = os.path.join(out, 'app')

# 1) Entwurf mit Beispieldaten (wie bisher) nach <Ziel>/
subprocess.run([sys.executable, os.path.join(E, 'build_pages.py'), os.path.join(E, 'Main.dc.html'), out], check=True)

# 2) echtes Cockpit nach <Ziel>/app/
if os.path.isdir(app):
    shutil.rmtree(app)
os.makedirs(app)
for f in ('app.js', 'dc-runtime.js', 'sync.js', 'boot.js'):
    shutil.copy(os.path.join(WEB, f), os.path.join(app, f))
if os.path.isdir(os.path.join(WEB, 'vendor')):
    shutil.copytree(os.path.join(WEB, 'vendor'), os.path.join(app, 'vendor'))
shutil.copy(os.path.join(E, 'real', 'demo-server.js'), os.path.join(app, 'demo-server.js'))
html = io.open(os.path.join(WEB, 'index.html'), encoding='utf-8').read()
a = '<script src="dc-runtime.js'
assert html.count(a) == 1
html = html.replace(a, '<script src="demo-server.js"></script>\n' + a, 1)
BANNER = ('<div id="ec-vorschau" style="position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9999;padding:6px 14px;border-radius:999px;'
          'background:#3B2E00;color:#FFF4CE;font:12px Segoe UI,system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25)">Vorschau: Daten bleiben nur in diesem Browser · '
          'KI, Firmen und Anmeldung mit Google & Co. gibt es im echten Cockpit · <a href="../" style="color:#FFF4CE">Entwurf mit Beispieldaten</a></div>')
assert html.count('<body>') == 1
html = html.replace('<body>', '<body>\n' + BANNER, 1)
io.open(os.path.join(app, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)

# 3) Link vom Entwurf zur App-Vorschau
idx = os.path.join(out, 'index.html')
s = io.open(idx, encoding='utf-8').read()
LINK = ('<a href="app/" style="position:fixed;right:84px;bottom:16px;z-index:9999;padding:8px 14px;border-radius:999px;background:#0F6CBD;color:#fff;'
        'font:600 13px Segoe UI,system-ui,sans-serif;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.25)">Neue Version ausprobieren ›</a>')
if 'href="app/"' not in s:
    s = s.replace('<body>', '<body>\n' + LINK, 1)
io.open(idx, 'w', encoding='utf-8', newline='\n').write(s)
print('Pages gebaut:', out, '| Entwurf: index.html | echtes Cockpit: app/index.html')
