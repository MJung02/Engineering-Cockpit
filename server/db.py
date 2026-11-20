"""Datenbankzugriff (MS SQL Server über pyodbc) und Schema.

Datenmodell Release 1: ein Objektspeicher. Jedes fachliche Objekt (Aufgabe, Projekt, Mitgliederliste,
Kommentar-Sammlung, ...) liegt als JSON in `objekte`, eindeutig über (typ, id). Jede Änderung bekommt
eine fortlaufende Versionsnummer aus einer Sequenz; Clients holen mit „seit Version N“ nur Neues.
Jede Änderung wird zusätzlich in `verlauf` protokolliert (wer, wann, vorher/nachher-Version).
"""
import contextlib
import threading

import pyodbc

from config import CFG, conn_str

_local = threading.local()

SCHEMA = [
    """IF OBJECT_ID('benutzer') IS NULL CREATE TABLE benutzer (
        id NVARCHAR(40) NOT NULL PRIMARY KEY,
        email NVARCHAR(200) NOT NULL UNIQUE,
        name NVARCHAR(120) NOT NULL,
        kuerzel NVARCHAR(40) NOT NULL,
        pw_hash NVARCHAR(300) NOT NULL,
        rolle NVARCHAR(20) NOT NULL DEFAULT 'nutzer',
        aktiv BIT NOT NULL DEFAULT 1,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        letzter_login DATETIME2 NULL)""",
    """IF OBJECT_ID('sitzungen') IS NULL CREATE TABLE sitzungen (
        token_hash CHAR(64) NOT NULL PRIMARY KEY,
        benutzer_id NVARCHAR(40) NOT NULL,
        ablauf DATETIME2 NOT NULL,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())""",
    """IF OBJECT_ID('einladungen') IS NULL CREATE TABLE einladungen (
        code NVARCHAR(64) NOT NULL PRIMARY KEY,
        erstellt_von NVARCHAR(40) NOT NULL,
        rolle NVARCHAR(20) NOT NULL DEFAULT 'nutzer',
        projekt NVARCHAR(80) NULL,
        projekt_rolle NVARCHAR(30) NULL,
        domain NVARCHAR(120) NULL,
        max_nutzung INT NOT NULL DEFAULT 1,
        genutzt INT NOT NULL DEFAULT 0,
        ablauf DATETIME2 NOT NULL,
        widerrufen BIT NOT NULL DEFAULT 0,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())""",
    """IF OBJECT_ID('seq_version') IS NULL CREATE SEQUENCE seq_version AS BIGINT START WITH 1 INCREMENT BY 1""",
    """IF OBJECT_ID('objekte') IS NULL CREATE TABLE objekte (
        typ NVARCHAR(40) NOT NULL,
        id NVARCHAR(200) NOT NULL,
        projekt NVARCHAR(200) NULL,
        besitzer NVARCHAR(40) NULL,
        privat BIT NOT NULL DEFAULT 0,
        daten NVARCHAR(MAX) NULL,
        geloescht BIT NOT NULL DEFAULT 0,
        version BIGINT NOT NULL,
        geaendert DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        geaendert_von NVARCHAR(40) NULL,
        CONSTRAINT pk_objekte PRIMARY KEY (typ, id))""",
    """IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'ix_objekte_version') CREATE INDEX ix_objekte_version ON objekte(version)""",
    # Release 1.1: Nachrichten an einzelne Personen (Posteingang) – sichtbar nur für Empfänger und Ersteller
    """IF COL_LENGTH('objekte', 'empfaenger') IS NULL ALTER TABLE objekte ADD empfaenger NVARCHAR(40) NULL""",
    """IF COL_LENGTH('objekte', 'ersteller') IS NULL ALTER TABLE objekte ADD ersteller NVARCHAR(40) NULL""",
    """IF OBJECT_ID('firma') IS NULL CREATE TABLE firma (
        id NVARCHAR(40) NOT NULL PRIMARY KEY,
        name NVARCHAR(120) NOT NULL,
        aktiv BIT NOT NULL DEFAULT 1,
        einstellungen NVARCHAR(MAX) NULL,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())""",
    """IF COL_LENGTH('benutzer', 'firma_id') IS NULL ALTER TABLE benutzer ADD firma_id NVARCHAR(40) NULL""",
    """IF COL_LENGTH('benutzer', 'firma_rolle') IS NULL ALTER TABLE benutzer ADD firma_rolle NVARCHAR(20) NULL""",
    """IF COL_LENGTH('einladungen', 'firma_id') IS NULL ALTER TABLE einladungen ADD firma_id NVARCHAR(40) NULL""",
    """IF OBJECT_ID('verlauf') IS NULL CREATE TABLE verlauf (
        nr BIGINT IDENTITY(1,1) PRIMARY KEY,
        typ NVARCHAR(40) NOT NULL,
        id NVARCHAR(200) NOT NULL,
        version BIGINT NOT NULL,
        aktion NVARCHAR(10) NOT NULL,
        benutzer_id NVARCHAR(40) NULL,
        zeit DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        daten NVARCHAR(MAX) NULL)""",
    """IF OBJECT_ID('dateien') IS NULL CREATE TABLE dateien (
        id NVARCHAR(40) NOT NULL PRIMARY KEY,
        name NVARCHAR(260) NOT NULL,
        mime NVARCHAR(120) NULL,
        groesse BIGINT NOT NULL,
        sha256 CHAR(64) NOT NULL,
        projekt NVARCHAR(200) NULL,
        hochgeladen_von NVARCHAR(40) NOT NULL,
        zeit DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())""",
    """IF OBJECT_ID('pw_reset') IS NULL CREATE TABLE pw_reset (
        id NVARCHAR(40) NOT NULL PRIMARY KEY,
        benutzer_id NVARCHAR(40) NOT NULL,
        art NVARCHAR(10) NOT NULL,
        token_hash CHAR(64) NULL,
        ablauf DATETIME2 NULL,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        erstellt_von NVARCHAR(40) NULL,
        erledigt DATETIME2 NULL)""",
    """IF OBJECT_ID('benutzer_sso') IS NULL CREATE TABLE benutzer_sso (
        anbieter NVARCHAR(20) NOT NULL,
        sub NVARCHAR(200) NOT NULL,
        benutzer_id NVARCHAR(40) NOT NULL,
        email NVARCHAR(200) NULL,
        erstellt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        zuletzt DATETIME2 NULL,
        CONSTRAINT pk_benutzer_sso PRIMARY KEY (anbieter, sub))""",
    """IF OBJECT_ID('projekt_mitglied') IS NULL CREATE TABLE projekt_mitglied (
        projekt NVARCHAR(80) NOT NULL,
        benutzer_id NVARCHAR(40) NOT NULL,
        rolle NVARCHAR(30) NULL,
        version BIGINT NOT NULL,
        CONSTRAINT pk_projekt_mitglied PRIMARY KEY (projekt, benutzer_id))""",
    """IF OBJECT_ID('einstellungen') IS NULL CREATE TABLE einstellungen (
        schluessel NVARCHAR(80) NOT NULL PRIMARY KEY,
        wert NVARCHAR(MAX) NULL)""",
]


def ensure_database():
    """Legt die Datenbank an, falls sie fehlt (braucht dbcreator-Recht beim ersten Start)."""
    c = pyodbc.connect(conn_str('master'), autocommit=True)
    try:
        cur = c.cursor()
        if not cur.execute('SELECT 1 FROM sys.databases WHERE name = ?', CFG['db_name']).fetchone():
            cur.execute('CREATE DATABASE [' + CFG['db_name'].replace(']', '') + ']')
    finally:
        c.close()
    with tx() as cur:
        for stmt in SCHEMA:
            cur.execute(stmt)


def _conn():
    c = getattr(_local, 'c', None)
    if c is None:
        c = pyodbc.connect(conn_str(), autocommit=False)
        _local.c = c
    return c


@contextlib.contextmanager
def tx():
    """Transaktion; bei Verbindungsfehler einmal neu verbinden."""
    try:
        c = _conn()
        cur = c.cursor()
    except pyodbc.Error:
        _local.c = None
        c = _conn()
        cur = c.cursor()
    try:
        yield cur
        c.commit()
    except Exception:
        try:
            c.rollback()
        except pyodbc.Error:
            _local.c = None
        raise


def rows(cur):
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def get_setting(key, default=None):
    with tx() as cur:
        r = cur.execute('SELECT wert FROM einstellungen WHERE schluessel = ?', key).fetchone()
    return r[0] if r else default


def set_setting(key, value):
    with tx() as cur:
        cur.execute('UPDATE einstellungen SET wert = ? WHERE schluessel = ?', value, key)
        if cur.rowcount == 0:
            cur.execute('INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?)', key, value)
