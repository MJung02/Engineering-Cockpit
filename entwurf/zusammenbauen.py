"""Setzt entwurf/Main.dc.html aus den Modulen unter entwurf/src/ zusammen (Reihenfolge: src/REIHENFOLGE.txt).

Quelle sind die Dateien unter src/ – Main.dc.html ist das Ergebnis (wird von build_real.py und build_pages.py gelesen
und läuft weiterhin als claude.ai-Artifact).

  python entwurf/zusammenbauen.py            Main.dc.html neu schreiben
  python entwurf/zusammenbauen.py --pruefen  nur prüfen, ob Main.dc.html zu src/ passt (für CI), Exit 1 wenn nicht
"""
import io
import os
import sys

E = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(E, 'src')
ZIEL = os.path.join(E, 'Main.dc.html')


def zusammensetzen():
    with io.open(os.path.join(SRC, 'REIHENFOLGE.txt'), encoding='utf-8') as f:
        teile = [z.strip() for z in f if z.strip() and not z.startswith('#')]
    out = []
    for p in teile:
        with io.open(os.path.join(SRC, p), encoding='utf-8', newline='') as f:
            out.append(f.read())
    return ''.join(out), len(teile)


if __name__ == '__main__':
    text, n = zusammensetzen()
    if '--pruefen' in sys.argv:
        alt = io.open(ZIEL, encoding='utf-8', newline='').read() if os.path.exists(ZIEL) else ''
        if alt != text:
            print('Main.dc.html passt nicht zu entwurf/src/. Bitte „python entwurf/zusammenbauen.py“ ausführen und beides committen.')
            sys.exit(1)
        print('Main.dc.html passt zu entwurf/src/ (%d Teile).' % n)
    else:
        with io.open(ZIEL, 'w', encoding='utf-8', newline='') as f:
            f.write(text)
        print('Main.dc.html aus %d Teilen zusammengesetzt (%.2f MB).' % (n, len(text.encode('utf-8')) / 1e6))
