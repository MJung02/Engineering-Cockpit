"""Liest .xlsx ohne Zusatzpaket (nur Standardbibliothek) und liefert ein Tabellenblatt als tabulatorgetrennten Text.

Das Ergebnis geht in denselben Import wie „aus Excel kopiert und eingefügt“ (Spaltenzuordnung, Vorschau).
Datumszellen bleiben Excel-Zahlen; der Import im Cockpit erkennt sie als Datum.
"""
import io
import posixpath
import re
import zipfile
import xml.etree.ElementTree as ET

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'pr': 'http://schemas.openxmlformats.org/package/2006/relationships'}
MAX_UNPACKED = 80 * 1024 * 1024  # Schutz gegen Zip-Bomben
MAX_ROWS, MAX_COLS = 20000, 200


class XlsxFehler(ValueError):
    pass


def _xml(z, name):
    try:
        info = z.getinfo(name)
    except KeyError:
        return None
    if info.file_size > MAX_UNPACKED:
        raise XlsxFehler('Die Datei ist entpackt zu groß.')
    return ET.fromstring(z.read(name))


def _col(ref):
    m = re.match(r'([A-Z]+)', ref or '')
    n = 0
    for ch in (m.group(1) if m else 'A'):
        n = n * 26 + ord(ch) - 64
    return n - 1


def _text(el):
    return ''.join(t.text or '' for t in el.iter('{%s}t' % NS['m']))


def blaetter(data):
    """Liefert (Liste der Blattnamen, Funktion lies(index) → Zeilen)."""
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise XlsxFehler('Keine gültige .xlsx-Datei. Alte .xls-Dateien bitte in Excel als .xlsx speichern.')
    if sum(i.file_size for i in z.infolist()) > MAX_UNPACKED:
        raise XlsxFehler('Die Datei ist entpackt zu groß.')
    wb = _xml(z, 'xl/workbook.xml')
    if wb is None:
        raise XlsxFehler('Keine Excel-Arbeitsmappe gefunden.')
    rels = _xml(z, 'xl/_rels/workbook.xml.rels')
    target = {r.get('Id'): r.get('Target') for r in (rels if rels is not None else [])}
    sheets = []
    for sh in wb.iter('{%s}sheet' % NS['m']):
        t = target.get(sh.get('{%s}id' % NS['r']), '')
        path = t.lstrip('/') if t.startswith('/') else posixpath.normpath(posixpath.join('xl', t))
        sheets.append((sh.get('name') or 'Blatt', path))
    sst = _xml(z, 'xl/sharedStrings.xml')
    shared = [_text(si) for si in sst.iter('{%s}si' % NS['m'])] if sst is not None else []

    def lies(i):
        root = _xml(z, sheets[i][1])
        rows = []
        if root is None:
            return rows
        for row in root.iter('{%s}row' % NS['m']):
            if len(rows) >= MAX_ROWS:
                break
            vals = {}
            for c in row.iter('{%s}c' % NS['m']):
                k = _col(c.get('r'))
                if k >= MAX_COLS:
                    continue
                typ, v = c.get('t'), c.find('m:v', NS)
                if typ == 's' and v is not None:
                    try:
                        val = shared[int(v.text)]
                    except (ValueError, IndexError):
                        val = ''
                elif typ == 'inlineStr':
                    val = _text(c)
                elif typ == 'b':
                    val = 'ja' if v is not None and v.text == '1' else 'nein'
                else:
                    val = v.text if v is not None and v.text else ''
                    if re.fullmatch(r'-?\d+\.0', val):
                        val = val[:-2]
                vals[k] = val
            if vals:
                rows.append([vals.get(j, '') for j in range(max(vals) + 1)])
        return rows

    return [n for n, _ in sheets], lies


def als_text(data, blatt=None):
    """Erstes nicht leeres Blatt (oder das gewünschte) als Tab-Text."""
    namen, lies = blaetter(data)
    if not namen:
        raise XlsxFehler('Die Arbeitsmappe enthält keine Tabellenblätter.')
    order = [namen.index(blatt)] if blatt in namen else range(len(namen))
    for i in order:
        rows = [r for r in lies(i) if any(x.strip() for x in r)]
        if rows:
            clean = lambda x: re.sub(r'[\t\r\n]+', ' ', x).strip()
            return {'blaetter': namen, 'blatt': namen[i], 'zeilen': len(rows) - 1,
                    'text': '\n'.join('\t'.join(clean(x) for x in r) for r in rows)}
    raise XlsxFehler('Alle Tabellenblätter sind leer.')
