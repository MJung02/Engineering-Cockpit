"""Tarife: Preise und Grenzen. Eine einzige Quelle für Abo-Prüfung (abo.py), Preisseite (oeffentlich.py) und die statische Vorschau.

Bewusst ohne Datenbank- und Server-Importe, damit entwurf/build_pages.py diese Datei ohne Installation lesen kann.
Maßgeblich für die Abbuchung ist der Preis in Paddle (siehe docs/BETRIEB.md); EURO ist die Anzeige.
Preise je Monat in Euro; jährlich = 10 Monate (zwei Monate geschenkt).
"""

MB = 1024 * 1024
EURO = {'pro': 3, 'proplus': 6, 'business': 10}  # Anzeige; maßgeblich ist der Preis in Paddle
JAHR_MONATE = 10  # Jahresabo = 10 Monatsbeiträge
TESTTAGE = 30  # Testphase einer neuen Firma (Anzeige; abo.py nimmt COCKPIT_ABO_TESTTAGE, Standard 30)
# None = unbegrenzt. speicher bei Business je Platz.
GRENZEN = {
    'frei':     {'personen': 0,    'projekte': 3,    'speicher': 100 * MB,   'ki': False, 'integration': False, 'sso': False},
    'pro':      {'personen': 1,    'projekte': None, 'speicher': 5000 * MB,  'ki': True,  'integration': True,  'sso': False},
    'proplus':  {'personen': 5,    'projekte': None, 'speicher': 10000 * MB, 'ki': True,  'integration': True,  'sso': False},
    'test':     {'personen': None, 'projekte': None, 'speicher': 10000 * MB, 'ki': True,  'integration': True,  'sso': True},
    'business': {'personen': None, 'projekte': None, 'speicher': 10000 * MB, 'ki': True,  'integration': True,  'sso': True},
}
