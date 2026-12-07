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


def _teile():
    with io.open(os.path.join(SRC, 'REIHENFOLGE.txt'), encoding='utf-8') as f:
        return [z.strip() for z in f if z.strip() and not z.startswith('#')]


def zusammensetzen():
    teile = _teile()
    out = []
    for p in teile:
        with io.open(os.path.join(SRC, p), encoding='utf-8', newline='') as f:
            out.append(f.read())
    return ''.join(out), len(teile)


LEER = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'stop', 'use'}


def verschachtelung():
    """Prüft, ob die Vorlagen (über alle Teile hinweg) sauber verschachtelt sind. Ein überzähliges </div> schiebt
    sonst ganze Bildschirme aus dem scrollbaren Bereich (Seite rutscht nach rechts). Gibt Fehlertexte zurück."""
    from html.parser import HTMLParser
    stapel, fehler = [], []

    class P(HTMLParser):
        datei = ''

        def handle_starttag(self, tag, attrs):
            if tag not in LEER:
                stapel.append((tag, self.datei, self.getpos()[0]))

        def handle_startendtag(self, tag, attrs):
            pass

        def handle_endtag(self, tag):
            if tag in LEER:
                return
            if not stapel or stapel[-1][0] != tag:
                offen = stapel[-1] if stapel else None
                fehler.append('%s Zeile %d: </%s> schließt %s' % (self.datei, self.getpos()[0], tag, ('<%s> aus %s Zeile %d' % offen) if offen else 'nichts'))
                # weiter: bis zum passenden Tag zurückspringen, sonst ignorieren
                for i in range(len(stapel) - 1, -1, -1):
                    if stapel[i][0] == tag:
                        del stapel[i:]
                        break
                return
            stapel.pop()

    import re
    for teil in _teile():
        if not teil.startswith('vorlage/'):
            continue
        with io.open(os.path.join(SRC, teil), encoding='utf-8') as f:
            txt = f.read()
        # Kopfbereich (<helmet>, <style>, <script>) zählt nicht; Zeilen bleiben erhalten
        txt = re.sub(r'<(helmet|style|script)\b.*?</\1>', lambda m: '\n' * m.group(0).count('\n'), txt, flags=re.S)
        p = P(convert_charrefs=True)
        p.datei = teil
        p.feed(txt)
        p.close()
    for tag, datei, zeile in stapel:
        fehler.append('%s Zeile %d: <%s> wird nie geschlossen' % (datei, zeile, tag))
    return fehler


if __name__ == '__main__':
    text, n = zusammensetzen()
    fehler = verschachtelung()
    if fehler:
        print('Vorlagen sind nicht sauber verschachtelt (erste Fundstellen):')
        for f in fehler[:12]:
            print('  ' + f)
        sys.exit(1)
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
