"""Legt Datenbank und Tabellen an (idempotent). Aufruf: python server\\init_db.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import db  # noqa: E402
from config import CFG  # noqa: E402

db.ensure_database()
with db.tx() as cur:
    tabs = [r[0] for r in cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name").fetchall()]
print('Datenbank', CFG['db_name'], 'auf', CFG['db_host'], 'bereit. Tabellen:', ', '.join(tabs))
