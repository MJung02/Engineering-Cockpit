"""KI im Cockpit-Server: eingebettetes Modell (llama-cpp-python + GGUF-Datei).

Das Modell wird beim ersten Auftrag geladen und bleibt im Speicher.
Aufträge laufen nacheinander (eine Sperre), damit der Server nicht überläuft.
Modelldatei: Umgebungsvariable KI_MODELL, sonst die erste .gguf in models/
(im Repo-Ordner oder eine Ebene darüber). Die Datei gehört NICHT ins Repo.
"""
import os
import threading
import time

from config import ROOT

try:
    from llama_cpp import Llama as _Llama
    import llama_cpp as _lc
    PAKET = True
    PAKET_VERSION = getattr(_lc, '__version__', '?')
except Exception:  # Paket fehlt oder lädt nicht
    _Llama = None
    PAKET = False
    PAKET_VERSION = None

CTX = int(os.environ.get('KI_CTX', '4096'))
THREADS = int(os.environ.get('KI_THREADS', str(max(1, (os.cpu_count() or 4) - 1))))
MAX_EINGABE = 9000  # Zeichen; passt mit Antwort in 4096 Token

_modell = None
_sperre = threading.Lock()
_lade_sperre = threading.Lock()
_stat = {'auftraege': 0, 'letzte_dauer': None, 'fehler': None, 'laedt': False, 'beschaeftigt': False}


def modell_pfad():
    p = os.environ.get('KI_MODELL', '').strip()
    if p:
        return p if os.path.isabs(p) else os.path.join(ROOT, p)
    for ordner in (os.path.join(ROOT, 'models'), os.path.join(os.path.dirname(ROOT), 'models')):
        if os.path.isdir(ordner):
            ggufs = sorted(f for f in os.listdir(ordner) if f.lower().endswith('.gguf'))
            if ggufs:
                return os.path.join(ordner, ggufs[0])
    return None


def status():
    p = modell_pfad()
    da = bool(p and os.path.exists(p))
    return {
        'verfuegbar': PAKET and da,
        'backend': 'lokal',
        'paket': PAKET, 'paket_version': PAKET_VERSION,
        'modell': os.path.basename(p) if p else None,
        'modell_gb': round(os.path.getsize(p) / 1e9, 1) if da else None,
        'geladen': _modell is not None, 'laedt': _stat['laedt'], 'beschaeftigt': _stat['beschaeftigt'],
        'kontext': CTX, 'threads': THREADS,
        'auftraege': _stat['auftraege'], 'letzte_dauer': _stat['letzte_dauer'], 'fehler': _stat['fehler'],
    }


class KiFehler(Exception):
    pass


def _laden():
    global _modell
    if _modell is not None:
        return _modell
    with _lade_sperre:
        if _modell is None:
            if not PAKET:
                raise KiFehler('Auf dem Server fehlt das Paket llama-cpp-python.')
            p = modell_pfad()
            if not p or not os.path.exists(p):
                raise KiFehler('Keine Modelldatei (.gguf) im Ordner models/ gefunden.')
            _stat['laedt'] = True
            try:
                _modell = _Llama(model_path=p, n_ctx=CTX, n_threads=THREADS, verbose=False)
            finally:
                _stat['laedt'] = False
    return _modell


SYSTEM = ('Du bist der Assistent im Engineering Cockpit, einem Projektmanagement-Werkzeug. '
          'Antworte immer auf Deutsch, sachlich und knapp. Erfinde keine Fakten, nutze nur die gegebenen Angaben. '
          'Kein Markdown, keine Aufzählungszeichen, außer es ist ausdrücklich verlangt.')

AUFGABEN = {
    'zusammenfassung': ('Fasse den folgenden Projektstand in zwei bis drei ganzen Sätzen Fließtext zusammen, '
                        'so wie ein Projektleiter es seinem Chef sagen würde. Zuerst was kritisch ist (Verzug, Überfälliges, Budget), '
                        'dann den nächsten Termin. Keine Überschriften, keine Bezeichnungen wie „Wichtigste Information:“, '
                        'keine Wiederholung dieser Anweisung.', 200),
    'antwort': ('Schreibe auf die folgende E-Mail einen kurzen, höflichen Antwortentwurf auf Deutsch. '
                'Nur den Text der Antwort, ohne Betreffzeile.', 350),
    'mailantwort': ('Schreibe auf die E-Mail unten einen kurzen Antwortentwurf auf Deutsch, im Namen der Person, der sie geschickt wurde. '
                    'Übernimm Du oder Sie aus der Mail. Nutze nur Angaben aus der Mail und aus den Fakten aus dem Cockpit. '
                    'Erfinde keine Termine, Uhrzeiten, Zahlen, Namen oder Zusagen; wo so eine Angabe fehlt, schreibe [bitte ergänzen]. '
                    'Nur den Text der Antwort mit Anrede und Gruß, ohne Betreffzeile und ohne Namen unter dem Gruß.', 400),
    'glaetten': ('Formuliere den folgenden Text klarer und höflicher, ohne den Inhalt zu ändern. Nur den neuen Text ausgeben.', 350),
    'protokoll': ('Erstelle aus den folgenden Besprechungsnotizen ein kurzes Protokoll mit den Abschnitten '
                  'Ergebnisse, Entscheidungen und Aufgaben (wer, was, bis wann). Aufzählungen mit "- " sind hier erlaubt.', 500),
    'risiken': ('Nenne zu folgendem Projekt bis zu fünf typische Risiken, je eine Zeile im Format '
                '"- Risiko: Gegenmaßnahme". Nur die Liste ausgeben.', 400),
    'test': ('Antworte mit genau einem kurzen Satz: Die KI im Cockpit ist bereit.', 40),
    'frage': ('Beantworte die Frage der Person kurz, in höchstens fünf Sätzen, und nur mit den Angaben im Kontext. '
              'Bei einer Frage nach dem Projektstatus: zuerst eine Einschätzung (im Plan, kritisch oder in Verzug) mit Begründung, '
              'dann das Wichtigste (Überfälliges, nächster Termin, Risiken). Rede die Person mit „du“ an. '
              'Bei Fragen zur Bedienung antworte nur mit der Bedienhilfe im Kontext und sag, wo man klickt. '
              'Steht die Antwort nicht im Kontext, sag das ehrlich. Keine erfundenen Zahlen, keine Überschriften.', 320),
}


def _aufraeumen(aufgabe, text):
    """Kleine Modelle reden nach der Antwort manchmal weiter (erfundene neue Anweisung) – abschneiden."""
    import re
    text = text.strip()
    m = re.search(r'\n\s*(Du bist|Anweisung|Aufgabe:|System:|User:|Benutzer:)', text)
    if m:
        text = text[:m.start()].strip()
    m2 = re.search(r'\n\s*(Frage:|Kontext)', text)
    if aufgabe == 'frage' and m2:
        text = text[:m2.start()].strip()
    if aufgabe in ('zusammenfassung', 'test'):
        text = re.split(r'\n\s*\n', text)[0].strip()
        text = re.sub(r'^(Wichtigste[^:]{0,30}|Zusammenfassung):\s*', '', text)
    return text


def ausfuehren(aufgabe, eingabe='', warten=120):
    if aufgabe not in AUFGABEN:
        raise KiFehler('Unbekannte KI-Aufgabe.')
    anweisung, max_tok = AUFGABEN[aufgabe]
    eingabe = (eingabe or '').strip()
    if aufgabe != 'test' and not eingabe:
        raise KiFehler('Es fehlt der Text, mit dem die KI arbeiten soll.')
    if len(eingabe) > MAX_EINGABE:
        raise KiFehler('Der Text ist zu lang für das Modell auf dem Server (höchstens %d Zeichen).' % MAX_EINGABE)
    if not _sperre.acquire(timeout=warten):
        raise KiFehler('Die KI ist gerade mit anderen Aufträgen beschäftigt. Bitte gleich nochmal versuchen.')
    t0 = time.time()
    _stat['beschaeftigt'] = True
    try:
        m = _laden()
        r = m.create_chat_completion(
            messages=[{'role': 'system', 'content': SYSTEM},
                      {'role': 'user', 'content': anweisung + ('\n\n' + eingabe if eingabe else '')}],
            max_tokens=max_tok, temperature=0.3, stop=['\n\n\n', '<|end|>', '<|user|>', '<|assistant|>'])
        text = _aufraeumen(aufgabe, r['choices'][0]['message']['content'] or '')
        _stat['fehler'] = None
    except KiFehler as e:
        _stat['fehler'] = str(e)
        raise
    except Exception as e:  # Modellfehler sauber melden
        _stat['fehler'] = str(e)[:200]
        raise KiFehler('Die KI hat einen Fehler gemeldet: ' + str(e)[:160])
    finally:
        _stat['beschaeftigt'] = False
        _sperre.release()
    d = round(time.time() - t0, 1)
    _stat['auftraege'] += 1
    _stat['letzte_dauer'] = d
    if not text:
        raise KiFehler('Die KI hat keine Antwort geliefert.')
    return {'text': text, 'dauer': d, 'modell': status()['modell']}


PROT_ANWEISUNG = (
    'Werte die Mitschrift einer Besprechung aus. Gib NUR Zeilen in genau diesem Format aus, eine Angabe pro Zeile:\n'
    'B: <Beschluss>\n'
    'I: <Information>\n'
    'M: <Maßnahme> | <Name der verantwortlichen Person> | <fällig als TT.MM.JJJJ oder leer>\n'
    'Regeln: Eine Maßnahme ist etwas, das jemand noch tun muss. Namen aus der Teilnehmerliste verwenden. '
    'Ein großgeschriebenes Wort am Satzanfang ist meist ein Personenname. Nichts erfinden, nichts weglassen.')


def _datum_iso(txt, basis):
    """„24.11.“, „24.11.2026“, „Freitag“ … → JJJJ-MM-TT (Jahr aus dem Besprechungsdatum)."""
    import datetime as dt
    import re
    txt = (txt or '').strip().lower()
    try:
        b = dt.date.fromisoformat(basis)
    except ValueError:
        b = dt.date.today()
    m = re.search(r'(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?', txt)
    if m:
        j = int(m.group(3)) if m.group(3) else b.year
        j = j + 2000 if j < 100 else j
        try:
            d = dt.date(j, int(m.group(2)), int(m.group(1)))
            if not m.group(3) and d < b - dt.timedelta(days=60):
                d = d.replace(year=d.year + 1)
            return d.isoformat()
        except ValueError:
            return None
    tage = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag']
    for i, t in enumerate(tage):
        if t in txt:
            return (b + dt.timedelta(days=(i - b.weekday()) % 7 or 7)).isoformat()
    if 'nächste woche' in txt or 'naechste woche' in txt:
        return (b + dt.timedelta(days=7)).isoformat()
    return None


def protokoll(notizen, teilnehmer=None, datum=''):
    """Mitschrift → {'dec': [...], 'info': [...], 'acts': [{'text','who','due'}], 'dauer'}."""
    import re
    teilnehmer = [str(t) for t in (teilnehmer or []) if t][:30]
    eingabe = ('Datum der Besprechung: ' + (datum or '') + '\nTeilnehmer: ' + ', '.join(teilnehmer or ['unbekannt']) +
               '\n\nMitschrift:\n' + (notizen or '').strip())
    AUFGABEN['_prot'] = (PROT_ANWEISUNG, 600)
    r = ausfuehren('_prot', eingabe)
    dec, info, acts = [], [], []
    for z in r['text'].splitlines():
        z = z.strip().lstrip('-•* ').strip()
        m = re.match(r'^(B|I|M)\s*[:.)]\s*(.+)$', z, re.I)
        if not m:
            continue
        art, rest = m.group(1).upper(), m.group(2).strip()
        if art == 'B':
            dec.append(rest)
        elif art == 'I':
            info.append(rest)
        else:
            teile = [x.strip() for x in rest.split('|')]
            wer = teile[1] if len(teile) > 1 else ''
            acts.append({'text': teile[0], 'who': wer, 'due': _datum_iso(teile[2], datum) if len(teile) > 2 else _datum_iso(teile[0], datum)})
    if not (dec or info or acts):
        raise KiFehler('Die KI hat kein verwertbares Protokoll geliefert. Bitte nochmal versuchen.')
    return {'dec': dec, 'info': info, 'acts': acts, 'dauer': r['dauer']}


RISIKO_ANWEISUNG = (
    'Nenne für das folgende Projekt bis zu fünf konkrete, typische Projektrisiken, die noch nicht in der Liste '
    '„Schon erfasst“ stehen. Gib NUR Zeilen in genau diesem Format aus:\n'
    'R: <Risiko, kurz> | <Gegenmaßnahme, kurz> | <Wahrscheinlichkeit 1-5> | <Auswirkung 1-5>')


def risiken(projekt, vorhandene=None):
    """Projektbeschreibung → [{'t','m','w','a'}] (Vorschläge, der Nutzer übernimmt sie einzeln)."""
    import re
    v = [str(x) for x in (vorhandene or []) if x][:30]
    AUFGABEN['_risk'] = (RISIKO_ANWEISUNG, 450)
    r = ausfuehren('_risk', (projekt or '').strip() + '\n\nSchon erfasst: ' + ('; '.join(v) if v else 'nichts'))
    out = []
    for z in r['text'].splitlines():
        m = re.match(r'^\s*[-•*]?\s*(?:R\s*[:.)]|\d+[.)])\s*(.+)$', z)
        if not m:
            continue
        t = [x.strip() for x in m.group(1).split('|')]
        zahl = lambda x: min(5, max(1, int(re.search(r'\d', x).group()))) if x and re.search(r'\d', x) else 3  # noqa: E731
        if t[0] and len(t[0]) > 3:
            out.append({'t': t[0].rstrip('.'), 'm': t[1].rstrip('.') if len(t) > 1 else '', 'w': zahl(t[2] if len(t) > 2 else ''), 'a': zahl(t[3] if len(t) > 3 else '')})
    if not out:
        raise KiFehler('Die KI hat keine verwertbaren Risiken geliefert. Bitte nochmal versuchen.')
    return {'risiken': out[:5], 'dauer': r['dauer']}


AUFGABE_ANWEISUNG = (
    'Aus der Nachricht soll eine Aufgabe (To-do) werden. Heute ist {heute}. Gib NUR genau diese drei Zeilen aus:\n'
    'TITEL: <kurzer Aufgabentitel im Stil „Objekt Verb“, z. B. „Maschine umprogrammieren“, „Angebot prüfen“; ohne Bitte, ohne Datum>\n'
    'DATUM: <Fälligkeit als JJJJ-MM-TT, leer wenn keine genannt>\n'
    'PERSON: <für wen, nur wenn ein anderer Name genannt ist, sonst leer>')


def aufgabe(text, heute=None):
    """Freitext → {'titel', 'datum', 'person'} (Rückfall, wenn die Regeln im Chat unsicher sind)."""
    import datetime as dt
    import re
    h = heute or dt.date.today()
    tage = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
    AUFGABEN['_aufg'] = (AUFGABE_ANWEISUNG.format(heute=tage[h.weekday()] + ', ' + h.isoformat()), 80)
    r = ausfuehren('_aufg', (text or '').strip()[:600])
    out = {'titel': '', 'datum': '', 'person': '', 'dauer': r['dauer']}
    for z in r['text'].splitlines():
        m = re.match(r'^\s*(TITEL|DATUM|PERSON)\s*:\s*(.*)$', z.strip(), re.I)
        if m:
            out[m.group(1).lower()] = m.group(2).strip().strip('"„“‚‘\'').rstrip('.')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', out['datum'] or ''):
        out['datum'] = ''
    if not out['titel']:
        raise KiFehler('Die KI konnte keine Aufgabe erkennen.')
    return out
