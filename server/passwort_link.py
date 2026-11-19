"""Notfall: Link zum Zurücksetzen des Passworts direkt auf dem Server-Rechner erzeugen
(z. B. wenn der einzige Admin sein Passwort vergessen hat).

Aufruf:  python server\\passwort_link.py vorname.nachname@firma.de
Ausgabe: Link, 24 Stunden gültig, nur einmal benutzbar.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import auth  # noqa: E402
from config import CFG  # noqa: E402

if len(sys.argv) != 2:
    print(__doc__)
    sys.exit(1)
u = auth.find_user(email=sys.argv[1])
if not u or not u['aktiv']:
    print('Kein aktives Konto mit dieser E-Mail gefunden.')
    sys.exit(2)
tok = auth.reset_link(u['id'], 'server-konsole')
print('Link für', u['name'], '(' + u['email'] + '), gültig', auth.RESET_STUNDEN, 'Stunden, nur einmal:')
print('http://localhost:' + str(CFG['port']) + '/#neues-passwort=' + tok)
