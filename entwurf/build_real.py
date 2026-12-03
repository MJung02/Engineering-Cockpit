"""Baut aus dem Entwurf (Main.dc.html) die echte App für den Cockpit-Server.
Aufruf:  python entwurf\\build_real.py          -> schreibt web\\ (index.html, app.js, dc-runtime.js, sync.js, boot.js)

Unterschiede zum Entwurf:
- startet mit Anmeldung/Registrierung gegen den Server statt mit Beispieldaten
- „heute“ ist das echte Datum statt 13.11.2026
- Personen kommen aus den registrierten Benutzern
- alle Änderungen werden über sync.js gespeichert und mit Kollegen abgeglichen
"""
import datetime
import io
import json
import os
import re
import shutil

E = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(E)
OUT = os.path.join(ROOT, 'web')
SRC = os.path.join(E, 'Main.dc.html')

import sys  # noqa: E402
# Quelle sind die Module unter entwurf/src/ – Main.dc.html muss dazu passen (sonst wurde die Ergebnisdatei direkt bearbeitet)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zusammenbauen  # noqa: E402
if zusammenbauen.zusammensetzen()[0] != io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Main.dc.html'), encoding='utf-8', newline='').read():
    sys.exit('Main.dc.html passt nicht zu entwurf/src/. Änderungen in entwurf/src/ machen und „python entwurf/zusammenbauen.py“ ausführen.')
s = io.open(SRC, encoding='utf-8').read()
a = s.index('<x-dc>') + len('<x-dc>')
b = s.index('</x-dc>')
tpl = s[a:b]
h0 = tpl.index('<helmet>')
h1 = tpl.index('</helmet>') + len('</helmet>')
helmet = tpl[h0 + len('<helmet>'):h1 - len('</helmet>')]
tpl = tpl[:h0] + tpl[h1:]
m = re.search(r"<script type=\"text/x-dc\" data-dc-script data-props='([^']*)'>", s)
props = {k: v.get('default') for k, v in json.loads(m.group(1)).items() if not k.startswith('$')}
code = s[m.end():s.index('</script>', m.end())]


def sub(txt, old, new, count=1, label=''):
    n = txt.count(old)
    assert n == count, ('Stelle nicht gefunden' if n == 0 else 'mehrdeutig', label or old[:70], n)
    return txt.replace(old, new)


REAL = "(typeof EC_REAL !== 'undefined' && EC_REAL)"

# --- Dashboard und Mein Tag ohne Beispielwerte (vor dem Datumsersetzen, damit die Stellen noch passen) ---
code = sub(code, "const myLoadRaw = [95, 112, 85, 70, 60, 40];", "const myLoadRaw = " + REAL + " ? ecMyLoad(this) : [95, 112, 85, 70, 60, 40];")
code = sub(code, "const days = [['Fr 13.11.', '2026-11-13'], ['Mo 16.11.', '2026-11-16'], ['Di 17.11.', '2026-11-17'], ['Mi 18.11.', '2026-11-18'], ['Do 19.11.', '2026-11-19']];", "const days = " + REAL + " ? ecDays() : [['Fr 13.11.', '2026-11-13'], ['Mo 16.11.', '2026-11-16'], ['Di 17.11.', '2026-11-17'], ['Mi 18.11.', '2026-11-18'], ['Do 19.11.', '2026-11-19']];")
code = sub(code, "const MEET = {", "const MEET = " + REAL + " ? (typeof ecMeetMap === 'function' ? ecMeetMap() : {}) : {")
code = sub(code, "const OUTLOOK = {", "const OUTLOOK = " + REAL + " ? (typeof ecOutlookMap === 'function' ? ecOutlookMap() : {}) : {")
code = sub(code, "const MTG = [", "const MTG = " + REAL + " ? [] : [")
code = sub(code, "    const DRAFTS = [", "    const DRAFTS = " + REAL + " ? (typeof ecMailDrafts === 'function' ? ecMailDrafts(this) : []) : [")  # echte Mails aus Outlook (Desktop-App)
code = sub(code, "    const CH = { mail: ['In Outlook als Entwurf', 'Direkt senden'],", "    const CH = { mail: " + REAL + " ? ['In Outlook öffnen', null] : ['In Outlook als Entwurf', 'Direkt senden'],")
code = sub(code, "        if (d.ch === 'mail') return done('outlook', '„' + d.subject + '“ würde jetzt in Outlook › Entwürfe liegen", "        if (d.ch === 'mail' && d.olId && window.ecDesktop) return ecMailOpen(this, d, textNow(), done);\n        if (d.ch === 'mail') return done('outlook', '„' + d.subject + '“ würde jetzt in Outlook › Entwürfe liegen")
code = sub(code, "      note: 'Die KI auf dem Cockpit-Server liest neue Mails zu deinen Projekten (über Microsoft Graph)", "      note: (" + REAL + " && typeof ecMailNote === 'function') ? ecMailNote() : 'Die KI auf dem Cockpit-Server liest neue Mails zu deinen Projekten (über Microsoft Graph)")
code = sub(code, "{ label: 'Offene Anträge', value: 1, sub: 'Bewertung im Posteingang', color: accentText, ring: t.border, pressed: 'false', go: () => this.openInbox('i3') }", "(" + REAL + " ? (() => { const A = Object.values(s.antraege || {}).filter(a => a && ['eingereicht', 'bewertung', 'rueckfrage'].includes(a.status)); return { label: 'Offene Anträge', value: A.length, sub: A.length ? A.filter(a => a.an === 'Du').length + ' warten auf deine Entscheidung' : 'keine offenen Anträge', color: accentText, ring: t.border, pressed: 'false', go: () => this.setState({ screen: 'eingang' }) }; })() : { label: 'Offene Anträge', value: 1, sub: 'Bewertung im Posteingang', color: accentText, ring: t.border, pressed: 'false', go: () => this.openInbox('i3') })")
code = sub(code, "const KWS = [", "const KWS = " + REAL + " ? ecKws() : [")
code = sub(code, "Object.values(NODE).filter(n => n.type !== 'phase' && n.end === iso)", "Object.values(NODE).filter(n => n.type !== 'phase' && n.end === iso && (!" + REAL + " || !['sm42', 'rl2', 'pd', 'ih'].includes(this.pkOfNode(n.id))))")

code = sub(code, "mtCur = MTG.find(m => m.id === s.mtSel) || MTG[1]", "mtCur = MTG.find(m => m.id === s.mtSel) || MTG[1] || MTG[0] || EC_LEER_MTG")
code = sub(code, "const NTF = [", "const NTF = " + REAL + " ? ecNtf(this) : [")

# --- Personen der Vorlage durch echte ersetzen ---
code = sub(code, "deputies: ['S. Keller', 'M. Yilmaz', 'J. Novak'].map(", "deputies: (" + REAL + " ? (window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel) : ['S. Keller', 'M. Yilmaz', 'J. Novak']).map(")
code = sub(code, "(k === 'Projektmanagement' ? '✓ bestätigt' : 'von S. Keller bestätigt')", "(k === 'Projektmanagement' || " + REAL + " ? '✓ bestätigt' : 'von S. Keller bestätigt')")
# Freigabe oberhalb der Grenzen: „H. Lorenz“ der Vorlage = eingestellte Freigabe-Person (Verwaltung)
CHEF = "(window.EC_CHEF || 'Geschäftsleitung')"
def _chef(c):
    def r(mo):
        lit = mo.group(0)
        if 'H. Lorenz' not in lit:
            return lit
        if c[mo.end():mo.end() + 3].lstrip().startswith(':') and not c[mo.end():mo.end() + 3].lstrip().startswith('::'):
            # Objektschlüssel ('H. Lorenz': …) – oder Bedingung im ?:-Ausdruck; Schlüssel unverändert lassen
            if re.match(r"\s*:\s*['\"#\[{0-9a-zA-Z]", c[mo.end():mo.end() + 6]) and c[max(0, mo.start() - 2):mo.start()].strip() in ('{', ',', ''):
                return lit
        if lit == "'H. Lorenz'":
            return CHEF
        return "'" + lit[1:-1].replace('H. Lorenz', "' + " + CHEF + " + '") + "'"
    return re.sub(r"'(?:[^'\\\n]|\\.)*'", r, c)
code = _chef(code)
tpl = tpl.replace('H. Lorenz', '{{ecChef}}')

# --- Teamplanung ab der aktuellen Woche ---
code = sub(code, "new Date(Date.UTC(2026, 10, 16 + w * 7 + di))", "(" + REAL + " ? (m0 => new Date(Date.UTC(m0.getFullYear(), m0.getMonth(), m0.getDate() + w * 7 + di)))(ecMonday(TODAY)) : new Date(Date.UTC(2026, 10, 16 + w * 7 + di)))")
code = sub(code, "const tp_kwOf = w => (w <= 6 ? 47 + w : w - 6);", "const tp_kwOf = w => (" + REAL + " ? (m0 => { const d = new Date(m0); d.setDate(d.getDate() + 7 * w); return ecKw(d); })(ecMonday(TODAY)) : (w <= 6 ? 47 + w : w - 6));")

# --- Teamplanung: nur echte Abwesenheiten (Profil), 0 % Auslastung heißt frei ---
code = sub(code, "if (d.w + 1 < loads.length && loads[d.w + 1] === 0) return 'Urlaub';", "if (!" + REAL + " && d.w + 1 < loads.length && loads[d.w + 1] === 0) return 'Urlaub';")
code = sub(code, "const tp_ABS = {", "const tp_ABS = " + REAL + " ? {} : {")
code = sub(code, "const heatCell = v => v === 0 ? { label: 'Urlaub'", "const heatCell = v => v === 0 && !" + REAL + " ? { label: 'Urlaub'")

# --- Datum: echtes Heute statt 13.11.2026 ---
code = sub(code, "const TODAY = D('2026-11-13');",
           "const TODAY_ISO = " + REAL + " ? EC_TODAY : '2026-11-13'; const TODAY = D(TODAY_ISO); const TODAY_DM = fmt(TODAY), TODAY_DE = fmt(TODAY) + TODAY.getFullYear();")
code = code.replace("'2026-11-13'", 'TODAY_ISO').replace("const TODAY_ISO = " + REAL + " ? EC_TODAY : TODAY_ISO;", "const TODAY_ISO = " + REAL + " ? EC_TODAY : '2026-11-13';")


def fix_strings(c):
    """In Zeichenketten: 13.11.2026 und 13.11. durch das echte Datum ersetzen."""
    def rep(mo):
        lit = mo.group(0)
        if '13.11.' not in lit and '2026-11-13' not in lit:
            return lit
        if lit == "'13.11.'":
            return 'TODAY_DM'
        inner = lit[1:-1].replace('13.11.2026', "' + TODAY_DE + '").replace('2026-11-13', "' + TODAY_ISO + '")
        inner = re.sub(r'13\.11\.(?!\d)', "' + TODAY_DM + '", inner)
        return "'" + inner + "'"
    return re.sub(r"'(?:[^'\\\n]|\\.)*'", rep, c)


code = fix_strings(code)
# TODAY_DM/DE erst nach fmt() verfügbar: Definition steht hinter fmt? Sonst Funktion nutzen
assert code.index('const TODAY_ISO') > 0

# --- Personen aus echten Benutzern ---
code = sub(code, "const PPL = ['Du', 'T. Brandt', 'L. Wagner', 'S. Keller', 'M. Yilmaz', 'J. Novak', 'K. Weber', 'R. Fischer', 'E. Lang'];",
           "const PPL = " + REAL + " ? ['Du'].concat((window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel)) : ['Du', 'T. Brandt', 'L. Wagner', 'S. Keller', 'M. Yilmaz', 'J. Novak', 'K. Weber', 'R. Fischer', 'E. Lang'];")
code = sub(code, "Object.keys(AV).filter(n => !['System', 'Kunde'].includes(n) && !have.has(n))",
           "(" + REAL + " ? (window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel) : Object.keys(AV)).filter(n => !['System', 'Kunde'].includes(n) && !have.has(n))")
code = sub(code, ".concat(TM.filter(T => !have.has('Team ' + T.name))", ".concat((" + REAL + " ? [] : TM).filter(T => !have.has('Team ' + T.name))")

code = sub(code, "for (let i = 0; i < 500; i++) { const n = F[i % F.length]", "for (let i = 0; i < (" + REAL + " ? 0 : 500); i++) { const n = F[i % F.length]")
code = sub(code, "NT_PEOPLE = ['M. Yilmaz', 'J. Novak', 'S. Keller', 'L. Wagner', 'K. Weber']", "NT_PEOPLE = " + REAL + " ? [] : ['M. Yilmaz', 'J. Novak', 'S. Keller', 'L. Wagner', 'K. Weber']")
code = sub(code, "const NW0 = { tpl: 'leer', name: '', start: '2026-11-23',", "const NW0 = { tpl: 'leer', name: '', start: " + REAL + " ? TODAY_ISO : '2026-11-23',")
# robuste Datumsfunktion (fehlende Termine aus alten Daten dürfen nichts abstürzen lassen)
code = sub(code, "function D(s) { const p = s.split('-').map(Number);", "function D(s) { const p = String(s || (typeof EC_TODAY !== 'undefined' ? EC_TODAY : '2026-11-13')).slice(0, 10).split('-').map(Number);")

code = sub(code, "const kids = n.children || [], ts = (n.tasks || []).map(id => TASK[id]);", "const kids = n.children || [], ts = (n.tasks || []).map(id => TASK[id]).filter(Boolean);")
code = sub(code, "isDone(task) { if (task.story)", "isDone(task) { if (!task) return false; if (task.story)")

# --- leere Listen abfangen (echte App startet ohne Inhalte) ---
code = sub(code, "const sel = INB[s.inSel] || INBOX[0];", "const sel = INB[s.inSel] || INBOX[0] || EC_LEER_MAIL;")

code = sub(code, "  taskStatus(task) {", "  taskStatus(task) { if (!task) return 'plan';")
code = sub(code, "for (const k in PMEMBERS) { if (k === skipPk) continue;", "for (const k in PMEMBERS) { if (k === skipPk || (" + REAL + " && ['sm42', 'rl2', 'pd', 'ih'].includes(k))) continue;")
for sig, ret in [("  ownerOf(x) {", "''"), ("  bucketOf(task) {", "'Backlog'"), ("  pkOf(x) {", "'arbeit'"), ("  planOf(x) {", "null")]:
    code = sub(code, sig, sig + " if (!" + sig.split('(')[1].split(')')[0] + ") return " + ret + ";")
# --- eigene Projekte nutzen die Standard-Projektseite (wie SM42 und Co.) ---
def after_stmt(txt, marker, insert):
    """fügt `insert` hinter der Anweisung ein, die mit `marker` (… = { … };) beginnt"""
    assert txt.count(marker) == 1, ('Marke', marker, txt.count(marker))
    i = txt.index(marker)
    p = txt.index('{', i)
    depth, q = 0, None
    while True:
        ch = txt[p]
        if q:
            if ch == '\\':
                p += 1
            elif ch == q:
                q = None
        elif ch in '\'"`':
            q = ch
        elif ch in '{[(':
            depth += 1
        elif ch in '}])':
            depth -= 1
            if depth == 0:
                break
        p += 1
    e = txt.index(';', p) + 1
    return txt[:e] + ' ' + insert + txt[e:]


code = sub(code, "  renderVals() {", "  renderVals() { if (" + REAL + ") (this.state.uprojs || []).forEach(ecRegProject);")
code = sub(code, "const OVK = ['sm42', 'rl2', 'pd', 'ih'].includes(s.proj) ? s.proj : 'sm42';", "const OVK = ecIsProj(s.proj) ? s.proj : 'sm42';")
code = sub(code, "(['sm42', 'rl2', 'pd', 'ih'].includes(s.proj) ? s.proj : 'sm42')", "(ecIsProj(s.proj) ? s.proj : 'sm42')")
code = sub(code, "const mvPk = PKS.includes(s.proj) ? s.proj : 'sm42';", "const mvPk = ecIsProj(s.proj) ? s.proj : 'sm42';")
UP_FILL = "(this.state.uprojs || []).forEach(u => { if (!{M}[u.key]) {M}[u.key] = {V}; });"
code = after_stmt(code, "const MODEL = {", UP_FILL.replace('{M}', 'MODEL').replace('{V}', "u.model || 'Liste und Board'"))
code = after_stmt(code, "const MODELTXT = {", UP_FILL.replace('{M}', 'MODELTXT').replace('{V}', "'Eigenes Projekt, Vorgehen ' + (u.model || 'Liste und Board') + '. Phasen, Meilensteine und Aufgaben im Gantt, Board und in der Liste.'"))
code = after_stmt(code, "const PJ = {", "(this.state.uprojs || []).forEach(u => { const ps = Object.assign({ stufe: u.stufe || 2 }, (this.state.psetBy || {})[u.key] || {}), tr = PTREE_OF[u.key] || [], d0 = tr.length ? tr.reduce((a, n) => (n.start < a ? n.start : a), tr[0].start) : u.start, d1 = tr.length ? tr.reduce((a, n) => (n.end > a ? n.end : a), tr[0].end) : (u.end || u.start); PJ[u.key] = { code: u.code, color: ps.color || u.color, name: u.name, meta: (u.model || '') + ' · Stufe ' + ps.stufe + ' · Projektleitung: ' + ((PL_OF[u.key] || 'Du') === 'Du' ? 'du' : PL_OF[u.key]) + (d0 ? ' · ' + fmt(D(d0)) + D(d0).getFullYear() + ' – ' + fmt(D(d1)) + D(d1).getFullYear() : ''), chips: ps.pstatus ? [{ label: (ps.pstatus.s === 'abgebrochen' ? '✕ Abgebrochen: ' : '⏸ Pausiert: ') + ps.pstatus.grund, bg: ps.pstatus.s === 'abgebrochen' ? '#C50F1F' : '#5C5C5C', fg: '#FFFFFF', bd: 'transparent' }] : [] }; });")
code = sub(code, "    const [PTREE, PNAME, PCOLOR, PR0, PR1] = PINFO[mvPk];", "    (this.state.uprojs || []).forEach(u => { const tr = PTREE_OF[u.key] || [], d0 = tr.length ? tr.reduce((a, n) => (n.start < a ? n.start : a), tr[0].start) : (u.start || TODAY_ISO), d1 = tr.length ? tr.reduce((a, n) => (n.end > a ? n.end : a), tr[0].end) : (u.end || this.isoAdd(d0, 90)); PINFO[u.key] = [tr, u.name, u.color, D(d0), D(d1 > d0 ? d1 : this.isoAdd(d0, 30))]; });\n    const [PTREE, PNAME, PCOLOR, PR0, PR1] = PINFO[mvPk];")
code = sub(code, "open: () => this.setState({ screen: 'pn', upSel: u.key, upTab: 'uebersicht', panel: null })", "open: () => (" + REAL + " ? this.openProject(u.key) : this.setState({ screen: 'pn', upSel: u.key, upTab: 'uebersicht', panel: null }))", count=2)
code = sub(code, "screen: 'pn', upSel: key, upTab: TP.tasks.length || !nodes.length ? 'aufgaben' : 'planung',", "screen: " + REAL + " ? 'projekt' : 'pn', proj: key, ptab: 'uebersicht', upSel: key, upTab: TP.tasks.length || !nodes.length ? 'aufgaben' : 'planung',")

code = after_stmt(code, "const MV_BY = {", "(this.state.uprojs || []).forEach(u => { if (!MV_BY[u.key]) { MV_BY[u.key] = /Kanban|Scrum/.test(u.model || '') ? ['board', 'liste', 'kalender', 'personen'] : (/Liste/.test(u.model || '') && typeof ecLstViews === 'function' ? ecLstViews(u) : ['liste', 'board', 'kalender', 'personen']); MV_BY[u.key + 'p'] = (/V-Modell/.test(u.model || '') ? ['vmodel'] : []).concat(['gantt', 'psp', 'ms', 'trace']); } });")
code = sub(code, "invBy = ER ? (ER.name || 'Du') : 'Manuel Jung'", "invBy = ER ? (ER.name || 'Du') : (" + REAL + " && window.ecMe ? window.ecMe.name : 'Manuel Jung')")
code = sub(code, "openAdmin: () => this.setState({ screen: 'admin', panel: null, adMsg: '' })", "openAdmin: () => (" + REAL + " ? this.setState({ screen: 'ecadmin', panel: null }) : this.setState({ screen: 'admin', panel: null, adMsg: '' }))", count=2)
# Verwaltung direkt im Cockpit (eingebettet), Farbschema wie die App
code = sub(code, "const is = { papierkorb: s.screen === 'papierkorb',", "const is = { ecadmin: s.screen === 'ecadmin', ecAdmSrc: 'admin.html?eingebettet=1&thema=' + ((typeof dark !== 'undefined' && dark) ? 'dunkel' : 'hell'), papierkorb: s.screen === 'papierkorb',")
tpl = sub(tpl, '        <!-- ═════ Papierkorb ═════ -->', '''        <!-- ═════ Verwaltung (eingebettet) ═════ -->
        <sc-if value="{{is.ecadmin}}" hint-placeholder-val="{{false}}">
          <iframe title="Verwaltung" src="{{is.ecAdmSrc}}" style="display: block; width: 100%; height: calc(100vh - 120px); min-height: 520px; border: 1px solid {{t.border}}; border-radius: 12px; background: {{t.surface}}"></iframe>
        </sc-if>

        <!-- ═════ Papierkorb ═════ -->''')
code = sub(code, "const prf = {", "const prf = { logout: () => (window.ecLogout ? window.ecLogout() : null),")
tpl = sub(tpl, '<button onClick="{{prf.openAdmin}}" style="height: 36px; padding: 0 12px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-weight: 600; cursor: pointer">Verwaltung öffnen ›</button>',
          '<button onClick="{{prf.openAdmin}}" style="height: 36px; padding: 0 12px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-weight: 600; cursor: pointer">Verwaltung öffnen ›</button><button onClick="{{prf.logout}}" style="height: 36px; padding: 0 12px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-weight: 600; cursor: pointer">⏻ Abmelden</button>')
# --- Firmenmodus: Projektanträge nur mit Firma (Verwaltung › Firma) ---
FIRMA = "(" + REAL + " ? !!window.EC_FIRMA : true)"
code = sub(code, "projects: projectsAll,", "ecChef: " + CHEF + ", ecFirma: " + FIRMA + ", projects: projectsAll,")
code = sub(code, "myAntraege.push({ name: 'Energiemonitoring", "if (!" + REAL + ") myAntraege.push({ name: 'Energiemonitoring")
code = sub(code, "myAntraege.push({ name: 'Ersatzteillager digital'", "if (!" + REAL + ") myAntraege.push({ name: 'Ersatzteillager digital'")
tpl = sub(tpl, '<button onClick="{{openAntrag}}" title="Mit Freigabe durch das Portfolio-Board, für Vorhaben mit Budget"', '<sc-if value="{{ecFirma}}" hint-placeholder-val="{{true}}"><button onClick="{{openAntrag}}" title="Mit Freigabe durch das Portfolio-Board, für Vorhaben mit Budget"')
tpl = sub(tpl, '>Projekt einreichen</button>', '>Projekt einreichen</button></sc-if>')
_h = tpl.index('<h2 style="margin: 0; font-size: 16px; flex: 1">Meine Anträge</h2>')
_a = tpl.rindex('<section', 0, _h)
_b = tpl.index('</section>', _h) + len('</section>')
tpl = tpl[:_a] + '<sc-if value="{{ecFirma}}" hint-placeholder-val="{{true}}">' + tpl[_a:_b] + '</sc-if>' + tpl[_b:]

# --- echter Posteingang ---
code = sub(code, "  renderVals() { if (" + REAL + ") (this.state.uprojs || []).forEach(ecRegProject);", "  renderVals() { if (" + REAL + ") { EC_UKEYS = new Set((this.state.uprojs || []).map(u => u.key)); (this.state.uprojs || []).forEach(ecRegProject); ecFillInbox(this.state); }")
code = sub(code, "    if (sel.id === 'i7') actions = [['Schulung planen', 'Aufgabe „Safety-Auffrischung buchen“ angelegt', primaryBtn]];", "    if (sel.id === 'i7') actions = [['Schulung planen', 'Aufgabe „Safety-Auffrischung buchen“ angelegt', primaryBtn]];\n    if (sel.ec) actions = (sel.acts || []).map(([l, tx, k]) => [l, tx, k === 'p' ? primaryBtn : secondaryBtn]);")
code = sub(code, "        if (label === 'Genehmigen und Projekt anlegen') return this.setState({ ztOpen: true });", "        if (sel.ec && sel.act && sel.act(this, label)) return;\n        if (sel.ec && /öffnen$/.test(label)) return sel.go(this);\n        if (label === 'Genehmigen und Projekt anlegen') return this.setState({ ztOpen: true });")
code = sub(code, "  isUnread(m) { return !this.state.read[m.id] && ['i1', 'i8', 'i2', 'i3', 'i4'].includes(m.id); }", "  isUnread(m) { return !this.state.read[m.id] && (m.ec || ['i1', 'i8', 'i2', 'i3', 'i4'].includes(m.id)); }")
# --- alte Organisations-Verwaltung der Vorlage: in der echten App Hinweis auf die echte Verwaltung ---
def _wrap_sc(t, start_marker, before, after):
    i = t.index(start_marker); j = t.index('>', i) + 1; depth = 1; p = j
    while depth:
        a = t.find('<sc-if', p); b = t.find('</sc-if>', p)
        if a != -1 and a < b:
            depth += 1; p = a + 6
        else:
            depth -= 1; p = b + 8
    end = p - 8
    return t[:j] + before + t[j:end] + after + t[end:]
tpl = _wrap_sc(tpl, '<sc-if value="{{is.admin}}"', '<sc-if value="{{ecReal}}" hint-placeholder-val="{{true}}"><iframe title="Verwaltung" src="{{is.ecAdmSrc}}" style="display: block; width: 100%; height: calc(100vh - 120px); min-height: 520px; border: 1px solid {{t.border}}; border-radius: 12px; background: {{t.surface}}"></iframe></sc-if><sc-if value="{{ecDemo}}" hint-placeholder-val="{{false}}">', '</sc-if>')
code = sub(code, "projects: projectsAll,", "ecReal: " + REAL + ", ecDemo: !" + REAL + ", projects: projectsAll,")

# --- keine Simulation „Erster Start“ in der echten App; echte Initialen ---
code = sub(code, "startDemo: () => this.setState(this.erStartPatch(null)),", "startDemo: () => (" + REAL + " ? null : this.setState(this.erStartPatch(null))),")
code = sub(code, "() => this.setState(this.erStartPatch(null))],", "() => (" + REAL + " ? null : this.setState(this.erStartPatch(null)))],")
code = sub(code, "if (!this._invChk && typeof location !== 'undefined') {", "if (!this._invChk && typeof location !== 'undefined' && !" + REAL + ") {")
code = sub(code, "ini: 'DU',", "ini: (" + REAL + " && window.ecMe ? (window.ecMe.name || '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() : 'DU'),")
tpl = sub(tpl, 'font-weight: 700; font-size: 13px; cursor: pointer">DU', 'font-weight: 700; font-size: 13px; cursor: pointer">{{prf.ini}}')
tpl = tpl.replace('Entwurf 3.0', 'Version 1.0')
_s = tpl.find('Als neuer Nutzer starten')
if _s > 0:
    _a = tpl.rfind('<sc-if', 0, _s); _b = tpl.find('</sc-if>', _s) + len('</sc-if>')
    tpl = tpl[:_a] + tpl[_b:]

# --- Startseite: echtes Datum, echte Fälligkeiten, Tutorial im normalen Modus, keine Entwurfs-Neuigkeiten ---
for _d, _loc in (("'Freitag, 13. November 2026'", 'de-DE'), ("'Friday, 13 November 2026'", 'en-GB'), ("'Viernes, 13 de noviembre de 2026'", 'es-ES'), ("'Piątek, 13 listopada 2026'", 'pl-PL'), ("'13 Kasım 2026, Cuma'", 'tr-TR')):
    code = sub(code, "date: " + _d, "date: (" + REAL + " ? TODAY.toLocaleDateString('" + _loc + "', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : " + _d + ")")
code = sub(code, "bar: !s.wnHide && !wnSeen", "bar: !" + REAL + " && !s.wnHide && !wnSeen")
code = sub(code, "projects: projectsAll,", "ecTut: " + REAL + " ? ecTutorial(this) : { show: false, steps: [] }, ecDueTxt: " + REAL + " ? ecDueText(this) : '2 Dinge sind überfällig, 2 heute fällig · Kacheln lassen sich per Ziehen umordnen', projects: projectsAll,")
tpl = sub(tpl, '{{tr.date}} · 2 Dinge sind überfällig, 2 heute fällig · Kacheln lassen sich per Ziehen umordnen</div>', '{{tr.date}} · {{ecDueTxt}}</div>')
TUT = """
            <sc-if value="{{ecTut.show}}" hint-placeholder-val="{{false}}">
              <section aria-label="Erste Schritte" style="padding: 16px 18px; border-radius: 12px; background: {{t.surface}}; border: 2px solid {{accent}}; display: flex; flex-direction: column; gap: 10px">
                <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px"><h2 style="margin: 0; font-size: 17px; flex: 1">👋 {{ecTut.title}}</h2><span style="font-size: 12px; color: {{t.muted}}">{{ecTut.sub}}</span><button onClick="{{ecTut.hide}}" style="height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; cursor: pointer">Ausblenden</button></div>
                <div style="height: 6px; border-radius: 3px; background: {{t.track}}"><div style="height: 6px; border-radius: 3px; width: {{ecTut.w}}; background: #107C10"></div></div>
                <sc-for list="{{ecTut.steps}}" as="tus" hint-placeholder-count="5"><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 6px 0; border-top: 1px solid {{t.border}}"><span style="width: 26px; height: 26px; flex-shrink: 0; border-radius: 50%; border: 2px solid {{t.strong}}; background: {{tus.bg}}; color: {{tus.fg}}; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center">{{tus.mark}}</span><span style="flex: 1 1 260px; min-width: 0"><b style="display: block; font-size: 14px; text-decoration: {{tus.strike}}">{{tus.label}}</b><span style="display: block; font-size: 12px; color: {{t.muted}}">{{tus.text}}</span></span><sc-if value="{{tus.todo}}" hint-placeholder-val="{{true}}"><button onClick="{{tus.go}}" style="height: 32px; padding: 0 12px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Los →</button></sc-if></div></sc-for>
              </section>
            </sc-if>
"""
tpl = sub(tpl, '\n            <sc-if value="{{wn.bar}}"', TUT + '            <sc-if value="{{wn.bar}}"')

# --- „KW 46“ der Vorlage = aktuelle Kalenderwoche ---
KWNOW = "(" + REAL + " ? 'KW ' + ecKw(TODAY) : 'KW 46')"
def _kw(c):
    def r(mo):
        lit = mo.group(0)
        if 'KW 46' not in lit:
            return lit
        if lit == "'KW 46'":
            return KWNOW
        return "'" + lit[1:-1].replace('KW 46', "' + " + KWNOW + " + '") + "'"
    return re.sub(r"'(?:[^'\\\n]|\\.)*'", r, c)
code = code.replace("const KWS = " + REAL + " ? ecKws() : ['KW 46',", "const KWS = " + REAL + " ? ecKws() : ['__KW46__',")
code = _kw(code)
code = code.replace("['__KW46__',", "['KW 46',")

# --- Berichte: Portfolio, Kapazität, Statusbericht aus echten Projekten ---
code = sub(code, "  renderVals() { if (" + REAL + ") { EC_UKEYS = new Set((this.state.uprojs || []).map(u => u.key)); (this.state.uprojs || []).forEach(ecRegProject); ecFillInbox(this.state); }", "  renderVals() { if (" + REAL + ") { EC_UKEYS = new Set((this.state.uprojs || []).map(u => u.key)); (this.state.uprojs || []).forEach(ecRegProject); ecFillInbox(this.state); this.applyTeams(); ecPortSync(this); }")
code = sub(code, "s.porder.map(k => PORTK[k])", "(" + REAL + " ? ecPorder(this) : s.porder).map(k => PORTK[k]).filter(Boolean)", count=2)
code = sub(code, "const o = s.porder.slice()", "const o = (" + REAL + " ? ecPorder(this) : s.porder).slice()")
code = after_stmt(code, "const progOf = {", "if (" + REAL + ") PORT.forEach(x => { progOf[x.key] = x.progress; });")

# --- Roadmap: Zeitraum aus den echten Projekten ---
code = code.replace("ecFillInbox(this.state); this.applyTeams(); ecPortSync(this); }", "ecFillInbox(this.state); this.applyTeams(); ecPortSync(this); ecRoadRange(); }", 1)
code = sub(code, "const rMonths = RMON.map((label, i) => ({ label, left: pct(dd(R0, new Date(2026, 5 + i, 1)) / RSPAN * 100) }));", "const rMonths = " + REAL + " ? ecRoadMonths() : RMON.map((label, i) => ({ label, left: pct(dd(R0, new Date(2026, 5 + i, 1)) / RSPAN * 100) }));")
code = code.replace("/ RSPAN * 100", "/ dd(R0, R1) * 100")

# --- Posteingang: Eingabefeld für Rückfrage/Ablehnung bei echten Anträgen ---
code = after_stmt(code, "const IBNEED = {", "if (" + REAL + " && sel.ec && sel.needs) Object.assign(IBNEED, sel.needs);")

# --- Wissen: KI-Vorschläge der Vorlage (Beispielpersonen) erst mit echter KI (1.3) ---
code = sub(code, "const KM = [", "const KM = " + REAL + " ? [] : [")

# --- Projektliste ohne Beispielprojekte (SM42, RL2, PD, IH) ---
code = sub(code, "projectsAll0 = projects.map", "projectsAll0 = (" + REAL + " ? [] : projects).map")

# --- Abmelden statt „Zurück zu den Beispieldaten“ ---
code = sub(code, "      exit: () => { const base = (ER && ER.baseU) || [],", "      exit: () => { if (" + REAL + ") return window.ecLogout(); const base = (ER && ER.baseU) || [],")
tpl = sub(tpl, '↩ Zurück zu den Beispieldaten', '⏻ Abmelden')
tpl = sub(tpl, '<button onClick="{{er.exit}}" style="height: 30px;', '<button onClick="{{prf.openAdmin}}" class="ec-admin-only" title="Benutzer, Einladungen, Firma, Sicherung (nur Admins)" style="height: 30px; display: inline-flex; align-items: center; padding: 0 10px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">⚙ Verwaltung</button><button onClick="{{er.exit}}" style="height: 30px;')
tpl = tpl.replace('Abbrechen, zurück zum Entwurf mit Beispieldaten', 'Abbrechen')
# --- KI-Zusammenfassung im Projekt: echtes Modell auf dem Server ---
code = sub(code, "kiDone: !!s.kiSum[OVK], kiNot: !s.kiSum[OVK], kiText, kiRun: () => this.setState({ kiSum: Object.assign({}, s.kiSum, { [OVK]: true }) }),",
           "kiDone: !!s.kiSum[OVK] && s.kiBusy !== OVK, kiNot: !s.kiSum[OVK] && s.kiBusy !== OVK, kiBusy: s.kiBusy === OVK, kiErr: s.kiErr || '', kiHasErr: !!s.kiErr && s.kiBusy !== OVK, kiText: (s.kiSum[OVK] && s.kiSum[OVK].text) || kiText, kiMeta: s.kiSum[OVK] && s.kiSum[OVK].am ? 'Erstellt ' + s.kiSum[OVK].am + (s.kiSum[OVK].dauer ? ' · ' + String(s.kiSum[OVK].dauer).replace('.', ',') + ' s' : '') + '. ' : '', kiRun: () => (" + REAL + " ? ecKiSum(this, OVK, kiText) : this.setState({ kiSum: Object.assign({}, s.kiSum, { [OVK]: true }) })),")
tpl = sub(tpl, '<div style="font-size: 11px; color: {{t.muted}}; margin-top: 6px">Vorschlag der KI auf dem Cockpit-Server. Bitte prüfen, bevor du ihn weitergibst.</div></sc-if>',
          '<div style="display: flex; align-items: center; gap: 8px; margin-top: 6px"><div style="flex: 1; font-size: 11px; color: {{t.muted}}">{{ovx.kiMeta}}Vorschlag der KI auf dem Cockpit-Server. Bitte prüfen, bevor du ihn weitergibst.</div><button onClick="{{ovx.kiRun}}" style="height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid {{t.border}}; background: {{t.surface2}}; color: {{t.text}}; font-size: 12px; cursor: pointer">Neu zusammenfassen</button></div></sc-if>'
          '<sc-if value="{{ovx.kiBusy}}" hint-placeholder-val="{{false}}"><div role="status" style="font-size: 13px; color: {{t.muted}}">Die KI fasst zusammen … das dauert einige Sekunden.</div></sc-if>'
          '<sc-if value="{{ovx.kiHasErr}}" hint-placeholder-val="{{false}}"><div role="alert" style="margin-top: 8px; font-size: 12px; color: #B42318">{{ovx.kiErr}}</div></sc-if>')

code = sub(code, "hidden: { mine: true, budget: true, log: true, themen: true, ki: true }", "hidden: Object.assign({ mine: true, budget: true, log: true, themen: true }, " + REAL + " ? {} : { ki: true })", count=2)  # echte KI: Kachel standardmäßig sichtbar

# --- Besprechungen: Protokoll aus Mitschrift mit der KI auf dem Server (Regeln als Grundlage) ---
code = sub(code, "ki: () => { if (!notesOf(mtCur).trim()) return this.setState({ mtMsg: 'Erst etwas mitschreiben, dann macht die KI daraus ein Protokoll.' }); const pr = parseProt(mtCur);",
           "ki: () => { if (!notesOf(mtCur).trim()) return this.setState({ mtMsg: 'Erst etwas mitschreiben, dann macht die KI daraus ein Protokoll.' }); if (" + REAL + ") return ecKiProt(this, mtCur, notesOf(mtCur), parseProt(mtCur), prot, (pr, msg) => setProt(mtCur.id, pr, msg), addDaysIso(mtCur.day, 7)); const pr = parseProt(mtCur);")

# --- Risiken (Projekt-Modul „Risiken“): Vorschläge der KI, einzeln übernehmen ---
code = sub(code, "'W' + r.w + '×A' + r.a]); } };\n    for (let a = 5; a >= 1; a--)",
           "'W' + r.w + '×A' + r.a]); },\n"
           "      kiGo: () => { const up = (this.state.uprojs || []).find(x => x.key === pk); ecKiRisk(this, pk, 'Projekt: ' + (PNAME_OF[pk] || (up && up.name) || pk) + (up ? '\\nVorgehen: ' + (up.model || '') + (up.desc ? '\\nBeschreibung: ' + up.desc : '') + ((up.nodes || []).length ? '\\nPhasen und Meilensteine: ' + up.nodes.map(n => n && (n.name || n.t)).filter(Boolean).slice(0, 15).join(', ') : '') : ''), R.map(r => r.t)); },\n"
           "      kiBusy: s.kiBusy === 'risk:' + pk, kiErr: (s.rkErr || {})[pk] || '', hasKiErr: !!(s.rkErr || {})[pk] && s.kiBusy !== 'risk:' + pk, hasSug: ((s.rkSug || {})[pk] || []).length > 0,\n"
           "      sug: ((s.rkSug || {})[pk] || []).map((r, i) => { const v = r.w * r.a, drop = () => this.setState({ rkSug: Object.assign({}, this.state.rkSug, { [pk]: ((this.state.rkSug || {})[pk] || []).filter((z, k) => k !== i) }) });\n"
           "        return { title: r.t, sub: (r.m ? 'Maßnahme: ' + r.m + ' · ' : '') + 'Wahrscheinlichkeit ' + r.w + ' × Auswirkung ' + r.a, score: String(v), bg: rc(v), drop,\n"
           "          take: () => { const R2 = this.risksOf(pk), nr = { id: 'r' + Date.now(), t: r.t, w: r.w, a: r.a, m: r.m || '', o: 'Du', st: 'offen' }; save({ riskBy: Object.assign({}, this.state.riskBy, { [pk]: R2.concat([nr]) }) }, 'Risiko übernommen, Bewertung ' + v + '.', ['Risiko „' + r.t + '“', 'angelegt (KI-Vorschlag)', '', 'W' + r.w + '×A' + r.a]); drop(); } }; }) };\n"
           "    for (let a = 5; a >= 1; a--)")
tpl = sub(tpl, '''<button onClick="{{mx.risk.add}}" style="align-self: flex-start; height: 38px; padding: 0 16px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Risiko erfassen</button></div>''',
          '''<div style="display: flex; flex-wrap: wrap; gap: 6px"><button onClick="{{mx.risk.add}}" style="height: 38px; padding: 0 16px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Risiko erfassen</button><sc-if value="{{ecReal}}" hint-placeholder-val="{{false}}"><button onClick="{{mx.risk.kiGo}}" style="height: 38px; padding: 0 16px; border: 0; border-radius: 8px; background: #5B2D90; color: #FFFFFF; font-weight: 700; cursor: pointer">✨ Risiken vorschlagen</button></sc-if></div></div>
                  <sc-if value="{{mx.risk.kiBusy}}" hint-placeholder-val="{{false}}"><div role="status" style="font-size: 13px; color: {{t.muted}}">Die KI sucht typische Risiken für dieses Projekt … das dauert etwa 20 Sekunden.</div></sc-if>
                  <sc-if value="{{mx.risk.hasKiErr}}" hint-placeholder-val="{{false}}"><div role="alert" style="font-size: 12px; color: #B42318">{{mx.risk.kiErr}}</div></sc-if>
                  <sc-if value="{{mx.risk.hasSug}}" hint-placeholder-val="{{false}}"><div style="padding: 10px 12px; border-radius: 10px; border: 1px dashed #5B2D90; background: {{t.surface2}}"><div style="font-size: 12px; font-weight: 700; color: #5B2D90; margin-bottom: 4px">Vorschläge der KI · bitte prüfen</div>
                    <sc-for list="{{mx.risk.sug}}" as="mrk" hint-placeholder-count="3"><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid {{t.border}}"><span style="width: 30px; height: 30px; border-radius: 8px; background: {{mrk.bg}}; color: #FFFFFF; font-weight: 700; font-size: 13px; display: flex; align-items: center; justify-content: center">{{mrk.score}}</span><span style="flex: 1 1 200px"><b style="font-size: 13px">{{mrk.title}}</b><br><span style="font-size: 12px; color: {{t.muted}}">{{mrk.sub}}</span></span><button onClick="{{mrk.take}}" style="height: 30px; padding: 0 10px; border-radius: 6px; border: 1px solid {{accent}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">Übernehmen</button><button onClick="{{mrk.drop}}" aria-label="Vorschlag verwerfen" style="height: 30px; padding: 0 10px; border-radius: 6px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; cursor: pointer">Verwerfen</button></div></sc-for></div></sc-if>''', count=2)

API_SEC = r'''              <sc-if value="{{pcat.is.api}}" hint-placeholder-val="{{false}}"><section style="width: 100%; box-sizing: border-box; padding: 18px; border-radius: 12px; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 14px">
                <h2 style="margin: 0; font-size: 16px">API und MCP</h2>
                <div style="font-size: 13px; color: {{t.muted}}">Mit einem Schlüssel können andere Programme (Excel, Power Automate, eigene Skripte) und KI-Assistenten (Claude, Copilot …) deine Projekte und Aufgaben lesen und, wenn du es erlaubst, Aufgaben anlegen und erledigen. Ein Schlüssel sieht genau das, was du im Cockpit siehst. Gib ihn nicht weiter.</div>
                <div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 10px; border: 1px solid {{t.border}}; background: {{t.surface2}}">
                  <b style="font-size: 14px">Neuer Schlüssel</b>
                  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px"><input type="text" aria-label="Name des Schlüssels" value="{{apiK.name}}" onInput="{{apiK.setName}}" placeholder="Wofür? z. B. Claude Desktop, Excel-Auswertung" style="flex: 1 1 240px; height: 36px; padding: 0 10px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font: inherit; box-sizing: border-box">
                    <div role="group" aria-label="Rechte" style="display: flex; gap: 4px"><sc-for list="{{apiK.rechte}}" as="akr" hint-placeholder-count="2"><button onClick="{{akr.go}}" aria-pressed="{{akr.pressed}}" style="padding: 6px 12px; border-radius: 999px; border: 2px solid {{akr.ring}}; background: {{akr.bg}}; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">{{akr.label}}</button></sc-for></div>
                    <button onClick="{{apiK.create}}" style="height: 36px; padding: 0 14px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Schlüssel erzeugen</button></div>
                </div>
                <sc-if value="{{apiK.hasNeu}}" hint-placeholder-val="{{false}}"><div role="status" style="display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 10px; border: 2px solid #107C10; background: {{t.soft}}"><b style="font-size: 13px">Dein neuer Schlüssel „{{apiK.neuName}}“ – jetzt kopieren, er wird nur dieses eine Mal angezeigt:</b><div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center"><code style="flex: 1 1 300px; padding: 8px 10px; border-radius: 6px; background: {{t.surface}}; border: 1px solid {{t.border}}; font-size: 12px; word-break: break-all">{{apiK.neuTok}}</code><button onClick="{{apiK.copy}}" style="height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">{{apiK.copyLabel}}</button><button onClick="{{apiK.hideNeu}}" style="height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.text}}; font-size: 12px; cursor: pointer">Fertig</button></div></div></sc-if>
                <sc-if value="{{apiK.hasMsg}}" hint-placeholder-val="{{false}}"><div role="alert" style="font-size: 13px; font-weight: 600">{{apiK.msg}}</div></sc-if>
                <div><b style="font-size: 14px">Deine Schlüssel</b>
                  <sc-if value="{{apiK.none}}" hint-placeholder-val="{{false}}"><div style="font-size: 13px; color: {{t.muted}}; padding: 6px 0">{{apiK.noneText}}</div></sc-if>
                  <sc-for list="{{apiK.list}}" as="akl" hint-placeholder-count="2"><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid {{t.border}}"><span style="flex: 1 1 220px"><b style="font-size: 13px">{{akl.name}}</b> <span style="padding: 1px 8px; border-radius: 999px; background: {{akl.chipBg}}; color: #FFFFFF; font-size: 11px; font-weight: 700">{{akl.rechte}}</span><br><span style="font-size: 12px; color: {{t.muted}}">{{akl.sub}}</span></span><button data-confirm="Schlüssel „{{akl.name}}“ widerrufen? Programme, die ihn nutzen, verlieren sofort den Zugriff." onClick="{{akl.del}}" style="height: 30px; padding: 0 10px; border-radius: 6px; border: 1px solid #B42318; background: {{t.surface}}; color: #B42318; font-size: 12px; font-weight: 600; cursor: pointer">Widerrufen</button></div></sc-for></div>
                <details style="font-size: 13px"><summary style="cursor: pointer; font-weight: 700">So verbindest du einen KI-Assistenten (MCP)</summary>
                  <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px"><span>Adresse des MCP-Servers (Streamable HTTP):</span><code style="padding: 6px 8px; border-radius: 6px; background: {{t.surface2}}; word-break: break-all">{{apiK.mcpUrl}}</code>
                    <span><b>Claude Code:</b></span><code style="padding: 6px 8px; border-radius: 6px; background: {{t.surface2}}; word-break: break-all; white-space: pre-wrap">{{apiK.cc}}</code>
                    <span><b>Claude Desktop</b> (claude_desktop_config.json, braucht Node.js für mcp-remote):</span><code style="padding: 6px 8px; border-radius: 6px; background: {{t.surface2}}; word-break: break-all; white-space: pre-wrap">{{apiK.cd}}</code>
                    <span style="color: {{t.muted}}">Werkzeuge: projekte_auflisten, aufgaben_auflisten, mit Schreibrecht zusätzlich aufgabe_anlegen und aufgabe_erledigen.</span></div></details>
                <details style="font-size: 13px"><summary style="cursor: pointer; font-weight: 700">REST-Schnittstelle für eigene Programme</summary>
                  <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px"><span>Jede Anfrage mit dem Header <code>Authorization: Bearer ec_…</code>. Antworten als JSON.</span>
                    <code style="padding: 6px 8px; border-radius: 6px; background: {{t.surface2}}; white-space: pre-wrap; word-break: break-all">{{apiK.rest}}</code></div></details>
              </section></sc-if>
'''
# --- Einstellungen › API und MCP: eigene Schlüssel für andere Programme und KI-Assistenten ---
code = sub(code, "['notif', 'Benachrichtigungen', '🔔'], ['ki', 'Kalender und KI', '✨']];", "['notif', 'Benachrichtigungen', '🔔'], ['ki', 'Kalender und KI', '✨']].concat(" + REAL + " ? [['firma', 'Firma', '🏢'], ['api', 'API und MCP', '🔌'], ['daten', 'Meine Daten', '🛡']] : []);")
code = sub(code, "      pcat, kto, vnodes,", "      pcat, kto, apiK: (typeof ecApiVals === 'function' ? ecApiVals(this, t, accent) : {}), dsg: (typeof ecDsgVals === 'function' ? ecDsgVals(this) : {}), fgr: (typeof ecFirmaVals === 'function' ? ecFirmaVals(this) : {}), vnodes,")
DSG_SEC = r'''              <sc-if value="{{pcat.is.daten}}" hint-placeholder-val="{{false}}"><section style="width: 100%; box-sizing: border-box; padding: 18px; border-radius: 12px; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 14px">
                <h2 style="margin: 0; font-size: 16px">Meine Daten</h2>
                <div style="display: flex; flex-direction: column; gap: 8px">
                  <b style="font-size: 14px">Daten herunterladen</b>
                  <span style="font-size: 13px; color: {{t.muted}}">Alles, was zu deinem Konto gehört: Profil, private Aufgaben und Notizen, Nachrichten an dich, Projektmitgliedschaften, Dateien (Liste), Anmeldewege und API-Schlüssel. Als JSON-Datei.</span>
                  <a href="api/v1/ich/export" download="engineering-cockpit-meine-daten.json" style="align-self: flex-start; display: inline-flex; align-items: center; height: 38px; padding: 0 16px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-weight: 600; text-decoration: none">⤓ Meine Daten herunterladen</a>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px solid {{t.border}}">
                  <b style="font-size: 14px; color: #B42318">Konto löschen</b>
                  <span style="font-size: 13px; color: {{t.muted}}">Entfernt deine privaten Daten, Nachrichten, Anmeldungen und Projekte, in denen du allein bist. Gemeinsame Projektarbeit bleibt dem Team erhalten, dein Name wird dort durch „Gelöschte Person“ ersetzt. Das lässt sich nicht rückgängig machen.</span>
                  <input type="email" aria-label="Zur Bestätigung deine E-Mail-Adresse" placeholder="Zur Bestätigung deine E-Mail-Adresse" value="{{dsg.best}}" onInput="{{dsg.setBest}}" style="height: 40px; padding: 0 12px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font: inherit; box-sizing: border-box; width: 100%; max-width: 360px">
                  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px"><button onClick="{{dsg.del}}" style="height: 38px; padding: 0 16px; border: 0; border-radius: 8px; background: #B42318; color: #FFFFFF; font-weight: 700; cursor: pointer">Konto endgültig löschen</button><span role="status" style="font-size: 13px; color: #B42318">{{dsg.msg}}</span></div>
                </div>
              </section></sc-if>
'''
FIRMA_SEC = r'''              <sc-if value="{{pcat.is.firma}}" hint-placeholder-val="{{false}}"><section style="width: 100%; box-sizing: border-box; padding: 18px; border-radius: 12px; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 12px">
                <h2 style="margin: 0; font-size: 16px">Firma</h2>
                <sc-if value="{{fgr.drin}}" hint-placeholder-val="{{false}}"><div style="font-size: 14px">Du gehörst zur Firma <b>{{fgr.name}}</b> ({{fgr.rolle}}). Mitarbeiter, Einladungen, Microsoft-Anmeldung, Organigramm und Freigaben verwalten Firmen-Admins unter <b>Verwaltung</b> (oben rechts über dein Profilbild).</div></sc-if>
                <sc-if value="{{fgr.frei}}" hint-placeholder-val="{{true}}">
                  <div style="font-size: 13px; color: {{t.muted}}">Du nutzt das Cockpit als Privatperson. Mit einem Firmenbereich bekommt dein Team gemeinsame Teams, Freigabewege, Abwesenheiten, Organigramm und Anmeldung mit dem Firmenkonto (Microsoft). Du wirst Admin der Firma und lädst Kollegen per Link ein. Deine bisherigen Projekte bleiben erhalten.</div>
                  <input type="text" aria-label="Name der Firma" placeholder="Name der Firma, z. B. Muster Anlagenbau GmbH" value="{{fgr.wert}}" onInput="{{fgr.setWert}}" style="height: 40px; padding: 0 12px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font: inherit; box-sizing: border-box; width: 100%; max-width: 420px">
                  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px"><button onClick="{{fgr.go}}" style="height: 38px; padding: 0 16px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Firmenbereich anlegen</button><span role="status" style="font-size: 13px; color: #B42318">{{fgr.msg}}</span></div>
                </sc-if>
              </section></sc-if>
'''
tpl = sub(tpl, '              <sc-if value="{{pcat.is.ki}}" hint-placeholder-val="{{false}}">', API_SEC + DSG_SEC + FIRMA_SEC + '              <sc-if value="{{pcat.is.ki}}" hint-placeholder-val="{{false}}">')

# --- Assistent (Chat): echte Datumsangaben, sauberer Aufgabentitel, freie Fragen an die KI auf dem Server ---
code = sub(code, "const WD = { montag: '2026-11-16'", "const WD = " + REAL + " ? ecWD() : { montag: '2026-11-16'")
code = sub(code, "if (dm) due = ((+dm[2] >= 11) ? '2026' : '2027')", "if (dm) due = " + REAL + " ? ecDmIso(+dm[1], +dm[2], dm[3]) : ((+dm[2] >= 11) ? '2026' : '2027')")
code = sub(code, "due = '2026-11-17';", "due = " + REAL + " ? ecPlus(2) : '2026-11-17';")
code = sub(code, "due = '2026-11-16';", "due = " + REAL + " ? ecPlus(1) : '2026-11-16';")
code = sub(code, "due = '2026-11-20'; if (!due && /ende", "due = " + REAL + " ? ecNextMonday() : '2026-11-20'; if (!due && /ende")
code = sub(code, "due = '2026-11-30';", "due = " + REAL + " ? ecMonthEnd() : '2026-11-30';")
code = sub(code, "due: due || '2026-11-20', h }; };", "due: due || (" + REAL + " ? TODAY_ISO : '2026-11-20'), h }; };")
code = sub(code, "      title = title ? title.charAt(0).toUpperCase() + title.slice(1) : 'Neue Aufgabe';", "      if (" + REAL + ") { const r0 = ecTodoText(line); title = r0.title || ecTitleClean(title); if (r0.due) due = r0.due; }\n      title = title ? title.charAt(0).toUpperCase() + title.slice(1) : 'Neue Aufgabe';")
code = sub(code, "      if (isQuestion(tx) && !/^(to-?do", "      if (" + REAL + " && /\\b(status|stand|wie läuft|wie steht|was ist los)\\b/i.test(tx) && ecFindProj(this, tx)) return ecAsk(this, tx);\n      if (isQuestion(tx) && !/^(to-?do")
code = sub(code, "        return chatPush([me, { who: 'bot', kind: 'help', text: 'Dazu habe ich im Entwurf", "        if (" + REAL + ") return ecAsk(this, tx);\n        return chatPush([me, { who: 'bot', kind: 'help', text: 'Dazu habe ich im Entwurf")

code = sub(code, "sub: 'Lokales Modell auf dem Cockpit-Server · im Entwurf mit Regeln nachgebildet',", "sub: " + REAL + " ? 'KI auf dem Cockpit-Server · Daten bleiben auf dem Server' : 'Lokales Modell auf dem Cockpit-Server · im Entwurf mit Regeln nachgebildet',")

# Assistent: „übermorgen“ erkennen (\b kennt kein ü – sonst greift „morgen“)
code = sub(code, "if (!due && /\\bübermorgen\\b/i.test(tl))", "if (!due && /(^|[^a-zäöüß])übermorgen([^a-zäöüß]|$)/i.test(tl))")


# --- Vorgehensmodelle: Kanban mit WIP-Limits, Liste ohne Meilensteine nach Status, Fälligkeit ab heute, Projektkopf ---
code = sub(code, "  bucketsOf(pk) { return (this.state.bucketsBy && this.state.bucketsBy[pk]) || DEF_BUCKETS; }",
           "  bucketsOf(pk) { return (this.state.bucketsBy && this.state.bucketsBy[pk]) || (" + REAL + " && ecKanbanDef(this, pk)) || DEF_BUCKETS; }")
code = sub(code, "      else hint = h.toLocaleString('de-DE') + ' h Aufwand';",
           "      else { const bk0 = mvProj ? this.bucketsOf(mvPk).find(b => b.key === cn) : null; if (bk0 && bk0.lim) { hint = 'WIP-Limit ' + items.length + ' / ' + bk0.lim; if (items.length >= bk0.lim) hc = RED; } else hint = h.toLocaleString('de-DE') + ' h Aufwand'; }")
code = sub(code, ".map(b => [b.key, b.color, b.name]), colOf: x => this.bucketOf(x), to: (id, c) => this.bucketTo(id, c) };",
           ".map(b => [b.key, b.color, b.name]), colOf: x => this.bucketOf(x), to: (id, c) => { const bk1 = mvProj ? this.bucketsOf(mvPk).find(b => b.key === c) : null; if (bk1 && bk1.lim && TASKS.filter(x => x.proj === PNAME_OF[mvPk] && this.bucketOf(x) === c).length >= bk1.lim) return this.setState({ boardMsg: 'WIP-Limit „' + bk1.name + '“ erreicht (' + bk1.lim + '). Erst eine Karte weiterziehen oder abschließen, dann eine neue beginnen.' }); this.bucketTo(id, c); } };")
# Liste ohne Meilensteine: nach Status gruppieren
code = sub(code, "const GBDEF = mvProj ? (mvPk === 'rl2' ? 'sprint' : 'ms') : 'status'", "const GBDEF = mvProj ? (mvPk === 'rl2' ? 'sprint' : ((" + REAL + ") && !ctxMs.length ? 'status' : 'ms')) : 'status'")
code = sub(code, "const GBOPT = [[GBDEF, mvProj ? (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein') : 'Status'],", "const GBOPT = [[GBDEF, GBDEF === 'status' ? 'Status' : (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein')],")
code = sub(code, "    if (!mvProj) {\n      const stA = ctxTasks", "    if (!mvProj || ((" + REAL + ") && mvPk !== 'rl2' && !ctxMs.length)) {\n      const stA = ctxTasks")
# Gruppierung „Fälligkeit“ ab heute (statt fester Entwurfsdaten)
code = sub(code, "x.due > TODAY_ISO && x.due <= '2026-11-15']", "x.due > TODAY_ISO && x.due <= ecPlus((7 - TODAY.getDay()) % 7)]")
code = sub(code, "x.due >= '2026-11-16' && x.due <= '2026-11-22']", "x.due > ecPlus((7 - TODAY.getDay()) % 7) && x.due <= ecPlus((7 - TODAY.getDay()) % 7 + 7)]", count=2)
code = sub(code, "x.due >= '2026-11-09' && x.due <= '2026-11-15']", "x.due >= ecPlus((7 - TODAY.getDay()) % 7 - 6) && x.due <= ecPlus((7 - TODAY.getDay()) % 7)]")
code = sub(code, "x.due > '2026-11-22']", "(!x.due || x.due > ecPlus((7 - TODAY.getDay()) % 7 + 7))]", count=2)
# Projektkopf: ohne Ende „seit …“
code = sub(code, "(d0 ? ' · ' + fmt(D(d0)) + D(d0).getFullYear() + ' – ' + fmt(D(d1)) + D(d1).getFullYear() : '')",
           "(d0 ? (d1 && d1 > d0 ? ' · ' + fmt(D(d0)) + D(d0).getFullYear() + ' – ' + fmt(D(d1)) + D(d1).getFullYear() : ' · seit ' + fmt(D(d0)) + D(d0).getFullYear()) : '')")
code = sub(code, "' · ' + fmt(D(p0)) + D(p0).getFullYear() + ' – ' + fmt(D(p1)) + D(p1).getFullYear() + (u.v2status",
           "(p1 && p1 > p0 ? ' · ' + fmt(D(p0)) + D(p0).getFullYear() + ' – ' + fmt(D(p1)) + D(p1).getFullYear() : ' · seit ' + fmt(D(p0)) + D(p0).getFullYear()) + (u.v2status")
# Scrum: nächster Sprint
tpl = sub(tpl, """                          <sc-for list="{{scr.strip}}" as="sp" hint-placeholder-count="8">
                            <button onClick="{{sp.go}}" style="flex: 1; min-height: 64px; padding: 8px 10px; border-radius: 10px; border: 2px solid {{sp.bd}}; background: {{sp.bg}}; color: {{sp.fg}}; cursor: pointer; text-align: left">
                              <span style="display: block; font-weight: 700; font-size: 13px">{{sp.label}}</span>
                              <span style="display: block; font-size: 12px; opacity: 0.92">{{sp.sub}}</span>
                            </button>
                          </sc-for>""", """                          <sc-for list="{{scr.strip}}" as="sp" hint-placeholder-count="8">
                            <button onClick="{{sp.go}}" style="flex: 1; min-height: 64px; padding: 8px 10px; border-radius: 10px; border: 2px solid {{sp.bd}}; background: {{sp.bg}}; color: {{sp.fg}}; cursor: pointer; text-align: left">
                              <span style="display: block; font-weight: 700; font-size: 13px">{{sp.label}}</span>
                              <span style="display: block; font-size: 12px; opacity: 0.92">{{sp.sub}}</span>
                            </button>
                          </sc-for>
                          <button onClick="{{scr.next}}" title="{{scr.nextTitle}}" style="flex: 0 0 auto; min-height: 64px; padding: 8px 14px; border-radius: 10px; border: 2px dashed {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font-weight: 700; font-size: 13px; cursor: pointer">+ Nächster Sprint</button>""")

# --- Abwesenheit: für jede Person an- und abwählbar ---
code = sub(code, "(x[0] === 'abwesenheit' && (typeof window !== 'undefined' && window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false))",
           "(x[0] === 'abwesenheit' && ((typeof window !== 'undefined' && window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false) || !!s.absOff))", count=2)
code = sub(code, "      pcat, kto, apiK:", "      _abs: (typeof ecAbsCls === 'function' ? ecAbsCls(this) : ''), absSw: (typeof ecAbsSw === 'function' ? ecAbsSw(this, t, accent) : {}), pcat, kto, apiK:")
tpl = sub(tpl, '<sc-if value="{{pn.tl.abwesend.show}}" hint-placeholder-val="{{true}}"><section onDragOver="{{pn.tl.abwesend.over}}"',
          '<sc-if value="{{pn.tl.abwesend.show}}" hint-placeholder-val="{{true}}"><section class="ec-abs" onDragOver="{{pn.tl.abwesend.over}}"')
tpl = sub(tpl, '<h2 style="margin: 0; font-size: 16px; flex: 1">Abwesenheiten</h2>',
          '<h2 style="margin: 0; font-size: 16px; flex: 1">Abwesenheiten</h2><sc-if value="{{ecReal}}" hint-placeholder-val="{{false}}"><button onClick="{{absSw.hide}}" title="Abwesenheiten im Cockpit ausblenden. Wieder einschalten: Einstellungen › Arbeitszeit und Abwesenheit" style="height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.muted}}; font-size: 12px; cursor: pointer">Ausblenden</button></sc-if>', count=2)
tpl = sub(tpl, '                <h2 style="margin: 0; font-size: 16px">Arbeitszeit und Abwesenheit</h2>',
          """                <h2 style="margin: 0; font-size: 16px">Arbeitszeit und Abwesenheit</h2>
                <sc-if value="{{absSw.show}}" hint-placeholder-val="{{false}}"><div style="display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; border: 1px solid {{t.border}}; background: {{t.surface2}}"><button onClick="{{absSw.toggle}}" role="switch" aria-checked="{{absSw.checked}}" aria-label="Abwesenheiten im Cockpit nutzen" style="width: 44px; height: 24px; flex-shrink: 0; padding: 2px; border-radius: 999px; border: 0; background: {{absSw.track}}; display: flex; justify-content: {{absSw.justify}}; cursor: pointer"><span style="width: 20px; height: 20px; border-radius: 50%; background: #FFFFFF"></span></button><span style="flex: 1"><b style="font-size: 14px">Abwesenheiten im Cockpit nutzen</b><br><span style="font-size: 12px; color: {{t.muted}}">{{absSw.sub}}</span></span></div></sc-if>""")

# --- Scrum als eigenes Verfahren (Product Backlog, Sprint, Velocity, DoD) mit Methodentreue 5–100 % ---
SCRUM_HTML = io.open(os.path.join(E, 'real', 'scrum.html'), encoding='utf-8').read()
tpl = sub(tpl, '              <sc-if value="{{upv.isGantt}}" hint-placeholder-val="{{true}}">', SCRUM_HTML + '              <sc-if value="{{upv.isGantt}}" hint-placeholder-val="{{true}}">')
code = sub(code, "      const V = [].concat(/V-Modell/.test(m) ? [['vmodel', '◇ V-Modell']] : [], /Scrum/.test(m) ? [['scrum', '↻ Scrum-Zyklus']] : [], [['gantt', '▬ Gantt']]);",
           "      const scF = " + REAL + " && /Scrum/.test(m) && typeof ecScFeat === 'function' ? ecScFeat(ecTiefe(u)) : null;\n"
           "      const V = scF ? [['backlog', '☰ Product Backlog'], ['sprint', '⟳ Sprint']].concat(scF.velo ? [['velo', '📈 Velocity']] : [], scF.dod ? [['dod', '✓ Definition of Done']] : [], [['scrum', '↻ Scrum-Ablauf']])\n"
           "        : [].concat(/V-Modell/.test(m) ? [['vmodel', '◇ V-Modell']] : [], /Scrum/.test(m) ? [['scrum', '↻ Scrum-Zyklus']] : [], [['gantt', '▬ Gantt']]);")
code = sub(code, "      const cur = V.some(v => v[0] === ((s.upPlanV || {})[s.proj])) ? (s.upPlanV || {})[s.proj] : V[0][0];",
           "      const cur = V.some(v => v[0] === ((s.upPlanV || {})[s.proj])) ? (s.upPlanV || {})[s.proj] : (scF && u.scrum && (u.scrum.sprints || []).some(z => z.status === 'laufend') ? 'sprint' : V[0][0]);")
code = sub(code, "      return { show: V.length > 1, isV: cur === 'vmodel', isScrum: cur === 'scrum', isGantt: cur === 'gantt',",
           "      return { show: V.length > 1, isV: cur === 'vmodel', isScrum: cur === 'scrum', isGantt: cur === 'gantt', isScrumAny: !!scF, isBacklog: cur === 'backlog', isSprint: cur === 'sprint', isVelo: cur === 'velo', isDod: cur === 'dod',")
code = sub(code, "        desc: cur === 'vmodel' ?",
           "        desc: scF ? ({ backlog: 'Geordnete Liste aller Anforderungen. Oben steht, was als Nächstes kommt.', sprint: 'Fester Zeitrahmen, in dem ein nutzbares Inkrement entsteht.', velo: 'Story Points, die das Team je Sprint fertig hat: Grundlage für die nächste Planung.', dod: 'Gemeinsamer Qualitätsstandard: erst dann ist ein Eintrag fertig.', scrum: 'Der Scrum-Ablauf mit den Werten des Projekts.' })[cur] : cur === 'vmodel' ?")
code = sub(code, "    const scr = upv.isScrum && typeof ecScrum === 'function'",
           "    const sc2 = upv.isScrumAny && typeof ecScrum2 === 'function' ? ecScrum2(this, s.proj, t, accent) : { none: true, F: {}, tie: {}, bl: {}, plan: {}, sp: { bd: {} }, velo: {}, dod: {} };\n    const scr = upv.isScrum && typeof ecScrum === 'function'")
code = sub(code, "absSw: (typeof ecAbsSw", "sc2, absSw: (typeof ecAbsSw")
# neue Scrum-Projekte: keine Phasen/Gates, sondern Sprints; Vorlagen-Aufgaben landen im Product Backlog
code = sub(code, "const nodes = []; TP.phases.forEach(([pn2, a, b, g], i) => {", "const nodes = []; ((" + REAL + ") && TP.fam === 'scrum' ? [] : TP.phases).forEach(([pn2, a, b, g], i) => {")
code = sub(code, "        if (s.erst && s.erst.type === 'firma') u.pending = true;\n",
           "        if (s.erst && s.erst.type === 'firma') u.pending = true;\n"
           "        if ((" + REAL + ") && TP.fam === 'scrum' && typeof ecScDefault === 'function') { u.scrum = ecScDefault(); u.tiefe = 50; TASKS.filter(x => x.proj === name).forEach((x, i) => { Object.assign(x, { owner: 'Team', mine: false, due: '', sprint: null, rank: i + 1, us: true }); }); }\n")

# --- Robust gegen gespeicherte Daten, die nicht mehr zum Projekt passen (RACI mit weniger Zeilen, kaputte Abwesenheiten) ---
code = sub(code, "raciM = OVK === 'sm42' ? s.raci : (s.raciBy[OVK] || RQ.init);",
           "raciM0 = OVK === 'sm42' ? s.raci : ((s.raciBy || {})[OVK] || RQ.init), raciM = RQ.rows.map((nm0, r) => RQ.cols.map((c0, ci) => { const m0 = Array.isArray(raciM0) ? raciM0[r] : null; return (Array.isArray(m0) ? m0[ci] : '') || ''; }));")
code = sub(code, "Object.keys(abBy).forEach(k => (abBy[k] || []).forEach(x => AB.push(x)));", "Object.keys(abBy).forEach(k => (Array.isArray(abBy[k]) ? abBy[k] : []).forEach(x => { if (x && typeof x === 'object') AB.push(x); }));")

# --- V-Modell XT als eigenes Verfahren (Produkte, Entscheidungspunkte, Rollen, Tailoring) mit Methodentreue ---
VXT_HTML = io.open(os.path.join(E, 'real', 'vxt.html'), encoding='utf-8').read()
tpl = sub(tpl, '<sc-if value="{{upv.isV}}" hint-placeholder-val="{{false}}">', VXT_HTML.strip() + '\n              <sc-if value="{{upv.isV}}" hint-placeholder-val="{{false}}">')
code = sub(code, "[].concat(/V-Modell/.test(m) ? [['vmodel', '◇ V-Modell']] : [],",
           "[].concat(/V-Modell/.test(m) ? [['vmodel', '◇ V-Modell']].concat(vxF && vxF.prod ? [['vxprod', '📄 Produkte']] : [], vxF && vxF.dp ? [['vxdp', '◆ Entscheidungspunkte']] : [], vxF && vxF.rollen ? [['vxrollen', '👥 Rollen']] : [], vxF && vxF.tail ? [['vxtail', '✂ Tailoring']] : []) : [],")
code = sub(code, "      const scF = ", "      const vxF = " + REAL + " && /V-Modell/.test(m) && typeof ecVxtLevel === 'function' ? ecVxtLevel(ecTiefe(u)) : null;\n      const scF = ")
code = sub(code, "isScrumAny: !!scF,", "isScrumAny: !!scF, isVxAny: !!vxF, isVxProd: cur === 'vxprod', isVxDp: cur === 'vxdp', isVxRollen: cur === 'vxrollen', isVxTail: cur === 'vxtail',")
code = sub(code, "        desc: scF ? (", "        desc: (vxF && ({ vxprod: 'Ergebnisse je Vorgehensbaustein mit Zustand und Verantwortlichen.', vxdp: 'Meilensteine des V-Modells: Freigabe, wenn die zugehörigen Produkte fertig sind.', vxrollen: 'Wer welche Rolle im Projekt hat.', vxtail: 'Zuschnitt des V-Modells auf dieses Projekt.' })[cur]) || (scF ? (")
code = sub(code, "'Phasen, Meilensteine und Quality Gates mit Terminen.'),", "'Phasen, Meilensteine und Quality Gates mit Terminen.')),")
code = sub(code, "    const sc2 = upv.isScrumAny", "    const vx = upv.isVxAny && typeof ecVxt === 'function' ? ecVxt(this, s.proj, t, accent) : { none: true, F: {}, tie: {}, prod: {}, dp: {}, rollen: {}, tail: {} };\n    const sc2 = upv.isScrumAny")
code = sub(code, "sc2, absSw: (typeof ecAbsSw", "sc2, vx, absSw: (typeof ecAbsSw")

# --- Wasserfall als eigenes Verfahren (Phasen & Abnahmen, Lasten-/Pflichtenheft, Baseline) mit Methodentreue ---
WF_HTML = io.open(os.path.join(E, 'real', 'wf.html'), encoding='utf-8').read()
tpl = sub(tpl, '              <!-- ═════ V-Modell XT (eigene Projekte)', WF_HTML + '              <!-- ═════ V-Modell XT (eigene Projekte)')
code = sub(code, "      const vxF = ", "      const wfF = " + REAL + " && /Wasserfall/.test(m) && typeof ecWfLevel === 'function' ? ecWfLevel(ecTiefe(u)) : null;\n      const vxF = ")
code = sub(code, ": [].concat(/V-Modell/.test(m) ?", ": wfF ? [['gantt', '▬ Gantt']].concat(wfF.abn ? [['wfph', '▤ Phasen und Abnahmen']] : [], wfF.doks ? [['wfdok', '📄 Lasten-/Pflichtenheft']] : [], wfF.base ? [['wfbl', '⚖ Baseline und Änderungen']] : [])\n        : [].concat(/V-Modell/.test(m) ?")
code = sub(code, "isVxAny: !!vxF,", "isVxAny: !!vxF, isWfAny: !!wfF, isWfPh: cur === 'wfph', isWfDok: cur === 'wfdok', isWfBl: cur === 'wfbl',")
code = sub(code, "        desc: (vxF && ({", "        desc: (wfF && ({ gantt: 'Phasen, Meilensteine und Quality Gates mit Terminen.', wfph: 'Phase für Phase, jede endet mit der Abnahme.', wfdok: 'Was (Lastenheft) und Wie (Pflichtenheft), mit Freigabe und Version.', wfbl: 'Plan gegen Baseline, Änderungen über Change Requests.' })[cur]) || (vxF && ({")
code = sub(code, "    const vx = upv.isVxAny", "    const wfx = upv.isWfAny && typeof ecWf === 'function' ? ecWf(this, s.proj, t, accent) : { none: true, F: {}, tie: {}, phases: [], doks: [], bl: { rows: [] } };\n    const vx = upv.isVxAny")
code = sub(code, "sc2, vx, absSw: (typeof ecAbsSw", "sc2, vx, wfx, absSw: (typeof ecAbsSw")
# Wasserfall: die Planungsansicht zeigen, auch wenn nur Gantt aktiv ist (Methodentreue-Leiste)
code = sub(code, "      return { show: V.length > 1,", "      return { show: V.length > 1 || !!wfF,")

# --- Liste als eigenes Verfahren (Ansichten je Stufe, Eisenhower, Pflichtfelder, Wochen-Durchsicht) ---
LST_HTML = io.open(os.path.join(E, 'real', 'lst.html'), encoding='utf-8').read()
tpl = sub(tpl, """            <sc-if value="{{pt.aufgaben}}" hint-placeholder-val="{{false}}">
                <div style="display: flex; flex-direction: column; gap: 14px">
""", """            <sc-if value="{{pt.aufgaben}}" hint-placeholder-val="{{false}}">
                <div class="{{lst.cls}}" style="display: flex; flex-direction: column; gap: 14px">
""" + LST_HTML)
code = sub(code, "const MV_ALL = { vmodel:", "const MV_ALL = { eisen: ['Eisenhower', '⊞'], vmodel:")
code = sub(code, "is: { liste: mvView === 'liste',", "is: { eisen: mvView === 'eisen', liste: mvView === 'liste',")
code = sub(code, "listAdd: () => { const tt = (this.state.qaText || '').trim(); if (!tt) return this.setState({ boardMsg: 'Erst einen Titel eingeben.' });",
           "listAdd: () => { const tt = (this.state.qaText || '').trim(); if (!tt) return this.setState({ boardMsg: 'Erst einen Titel eingeben.' }); if (typeof ecLstReq === 'function' && mvProj) { const w0 = ecLstReq(this, mvPk, s.qaDue); if (w0) return this.setState({ boardMsg: w0 }); }")
code = sub(code, "sc2, vx, wfx, absSw: (typeof ecAbsSw", "sc2, vx, wfx, lst: (typeof ecLst === 'function' && s.screen === 'projekt' ? ecLst(this, s.proj, t, accent) : { show: false, Q: [], cls: '' }), absSw: (typeof ecAbsSw")

# --- Meine Arbeit: auch im Board nur diese und nächste Woche (Rest einblendbar) ---
code = sub(code, "const ctxTasks = ctxAll.filter(mvf_fPass);",
           "const ctxTasks = ctxAll.filter(mvf_fPass);\n    const wkEnd0 = ecPlus((7 - TODAY.getDay()) % 7 + 7), wkMon0 = ecPlus(-((TODAY.getDay() + 6) % 7));\n"
           "    const ctxWeek = (!mvProj && !s.arbMore && s.filter !== 'erledigt') ? ctxTasks.filter(x => (this.isDone(x) ? String(x.doneAt || '') >= wkMon0 : (!x.due || x.due <= wkEnd0))) : ctxTasks;")
code = sub(code, "const items = ctxTasks.filter(ln.test);", "const items = ctxWeek.filter(ln.test);")
code = sub(code, "const items = ctxTasks.filter(x => BOARD.colOf(x) === cn)", "const items = ctxWeek.filter(x => BOARD.colOf(x) === cn)")
code = sub(code, "label: s.arbMore ? 'Nur diese und nächste Woche zeigen' : 'Später (' + nSp + ') und Erledigt (' + nEr + ') anzeigen', go: () => this.setState({ arbMore: !this.state.arbMore }) };",
           "label: s.arbMore ? 'Nur diese und nächste Woche zeigen' : 'Später (' + nSp + ') und Erledigt (' + nEr + ') anzeigen', go: () => this.setState({ arbMore: !this.state.arbMore }) };\n"
           "      if (mvView === 'board') { const nH = ctxTasks.length - ctxWeek.length; mvMore = { has: s.filter !== 'erledigt' && (!!s.arbMore || nH > 0), label: s.arbMore ? 'Nur diese und nächste Woche zeigen' : 'Spätere Aufgaben und älteres Erledigtes (' + nH + ') einblenden', go: () => this.setState({ arbMore: !this.state.arbMore }) }; }")
tpl = sub(tpl, '<sc-if value="{{mv.is.board}}" hint-placeholder-val="{{false}}">',
          '<sc-if value="{{mv.is.board}}" hint-placeholder-val="{{false}}"><sc-if value="{{mv.more.has}}" hint-placeholder-val="{{false}}"><div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px"><span style="font-size: 12px; color: {{t.muted}}">Gezeigt: diese und nächste Woche.</span><button onClick="{{mv.more.go}}" style="height: 30px; padding: 0 12px; border-radius: 8px; border: 1px dashed {{t.strong}}; background: transparent; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">{{mv.more.label}}</button></div></sc-if>', count=6)

# --- Kanban als eigenes Verfahren (WIP, Fluss-Kennzahlen, CFD, Service-Klassen, Spaltenregeln, Nachschub) ---
KB_HTML = io.open(os.path.join(E, 'real', 'kb.html'), encoding='utf-8').read()
tpl = sub(tpl, '                  <sc-if value="{{mv.is.eisen}}" hint-placeholder-val="{{false}}">', KB_HTML + '                  <sc-if value="{{mv.is.eisen}}" hint-placeholder-val="{{false}}">')
code = sub(code, "done[id] = this.catOf(x, b) === 'fertig'; bk[id] = b;", "done[id] = this.catOf(x, b) === 'fertig'; bk[id] = b; if (typeof ecKbTrack === 'function') ecKbTrack(this, x, b);")
code = sub(code, "if (bk1 && bk1.lim && TASKS.filter(", "const kbB = typeof ecKbBlock === 'function' ? ecKbBlock(this, mvPk, TASK[id], c) : ''; if (kbB) return this.setState({ boardMsg: kbB }); if (bk1 && bk1.lim && TASKS.filter(")
code = sub(code, "const x = { id, title: o.title, proj: o.proj || 'Ohne Projekt',", "const x = { id, created: (typeof EC_TODAY !== 'undefined' ? EC_TODAY : ''), title: o.title, proj: o.proj || 'Ohne Projekt',")
code = sub(code, "lst: (typeof ecLst === 'function' && s.screen === 'projekt'", "kbm: (typeof ecKb === 'function' && s.screen === 'projekt' ? ecKb(this, s.proj, t, accent) : { show: false, F: {}, m: {}, cfd: {} }), lst: (typeof ecLst === 'function' && s.screen === 'projekt'")

# --- Firmen: Teams aus dem Organigramm ---
code = sub(code, "  applyTeams() { const s = this.state, TB = s.teamsBy || {};", "  applyTeams() { const s = this.state, TB = Object.assign({}, (typeof ecOrgTeams === 'function' ? ecOrgTeams() : {}), s.teamsBy || {});")

# --- Eigene Vertretung in den Einstellungen (Firmenmitglieder) ---
code = sub(code, "sc2, vx, wfx, kbm:", "vtr: (typeof ecVertr === 'function' ? ecVertr(this, t, accent) : { show: false, opts: [] }), sc2, vx, wfx, kbm:")
tpl = sub(tpl, '                <sc-if value="{{absSw.show}}" hint-placeholder-val="{{false}}">', """                <sc-if value="{{vtr.show}}" hint-placeholder-val="{{false}}"><div style="display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 10px; border: 1px solid {{t.border}}">
                  <b style="font-size: 14px">Meine Vertretung</b><span style="font-size: 12px; color: {{t.muted}}">Wer gibt in deiner Abwesenheit frei, was sonst an dich geht? {{vtr.cur}}</span>
                  <sc-if value="{{vtr.noOrg}}" hint-placeholder-val="{{false}}"><span style="font-size: 12px; color: #8A6100">Deine Firma hat noch kein Organigramm. Die Vertretung wirkt, sobald der Firmen-Admin es angelegt hat.</span></sc-if>
                  <div style="display: flex; flex-wrap: wrap; gap: 4px"><sc-for list="{{vtr.opts}}" as="vo2" hint-placeholder-count="3"><button onClick="{{vo2.go}}" aria-pressed="{{vo2.pressed}}" style="padding: 4px 10px; border-radius: 999px; border: 2px solid {{vo2.ring}}; background: {{vo2.bg}}; color: {{t.text}}; font-size: 12px; font-weight: 600; cursor: pointer">{{vo2.label}}</button></sc-for></div>
                  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px"><label style="font-size: 12px">von <input type="date" value="{{vtr.von}}" onInput="{{vtr.setVon}}" style="height: 32px; padding: 0 8px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font: inherit"></label><label style="font-size: 12px">bis <input type="date" value="{{vtr.bis}}" onInput="{{vtr.setBis}}" style="height: 32px; padding: 0 8px; border-radius: 8px; border: 1px solid {{t.strong}}; background: {{t.surface}}; color: {{t.text}}; font: inherit"></label>
                    <button onClick="{{vtr.save}}" style="height: 32px; padding: 0 12px; border: 0; border-radius: 8px; background: {{accent}}; color: #FFFFFF; font-weight: 700; cursor: pointer">Vertretung speichern</button><button onClick="{{vtr.clear}}" style="height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.muted}}; cursor: pointer">Entfernen</button></div>
                  <sc-if value="{{vtr.hasMsg}}" hint-placeholder-val="{{false}}"><div role="status" style="font-size: 13px; font-weight: 600">{{vtr.msg}}</div></sc-if>
                </div></sc-if>
                <sc-if value="{{absSw.show}}" hint-placeholder-val="{{false}}">""")

# --- Assistent: Aufgaben-Wunsch in jeder Formulierung erkennen (Regeln, KI als Rückfall) ---
code = sub(code, "      if (isQuestion(tx) && !/^(to-?do", "      if ((" + REAL + ") && chatMode !== 'fragen' && typeof ecIsTodoIntent === 'function' && ecIsTodoIntent(tx) && ecTodoChat(this, tx, parseTodo, makeTodo)) return;\n      if (isQuestion(tx) && !((" + REAL + ") && typeof ecIsTodoIntent === 'function' && ecIsTodoIntent(tx)) && !/^(to-?do")
code = sub(code, "const explicit = TODO_SIG.test(tx) ||", "const explicit = TODO_SIG.test(tx) || ((" + REAL + ") && typeof ecIsTodoIntent === 'function' && ecIsTodoIntent(tx)) ||")

# --- Assistent: Bedienfragen erkennen und mit der Bedienhilfe beantworten ---
code = sub(code, "[/aufgabe.*(anleg|erstell)|to-?do anleg|neue aufgabe/i,", "[/aufgabe.*(anleg|erstell|\\ban\\b)|(leg|erstell|mach)\\w*\\s+(ich\\s+)?(eine\\s+|ein\\s+)?(neue\\s+)?aufgabe|to-?do anleg|neue aufgabe/i,")
code = sub(code, "return ecAsk(this, tx);", "return ecAsk(this, tx, HELP);", count=2)

# --- Desktop-App: Outlook auf dem PC; im Browser ausgeblendet mit Hinweis auf die App ---
code = sub(code, "toOutlook: () => this.setState({ dayMsg: dPlan.length ?", "toOutlook: () => (window.ecDesktop && typeof ecDayToOutlook === 'function') ? ecDayToOutlook(this, dPlan, dIso) : this.setState({ dayMsg: (" + REAL + " && dPlan.length) ? 'In Outlook eintragen geht in der Desktop-App (Einstellungen › Kalender und KI).' : dPlan.length ?")
code = sub(code, "toOutlook: () => updM({ note: 'Würde jetzt als Entwurf in Outlook › Entwürfe liegen (Vorschau: simuliert, kein Outlook angebunden). Nutze „Im Mailprogramm öffnen“, um ihn wirklich zu öffnen.' }),",
           "toOutlook: () => (window.ecDesktop ? window.ecDesktop.outlook.mail({ an: m.mail.to || '', betreff: m.mail.subject || '', text: m.mail.body || '' }).then(r => updM({ note: r && r.fehler ? 'Outlook: ' + r.fehler : 'Der Entwurf ist in Outlook geöffnet: prüfen und senden.' })) : updM({ note: (" + REAL + ") ? 'In Outlook öffnen geht in der Desktop-App. Im Browser: „Im Mailprogramm öffnen“.' : 'Würde jetzt als Entwurf in Outlook › Entwürfe liegen (Vorschau: simuliert, kein Outlook angebunden). Nutze „Im Mailprogramm öffnen“, um ihn wirklich zu öffnen.' })),")
code = sub(code, "' Den Outlook-Termin legt das Cockpit an, sobald Outlook angebunden ist.' }); }",
           "' ' + (window.ecDesktop ? 'Der Outlook-Termin öffnet sich zum Prüfen und Einladen.' : ((" + REAL + ") ? 'Den Outlook-Termin legt die Desktop-App an.' : 'Den Outlook-Termin legt das Cockpit an, sobald Outlook angebunden ist.')) }); if (window.ecDesktop && typeof ecMeetToOutlook === 'function') ecMeetToOutlook(m); }")
# Benachrichtigungen: nur Schalter mit echter Funktion (Mail, Tagesübersicht, Ruhezeit); Push/Teams/Erwähnungs-Bündelung kommen später
code = sub(code, "      notif: [['mail', 'Mail bei neuen Aufgaben und Freigaben'], ['push', 'Push aufs Handy'], ['teams', 'Teams-Nachricht'], ['mention', '@Erwähnungen sofort, alles andere gesammelt'], ['digest', 'Tagesübersicht um 7:00'], ['quiet', 'Ruhezeit 18:00–7:00 und am Wochenende']]",
           "      notif: (" + REAL + " ? [['mail', 'Mail bei neuen Aufgaben, Erwähnungen und Freigaben'], ['digest', 'Tagesübersicht per Mail um 7:00 (werktags: überfällig, heute, die nächsten Tage)'], ['quiet', 'Ruhezeit 18:00–7:00 und am Wochenende: Mails sammeln und morgens schicken']] : [['mail', 'Mail bei neuen Aufgaben und Freigaben'], ['push', 'Push aufs Handy'], ['teams', 'Teams-Nachricht'], ['mention', '@Erwähnungen sofort, alles andere gesammelt'], ['digest', 'Tagesübersicht um 7:00'], ['quiet', 'Ruhezeit 18:00–7:00 und am Wochenende']])")
code = sub(code, "calNote: s.cal.outlook ?", "calNote: (" + REAL + " && typeof ecOlNote === 'function') ? ecOlNote() : s.cal.outlook ?")
code = sub(code, "cal: [['outlook', 'Outlook-Kalender (Microsoft 365) verbunden'], ", "cal: (" + REAL + " ? [] : [['outlook', 'Outlook-Kalender (Microsoft 365) verbunden']]).concat([")
code = sub(code, "['ical', 'Zusätzlich iCal-Abo für andere Kalender']].map(([k, l]) => tg(s.cal[k], l,", "['ical', 'Zusätzlich iCal-Abo für andere Kalender']]).map(([k, l]) => tg(s.cal[k], l,")
code = sub(code, "vtr: (typeof ecVertr", "_ol: (typeof ecOlInit === 'function' ? ecOlInit(this) : ''), vtr: (typeof ecVertr")

# --- Excel-Import: .xlsx liest der Server ---
code = sub(code, r"if (/\.xlsx?$/i.test(f.name)) return this.setState({ impMsg: '.xlsx kann der Entwurf nicht lesen.", "if (/\.xlsx?$/i.test(f.name) && " + REAL + ") { this.setState({ impMsg: '„' + f.name + '“ wird gelesen …' }); const fd = new FormData(); fd.append('datei', f, f.name); fetch('api/v1/import/xlsx', { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json().then(j => [r.ok, j])).then(([ok, j]) => (ok ? this.setState({ impRaw: j.text, impMap: {}, impOff: {}, impDone: false, impMsg: '„' + f.name + '“ gelesen: Blatt „' + j.blatt + '“, ' + j.zeilen + ' Zeilen' + (j.blaetter.length > 1 ? ' (weitere Blätter: ' + j.blaetter.filter(b => b !== j.blatt).join(', ') + ')' : '') + '. Prüfe unten die Spaltenzuordnung.' }) : this.setState({ impMsg: j.fehler || j.detail || 'Die Excel-Datei konnte nicht gelesen werden.' }))).catch(() => this.setState({ impMsg: 'Server nicht erreichbar, bitte später erneut versuchen.' })); return; }\n        if (/\.xlsx?$/i.test(f.name)) return this.setState({ impMsg: '.xlsx kann der Entwurf nicht lesen.")
tpl = sub(tpl, 'accept=".csv,.txt,.tsv" onInput="{{imp.pickFile}}"', 'accept=".xlsx,.csv,.txt,.tsv" onInput="{{imp.pickFile}}"')
tpl = sub(tpl, '.xlsx direkt hochladen kommt in der echten App (Server liest die Datei). Kopieren und Einfügen funktioniert schon hier.', '<sc-if value="{{ecDemo}}" hint-placeholder-val="{{true}}">.xlsx direkt hochladen kommt in der echten App (Server liest die Datei). Kopieren und Einfügen funktioniert schon hier.</sc-if><sc-if value="{{ecReal}}" hint-placeholder-val="{{false}}">Excel-Datei (.xlsx), CSV oder Zellen kopieren und einfügen. Bei mehreren Blättern nimmt das Cockpit das erste mit Inhalt.</sc-if>')
# --- eindeutige Projektkennungen (mehrere Nutzer legen unabhängig Projekte an) ---
code = sub(code, "const key = 'u' + UP.length + '_' + (s.rev || 0),", "const key = " + REAL + " ? 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) : 'u' + UP.length + '_' + (s.rev || 0),")
code = sub(code, "const key = 'u' + Date.now().toString(36), words = a.titel", "const key = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), words = a.titel")
# --- Kontoart: Privatperson (ohne Firma) hat keine Teams, keine Freigaben durch Chefs, keine Anträge ---
PRIV = "(" + REAL + " && !window.EC_FIRMA)"
code = sub(code, "teams: !h.teams", "teams: !h.teams && !" + PRIV)
code = sub(code, "navOpts: [['projekte', 'Projekte'], ['teams', 'Teams'],", "navOpts: [['projekte', 'Projekte']].concat(" + PRIV + " ? [] : [['teams', 'Teams']]).concat([")
code = sub(code, "['berichte', 'Berichte'], ['eingang', 'Posteingang']].map(([k, l]) => { const on = !(s.navHide || {})[k];", "['berichte', 'Berichte'], ['eingang', 'Posteingang']]).map(([k, l]) => { const on = !(s.navHide || {})[k];")
code = sub(code, "forBtns: [['ich', 'Ich'], ['andere', 'Eine Person'], ['team', 'Ein Team']]", "forBtns: [['ich', 'Ich'], ['andere', 'Eine Person']].concat(" + PRIV + " ? [] : [['team', 'Ein Team']])")
code = sub(code, "const mode = toTeam ? 'teamq' : !forOther ? 'ich' : (inProj ? 'projekt' : (bossOf === 'Du' ? 'chef' : (TEAM_OF[target] === TEAM_OF['Du'] ? 'team' : 'extern')));",
           "const mode = " + PRIV + " ? (!forOther || toTeam ? 'ich' : 'projekt') : toTeam ? 'teamq' : !forOther ? 'ich' : (inProj ? 'projekt' : (bossOf === 'Du' ? 'chef' : (TEAM_OF[target] === TEAM_OF['Du'] ? 'team' : 'extern')));")
code = sub(code, "const rViews = rOrd.order.filter(k => !rOrd.hide[k])", "const rViews = rOrd.order.filter(k => !rOrd.hide[k] && !(" + PRIV + " && k === 'kapazitaet'))")
code = sub(code, "projects: projectsAll,", "ecPriv: " + PRIV + ", projects: projectsAll,")
code = sub(code, "teams: s.screen === 'teams'", "teams: s.screen === 'teams' && !" + PRIV)
tpl = sub(tpl, '                <div><div style="font-size: 12px; font-weight: 600; color: {{t.muted}}; margin-bottom: 4px">Vertretung bei Abwesenheit</div>', '                <div class="ec-firm-only"><div style="font-size: 12px; font-weight: 600; color: {{t.muted}}; margin-bottom: 4px">Vertretung bei Abwesenheit</div>')
# --- V-Modell für eigene Projekte: Ansicht aus den eigenen Phasen statt Beispieldaten ---
code = sub(code, "const vnodes = VN.map(v => {", "const VNx = " + REAL + " && ecIsOwnV(this, s.proj) ? ecVNodes(this, s.proj) : VN; const vnodes = VNx.map(v => {")
code = sub(code, "open: () => this.setState({ panel: { kind: 'vnode', id: v.id, from: 'vmodel' } }) };", "open: () => (v.nodeId ? this.openNode(v.nodeId, 'planung') : this.setState({ panel: { kind: 'vnode', id: v.id, from: 'vmodel' } })) };")
code = sub(code, "const vlinks = VN.filter(v => v.side === 'L').map(v => { const r = VNODE[v.pair];", "const vlinks = VNx.filter(v => v.side === 'L' && v.pair).map(v => { const r = VNx.find(z => z.id === v.pair) || VNODE[v.pair];")
# --- Abmelden-Knopf in der Kopfzeile, rechts neben der Glocke ---
code = sub(code, "projects: projectsAll,", "ecLogoutGo: () => { if (typeof window !== 'undefined' && window.ecLogout) window.ecLogout(); }, projects: projectsAll,")
tpl = sub(tpl, '      <button onClick="{{openNew}}" style="display: flex; align-items: center; gap: 6px; height: 40px;', '      <sc-if value="{{ecReal}}" hint-placeholder-val="{{false}}"><button onClick="{{ecLogoutGo}}" aria-label="Abmelden" title="Abmelden" style="width: 40px; height: 40px; padding: 0; border-radius: 8px; border: 1px solid {{t.border}}; background: {{t.surface}}; color: {{t.text}}; display: flex; align-items: center; justify-content: center; cursor: pointer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="M16 17l5-5-5-5"></path><path d="M21 12H9"></path></svg></button></sc-if>\n      <button onClick="{{openNew}}" style="display: flex; align-items: center; gap: 6px; height: 40px;')
# --- Verwaltung nur für Haupt-Admin und Firmen-Admins sichtbar ---
for _h in ('prf.openAdmin', 'inv.openAdmin'):
    tpl = tpl.replace('<button onClick="{{' + _h + '}}"', '<button class="ec-admin-only" onClick="{{' + _h + '}}"')
# --- feste Texte der Vorlage: Stand-Datum, Berichtswoche, Beispielprojekte ---
code = sub(code, "projects: projectsAll,", "ecHeute: TODAY_DE, ecKwNow: " + KWNOW + ", projects: projectsAll,")
tpl = tpl.replace('Stand 13.11.2026', 'Stand {{ecHeute}}')
tpl = sub(tpl, '<h2 style="margin: 0; font-size: 18px">Statusbericht KW 46</h2>', '<h2 style="margin: 0; font-size: 18px">Statusbericht {{ecKwNow}}</h2>')
tpl = sub(tpl, 'Passend zu deinen nächsten Schritten in SM42 (Gate G2, dann Aufbau) und Retrofit Linie 2', '<sc-if value="{{ecDemo}}" hint-placeholder-val="{{true}}">Passend zu deinen nächsten Schritten in SM42 (Gate G2, dann Aufbau) und Retrofit Linie 2</sc-if><sc-if value="{{ecReal}}" hint-placeholder-val="{{false}}">Passend zu deinen laufenden Projekten</sc-if>')

# --- Einladungslinks beim Server anmelden ---
code = sub(code, "  invEncode(o) { try {", "  invEncode(o) { if (" + REAL + " && window.ecSync) window.ecSync.invite(o); try {")
code = sub(code, "  invBase() { try { return location.origin + location.pathname; }", "  invBase() { try { return location.origin + location.pathname.replace(/index\\.html$/, ''); }")

# --- Hinweise des Entwurfs ---
tpl = tpl.replace('Farben, Dunkelmodus und Dichte über „Tweaks“. ', '')
tpl = tpl.replace('Klickbarer Entwurf mit Beispieldaten. Sprache, Hell/Dunkel und Profil: oben rechts auf dein Profilbild klicken.', 'Profil, Sprache und Darstellung: oben rechts auf dein Profilbild klicken.')
code = code.replace("'https://cockpit.ejot.local/' + this.kenn(x)", "(typeof location !== 'undefined' ? location.origin + location.pathname : '') + '#' + this.kenn(x)")

stamp = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
ver = stamp.replace(' ', '_').replace(':', '')
os.makedirs(OUT, exist_ok=True)
EXPORT = "window.__ec = { TASKS, TASK, PMEMBERS, PK_OF, PL_OF, PCODE, PNAME_OF, NODE, PARENT, PTREE_OF, FILE_URL, AV, DIR, NT_PEOPLE, TEAMS, INBOX, WISSEN, reset: ecRealReset };"
RESET = io.open(os.path.join(E, 'real', 'reset.js'), encoding='utf-8').read()
io.open(os.path.join(OUT, 'app.js'), 'w', encoding='utf-8', newline='\n').write(
    '/* Engineering Cockpit – App, Stand ' + stamp + ' */\nwindow.__dcComponent = (function () {\n' + code + '\n' + RESET + '\n' + EXPORT + '\nreturn Component;\n})();\n')
for f in ('dc-runtime.js',):
    shutil.copy(os.path.join(E, f), os.path.join(OUT, f))
# Fehler in der Oberfläche an den Server melden (Meldung, Stack, Ansicht), höchstens 5 je Seitenaufruf
_rt = io.open(os.path.join(OUT, 'dc-runtime.js'), encoding='utf-8').read()
_old = "    if (window.console) console.error(er);\n"
assert _rt.count(_old) == 1
_rt = _rt.replace(_old, _old + "    try { window.__ecErrN = (window.__ecErrN || 0) + 1; var k0 = String(er && er.message || er); window.__ecErrSeen = window.__ecErrSeen || {}; if (window.__ecErrN <= 5 && !window.__ecErrSeen[k0]) { window.__ecErrSeen[k0] = 1; var a0 = window.dcApp, s0 = a0 && a0.state || {}; var p0 = s0.proj || s0.upSel || ''; fetch('api/v1/clientfehler', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg: k0.slice(0, 500), stack: String(er && er.stack || '').slice(0, 2500), screen: s0.screen, proj: p0, ptab: s0.ptab, upTab: s0.upTab, planV: (s0.upPlanV || {})[p0], mview: JSON.stringify(s0.mview || {}).slice(0, 400), panel: JSON.stringify(s0.panel || null).slice(0, 200), url: location.hash }) }).catch(function () {}); } } catch (e2) { /* Meldung ist nur Hilfe */ }\n")
io.open(os.path.join(OUT, 'dc-runtime.js'), 'w', encoding='utf-8', newline='\n').write(_rt)
for f in ('sync.js', 'boot.js', 'admin.html', 'favicon.png'):
    shutil.copy(os.path.join(E, 'real', f), os.path.join(OUT, f))
vend = os.path.join(ROOT, 'vendor')
if os.path.isdir(vend):
    shutil.copytree(vend, os.path.join(OUT, 'vendor'), dirs_exist_ok=True)

LOGIN = '''<div id="login" hidden>
  <form id="lg-form" autocomplete="on" novalidate>
    <div class="lg-brand"><span class="lg-logo">EC</span></div>
    <h1 id="lg-title">Willkommen zurück</h1>
    <p id="lg-sub"></p>
    <div id="lg-who" hidden><span id="lg-who-mail"></span><button type="button" id="lg-who-edit" class="lg-link">Bearbeiten</button></div>
    <div id="lg-firmsso" hidden></div>
    <div id="lg-name-row" class="lg-field"><input id="lg-name" autocomplete="name" placeholder="Vor- und Nachname" aria-label="Vor- und Nachname"></div>
    <div id="lg-email-row" class="lg-field"><input id="lg-email" type="email" autocomplete="username" placeholder="E-Mail-Adresse" aria-label="E-Mail-Adresse"></div>
    <div id="lg-pw-row" class="lg-field"><input id="lg-pw" type="password" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort"></div>
    <div id="lg-pw2-row" class="lg-field"><input id="lg-pw2" type="password" autocomplete="new-password" placeholder="Passwort wiederholen" aria-label="Passwort wiederholen"></div>
    <button id="lg-forgot" type="button" class="lg-link lg-left">Passwort vergessen?</button>
    <div id="lg-msg" role="alert"></div>
    <button id="lg-go" type="submit">Weiter</button>
    <p id="lg-switch-row" class="lg-alt"><span id="lg-switch-txt"></span> <button id="lg-switch" type="button" class="lg-link"></button></p>
    <p class="lg-alt" style="font-size:12px">Mit der Registrierung gilt die <a href="datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a>. · <a href="impressum" target="_blank" rel="noopener">Impressum</a></p>
    <div id="lg-sso" hidden></div>
    <p class="lg-foot">Engineering Cockpit · Version 1.0</p>
  </form>
</div>'''
CSS = '''<style>
body{background:#FFFFFF}
#dc-loading{font:15px 'Segoe UI',system-ui,sans-serif;color:#444;padding:40px}
#login{min-height:100vh;display:flex;align-items:center;justify-content:center;font:15px 'Segoe UI',system-ui,sans-serif;color:#1B1B1B;padding:24px 16px;box-sizing:border-box;background:#FFFFFF}
#login[hidden],#app[hidden],#login [hidden]{display:none!important}
#lg-form{width:100%;max-width:340px;display:flex;flex-direction:column;gap:12px}
.lg-brand{display:flex;justify-content:center;margin-bottom:18px}.lg-logo{width:84px;height:84px;object-fit:contain;border-radius:16px;color:#0F6CBD;font-weight:700;font-size:28px;display:flex;align-items:center;justify-content:center}
#lg-title{margin:0 0 6px;font-size:30px;font-weight:700;text-align:center;letter-spacing:-.3px}
#lg-sub{margin:0 0 4px;color:#616161;text-align:center;font-size:14px;line-height:1.45}
#lg-sub:empty{display:none}
.lg-field input{width:100%;height:52px;padding:0 16px;border:1px solid #C2C2C2;border-radius:8px;font:inherit;box-sizing:border-box;background:#fff;color:#1B1B1B}
.lg-field input:focus{outline:none;border-color:#0F6CBD;box-shadow:0 0 0 1px #0F6CBD}
#lg-who{display:flex;align-items:center;gap:8px;height:52px;padding:0 16px;border:1px solid #C2C2C2;border-radius:8px;box-sizing:border-box}
#lg-who-mail{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lg-go{height:52px;border:0;border-radius:8px;background:#0F6CBD;color:#fff;font:inherit;font-weight:600;cursor:pointer;margin-top:4px}#lg-go:hover{background:#115EA3}#lg-go:disabled{opacity:.6}
.lg-link{border:0;background:none;color:#0F6CBD;font:inherit;cursor:pointer;padding:0}.lg-link:hover{text-decoration:underline}
.lg-left{align-self:flex-start;font-size:14px}
.lg-alt{margin:2px 0 0;text-align:center;font-size:14px;color:#424242}
#lg-msg{color:#C50F1F;font-size:14px;font-weight:600}#lg-msg:empty{display:none}#lg-msg.ok{color:#0E700E}
#lg-sso{display:flex;flex-direction:column;gap:10px}
.lg-or{display:flex;align-items:center;gap:12px;color:#616161;font-size:12px;margin:10px 0 4px;text-transform:uppercase}.lg-or:before,.lg-or:after{content:'';flex:1;height:1px;background:#D1D1D1}
.lg-sso-btn{display:flex;align-items:center;gap:14px;height:52px;padding:0 18px;border:1px solid #C2C2C2;border-radius:8px;color:#1B1B1B;background:#fff;text-decoration:none;font:inherit;box-sizing:border-box;cursor:pointer;width:100%;text-align:left}
.lg-sso-btn:hover{background:#F5F5F5}.lg-firm{border-color:#0F6CBD;font-weight:600}#lg-firmsso{display:flex;flex-direction:column;gap:8px}.lg-ic{width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;flex:none}
.lg-foot{margin:18px 0 0;color:#9E9E9E;font-size:12px;text-align:center}
.ec-priv .ec-firm-only{display:none!important}
.ec-no-abs .ec-abs{display:none!important}
body:not(.ec-is-admin) .ec-admin-only{display:none!important}
@media (prefers-color-scheme:dark){body,#login{background:#1F1F1F;color:#F0F0F0}.lg-field input,#lg-who,.lg-sso-btn{background:#292929;color:#F0F0F0;border-color:#5C5C5C}.lg-sso-btn:hover{background:#333}#lg-sub,.lg-alt{color:#C8C8C8}.lg-apple{fill:#F0F0F0}}
</style>'''
CSS = CSS.replace('</style>', '.ec-l1 .ec-thead,.ec-l1 .ec-trow{grid-template-columns:48px 44px minmax(220px,1fr)!important}.ec-l1 .ec-thead>:nth-child(n+4),.ec-l1 .ec-trow>:nth-child(n+4){display:none!important}.ec-l1 .ec-tlist,.ec-l2 .ec-tlist{min-width:0!important}.ec-l2 .ec-thead,.ec-l2 .ec-trow{grid-template-columns:48px 44px minmax(220px,1fr) 150px 130px!important}.ec-l2 .ec-thead>:nth-child(5),.ec-l2 .ec-thead>:nth-child(6),.ec-l2 .ec-thead>:nth-child(7),.ec-l2 .ec-trow>:nth-child(5),.ec-l2 .ec-trow>:nth-child(6),.ec-l2 .ec-trow>:nth-child(7){display:none!important}</style>', 1)
CSS = CSS.replace('</style>', '.lg-firm-hint{padding:10px 12px;border-radius:10px;border:1px solid #C19C00;background:rgba(193,156,0,.08);font-size:13px;line-height:1.45;margin-bottom:10px}</style>', 1)
CSS = CSS.replace('</style>', '''/* Touch-Geräte: Tippflächen mindestens 44 px (Handschuhe, Werkhalle); Desktop bleibt kompakt */
@media (pointer: coarse) {
  button, [role="tab"], select, a.lg-link, summary { min-height: 44px !important; }
  button { min-width: 44px !important; }
  input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea { min-height: 44px !important; font-size: 16px !important; }
  input[type="checkbox"], input[type="radio"] { width: 22px !important; height: 22px !important; }
}
</style>''')
_lm = re.search(r'src="(data:image/[a-z]+;base64,[^"]+)"', tpl)
LOGO = _lm.group(1) if _lm else ''
if LOGO:
    LOGIN = LOGIN.replace('<span class="lg-logo">EC</span>', '<img class="lg-logo" src="' + LOGO + '" alt="Engineering Cockpit">')
html = '''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Engineering Cockpit</title>
<link rel="icon" type="image/png" href="favicon.png">
''' + helmet.strip() + '\n' + CSS + '''
<script>window.EC_REAL = true; (function () { var d = new Date(); window.EC_TODAY = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })(); window.__dcProps = ''' + json.dumps(props) + ''';</script>
</head>
<body>
''' + LOGIN + '''
<div id="app" hidden></div>
<template id="dc-template">''' + tpl + '''</template>
<script src="dc-runtime.js?v=''' + ver + '''"></script>
<script src="app.js?v=''' + ver + '''"></script>
<script src="sync.js?v=''' + ver + '''"></script>
<script src="boot.js?v=''' + ver + '''"></script>
</body>
</html>
'''
io.open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
print('web gebaut:', OUT, '| Stand', stamp, '| app.js', round(len(code) / 1e6, 2), 'MB')
# Speicher-Prüfung: jedes Zustandsfeld muss gespeichert werden oder als reine Anzeige markiert sein
import subprocess  # noqa: E402
import sys  # noqa: E402
_chk = subprocess.run([sys.executable, os.path.join(E, 'real', 'check_sync.py')], capture_output=True, text=True, encoding='utf-8')
print(('WARNUNG – ' if _chk.returncode else '') + 'Speicher-Prüfung: ' + (_chk.stdout or _chk.stderr).strip())
# Syntax-Prüfung von app.js (Node aus VS Code, falls vorhanden)
_code_exe = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'Microsoft VS Code', 'Code.exe')
if os.path.exists(_code_exe):
    _syn = subprocess.run([_code_exe, '--check', os.path.join(OUT, 'app.js')], capture_output=True, text=True, encoding='utf-8', errors='replace', env=dict(os.environ, ELECTRON_RUN_AS_NODE='1'))
    print('Syntax-Prüfung app.js: ' + ('ok' if _syn.returncode == 0 else 'FEHLER\n' + (_syn.stderr or _syn.stdout)[:800]))
    if _syn.returncode:
        sys.exit(1)
