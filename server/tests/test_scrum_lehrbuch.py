"""Die Scrum-Vorgabe „Lehrbuch“ steht zweimal im Code: im Browser (entwurf/real/reset.js) und am Server (server/regeln.py).
Beide müssen genau gleich sein, sonst zeigt die App eine andere Tabelle als der Server durchsetzt."""
import os
import re

import regeln

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _frontend():
    with open(os.path.join(ROOT, 'entwurf', 'real', 'reset.js'), encoding='utf-8') as f:
        src = f.read()
    lehr = re.search(r"const EC_SC_LEHRBUCH = \{(.*?)\};", src, re.S).group(1)
    tab = {k: re.findall(r"'([a-z]+)'", v) for k, v in re.findall(r"(\w+):\s*\[([^\]]*)\]", lehr)}
    akt = re.search(r"const EC_SC_AKT = \[(.*?)\];\s*const EC_SC_ROL", src, re.S).group(1)
    rol = re.search(r"const EC_SC_ROL = \[(.*?)\];", src, re.S).group(1)
    return tab, re.findall(r"\['([a-z]+)',\s*'", akt), re.findall(r"\['([a-z]+)',\s*'", rol)


def test_lehrbuch_im_browser_gleich_wie_am_server():
    tab, akt, rol = _frontend()
    assert tab == {k: list(v) for k, v in regeln.SCRUM_LEHRBUCH.items()}
    assert akt == list(regeln.SCRUM_AKTIONEN)
    assert rol == list(regeln.SCRUM_ROLLEN)


def test_lehrbuch_deckt_alle_aktionen_ab():
    assert set(regeln.SCRUM_LEHRBUCH) == set(regeln.SCRUM_AKTIONEN)
    assert all(set(v) <= set(regeln.SCRUM_ROLLEN) for v in regeln.SCRUM_LEHRBUCH.values())


def test_ausdrueckliches_lehrbuch_gilt_wie_zurueckgesetzt():
    """„Zurücksetzen“ schreibt alle Aktionen ausdrücklich: Die Tabelle gilt dann auch bei niedriger Methodentreue und entspricht genau dem Lehrbuch."""
    proj = {'tiefe': 40, 'members': ['PO', 'DE', 'SM'], 'scrum': {'rollen': {'po': 'PO', 'sm': 'SM'}, 'rechte': {k: list(v) for k, v in regeln.SCRUM_LEHRBUCH.items()}}}
    r = regeln.ScrumRollen(proj, 'DE')
    assert r.an and r.explizit and r.rechte == regeln.SCRUM_LEHRBUCH
    assert r.darf('schaetzen') and not r.darf('ordnen') and not r.darf('abnehmen')
