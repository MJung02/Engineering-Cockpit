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
    'glaetten': ('Formuliere den folgenden Text klarer und höflicher, ohne den Inhalt zu ändern. Nur den neuen Text ausgeben.', 350),
    'protokoll': ('Erstelle aus den folgenden Besprechungsnotizen ein kurzes Protokoll mit den Abschnitten '
                  'Ergebnisse, Entscheidungen und Aufgaben (wer, was, bis wann). Aufzählungen mit "- " sind hier erlaubt.', 500),
    'risiken': ('Nenne zu folgendem Projekt bis zu fünf typische Risiken, je eine Zeile im Format '
                '"- Risiko: Gegenmaßnahme". Nur die Liste ausgeben.', 400),
    'test': ('Antworte mit genau einem kurzen Satz: Die KI im Cockpit ist bereit.', 40),
}


def _aufraeumen(aufgabe, text):
    """Kleine Modelle reden nach der Antwort manchmal weiter (erfundene neue Anweisung) – abschneiden."""
    import re
    text = text.strip()
    m = re.search(r'\n\s*(Du bist|Anweisung|Aufgabe:|System:|User:|Benutzer:)', text)
    if m:
        text = text[:m.start()].strip()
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
