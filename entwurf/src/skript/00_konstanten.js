
const DAY = 86400000;
function D(s) { const p = String(s || (typeof EC_TODAY !== 'undefined' ? EC_TODAY : '2026-11-13')).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
const TODAY_ISO = (typeof EC_REAL !== 'undefined' && EC_REAL) ? EC_TODAY : '2026-11-13'; const TODAY = D(TODAY_ISO); const TODAY_DM = fmt(TODAY), TODAY_DE = fmt(TODAY) + TODAY.getFullYear();
// Voreingestelltes Datum: in der Vorschau fest (Beispieldaten), im Echtbetrieb heute + plus Tage
function ecDatumOder(demoIso, plus) { if (typeof EC_REAL === 'undefined' || !EC_REAL) return demoIso; const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + (plus || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
// ISO-Kalenderwoche (für Berichte und Exporte, im Echtbetrieb wie in der Vorlage)
function ecIsoKw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), n = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - n + 3); const f = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((t - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7); }
const START = D('2026-09-01');
const END = D('2027-02-01');
const SPAN = Math.round((END - START) / DAY);
function dd(a, b) { return Math.round((b - a) / DAY); }
function fmt(d) { return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.'; }
function pct(n) { return (Math.round(n * 100) / 100) + '%'; }
// Stundensatz je Projekt (€ je Stunde, optional): steht am Projekt (uprojs, Feld „stundensatz“). Ohne gültigen Wert (> 0) gilt: kein Satz.
function ecRate(u) { const v = u && typeof u.stundensatz === 'number' ? u.stundensatz : 0; return isFinite(v) && v > 0 ? v : 0; }
// Eingabe wie „90“, „85,50“ oder „1.250,5“ lesen: Zahl oder null (leer = kein Satz), NaN (ungültig)
function ecRateParse(txt) { const x = String(txt == null ? '' : txt).replace(/[\s€]|\/h|je Stunde/g, ''); if (!x) return null; const n = /,/.test(x) ? +x.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(x) ? +x.replace(/\./g, '') : +x); return isFinite(n) && n > 0 && n <= 10000 ? Math.round(n * 100) / 100 : NaN; }
function ecEur(v) { return Math.round(v).toLocaleString('de-DE') + ' €'; }

const GREEN = '#107C10', RED = '#C50F1F';
const BUCKET = { 'Backlog': '#5C5C5C', 'Fokus': '#0F6CBD', 'Warten auf': '#A33F06', 'Erledigt': GREEN };
if (typeof document !== 'undefined' && !window.__ecKeys) { window.__ecKeys = true;
  document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.altKey || String(e.key).toLowerCase() !== 'm') return; e.preventDefault();
    if (e.shiftKey) { const b = document.querySelector('[aria-label="KI-Assistent"]'); if (b) b.click(); return; }
    const f = document.getElementById('suche'); if (f) { f.focus(); if (f.select) f.select(); } });
  // Enter bestätigt Eingaben: in einem einzeiligen Feld klickt Enter den passenden Knopf daneben (Hinzufügen, Anlegen, Speichern …),
  // in mehrzeiligen Feldern Strg/Cmd+Enter. Felder mit eigenem Enter-Handler (Chat, Retro, Kanban …) bleiben unberührt.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || e.defaultPrevented || e.altKey || e.shiftKey) return;
    const t = e.target; if (!t || !t.tagName || (t.__h && t.__h.keydown)) return;
    const tag = t.tagName, ty = String(t.type || 'text').toLowerCase();
    if (tag === 'TEXTAREA') { if (!(e.ctrlKey || e.metaKey)) return; }
    else if (tag !== 'INPUT' || (e.ctrlKey || e.metaKey) || !['text', 'search', 'email', 'number', 'date', 'time', 'datetime-local', 'url', 'tel', 'password'].includes(ty) || t.id === 'suche') return;
    // eindeutige Bestätigung (überall bis zum Dialogrand) vor schwachen Knöpfen („+“, „OK“ – nur direkt neben dem Feld)
    const STARK = /hinzuf|anlegen|speichern|übernehmen|erstellen|eintragen|bestätigen|senden|einreichen|anmelden|registrieren|weiter/i;
    const SCHWACH = /hinzu\b|^\s*\+|^\s*ok\s*$|^\s*✓/i;
    const NEIN = /löschen|entfernen|abbrechen|schließen|✕|×|zurück/i;
    const sichtbar = b => !b.disabled && b.offsetParent !== null;
    const txt = b => (b.textContent || b.getAttribute('aria-label') || '').trim();
    // Hauptknopf = farbiger Hintergrund mit heller Schrift (z. B. „Projekt anlegen“), nicht Nebenaktionen wie „Lieber mit Freigabe einreichen“
    const rgb = v => (String(v).match(/[\d.]+/g) || []).map(Number);
    const haupt = b => { const cs = getComputedStyle(b), f = rgb(cs.color), g = rgb(cs.backgroundColor); const hell = x => x.length >= 3 && x[0] + x[1] + x[2] > 600;
      return hell(f) && g.length >= 3 && (g.length < 4 || g[3] > 0.5) && !hell(g); };
    let c = t.parentElement, ziel = null;
    for (let i = 0; c && i < 8 && !ziel; i++, c = c.parentElement) {
      const nach = [...c.querySelectorAll('button')].filter(b => sichtbar(b) && !NEIN.test(txt(b)) && (t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      // direkt neben dem Feld: nach Text; weiter außen: nur ein Hauptknopf
      if (nach.length) ziel = i <= 1 ? (nach.find(b => STARK.test(txt(b))) || nach.find(b => SCHWACH.test(txt(b))) || (nach.length === 1 ? nach[0] : null))
        : (nach.find(b => haupt(b) && STARK.test(txt(b))) || null);
      if (c.getAttribute && (c.getAttribute('role') === 'dialog' || c.tagName === 'FORM')) break;
    }
    if (ziel) { e.preventDefault(); ziel.click(); setTimeout(() => { if (document.contains(t) && !t.disabled) t.focus(); }, 0); }
  });
  // Fachbegriffe erklären: Elemente mit QG, AKV, Stacey … bekommen einen Tooltip (nur title, die Struktur bleibt unverändert)
  const GLOSSAR = [
    [/\b(QG\d[\d.]*|Quality Gates?)\b/, 'Quality Gate: Prüfpunkt am Ende einer Phase. Erst nach der Freigabe geht es in die nächste Phase.'],
    [/\bAKV\b/, 'AKV: Aufgaben, Kompetenzen, Verantwortung – wer was entscheiden und bis zu welchem Betrag freigeben darf.'],
    [/\bRACI\b/, 'RACI: Wer macht es (Responsible), wer entscheidet (Accountable), wer wird gefragt (Consulted), wer informiert (Informed).'],
    [/\bStacey/, 'Stacey-Matrix: Hilft bei der Wahl des Vorgehens – wie klar sind Anforderungen und Technik? Klar: Gantt (Wasserfall); unklar: agil.'],
    [/\bLPA\b/, 'LPA (Layered Process Audit): Prozessaudits auf mehreren Führungsebenen; Maßnahmen kommen als Aufgaben ins Cockpit.'],
    [/\b(EVM|Earned Value|Termintreue|Kostentreue)\b/, 'Earned Value: vergleicht Plan, tatsächlich Erreichtes und Kosten und rechnet daraus eine Prognose für Ende und Gesamtkosten.'],
    [/\bWIP\b/, 'WIP-Limit (Work in Progress): höchstens so viele Karten gleichzeitig in dieser Spalte – erst fertig machen, dann Neues anfangen.'],
    [/\bV-Modell\b/, 'V-Modell: links von Anforderungen bis Umsetzung, rechts die passenden Tests je Ebene bis zur Abnahme.'],
    [/\b(Change Requests?|CR\d+)\b/, 'Change Request: Änderungsantrag mit Folgen für Kosten und Termine; nach Genehmigung als Nachtrag in den Finanzen.'],
    [/\bLastenheft\b/, 'Lastenheft: Was der Auftraggeber will (Anforderungen).'],
    [/\bPflichtenheft\b/, 'Pflichtenheft: Wie der Auftragnehmer die Anforderungen umsetzt.'],
    [/\bBurndown\b/, 'Burndown: Wie viel Arbeit im Sprint noch offen ist, Tag für Tag.']];
  let glTimer = 0;
  const glossar = () => { glTimer = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, k = 0;
    while ((n = w.nextNode()) && k < 4000) { k++;
      const v = n.nodeValue; if (!v || v.length > 300 || !/[A-ZÄÖÜ]/.test(v)) continue;
      const el = n.parentElement; if (!el || el.title || el.closest('input,textarea,script,style,[contenteditable]')) continue;
      const g = GLOSSAR.find(([re]) => re.test(v)); if (g) el.title = g[1]; } };
  new MutationObserver(() => { if (!glTimer) glTimer = setTimeout(glossar, 400); }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
const PCODE = { 'SM42 Schraubstation': 'SM42', 'Retrofit Linie 2': 'RL2', 'Prüfstand Drehmoment': 'PD', 'Instandhaltung Halle 2': 'IH', 'Ohne Projekt': 'ICH', 'MES-Anbindung Halle 1': 'MES' }, KCNT = {};
const LNK_SEED = { t12: [['blockiert durch', 't1']] };
const HIST_SEED = { 't:t1': [['12.11. 15:40', 'T. Brandt', 'Angelegt', '', 'Stromlaufplan Schutztür freigeben'], ['12.11. 15:42', 'T. Brandt', 'Verantwortlich', 'T. Brandt', 'Du'], ['' + TODAY_DM + ' 08:05', 'Du', 'Bucket', 'Backlog', 'Fokus']], 'n:m42': [['04.11. 10:20', 'Du', 'Ende', '27.11.', '04.12.'], ['11.11. 14:05', 'L. Wagner', 'Doku', '', 'Grundgestell geliefert']] };
const ARB_T = [['aufgaben', '☰', 'Meine Aufgaben', false], ['fokus', '★', 'Fokus', true], ['tag', '🕘', 'Mein Tag planen', true], ['besprechung', '🗒', 'Besprechungsnotizen', true], ['abwesenheit', '🏖', 'Abwesenheit', true]];
const PRIO = { 'Dringend': '#C50F1F', 'Hoch': '#5B2D90', 'Mittel': '#0E6E7A', 'Niedrig': '#5C5C5C' }; const PRIO0 = Object.assign({}, PRIO);
// Vorgangstypen (Feld „art“ an der Aufgabe, fehlt = Aufgabe) und Schweregrad für Bugs (Feld „sev“)
// „task“ ist kein wählbarer Typ: Er ergibt sich aus der Zuordnung zu einer User Story (Feld usOf). „story“ ergibt sich bei Scrum aus us (eigene Projekte) bzw. story (Beispieldaten).
const VTYP = { aufgabe: ['Aufgabe', '☑', '#0F6CBD'], story: ['User Story', '📗', '#107C10'], task: ['Task', '☐', '#5C5C5C'], bug: ['Bug', '🐞', '#C50F1F'], epic: ['Epic', '⚡', '#8764B8'] };
const VTYP_WAHL = ['aufgabe', 'story', 'bug', 'epic'];
const SEV = { 'Blocker': '#750B1C', 'Kritisch': '#C50F1F', 'Normal': '#CA5010', 'Gering': '#5C5C5C' };
const ecArt = x => (!x ? 'aufgabe' : (x.us || x.story ? 'story' : (x.usOf ? 'task' : (VTYP_WAHL.includes(x.art) ? x.art : 'aufgabe'))));
const ecArtVorsilbe = title => { const m = /^\s*(bug|fehler|story|epic|aufgabe|task)\s*:\s*/i.exec(String(title || '')); return m ? [{ bug: 'bug', fehler: 'bug', story: 'story', epic: 'epic', aufgabe: 'aufgabe', task: 'aufgabe' }[m[1].toLowerCase()], String(title).slice(m[0].length)] : [null, String(title || '')]; };
const ecArtTitel = x => (ecArt(x) === 'aufgabe' ? '' : VTYP[ecArt(x)][1] + ' ') + (x ? x.title : '');
// Releases (S4): Release-Notes als Markdown aus den erledigten Vorgängen, nach Typ gruppiert
const ecArtRel = x => (ecArt(x) === 'task' ? 'aufgabe' : ecArt(x));
const REL_GRP = [['bug', '🐞 Behobene Fehler'], ['story', '📗 Neue Funktionen'], ['epic', '⚡ Epics'], ['aufgabe', '☑ Weitere Änderungen']];
const ecDatDE = iso => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || '')) ? String(iso).slice(8, 10) + '.' + String(iso).slice(5, 7) + '.' + String(iso).slice(0, 4) : '');
function ecReleaseNotes(r, erledigt, kenn) {
  const zeile = x => { const k = kenn ? kenn(x) : ''; return '- ' + (k ? k + ' ' : '') + String(x.title || '').replace(/\s+/g, ' ').trim(); };
  let md = '## ' + (r.name || 'Release') + (r.frei ? ' · ' + ecDatDE(r.frei) : '') + '\n';
  if (r.notiz) md += '\n' + String(r.notiz).trim() + '\n';
  REL_GRP.forEach(([k, l]) => { const xs = erledigt.filter(x => ecArtRel(x) === k); if (xs.length) md += '\n### ' + l + '\n' + xs.map(zeile).join('\n') + '\n'; });
  if (!erledigt.length) md += '\nNoch keine erledigten Vorgänge.\n';
  return md;
}
// Nächster Versionsname: v1.2 → v1.3, 2.0.4 → 2.0.5, sonst leer
const ecNaechsteVersion = name => { const m = /^(.*?)(\d+)(\D*)$/.exec(String(name || '')); return m ? m[1] + (parseInt(m[2], 10) + 1) + m[3] : ''; };
const LABELS = [['mech', 'Mechanik', '#0F6CBD'], ['elek', 'Elektrik', '#C19C00'], ['sw', 'Software', '#0E7A6E'], ['kunde', 'Kunde', '#5B2D90'], ['eink', 'Einkauf', '#A33F06'], ['sich', 'Sicherheit', '#C50F1F']];
const LBL_SEED = { t1: ['elek', 'sich'], t2: ['eink'], t3: ['sw'], t12: ['mech'] };
// Eigene Felder je Projekt (REQ-KERN-004): [Schlüssel, Name, Zeichen, Beispiel]. Der Server prüft Typ und Werte (server/regeln.py, _eigene_felder).
const CF_TYP = [['text', 'Text', 'Aa', 'z. B. Schaltplan-Nr.'], ['zahl', 'Zahl', '#', 'z. B. Drehmoment'], ['datum', 'Datum', '📅', 'z. B. Liefertermin'], ['auswahl', 'Auswahl', '▾', 'z. B. Gewerk'],
  ['person', 'Person', '👤', 'z. B. Prüfer'], ['ja', 'Ja/Nein', '✓', 'z. B. Sicherheitsrelevant'], ['link', 'Link', '🔗', 'z. B. Zeichnung im PDM']];
const CF_MAX = 30;
const CF_SEED = { sm42: [{ id: 'cfsp', name: 'Schaltplan-Nr.', typ: 'text', liste: true }, { id: 'cfsps', name: 'SPS-Baustein', typ: 'auswahl', opts: ['FB10 Schutztür', 'FB20 Schrauber', 'FB30 Förderband'] }, { id: 'cfnm', name: 'Drehmoment', typ: 'zahl', einheit: 'Nm' }] };
const CF_WERT_SEED = { t1: { cfsp: 'E-104', cfsps: 'FB10 Schutztür' }, t12: { cfnm: 12.5 } };
const CHK_SEED = { t1: [['Schutztürkreis K3 prüfen', true], ['Schutztürkreis K7 prüfen', false], ['Anmerkungen ins PDF', false], ['Freigabe an T. Brandt', false]], t3: [['Testfälle aus Lastenheft', true], ['Simulation PLCSIM', true], ['Test an der Maschine', false]] };
const PROJCOL = { 'SM42 Schraubstation': '#0F6CBD', 'Retrofit Linie 2': '#0E7A6E', 'Instandhaltung Halle 2': '#A33F06', 'Team Automatisierung': '#5B2D90' };
// Schnellerfassung: Termin und Person aus dem Titel („Angebot prüfen morgen @Keller“, „Bericht bis Freitag“, „Abnahme 12.12.“)
function ecQuickParse(title) {
  let t = ' ' + String(title || '') + ' ', due = null, owner = null, art = null;
  { const [a0, rest] = ecArtVorsilbe(title); if (a0) { art = a0; t = ' ' + rest + ' '; } }
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const tag = n => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()); d.setDate(d.getDate() + n); return d; };
  const weg = re => { t = t.replace(re, ' '); };
  const WT = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
  let m;
  if ((m = /\s(?:bis |am )?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,;])/i.exec(t))) {
    let y = m[3] ? +m[3] : TODAY.getFullYear(); if (y < 100) y += 2000;
    let d = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && d < tag(0)) d = new Date(y + 1, +m[2] - 1, +m[1]);
    if (d.getMonth() === +m[2] - 1) { due = iso(d); weg(m[0]); }
  }
  if (!due && (m = /\s(?:bis |am )?(übermorgen|morgen|heute)(?=[\s,;.!?])/i.exec(t))) { due = iso(tag({ heute: 0, morgen: 1, 'übermorgen': 2 }[m[1].toLowerCase()])); weg(m[0]); }
  if (!due && (m = /\s(?:bis |am )?(?:nächsten |kommenden )?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=[\s,;.!?])/i.exec(t))) {
    const z = WT.indexOf(m[1].toLowerCase()), n = ((z - TODAY.getDay() + 7) % 7) || 7; due = iso(tag(n)); weg(m[0]); }
  if (!due && (m = /\s(?:bis )?(?:nächste|kommende) woche(?=[\s,;.!?])/i.exec(t))) { due = iso(tag(((1 - TODAY.getDay() + 7) % 7) || 7)); weg(m[0]); }
  if (!due && (m = /\sin (\d{1,3}) tag(?:en)?(?=[\s,;.!?])/i.exec(t))) { due = iso(tag(+m[1])); weg(m[0]); }
  if ((m = /\s@([A-Za-zÄÖÜäöüß][\wÄÖÜäöüß.-]*(?:\s[A-ZÄÖÜ][\wäöüß-]+)?)/.exec(t))) {
    // echte Benutzer zuerst (im Cockpit-Server), sonst die bekannten Personen der Vorlage; Name, Kürzel oder Namensteil
    const echte = (typeof window !== 'undefined' && Array.isArray(window.EC_USERS) && window.EC_USERS.length) ? window.EC_USERS : null;
    const leute = echte ? echte.map(u => ({ k: u.ich ? 'Du' : u.kuerzel, n: (u.name || '') + ' ' + u.kuerzel })) : Object.keys(typeof AV === 'object' ? AV : {}).map(k => ({ k, n: k }));
    const tok = m[1].toLowerCase().replace(/\.$/, ''), teile = p => p.n.toLowerCase().split(/[\s.]+/).filter(Boolean);
    const p0 = leute.find(p => p.k.toLowerCase() === tok || p.n.toLowerCase().trim() === tok) || leute.find(p => tok.split(/[\s.]+/).filter(Boolean).every(w => teile(p).includes(w)));
    const hit = ['ich', 'du', 'mich', 'mir'].includes(tok) ? 'Du' : (p0 ? p0.k : null);
    if (hit) { owner = hit; weg(m[0]); }
  }
  t = t.replace(/\s{2,}/g, ' ').trim();
  return { title: t || String(title || '').trim(), due, owner, art };
}
const AV = { 'Du': '#5B2D90', 'T. Brandt': '#0E6E7A', 'S. Keller': '#A33F06', 'L. Wagner': '#0F6CBD', 'M. Yilmaz': '#8A3707', 'J. Novak': '#2B5797', 'R. Fischer': '#6B4E16', 'K. Weber': '#0E6E7A', 'A. Schulz': '#5C2E91', 'D. Petrov': '#A4262C', 'P. Hoffmann': '#33691E', 'N. Becker': '#004E8C', 'E. Lang': '#8E562E', 'F. Roth': '#5B5FC7', 'System': '#5C5C5C', 'Kunde': '#3B3A39', 'H. Lorenz': '#4A4A8C' };
function ini(n) { return n === 'Du' ? 'DU' : (n === 'System' ? 'EC' : n.split(/[ .]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase()); }
// Profilbilder: window.EC_FOTO[Kürzel] = Bildadresse vom Server (sichtbar für alle, mit denen man zusammenarbeitet); „Du“ = eigenes Bild aus dem Profil.
// Nur geprüfte Adressen (Server-Pfad oder Bild als data:-URL), weil sie direkt in einer CSS-Angabe landen.
const EC_FOTO_OK = /^(api\/v1\/benutzer\/[\w-]{1,60}\/foto\?v=\w{1,20}|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)$/;
function ecFotoOf(n) { let f = '';
  try { if (n === 'Du') { const a = typeof window !== 'undefined' ? window.dcApp : null, pf = a && a.state && a.state.prof; f = (pf && pf.photo && pf.photoUrl) || ''; }
    else if (typeof window !== 'undefined' && window.EC_FOTO) f = window.EC_FOTO[n] || ''; } catch (e) { f = ''; }
  return typeof f === 'string' && EC_FOTO_OK.test(f) ? f : ''; }
// Hintergrund eines Avatars: Bild (falls vorhanden) über der Personenfarbe; ecIni liefert dann kein Kürzel, damit nichts über dem Bild steht
function ecAv(n, fb) { const c = AV[n] || fb, f = ecFotoOf(n); return f ? c + ' center / cover no-repeat url(' + f + ')' : c; }
function ecIni(n) { return ecFotoOf(n) ? '' : ini(n); }
// Eigenes Profilbild an den Server schicken (nur echte App); leer = entfernen
// Aufwand einer Aufgabe in Stunden: eigene Schätzung; sonst Summe der offenen Checklisten-Punkte (je Punkt seine Zeit, ohne Angabe 1 h);
// sonst 1 h. EC_CHK setzt renderVals auf den aktuellen Stand der Checklisten.
let EC_CHK = {};
function ecEstInfo(x) { if (!x) return { h: 1, src: 'keine' };
  // User Story mit eigenen Tasks: die Arbeit steckt in den Tasks (sonst doppelt gezählt); Story Points sind keine Stunden
  if (x.us) { const kids = TASKS.filter(z => z && z.usOf === x.id); if (kids.length) return { h: kids.reduce((a, z) => a + ecEstH(z), 0), src: 'tasks', n: kids.length }; }
  const e = +EST[x.id] || +x.est; if (e > 0) return { h: e, src: 'eigen' };
  const c = (EC_CHK || {})[x.id]; const off = Array.isArray(c) ? c.filter(z => z && !z.d && !(z.task && TASK[z.task])) : []; // als eigene Aufgabe ausgegliederte Punkte zählen dort
  if (off.length) return { h: off.reduce((a, z) => a + (+z.h > 0 ? +z.h : 1), 0), src: 'checkliste', n: off.length };
  return { h: 1, src: 'keine' }; }
function ecEstH(x) { return ecEstInfo(x).h; }
// Aufgabe eines pausierten oder abgebrochenen Projekts: zählt nicht in die Auslastung
function ecPausiert(app, x) { const pk = x && x.proj ? PK_OF[x.proj] : null; return !!(pk && ((((app && app.state && app.state.psetBy) || {})[pk] || {}).pstatus)); }
// Auslastung: offene Stunden einer Person in der Woche A–B. Es zählt der Arbeitstag („Geplant am“, sonst die Fälligkeit), ohne Schätzung 1 h
// wie überall im Cockpit; Liegengebliebenes (vor dieser Woche geplant, noch offen) zählt in die laufende Woche (first), weil es noch zu tun ist.
function ecWeekH(app, n, A, B, first) { return TASKS.filter(x => x && app.ownerOf(x) === n && !x.zs && !app.isDone(x) && ecEstInfo(x).src !== 'tasks' && !ecPausiert(app, x)).reduce((h, x) => { const d = (app.planOf ? app.planOf(x) : null) || x.due;
  return d && ((d >= A && d <= B) || (first && d < A)) ? h + ecEstH(x) : h; }, 0); }
function ecFotoPush(url) { if (!(typeof EC_REAL !== 'undefined' && EC_REAL) || typeof fetch === 'undefined') return Promise.resolve(true);
  return fetch('api/v1/ich/foto', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ foto: url || '' }) })
    .then(r => r.ok).catch(() => false); }

const TR = {
  de: { start: 'Start', arbeit: 'Meine Arbeit', projekte: 'Projekte', teams: 'Teams', wissen: 'Wissen', berichte: 'Berichte', eingang: 'Posteingang', search: 'Projekte, Aufgaben, Wissen durchsuchen', neu: 'Neu', greeting: 'Guten Morgen', date: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? TODAY.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Freitag, 13. November 2026'), tabs: ['Übersicht', 'Aufgaben', 'Planung', 'Team', 'Analyse', 'Dokumente', 'Finanzen'] },
  en: { start: 'Home', arbeit: 'My work', projekte: 'Projects', teams: 'Teams', wissen: 'Knowledge', berichte: 'Reports', eingang: 'Inbox', search: 'Search projects, tasks, knowledge', neu: 'New', greeting: 'Good morning', date: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? TODAY.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Friday, 13 November 2026'), tabs: ['Overview', 'Tasks', 'Planning', 'Team', 'Analysis', 'Documents', 'Finance'] },
  es: { start: 'Inicio', arbeit: 'Mi trabajo', projekte: 'Proyectos', teams: 'Equipos', wissen: 'Conocimiento', berichte: 'Informes', eingang: 'Bandeja de entrada', search: 'Buscar proyectos, tareas, conocimiento', neu: 'Nuevo', greeting: 'Buenos días', date: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? TODAY.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Viernes, 13 de noviembre de 2026'), tabs: ['Resumen', 'Tareas', 'Planificación', 'Equipo', 'Análisis', 'Documentos', 'Finanzas'] },
  pl: { start: 'Start', arbeit: 'Moja praca', projekte: 'Projekty', teams: 'Zespoły', wissen: 'Wiedza', berichte: 'Raporty', eingang: 'Skrzynka odbiorcza', search: 'Szukaj projektów, zadań, wiedzy', neu: 'Nowy', greeting: 'Dzień dobry', date: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? TODAY.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Piątek, 13 listopada 2026'), tabs: ['Przegląd', 'Zadania', 'Planowanie', 'Zespół', 'Analiza', 'Dokumenty', 'Finanse'] },
  tr: { start: 'Başlangıç', arbeit: 'İşlerim', projekte: 'Projeler', teams: 'Ekipler', wissen: 'Bilgi', berichte: 'Raporlar', eingang: 'Gelen kutusu', search: 'Proje, görev ve bilgi ara', neu: 'Yeni', greeting: 'Günaydın', date: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? TODAY.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '13 Kasım 2026, Cuma'), tabs: ['Genel bakış', 'Görevler', 'Planlama', 'Ekip', 'Analiz', 'Belgeler', 'Finans'] }
};
const LANGS = [['de', 'DE', 'Deutsch'], ['en', 'EN', 'English'], ['es', 'ES', 'Español'], ['pl', 'PL', 'Polski'], ['tr', 'TR', 'Türkçe']];

const TASKS = [
  { id: 't1', title: 'Stromlaufplan Schutztür freigeben', proj: 'SM42 Schraubstation', due: '2026-11-10', bucket: 'Fokus', prio: 'Hoch', owner: 'Du', mine: true, ms: 'm22', desc: 'Freigabe des Stromlaufplans für die Schutztürüberwachung nach dem Review durch T. Brandt. Blockiert das Gate G2.' },
  { id: 't2', title: 'Angebot Servoantriebe nachfassen', proj: 'SM42 Schraubstation', due: '2026-11-11', bucket: 'Warten auf', prio: 'Mittel', owner: 'Du', mine: true, ms: 'm32', desc: 'Rückmeldung des Lieferanten steht seit 04.11. aus. Ohne Bestellung bis 20.11. verschiebt sich die Montage.' },
  { id: 't3', title: 'SPS-Baustein FB_Zuführung testen', proj: 'SM42 Schraubstation', due: TODAY_ISO, bucket: 'Fokus', prio: 'Hoch', owner: 'Du', mine: true, ms: 'm51', desc: 'Test am Simulationsmodell: Teilezuführung, Leerfahrt, Störungsquittierung.' },
  { id: 't4', title: 'Wartung Presse 3: Hydrauliköl wechseln', proj: 'Instandhaltung Halle 2', due: TODAY_ISO, bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, ms: null, desc: 'Wartungsplan alle 2.000 Betriebsstunden. Zertifikat Hydraulik erforderlich.' },
  { id: 't5', title: 'FAT-Checkliste vorbereiten', proj: 'SM42 Schraubstation', due: '2026-11-17', bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, ms: 'g3', desc: 'Prüfschritte aus dem Lastenheft ableiten und mit dem Kunden abstimmen.' },
  { id: 't6', title: 'Review Lastenheft Kapitel 4', proj: 'Retrofit Linie 2', due: '2026-11-19', bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, ms: null, desc: 'Anforderungen an die neue Sicherheitssteuerung prüfen.' },
  { id: 't7', title: 'Schulung TIA Portal für das Team planen', proj: 'Team Automatisierung', due: '2026-11-30', bucket: 'Backlog', prio: 'Niedrig', owner: 'Du', mine: true, ms: null, desc: 'Termin und Inhalte mit dem Teamleiter abstimmen.' },
  { id: 't8', title: 'Lessons Learned Retrofit Linie 1 eintragen', proj: 'Retrofit Linie 2', due: '2026-12-04', bucket: 'Backlog', prio: 'Niedrig', owner: 'Du', mine: true, ms: null, desc: 'Erkenntnisse aus der Inbetriebnahme Linie 1 für Linie 2 festhalten.' },
  { id: 't9', title: 'Klemmenplan erstellen', proj: 'SM42 Schraubstation', due: '2026-10-30', bucket: 'Erledigt', prio: 'Mittel', owner: 'T. Brandt', mine: false, ms: 'm22', desc: 'Klemmenplan für Schaltschrank =S1.' },
  { id: 't10', title: 'FB_Schrauber parametrieren', proj: 'SM42 Schraubstation', due: '2026-11-20', bucket: 'Fokus', prio: 'Mittel', owner: 'S. Keller', mine: false, ms: 'm51', desc: 'Drehmoment- und Drehwinkelprogramme laut Pflichtenheft.' },
  { id: 't11', title: 'Schutzzaun Angebot einholen', proj: 'SM42 Schraubstation', due: '2026-11-25', bucket: 'Backlog', prio: 'Niedrig', owner: 'L. Wagner', mine: false, ms: 'm42', desc: 'Drei Angebote für den Schutzzaun.' },
  { id: 't12', title: 'Pneumatikplan prüfen', proj: 'SM42 Schraubstation', due: '2026-11-12', bucket: 'Warten auf', prio: 'Mittel', owner: 'S. Keller', mine: false, ms: 'm42', desc: 'Warten auf überarbeiteten Plan vom Konstrukteur.' }
];
const TASK = {}; TASKS.forEach(t => { TASK[t.id] = t; });

const TREE = [
  { id: 'p1', name: 'Konzept', type: 'phase', start: '2026-09-01', end: '2026-09-25', owner: 'Du', children: [
    { id: 'm11', name: 'Lastenheft abgestimmt', type: 'ms', start: '2026-09-01', end: '2026-09-11', done: true, owner: 'Du' },
    { id: 'm13', name: 'Layout und Taktzeitkonzept', type: 'ms', start: '2026-09-07', end: '2026-09-18', done: true, owner: 'L. Wagner' },
    { id: 'm12', name: 'Gate G1: Konzeptfreigabe', type: 'gate', start: '2026-09-25', end: '2026-09-25', done: true, owner: 'Geschäftsführung' } ] },
  { id: 'p2', name: 'Konstruktion', type: 'phase', start: '2026-09-28', end: '2026-11-10', owner: 'T. Brandt', children: [
    { id: 'm21', name: 'Mechanik 3D-Konstruktion', type: 'ms', start: '2026-09-28', end: '2026-10-23', done: true, owner: 'L. Wagner' },
    { id: 'm22', name: 'Stromlaufplan (EPLAN)', type: 'ms', start: '2026-10-12', end: '2026-11-06', owner: 'T. Brandt', tasks: ['t9', 't1'] },
    { id: 'm23', name: 'Gate G2: Konstruktionsfreigabe', type: 'gate', start: '2026-11-10', end: '2026-11-10', owner: 'Geschäftsführung' } ] },
  { id: 'p5', name: 'SPS-Programmierung', type: 'phase', start: '2026-11-11', end: '2026-12-17', owner: 'Du', children: [
    { id: 'm51', name: 'SPS-Bausteine Zuführung und Schrauber', type: 'ms', start: '2026-11-11', end: '2026-11-27', owner: 'Du', tasks: ['t3', 't10'] },
    { id: 'm53', name: 'Test am Simulationsmodell', type: 'ms', start: '2026-11-30', end: '2026-12-17', owner: 'S. Keller' } ] },
  { id: 'p3', name: 'Beschaffung (vorgezogen, vor Gate G2)', type: 'phase', start: '2026-10-26', end: '2026-11-27', owner: 'Du', children: [
    { id: 'm31', name: 'Normteile bestellt', type: 'ms', start: '2026-10-26', end: '2026-11-05', done: true, owner: 'L. Wagner' },
    { id: 'm32', name: 'Servoantriebe bestellen', type: 'ms', start: '2026-11-02', end: '2026-11-20', owner: 'Du', tasks: ['t2'] },
    { id: 'm33', name: 'Wareneingang Schaltschrank', type: 'gate', msPoint: true, start: '2026-11-27', end: '2026-11-27', owner: 'L. Wagner' } ] },
  { id: 'p4', name: 'Montage und Verdrahtung', type: 'phase', start: '2026-11-30', end: '2026-12-18', owner: 'L. Wagner', children: [
    { id: 'm42', name: 'Mechanische Montage', type: 'ms', start: '2026-11-30', end: '2026-12-11', owner: 'L. Wagner', tasks: ['t12', 't11'] },
    { id: 'm41', name: 'Schaltschrank verdrahten', type: 'ms', start: '2026-11-30', end: '2026-12-17', owner: 'T. Brandt' },
    { id: 'm44', name: 'Montage abgeschlossen', type: 'gate', msPoint: true, start: '2026-12-18', end: '2026-12-18', owner: 'L. Wagner' } ] },
  { id: 'p6', name: 'Inbetriebnahme', type: 'phase', start: '2027-01-04', end: '2027-01-22', owner: 'S. Keller', children: [
    { id: 'm52', name: 'Inbetriebnahme vor Ort', type: 'ms', start: '2027-01-04', end: '2027-01-20', owner: 'S. Keller' },
    { id: 'm54', name: 'Probelauf 8 h bestanden', type: 'gate', msPoint: true, start: '2027-01-22', end: '2027-01-22', owner: 'S. Keller' } ] },
  { id: 'g3', name: 'Gate G3: FAT beim Kunden', type: 'gate', start: '2027-01-26', end: '2027-01-26', owner: 'Kunde', tasks: ['t5'] }
];
const NODE = {}, PARENT = {};
(function idx(list, parent) { list.forEach(n => { NODE[n.id] = n; PARENT[n.id] = parent; if (n.children) idx(n.children, n.id); }); })(TREE, null);
const KIND = { phase: 'Phase', ms: 'Meilenstein', gate: 'Quality Gate / Termin' };
const FILE_URL = {};
const SUPPLIERS = [['Würth', '70012', 'Normteile, Befestigung'], ['Festo', '70145', 'Pneumatik'], ['Bosch Rexroth', '70210', 'Antriebe, Hydraulik'], ['Elektro Müller', '70388', 'Elektroinstallation'], ['Spedition Kraus', '70402', 'Transport'],
  ['Siemens', '70011', 'Automatisierung, SPS'], ['Phoenix Contact', '70033', 'Klemmen, Steckverbinder'], ['Rittal', '70047', 'Schaltschränke'], ['Pilz', '70059', 'Sicherheitstechnik'], ['SICK', '70061', 'Sensorik, Lichtschranken'],
  ['KUKA', '70077', 'Robotik, Service'], ['SMC', '70089', 'Pneumatik'], ['igus', '70093', 'Energieketten, Lager'], ['Murrelektronik', '70101', 'Dezentrale Installation'], ['Lapp Kabel', '70118', 'Kabel, Leitungen'],
  ['Hoffmann Group', '70124', 'Werkzeug'], ['Bürkert', '70137', 'Ventile'], ['Schunk', '70150', 'Greifer, Spanntechnik'], ['ifm electronic', '70163', 'Sensorik'], ['Hydac', '70171', 'Hydraulik, Filter'],
  ['TÜV Rheinland', '70185', 'Prüfung, Abnahme'], ['Conrad Electronic', '70199', 'Elektronik, Kleinteile'], ['Mercateo', '70203', 'Büro, Verbrauch'], ['Deutsche Bahn', '70220', 'Reisekosten'], ['Hotel Lindenhof', '70231', 'Reisekosten']];
const AKTE_SEED = {
  't:t1': { doku: [['Protokoll', 'T. Brandt', '12.11. 15:40', 'Review Stromlaufplan =S1 v3: Schutztürkreis K3 und K7 prüfen, sonst in Ordnung.']], files: [['PDF', 'Stromlaufplan_S1_v3.pdf', '1,2 MB', 'T. Brandt', '11.11.']], times: [['12.11.', 'Du', 1.5, 'Review vorbereitet'], [TODAY_DM, 'Du', 0.5, '']] },
  't:t4': { files: [['IMG', 'Presse3_Oelstand.jpg', '2,3 MB', 'K. Weber', '12.11.'], ['IMG', 'Presse3_Typenschild.jpg', '1,9 MB', 'K. Weber', '12.11.']], doku: [['Messwert', 'K. Weber', '12.11. 06:20', 'Ölstand Min-Marke, Öltemperatur 54 °C, keine Leckage sichtbar.']] },
  't:t12': { files: [['PDF', 'Pneumatikplan_v2_Anmerkungen.pdf', '860 KB', 'S. Keller', '10.11.']], times: [['10.11.', 'S. Keller', 2, 'Prüfung, Ventilinsel zu klein']] },
  'n:m32': { files: [['PDF', 'Angebot_Rexroth_2026-118.pdf', '420 KB', 'Du', '04.11.']], inv: [['Bosch Rexroth', 18400, 'Material', 'bei ' + (window.EC_CHEF || 'Geschäftsleitung') + '', 'über 5.000 €: Freigabe Bereichsleitung']], doku: [['Entscheidung', 'Du', '04.11. 10:12', 'Servoantriebe von Rexroth statt Siemens: Lieferzeit 3 statt 9 Wochen, Mehrpreis 6 %.']] },
  'n:m42': { doku: [['Notiz', 'L. Wagner', '11.11. 14:05', 'Grundgestell ist geliefert, Montage startet nach Freigabe Pneumatikplan.']], files: [['IMG', 'Grundgestell_Anlieferung.jpg', '3,1 MB', 'L. Wagner', '11.11.']], inv: [['Würth', 1480, 'Material', 'freigegeben', 'Normteile, von dir freigegeben']] },
  'n:m23': { doku: [['Protokoll', 'T. Brandt', '10.11. 09:00', 'Gate-Vorbereitung: 4 von 5 Punkten erfüllt, Stromlaufplan offen.']] }
};
const LPA_Q = { notaus: 'Sind alle Not-Aus-Einrichtungen frei zugänglich und funktionsfähig?', aa: 'Hängt an jedem Arbeitsplatz die gültige Arbeitsanweisung?', pm: 'Sind alle Prüfmittel mit gültiger Prüfplakette gekennzeichnet?', s5: 'Ist der Arbeitsplatz nach 5S-Standard geordnet?', leck: 'Sind die Maschinen frei von Leckagen?', lg: 'Sind Schutzeinrichtungen sauber und wirksam?' };
const LPA_SEED = [
  { id: 42, layer: '2', org: 'Halle 2 · Linie 2', period: '2026-P23', q: LPA_Q.notaus, befund: 'Not-Aus-Taster an Station 4 schwergängig', mass: 'Not-Aus-Taster Station 4 tauschen und prüfen', who: 'Du', due: '2026-11-20', proj: 'Instandhaltung Halle 2', status: 'OPEN', img: 2, prio: 'Hoch' },
  { id: 43, layer: '2', org: 'Halle 2 · Linie 2', period: '2026-P23', q: LPA_Q.aa, befund: 'Arbeitsanweisung AA-17 an Station 2 veraltet (Rev. B statt D)', mass: 'Arbeitsanweisung AA-17 Rev. D aushängen', who: 'R. Fischer', due: '2026-11-17', proj: 'Instandhaltung Halle 2', status: 'OPEN', img: 1, prio: 'Mittel' },
  { id: 47, layer: '1', org: 'SM42 Vormontage', period: '2026-P23', q: LPA_Q.pm, befund: 'Drehmomentschlüssel ohne gültige Prüfplakette', mass: 'Drehmomentschlüssel DS-08 kalibrieren lassen', who: 'L. Wagner', due: '2026-11-19', proj: 'SM42 Schraubstation', status: 'OPEN', img: 1, prio: 'Hoch' },
  { id: 48, layer: '1', org: 'SM42 Vormontage', period: '2026-P23', q: LPA_Q.s5, befund: 'Werkzeugschatten an Platz 3 fehlen', mass: 'Schattenbrett Platz 3 ergänzen', who: 'S. Keller', due: '2026-11-25', proj: 'SM42 Schraubstation', status: 'OPEN', img: 0, prio: 'Niedrig' },
  { id: 31, layer: '3', org: 'Halle 2', period: '2026-P22', q: LPA_Q.leck, befund: 'Ölleckage an Presse 3', mass: 'Dichtung Hydraulik Presse 3 erneuern', who: 'Du', due: '2026-11-06', proj: 'Instandhaltung Halle 2', status: 'VERIFIED', img: 3, prio: 'Hoch' },
  { id: 57, later: true, layer: '2', org: 'Halle 2 · Linie 2', period: '2026-P23', q: LPA_Q.lg, befund: 'Lichtgitter Station 6 verschmutzt, Abschaltung verzögert', mass: 'Lichtgitter Station 6 reinigen und Ansprechzeit messen', who: 'Du', due: '2026-11-16', proj: 'Instandhaltung Halle 2', status: 'OPEN', img: 1, prio: 'Hoch' }];
const PL_OF = { sm42: 'Du', rl2: 'T. Brandt', pd: 'N. Becker', ih: 'R. Fischer' };
const COMMENTS = {
  t1: [['T. Brandt', 'gestern 16:20', 'Review ist durch, zwei Anmerkungen zur Schutztür stehen im PDF. Bitte bis Montag freigeben.'], ['Du', 'heute 08:05', 'Danke, schaue ich mir heute Nachmittag an.']],
  t2: [['Du', '04.11.', 'Angebot angefragt, Rückmeldung bis 11.11. zugesagt.']],
  t12: [['S. Keller', '10.11.', 'Ventilinsel ist zu klein dimensioniert, Plan zurück an @L. Wagner.'], ['L. Wagner', '11.11.', 'Übernehme ich, neuer Stand bis 16.11.']],
  t10: [['S. Keller', 'heute 09:12', 'Drehwinkelprogramm 3 fehlt noch im Pflichtenheft. @Du kannst du das klären?']]
};

const TEAMS = {
  automatisierung: { name: 'Automatisierung', code: 'AU', color: '#5B2D90', lead: 'S. Keller',
    members: [['S. Keller', 'SPS / IBN', [90, 105, 95, 80, 60, 50]], ['Du', 'Projektleitung', [95, 112, 85, 70, 60, 40]], ['M. Yilmaz', 'Robotik', [70, 75, 90, 0, 85, 60]], ['J. Novak', 'SPS', [110, 120, 100, 90, 70, 50]]],
    skills: ['TIA Portal', 'Safety', 'KUKA', 'Profinet', 'WinCC'],
    levels: { 'S. Keller': [4, 3, 1, 3, 3], 'Du': [3, 3, 1, 2, 2], 'M. Yilmaz': [2, 2, 4, 2, 1], 'J. Novak': [4, 2, 0, 4, 3] },
    inbox: [
      { id: 'a1', type: 'Störung', typeBg: RED, title: 'Roboterzelle L3: Greiferfehler analysieren', needs: 'KUKA ≥ 3', due: '14.11.', suggest: 'M. Yilmaz (KUKA 4, 10 h frei diese Woche)', sug: 'M. Yilmaz' },
      { id: 'a2', type: 'Auftrag', typeBg: '#0F6CBD', title: 'SPS-Update Presse 3 einspielen', needs: 'TIA Portal ≥ 3', due: '20.11.', suggest: 'S. Keller (TIA 4, Auslastung 95 %)', sug: 'S. Keller' },
      { id: 'a3', type: 'Prüfung', typeBg: '#0E6E7A', title: 'Safety-Programm Linie 2 gegenprüfen', needs: 'Safety ≥ 3', due: '25.11.', suggest: 'S. Keller oder du (Safety 3)', sug: 'S. Keller' } ],
    certs: [['J. Novak', 'Elektrofachkraft', '2026-12-20'], ['Du', 'Safety-Schulung (TÜV)', '2027-01-05'], ['M. Yilmaz', 'KUKA Roboterprogrammierer', '2027-06-30']] },
  instandhaltung: { name: 'Instandhaltung', code: 'IH', color: '#A33F06', lead: 'R. Fischer',
    members: [['R. Fischer', 'Teamleitung', [70, 80, 75, 85, 70, 60]], ['K. Weber', 'Elektriker', [105, 95, 0, 0, 90, 85]], ['A. Schulz', 'Mechaniker', [85, 90, 100, 95, 80, 70]], ['D. Petrov', 'Hydraulik', [60, 115, 90, 80, 75, 70]]],
    skills: ['Elektrik', 'Hydraulik', 'Pneumatik', 'Mechanik', 'SPS-Diagnose'],
    levels: { 'R. Fischer': [3, 3, 3, 3, 2], 'K. Weber': [4, 1, 2, 2, 3], 'A. Schulz': [1, 2, 3, 4, 1], 'D. Petrov': [2, 4, 3, 3, 1] },
    inbox: [
      { id: 'b1', type: 'Störung', typeBg: RED, title: 'Förderband 4: Antrieb blockiert', needs: 'Mechanik ≥ 3, Elektrik ≥ 2', due: 'heute', suggest: 'A. Schulz (Mechanik 4, Frühschicht)', sug: 'A. Schulz' },
      { id: 'b2', type: 'Wartung', typeBg: '#0E6E7A', title: 'Presse 3: Hydrauliköl wechseln', needs: 'Hydraulik ≥ 3, Zertifikat Hydraulik', due: TODAY_DM, suggest: 'D. Petrov (Hydraulik 4, Zertifikat gültig)', sug: 'D. Petrov' },
      { id: 'b3', type: 'Auftrag', typeBg: '#0F6CBD', title: 'Lichtschranke Tor 2 tauschen', needs: 'Elektrik ≥ 3, Schaltberechtigung', due: '18.11.', suggest: 'K. Weber (Elektrik 4, ab KW 49 im Urlaub)', sug: 'K. Weber' } ],
    certs: [['K. Weber', 'Schaltberechtigung', '2026-11-28'], ['D. Petrov', 'Hydraulik-Fachkunde', '2026-12-31'], ['R. Fischer', 'Elektrofachkraft', '2028-03-31']] },
  konstruktion: { name: 'Konstruktion', code: 'KO', color: '#0F6CBD', lead: 'L. Wagner',
    members: [['L. Wagner', 'Mechanik', [80, 90, 95, 90, 70, 60]], ['T. Brandt', 'Elektrokonstruktion', [100, 110, 105, 90, 80, 60]], ['P. Hoffmann', 'Mechanik', [60, 65, 70, 75, 80, 80]]],
    skills: ['SolidWorks', 'EPLAN', 'Normteile', 'Toleranzen', 'Sicherheit'],
    levels: { 'L. Wagner': [4, 1, 3, 3, 2], 'T. Brandt': [1, 4, 2, 2, 3], 'P. Hoffmann': [3, 0, 3, 2, 1] },
    inbox: [
      { id: 'c1', type: 'Änderung', typeBg: '#8A3707', title: 'CR-07: Schraubstation Hub +50 mm', needs: 'SolidWorks ≥ 3', due: '22.11.', suggest: 'P. Hoffmann (SolidWorks 3, 25 h frei)', sug: 'P. Hoffmann' } ],
    certs: [['T. Brandt', 'Elektrofachkraft', '2027-09-30']] },
  software: { name: 'Softwareentwicklung', code: 'SW', color: '#0E7A6E', lead: 'N. Becker',
    members: [['N. Becker', 'Teamleitung', [85, 90, 85, 80, 0, 0]], ['E. Lang', 'Backend', [95, 100, 90, 85, 80, 70]], ['F. Roth', 'Frontend', [70, 80, 75, 70, 65, 60]]],
    skills: ['Python', 'C#', 'OPC UA', 'SQL', 'Web'],
    levels: { 'N. Becker': [3, 4, 3, 3, 2], 'E. Lang': [4, 2, 3, 4, 1], 'F. Roth': [2, 1, 1, 2, 4] },
    inbox: [
      { id: 'd1', type: 'Bug', typeBg: RED, title: 'MES-Schnittstelle liefert Fehler 500', needs: 'OPC UA ≥ 3', due: '14.11.', suggest: 'E. Lang (OPC UA 3, Backend)', sug: 'E. Lang' } ],
    certs: [] }
};
const KWS = (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecKws() : ['KW 46', 'KW 47', 'KW 48', 'KW 49', 'KW 50', 'KW 51'];

const INBOX = [
  { id: 'i1', type: 'freigabe', typeLabel: 'Freigabe', from: 'T. Brandt', time: 'vor 20 Min.', context: 'SM42 Schraubstation › Gate G2', title: 'Gate G2: Konstruktionsfreigabe', sub: 'Bitte um Freigabe, 4 von 5 Punkten erfüllt', body: 'Die Konstruktion ist bis auf die Freigabe des Stromlaufplans abgeschlossen. Ich bitte um Freigabe mit Auflage, damit die Bestellung der Schaltschrankteile starten kann.' },
  { id: 'i8', type: 'freigabe', typeLabel: 'Aufgabe freigeben', from: 'L. Wagner', time: 'vor 1 Std.', context: 'Für S. Keller · ohne Projekt', title: 'Aufgabe für S. Keller: Schaltplan Vorrichtung V-17 prüfen', sub: '6 h · fällig 20.11. · wartet auf deine Freigabe', body: 'L. Wagner aus dem Team Konstruktion möchte S. Keller eine Aufgabe außerhalb eines Projekts geben. L. Wagner gehört nicht zu S. Kellers Team, deshalb entscheidest du als Chef, ob die Aufgabe in S. Kellers Kapazität passt.' },
  { id: 'i2', type: 'freigabe', typeLabel: 'Wochenzettel', from: 'S. Keller', time: 'vor 2 Std.', context: 'Zeiterfassung KW 45', title: 'Wochenzettel KW 45 zur Freigabe', sub: '40 h · 2 Projekte', body: 'Eingereicht am Freitag, 06.11. Alle Zeiten auf Projekte gebucht.' },
  { id: 'i3', type: 'antrag', typeLabel: 'Projektantrag', from: 'M. Yilmaz', time: 'gestern', context: 'Projektanträge', title: 'Kamerabasierte Teileerkennung Linie 3', sub: 'Eingereicht, Bewertung offen', body: 'Ich schlage vor, an Linie 3 vor dem Verschrauben eine Kamerakontrolle einzubauen. Das spart Nacharbeit am Bandende.' },
  { id: 'i4', type: 'erwaehnung', typeLabel: 'Erwähnung', from: 'L. Wagner', time: 'gestern', context: 'SM42 › Mechanische Montage › Schutzzaun Angebot einholen', title: '@Du Schutzzaun: welches Angebot?', sub: 'Drei Angebote liegen vor', body: '', quote: '„@Du Die drei Angebote für den Schutzzaun sind im Task. Variante B ist 12 % teurer, aber 2 Wochen schneller lieferbar. Welches nehmen wir?“', task: 't11' },
  { id: 'i5', type: 'erwaehnung', typeLabel: 'Team-Erwähnung', from: 'R. Fischer', time: 'Mo.', context: 'Instandhaltung Halle 2 › Roboterzelle L3', title: '@Automatisierung Greiferfehler Roboterzelle L3', sub: 'An das Team Automatisierung', body: '', quote: '„@Automatisierung Der Greifer an Zelle L3 meldet sporadisch Fehler 4711. Kann sich jemand mit KUKA-Erfahrung das ansehen?“' },
  { id: 'i6', type: 'system', typeLabel: 'Automatisierung', from: 'System', time: 'Mo.', context: 'Regel „Statuswechsel melden“', title: 'Pneumatikplan prüfen: Fokus → Warten auf', sub: 'SM42 Schraubstation', body: 'Deine Regel „Wenn sich der Status eines Tasks in SM42 ändert, dann benachrichtige mich“ wurde ausgelöst. S. Keller hat den Task nach „Warten auf“ verschoben.' },
  { id: 'i7', type: 'system', typeLabel: 'Hinweis', from: 'System', time: 'Mo.', context: 'Qualifikationen', title: 'Dein Zertifikat läuft in 53 Tagen ab', sub: 'Safety-Schulung (TÜV), gültig bis 05.01.2027', body: 'Bitte rechtzeitig eine Auffrischung planen. Dein Teamleiter wurde ebenfalls informiert.' }
];
const INB = {}; INBOX.forEach(m => { INB[m.id] = m; });
const ITYPE_BG = { freigabe: '#0F6CBD', antrag: '#5B2D90', erwaehnung: '#0E6E7A', system: '#5C5C5C' };

const RACI_ROWS = ['1.1 Lastenheft', '2.1 Mechanik-Konstruktion', '2.2 Stromlaufplan', '3.2 Beschaffung Antriebe', '5.1 SPS-Programmierung', '5.2 Inbetriebnahme'];
const RACI_COLS = ['Du', 'T. Brandt', 'S. Keller', 'L. Wagner', 'Kunde'];
const RACI_INIT = [['A', 'C', 'C', 'C', 'R'], ['A', 'C', '', 'R', 'I'], ['A', 'R', 'C', 'I', ''], ['R', '', 'I', 'C', ''], ['A', 'I', 'R', '', ''], ['R', 'I', 'R', 'I', 'C']];
const RACI_COL = { R: '#0F6CBD', A: '#5B2D90', C: '#0E6E7A', I: '#5C5C5C' };
const CYCLE = ['', 'R', 'A', 'C', 'I'];

// ── Scrum: Retrofit Linie 2 ──
const EPIC_BG = { HMI: '#0F6CBD', Safety: '#A4262C', Rezepte: '#8A3707', Daten: '#0E6E7A' };
const MO_BG = { Must: '#5B2D90', Should: '#0E6E7A', Could: '#5C5C5C' };
const STORIES = {
  s1: { key: 'RL-11', title: 'Linie über neues HMI starten', role: 'Bediener', goal: 'die Linie am neuen HMI starten und stoppen', benefit: 'ich nicht mehr zum alten Bedienpult laufen muss', epic: 'HMI', mo: 'Must', sp: 5, owner: 'F. Roth', sprint: 4, ac: ['Start- und Stopp-Taster schalten die Linie in unter 1 s', 'Zustand der Linie ist farbig sichtbar', 'Start nur möglich, wenn alle Störungen quittiert sind'] },
  s2: { key: 'RL-12', title: 'Störmeldungen im Klartext', role: 'Instandhalter', goal: 'Störmeldungen mit Klartext und Abhilfe sehen', benefit: 'ich Störungen schneller behebe', epic: 'HMI', mo: 'Must', sp: 8, owner: 'F. Roth', sprint: 4, ac: ['Gegeben eine Störung, dann zeigt das HMI Klartext und Abhilfe', 'Störungshistorie der letzten 24 h abrufbar', 'Quittieren nur mit der Rolle Instandhaltung'] },
  s3: { key: 'RL-13', title: 'Not-Halt über Safety-SPS', role: 'Sicherheitsbeauftragter', goal: 'den Not-Halt-Kreis über die Safety-SPS auswerten', benefit: 'die Linie die Anforderungen nach ISO 13849 erfüllt', epic: 'Safety', mo: 'Must', sp: 8, owner: 'J. Novak', sprint: 4, ac: ['Not-Halt an allen 4 Stationen stoppt in Stoppkategorie 0', 'Diskrepanzüberwachung beider Kanäle aktiv', 'Validierung nach ISO 13849-2 dokumentiert'] },
  s4: { key: 'RL-14', title: 'Rezepte für 3 Teilevarianten', role: 'Einrichter', goal: 'Rezepte für drei Teilevarianten anlegen', benefit: 'Umrüsten ohne Programmänderung möglich ist', epic: 'Rezepte', mo: 'Should', sp: 5, owner: 'M. Yilmaz', sprint: 4, ac: ['Drei Rezepte anlegbar', 'Rezeptwahl am HMI', 'Parametergrenzen werden geprüft'] },
  s5: { key: 'RL-15', title: 'Schutztür-Zuhaltung über Safety-SPS', role: 'Sicherheitsbeauftragter', goal: 'die Schutztür-Zuhaltung über die Safety-SPS steuern', benefit: 'niemand in die laufende Station greifen kann', epic: 'Safety', mo: 'Must', sp: 5, owner: 'J. Novak', sprint: 0, ac: ['Zuhaltung nur im Stillstand lösbar', 'Türüberwachung erreicht PL d'] },
  s6: { key: 'RL-16', title: 'Benutzerrollen am HMI', role: 'Schichtleiter', goal: 'Rollen für Bediener, Einrichter und Instandhaltung am HMI', benefit: 'jeder nur die erlaubten Funktionen sieht', epic: 'HMI', mo: 'Should', sp: 8, owner: 'F. Roth', sprint: 0, ac: ['Drei Rollen mit festgelegten Rechten', 'Anmeldung per RFID-Karte'] },
  s7: { key: 'RL-17', title: 'Taktzeit je Station anzeigen', role: 'Schichtleiter', goal: 'die Taktzeit jeder Station live sehen', benefit: 'ich Engpässe sofort erkenne', epic: 'HMI', mo: 'Should', sp: 3, owner: 'F. Roth', sprint: 0, ac: ['Taktzeit je Station live', 'Vergleich mit dem Zielwert farbig'] },
  s8: { key: 'RL-18', title: 'Rezeptwechsel ohne Anlagenstopp', role: 'Einrichter', goal: 'das Rezept ohne Anlagenstopp wechseln', benefit: 'beim Umrüsten keine Produktion ausfällt', epic: 'Rezepte', mo: 'Could', sp: 13, owner: 'M. Yilmaz', sprint: 0, ac: [] },
  s9: { key: 'RL-19', title: 'Energieverbrauch je Schicht', role: 'Werksleitung', goal: 'den Energieverbrauch je Schicht sehen', benefit: 'wir Einsparungen belegen können', epic: 'Daten', mo: 'Could', sp: 5, owner: 'E. Lang', sprint: 0, ac: ['Zählerwerte je Schicht gespeichert', 'Export als Excel'] }
};
const SB_COLS = [['To Do', '#5C5C5C'], ['In Arbeit', '#0F6CBD'], ['Review', '#8A3707'], ['Done', GREEN]];

// ── V-Modell: Prüfstand Drehmoment ──
const VN = [
  { id: 'v1', name: 'Anforderungsdefinition', x: 13, y: 11, side: 'L', pair: 'v9', start: '2026-06-01', end: '2026-06-30', owner: 'N. Becker', kids: [['Lastenheft Prüfstand', '2026-06-19', true], ['42 Anforderungen abgestimmt', '2026-06-30', true]] },
  { id: 'v2', name: 'Systementwurf', x: 21, y: 31, side: 'L', pair: 'v8', start: '2026-07-01', end: '2026-07-31', owner: 'N. Becker', kids: [['Systemarchitektur Mechanik, Elektrik, Software', '2026-07-24', true], ['Gate: Systementwurf freigegeben', '2026-07-31', true]] },
  { id: 'v3', name: 'Architektur / Grobentwurf', x: 29, y: 51, side: 'L', pair: 'v7', start: '2026-08-03', end: '2026-09-11', owner: 'E. Lang', kids: [['Messkette und Datenfluss', '2026-08-28', true], ['Schnittstellen OPC UA', '2026-09-11', true]] },
  { id: 'v4', name: 'Modulentwurf', x: 37, y: 71, side: 'L', pair: 'v6', start: '2026-09-14', end: '2026-11-06', owner: 'E. Lang', kids: [['Antriebsregelung', '2026-10-16', true], ['Messverstärker-Modul', '2026-11-06', false]] },
  { id: 'v5', name: 'Implementierung', x: 50, y: 89, side: 'B', pair: 'v6', start: '2026-10-05', end: '2027-01-15', owner: 'F. Roth', kids: [['Antriebsregelung codiert', '2026-11-27', false], ['Messwerterfassung codiert', '2026-12-18', false], ['Auswertung und Prüfprotokoll', '2027-01-15', false]] },
  { id: 'v6', name: 'Modultest', x: 63, y: 71, side: 'R', pair: 'v4', cov: 60, start: '2026-11-02', end: '2027-01-22', owner: 'F. Roth', kids: [['MT-01 Antriebsregelung Sprungantwort', '2026-11-12', true], ['MT-02 Drehzahlgrenzen', '2026-11-20', false], ['MT-03 Messverstärker kalibrieren', '2026-12-04', false]] },
  { id: 'v7', name: 'Integrationstest', x: 71, y: 51, side: 'R', pair: 'v3', cov: 20, start: '2027-01-11', end: '2027-02-12', owner: 'E. Lang', kids: [['IT-01 Messkette Ende zu Ende', '2027-01-29', false], ['IT-02 OPC-UA-Datenübergabe', '2027-02-12', false]] },
  { id: 'v8', name: 'Systemtest', x: 79, y: 31, side: 'R', pair: 'v2', cov: 0, start: '2027-02-15', end: '2027-03-12', owner: 'N. Becker', kids: [['ST-01 Drehmomentgenauigkeit ±0,5 %', '2027-03-05', false], ['ST-02 Dauerlauf 72 h', '2027-03-12', false]] },
  { id: 'v9', name: 'Abnahmetest', x: 87, y: 11, side: 'R', pair: 'v1', cov: 0, start: '2027-03-15', end: '2027-03-31', owner: 'Kunde', kids: [['Abnahmeprotokoll beim Kunden', '2027-03-31', false]] }
];
const VNODE = {}; VN.forEach(v => { VNODE[v.id] = v; });
// V-Modell-Ebenen als Meilensteine, ihre Arbeitspakete als Aufgaben: so zeigen alle Ansichten dieselben Daten
const PD_SIDE = [['vL', 'Spezifikation (linker Ast)', 'L'], ['vB', 'Umsetzung', 'B'], ['vR', 'Test und Abnahme (rechter Ast)', 'R']];
const PD_TREE = PD_SIDE.map(([pid, pname, side]) => {
  const children = VN.filter(v => v.side === side).map(v => {
    const ids = v.kids.map((k, i) => {
      const id = v.id + 'k' + i;
      const x = { id, title: k[0], proj: 'Prüfstand Drehmoment', due: k[1], bucket: k[2] ? 'Erledigt' : (D(k[1]) <= TODAY ? 'Fokus' : 'Backlog'), prio: 'Mittel', owner: v.owner, mine: false, ms: v.id, desc: 'Arbeitspaket der Ebene „' + v.name + '“ im V-Modell.' };
      TASKS.push(x); TASK[id] = x; return id;
    });
    const n = { id: v.id, name: v.name, type: 'ms', start: v.start, end: v.end, owner: v.owner, tasks: ids, pd: true };
    NODE[v.id] = n; PARENT[v.id] = pid; return n;
  });
  const ph = { id: pid, name: pname, type: 'phase', start: children.reduce((a, c) => (c.start < a ? c.start : a), '9999'), end: children.reduce((a, c) => (c.end > a ? c.end : a), '0000'), owner: 'N. Becker', children, pd: true };
  NODE[pid] = ph; return ph;
});

// ── Kanban: Instandhaltung Halle 2 ──
const KB_COLS = [['eingang', 'Eingang', null, '#5C5C5C'], ['geplant', 'Geplant', null, '#0E6E7A'], ['arbeit', 'In Arbeit', 3, '#0F6CBD'], ['teile', 'Warten auf Teile', 4, '#A33F06'], ['erledigt', 'Erledigt', null, GREEN]];
const KB_TYPE = { 'Störung': RED, 'Wartung': '#0E6E7A', 'Auftrag': '#0F6CBD' };
const KB_CLASS = { 'Expedite': RED, 'Fester Termin': '#5B2D90', 'Standard': null };
const KB = [
  { id: 'k1', type: 'Störung', title: 'Förderband 4: Antrieb blockiert', anlage: 'FB-04', cls: 'Expedite', owner: 'A. Schulz', col: 'arbeit', age: 0 },
  { id: 'k4', type: 'Störung', title: 'Roboterzelle L3: Greiferfehler', anlage: 'RZ-L3', cls: 'Standard', owner: 'M. Yilmaz', col: 'arbeit', age: 1 },
  { id: 'k7', type: 'Störung', title: 'Tor 5 schließt nicht vollständig', anlage: 'TOR-05', cls: 'Standard', owner: 'K. Weber', col: 'arbeit', age: 4 },
  { id: 'k2', type: 'Wartung', title: 'Presse 3: Hydrauliköl wechseln', anlage: 'PR-03', cls: 'Standard', owner: 'D. Petrov', col: 'geplant', age: 2 },
  { id: 'k6', type: 'Auftrag', title: 'Hallenkran: UVV-Prüfung vorbereiten', anlage: 'KR-01', cls: 'Fester Termin', due: '30.11.', owner: 'R. Fischer', col: 'geplant', age: 3 },
  { id: 'k5', type: 'Wartung', title: 'Kompressor 1: Ansaugfilter tauschen', anlage: 'KP-01', cls: 'Standard', owner: 'A. Schulz', col: 'eingang', age: 0 },
  { id: 'k11', type: 'Störung', title: 'Absaugung Schweißplatz 2 zu schwach', anlage: 'AS-02', cls: 'Standard', owner: 'R. Fischer', col: 'eingang', age: 1 },
  { id: 'k3', type: 'Auftrag', title: 'Lichtschranke Tor 2 tauschen', anlage: 'TOR-02', cls: 'Standard', owner: 'K. Weber', col: 'teile', age: 6 },
  { id: 'k8', type: 'Auftrag', title: 'Servomotor Presse 2 ersetzen', anlage: 'PR-02', cls: 'Standard', owner: 'D. Petrov', col: 'teile', age: 9 },
  { id: 'k9', type: 'Wartung', title: 'Klimagerät Schaltschrankraum', anlage: 'KL-02', cls: 'Standard', owner: 'R. Fischer', col: 'erledigt', age: 0 },
  { id: 'k10', type: 'Störung', title: 'Lichtvorhang Station 3 quittiert nicht', anlage: 'ST-03', cls: 'Expedite', owner: 'K. Weber', col: 'erledigt', age: 0 },
  { id: 'k12', type: 'Störung', title: 'Presse 2: Hydraulikdruck schwankt', anlage: 'PR-02', cls: 'Expedite', owner: 'R. Fischer', col: 'neu', age: 0 }
];

// ── Berichte: Portfolio der Bereichsleitung ──
const CAP_TEAMS = [['auto', 'Automatisierung', 4], ['kon', 'Konstruktion', 4], ['sw', 'Softwareentwicklung', 3], ['ih', 'Instandhaltung', 6]];
const PLAN_H = 28; // 35 h Sollzeit × 80 % planbar
const PORT = [
  { key: 'sm42', code: 'SM', name: 'SM42 Schraubstation', color: '#0F6CBD', model: 'Gantt (Wasserfall)', pl: 'Du', status: 'laufend', start: '2026-09-01', end: '2027-01-26', budget: [182, 240], amp: ['rot', 'gruen', 'weiss'], next: 'Gate G2 Konstruktionsfreigabe (seit 10.11.)',
    ms: [['2026-09-25', 'Gate G1 Konzeptfreigabe', 'erledigt'], ['2026-11-10', 'Gate G2 Konstruktionsfreigabe', 'ueberfaellig'], ['2026-11-27', 'Wareneingang Schaltschrank', 'plan'], ['2027-01-26', 'Gate G3 FAT beim Kunden', 'plan']],
    demand: { auto: 60, kon: 30, sw: 10 },
    stand: 'Konstruktion abgeschlossen, Elektroplanung bei 80 %. Zwei Aufgaben überfällig.', schritte: 'Servoantriebe bestellen, Schaltschrankbau starten.', bedarf: 'Gate G2 ist seit 10.11. überfällig. Freigabe durch die Geschäftsführung fehlt.' },
  { key: 'rl2', code: 'RL', name: 'Retrofit Linie 2', color: '#0E7A6E', model: 'Scrum', pl: 'T. Brandt', status: 'laufend', start: '2026-09-21', end: '2027-01-08', budget: [96, 180], amp: ['weiss', 'gruen', 'gruen'], next: 'Sprint-4-Review heute',
    ms: [['2026-10-02', 'Sprint 1', 'erledigt'], ['2026-10-16', 'Sprint 2', 'erledigt'], ['2026-10-30', 'Sprint 3', 'erledigt'], [TODAY_ISO, 'Sprint 4 Review', 'plan'], ['2027-01-08', 'Release 1', 'plan']],
    demand: { auto: 40, sw: 50 },
    stand: 'Sprint 4 von 8, Velocity im Mittel 23 SP. Inkrement HMI-Grundbild abgenommen.', schritte: 'Review heute, danach Planung Sprint 5 (Safety).', bedarf: '' },
  { key: 'pd', code: 'PD', name: 'Prüfstand Drehmoment', color: '#5B2D90', model: 'V-Modell', pl: 'N. Becker', status: 'laufend', start: '2026-06-01', end: '2027-03-31', budget: [310, 290], amp: ['rot', 'rot', 'weiss'], next: 'Messverstärker-Modul',
    ms: [['2026-06-30', 'Anforderungen abgestimmt', 'erledigt'], ['2026-09-30', 'Systementwurf', 'erledigt'], ['2026-11-06', 'Modulentwurf', 'ueberfaellig'], ['2027-03-31', 'Abnahme beim Kunden', 'plan']],
    demand: { kon: 40, sw: 20, auto: 20 },
    stand: 'Feinentwurf Messverstärker verspätet, Budget um 7 % überschritten.', schritte: 'Modultests vorbereiten, Nachtrag beim Kunden klären.', bedarf: 'Budgetüberschreitung 20 T€: Nachtrag beim Kunden oder interne Freigabe.' },
  { key: 'ih', code: 'IH', name: 'Instandhaltung Halle 2', color: '#A33F06', model: 'Kanban', pl: 'R. Fischer', status: 'laufend', start: '2026-06-01', end: null, budget: [41, 120], amp: ['weiss', 'gruen', 'weiss'], next: 'Wartung Presse 3 · ' + TODAY_DM + '',
    ms: [['2026-11-30', 'UVV-Prüfung Hallenkran', 'plan']],
    demand: { ih: 150 },
    stand: '3 von 3 Plätzen „In Arbeit“ belegt, Durchlaufzeit 3,8 Tage.', schritte: 'Ersatzteil Servomotor Presse 2 nachfassen (9 Tage Wartezeit).', bedarf: '' },
  { key: 'mes', code: 'ME', name: 'MES-Anbindung Halle 1', color: '#B4009E', model: 'Scrum', pl: 'L. Wagner', status: 'genehmigt', start: '2027-01-11', end: '2027-06-25', budget: [0, 150], amp: ['weiss', 'weiss', 'weiss'], next: 'Kick-off 11.01.2027',
    ms: [['2027-01-11', 'Kick-off', 'plan'], ['2027-06-25', 'Go-live', 'plan']],
    demand: { sw: 30, auto: 20 },
    stand: 'Antrag am 02.11. genehmigt, Team noch nicht besetzt.', schritte: 'Product Owner benennen, Backlog anlegen.', bedarf: '' },
  { key: 'ets', code: 'ET', name: 'Ersatzteillager digital', color: '#33691E', model: 'Kanban', pl: 'D. Petrov', status: 'genehmigt', start: '2026-12-01', end: '2027-04-30', budget: [0, 60], amp: ['weiss', 'weiss', 'weiss'], next: 'Lagerbestand erfassen',
    ms: [['2027-04-30', 'Lager im System', 'plan']],
    demand: { ih: 30, sw: 10 },
    stand: 'Genehmigt, Start Dezember.', schritte: 'Lagerplätze und Artikelstamm aufnehmen.', bedarf: '' }
];
const PROJ_OPEN = { sm42: true, rl2: true, pd: true, ih: true };
PORT.push({ key: 'tl3', code: 'TL', name: 'Teileerkennung Linie 3', color: '#8E562E', model: 'Scrum', pl: 'M. Yilmaz', status: 'genehmigt', start: '2027-02-01', end: '2027-07-30', budget: [0, 85], amp: ['weiss', 'weiss', 'weiss'], next: 'Kick-off 01.02.2027',
  ms: [['2027-02-01', 'Kick-off', 'plan'], ['2027-07-30', 'Abnahme Linie 3', 'plan']], demand: { auto: 20, sw: 15 },
  stand: 'Antrag von M. Yilmaz genehmigt am ' + TODAY_DE + ', Bewertung 3,6 von 5.', schritte: 'Backlog anlegen, Kamera-Muster bestellen.', bedarf: '' });
const PORTK = {}; PORT.forEach(x => { PORTK[x.key] = x; });
function capFill(order) {
  const gap = {}, free = {};
  CAP_TEAMS.forEach(([tk, tn, n]) => {
    let left = n * PLAN_H;
    order.filter(x => x && x.demand).forEach(x => { const d = x.demand[tk] || 0; if (!d) return; const c = Math.max(0, Math.min(d, left)); left -= d; if (d - c > 0) gap[x.key] = (gap[x.key] || 0) + (d - c); });
    free[tk] = left;
  });
  return { gap, free };
}
const R0 = D('2026-06-01'), R1 = D('2027-07-01'), RSPAN = dd(R0, R1);
const RMON = ['Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez', 'Jan 27', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun'];

// ── Wissen ──
const W_CAT = { 'Lessons Learned': '#5B2D90', 'Technik-Gedächtnis': '#0E6E7A', 'Vorlage': '#0F6CBD' };
const WISSEN = [
  { id: 'w1', cat: 'Lessons Learned', kind: 'verbessern', title: 'Langläufer-Teile früher bestellen', origin: 'SM42 Schraubstation', okey: 'sm42', date: '06.11.2026', author: 'Du', help: 7, tags: ['Einkauf', 'Termin', 'Antriebe'],
    f: [['Beobachtung', 'Die Lieferzeit der Servoantriebe stieg von 6 auf 14 Wochen. Gate G2 ist dadurch überfällig.'], ['Ursache', 'Bestellung war erst nach der Konstruktionsfreigabe vorgesehen.'], ['Empfehlung', 'Langläufer schon in der Konzeptphase identifizieren und über Rahmenvertrag reservieren.']],
    reason: 'Ähnliche Antriebe im Prüfstand Drehmoment geplant' },
  { id: 'w2', cat: 'Technik-Gedächtnis', title: 'Profinet: Gerätename nach Tausch neu vergeben', origin: 'Roboterzelle L3 (RZ-L3)', okey: 'ih', date: '28.10.2026', author: 'M. Yilmaz', help: 12, tags: ['Profinet', 'Störung'],
    f: [['Symptom', 'Nach Tausch des Greifer-Ventilinseln-Moduls meldet die SPS „Gerät nicht erreichbar“.'], ['Ursache', 'Neues Modul hat keinen Profinet-Gerätenamen.'], ['Lösung', 'Mit TIA „Gerätenamen zuweisen“, danach Station neu starten. Dauer 10 Minuten.']],
    reason: null },
  { id: 'w3', cat: 'Lessons Learned', kind: 'gut', title: 'Instandhaltung im Daily spart Wartezeit', origin: 'Retrofit Linie 2', okey: 'rl2', date: '30.10.2026', author: 'T. Brandt', help: 5, tags: ['Kommunikation', 'Scrum'],
    f: [['Beobachtung', 'Seit die Instandhaltung zweimal pro Woche im Daily ist, warten Stories nicht mehr auf Anlagenfreigaben.'], ['Ursache', 'Abstimmung über Mail dauerte im Schnitt 2 Tage.'], ['Empfehlung', 'Bei Retrofits einen festen Ansprechpartner der Instandhaltung ins Team holen.']],
    reason: null },
  { id: 'w4', cat: 'Technik-Gedächtnis', title: 'Presse 3: Leck am Ventilblock V2', origin: 'Presse 3 (PR-03)', okey: 'ih', date: '14.09.2026', author: 'D. Petrov', help: 4, tags: ['Hydraulik', 'Wartung'],
    f: [['Symptom', 'Ölfilm unter dem Ventilblock, Druckabfall nach 2 h.'], ['Ursache', 'O-Ring an Anschluss P ausgehärtet.'], ['Lösung', 'O-Ring-Satz Art. 44-118 tauschen, beim Ölwechsel immer mit prüfen.']],
    reason: 'Ölwechsel Presse 3 ist heute geplant' },
  { id: 'w5', cat: 'Vorlage', title: 'Projektvorlage Sondermaschine', origin: 'Vorlagen Bereich Technik', okey: null, date: '01.07.2026', author: 'Bereichsleitung', help: 9, tags: ['Wasserfall', 'Gates'],
    f: [['Inhalt', 'Wasserfall mit 4 Quality Gates, PSP mit 6 Phasen, RACI, Risikoliste und Budgetstruktur.'], ['Verwendung', 'Für Maschinenbau-Projekte ab Stufe 3. Wird beim Anlegen eines Projekts angeboten.']],
    reason: null },
  { id: 'w6', cat: 'Vorlage', title: 'Checkliste Inbetriebnahme Schaltschrank', origin: 'Vorlagen Bereich Technik', okey: null, date: '12.05.2026', author: 'L. Wagner', help: 15, tags: ['Inbetriebnahme', 'Elektro'],
    f: [['Inhalt', '38 Prüfpunkte von Schutzleiterprüfung bis Not-Halt-Test, mit Feldern für Messwerte und Unterschrift.'], ['Verwendung', 'Als Aufgabenliste in einen Meilenstein übernehmen. Erledigte Punkte gehen ins Prüfprotokoll.']],
    reason: 'SM42: Wareneingang Schaltschrank am 27.11.' },
  { id: 'w7', cat: 'Lessons Learned', kind: 'verbessern', title: 'Abnahmekriterien vor dem Systementwurf festlegen', origin: 'Prüfstand Drehmoment', okey: 'pd', date: '02.10.2026', author: 'N. Becker', help: 6, tags: ['Anforderungen', 'Kunde'],
    f: [['Beobachtung', 'Der Kunde hat die Genauigkeit nach dem Systementwurf von ±1 % auf ±0,5 % verschärft.'], ['Ursache', 'Abnahmetest war nur grob beschrieben.'], ['Empfehlung', 'Im V-Modell die Abnahmekriterien zusammen mit den Anforderungen unterschreiben lassen.']],
    reason: null },
  { id: 'w8', cat: 'Lessons Learned', kind: 'gut', title: 'Sprint-Ziel in einem Satz', origin: 'Retrofit Linie 2', okey: 'rl2', date: '16.10.2026', author: 'Du', help: 3, tags: ['Scrum'],
    f: [['Beobachtung', 'Seit das Sprint-Ziel in einem Satz formuliert ist, gibt es weniger Diskussionen im Review.'], ['Empfehlung', 'Ziel auf dem Sprint-Board ganz oben zeigen.']],
    reason: 'Sprint-5-Planung steht an' },
  { id: 'w9', cat: 'Technik-Gedächtnis', title: 'Lichtvorhang Station 3 quittiert nicht', origin: 'Station 3 (ST-03)', okey: 'ih', date: '12.11.2026', author: 'K. Weber', help: 2, tags: ['Sicherheit', 'Störung'],
    f: [['Symptom', 'Lichtvorhang bleibt rot, Quittierung ohne Wirkung.'], ['Ursache', 'Verschmutzte Frontscheibe am Empfänger.'], ['Lösung', 'Mit Antistatik-Tuch reinigen, Reinigung in Wochenwartung aufgenommen.']],
    reason: null },
  { id: 'w10', cat: 'Lessons Learned', kind: 'verbessern', title: 'Lieferantentermine wöchentlich prüfen', origin: 'Prüfstand Drehmoment', okey: 'pd', date: '20.10.2026', author: 'S. Keller', help: 4, tags: ['Einkauf', 'Termin'],
    f: [['Beobachtung', 'Verspätung des Messverstärkers wurde erst zwei Wochen vor dem Termin bekannt.'], ['Empfehlung', 'Automatisierung „Lieferant bestätigt Termin nicht → Erinnerung an Einkauf“ einschalten.']],
    reason: null },
  { id: 'w11', cat: 'Lessons Learned', kind: 'gut', title: 'FAT-Checkliste vier Wochen vorher mit dem Kunden abstimmen', origin: 'Montagezelle M7 (2025)', okey: 'm7', date: '12.06.2025', author: 'T. Brandt', help: 9, tags: ['Abnahme', 'Kunde', 'FAT'],
    f: [['Beobachtung', 'Die FAT lief ohne Überraschungen, weil Prüfpunkte und Toleranzen vorab unterschrieben waren.'], ['Empfehlung', 'FAT-Checkliste spätestens vier Wochen vor dem Gate mit dem Kunden abstimmen und freigeben lassen.']], reason: null },
  { id: 'w12', cat: 'Lessons Learned', kind: 'verbessern', title: 'Schutzzaun und Sicherheitskonzept früh mit der Sicherheitsfachkraft klären', origin: 'Montagezelle M7 (2025)', okey: 'm7', date: '12.06.2025', author: 'L. Wagner', help: 8, tags: ['Sicherheit', 'Schutzzaun', 'Abnahme'],
    f: [['Beobachtung', 'Der Schutzzaun musste nach der Begehung umgebaut werden, zwei Wochen Verzug.'], ['Empfehlung', 'Sicherheitskonzept und Schutzzaun-Layout schon in der Konstruktion von der Sicherheitsfachkraft prüfen lassen.']], reason: null },
  { id: 'w13', cat: 'Lessons Learned', kind: 'verbessern', title: 'Puffer für die Inbetriebnahme einplanen', origin: 'Prüfstand Bremse (2024)', okey: 'pb', date: '03.12.2024', author: 'S. Keller', help: 11, tags: ['Inbetriebnahme', 'Termin', 'SPS'],
    f: [['Beobachtung', 'Die SPS-Inbetriebnahme dauerte 40 % länger als geplant, weil Signale vor Ort anders verdrahtet waren.'], ['Empfehlung', '20 % Puffer für die Inbetriebnahme einplanen und vorher einen Signaltest mit Simulation (PLCSIM) machen.']], reason: null },
  { id: 'w14', cat: 'Lessons Learned', kind: 'gut', title: 'Stromlaufplan-Review vor dem Schaltschrankbau', origin: 'Prüfstand Bremse (2024)', okey: 'pb', date: '03.12.2024', author: 'T. Brandt', help: 6, tags: ['Elektro', 'Review', 'Stromlaufplan'],
    f: [['Beobachtung', 'Ein Vier-Augen-Review des Stromlaufplans fand drei Fehler, bevor der Schaltschrank gebaut war.'], ['Empfehlung', 'Stromlaufplan immer im Review freigeben, bevor der Schaltschrankbau beauftragt wird.']], reason: null },
  { id: 'w15', cat: 'Lessons Learned', kind: 'verbessern', title: 'Stillstandsfenster schriftlich mit der Produktion fixieren', origin: 'Retrofit Linie 1 (2025)', okey: 'rl1', date: '18.08.2025', author: 'Du', help: 7, tags: ['Retrofit', 'Stillstand', 'Produktion'],
    f: [['Beobachtung', 'Das zugesagte Stillstandsfenster wurde kurzfristig um zwei Tage gekürzt.'], ['Empfehlung', 'Stillstandsfenster schriftlich mit Werkleitung und Schichtleitung fixieren und einen Rückfallplan vorbereiten.']], reason: null },
  { id: 'w16', cat: 'Lessons Learned', kind: 'gut', title: 'Rahmenvertrag für Normteile spart Bestellaufwand', origin: 'Montagezelle M7 (2025)', okey: 'm7', date: '12.06.2025', author: 'Du', help: 5, tags: ['Einkauf', 'Normteile', 'Bestellung'],
    f: [['Beobachtung', 'Normteile über den Rahmenvertrag kamen in zwei Tagen statt zwei Wochen.'], ['Empfehlung', 'Normteile und Kleinteile über den bestehenden Rahmenvertrag abrufen statt einzeln bestellen.']], reason: null }
];
const WK = {}; WISSEN.forEach(w => { WK[w.id] = w; });

// ── Aufgaben anlegen und freigeben ──
const BOSS = { 'Du': (window.EC_CHEF || 'Geschäftsleitung'), 'S. Keller': 'Du', 'L. Wagner': 'Du', 'T. Brandt': 'L. Wagner', 'M. Yilmaz': 'S. Keller', 'J. Novak': 'S. Keller', 'K. Weber': 'R. Fischer' };
const TEAM_OF = { 'Du': 'Automatisierung', 'S. Keller': 'Automatisierung', 'M. Yilmaz': 'Automatisierung', 'J. Novak': 'Automatisierung', 'L. Wagner': 'Konstruktion', 'T. Brandt': 'Konstruktion', 'K. Weber': 'Instandhaltung', 'R. Fischer': 'Instandhaltung' };
const LOAD47 = { 'Du': 86, 'S. Keller': 92, 'L. Wagner': 90, 'T. Brandt': 82, 'M. Yilmaz': 68, 'J. Novak': 74, 'K. Weber': 75 };
const DIR = (() => { const F = ['Anna', 'Ben', 'Clara', 'David', 'Elena', 'Felix', 'Greta', 'Hannes', 'Ida', 'Jonas', 'Katrin', 'Lukas', 'Mara', 'Nils', 'Olga', 'Paul', 'Rita', 'Sven', 'Tanja', 'Uwe', 'Vera', 'Willi', 'Yasemin', 'Zoe', 'Ahmet'];
  const L = ['Bauer', 'Becker', 'Braun', 'Fuchs', 'Hahn', 'Hartmann', 'Hoffmann', 'Jung', 'Kaiser', 'Klein', 'Koch', 'Krause', 'Lang', 'Lehmann', 'Meyer', 'Müller', 'Neumann', 'Peters', 'Richter', 'Schmitz'];
  const T = [['Konstruktion', 'L. Wagner'], ['Elektroplanung', 'T. Brandt'], ['Instandhaltung', 'R. Fischer'], ['Qualität', (window.EC_CHEF || 'Geschäftsleitung')], ['Einkauf', (window.EC_CHEF || 'Geschäftsleitung')], ['Logistik', (window.EC_CHEF || 'Geschäftsleitung')], ['Produktion', (window.EC_CHEF || 'Geschäftsleitung')], ['IT', (window.EC_CHEF || 'Geschäftsleitung')], ['Automatisierung', 'S. Keller'], ['Vertrieb', (window.EC_CHEF || 'Geschäftsleitung')]];
  const out = []; for (let i = 0; i < ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 0 : 500); i++) { const n = F[i % F.length] + ' ' + L[Math.floor(i / F.length) % L.length], tm = T[(i * 7) % T.length]; out.push([n, tm[0]]); BOSS[n] = tm[1]; TEAM_OF[n] = tm[0]; LOAD47[n] = 40 + ((i * 37) % 70); } return out; })();
const NT_PEOPLE = (typeof EC_REAL !== 'undefined' && EC_REAL) ? [] : ['M. Yilmaz', 'J. Novak', 'S. Keller', 'L. Wagner', 'K. Weber'];
const P_FAM = [['liste', '☐', 'Liste und Board', 'Aufgaben als Liste; das Board mit Spalten kommt dazu, wenn du „Wie streng nach Lehrbuch“ auf „Fortgeschritten“ stellst. Für kleine Vorhaben ohne Ballast.', '#5C5C5C'], ['kanban', '▥', 'Kanban', 'Laufende Arbeit im Fluss mit WIP-Limits, z. B. Instandhaltung, Support.', '#A33F06'],
  ['wf', '▭', 'Gantt (Wasserfall)', 'Phasen, Meilensteine und Quality Gates im Gantt. Klassisch für Anlagen und Maschinen.', '#0F6CBD'], ['v', 'V', 'V-Modell', 'Anforderungen bis Validierung mit Verfolgbarkeit, z. B. Sicherheitsfunktionen.', '#5B2D90'], ['scrum', '⟳', 'Scrum', 'Sprints mit Backlog, Planning und Review, z. B. Software.', '#0E7A6E'],
  ['spirale', '◎', 'Spiralmodell (einfach)', 'Zyklen mit je vier Schritten: Ziele, Risiken, Entwickeln, Review. Für neue Technik und Prototypen.', '#8A6100'], ['hybrid', '⧉', 'Hybrid', 'Klassischer Rahmen (Gantt oder V-Modell), darin je Phase Scrum, Kanban, Liste oder Spirale.', '#8E2F6B']];
// Arbeitsweise je Plan-Element (Hybrid): Liste, Kanban, Scrum, Spirale. „Wasserfall (Unterplan)“ gibt es nicht mehr; alte Daten mit arbeit: 'wasserfall' zählen als nicht gesetzt.
const EC_ARB = { liste: ['☰', 'Liste', 'Aufgaben als Liste abhaken – einfach und schnell.'], kanban: ['▥', 'Kanban', 'Board mit Spalten (Backlog, In Arbeit, Warten, Erledigt).'],
  scrum: ['⟳', 'Scrum', 'Backlog, Sprints und Board nur für dieses Element; Sprints liegen im Zeitraum des Elements.'], spirale: ['◎', 'Spirale', 'Zyklen mit je vier Schritten (Ziele, Risiken, Entwickeln, Review) im Zeitraum des Elements.'] };
// Spiralmodell (einfach, nach Boehm): Zyklus = Phase mit vier Quadranten als Unterelementen
const EC_SP_Q = ['1 Ziele und Alternativen', '2 Risiken analysieren (Prototyp, Versuch)', '3 Entwickeln und testen', '4 Review und nächsten Zyklus planen'];
function ecAddIso(iso, k) { const x = D(iso); x.setDate(x.getDate() + k); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
function ecSpZyklus(prefix, nr, start, end) {
  let id = prefix + 'z' + nr; while (NODE[id]) id += 'x';
  const tage = Math.max(1, dd(D(start), D(end)) + 1), add = k => ecAddIso(start, k);
  const kids = EC_SP_Q.map((nm, i) => { const a = Math.min(tage - 1, Math.floor(i * tage / 4)), b = Math.max(a, Math.floor((i + 1) * tage / 4) - 1);
    return { id: id + 'q' + (i + 1), name: nm, type: 'phase', start: add(a), end: add(i === 3 ? tage - 1 : b), children: [], owner: 'Du', tasks: [], kindLabel: 'Schritt', spq: i + 1 }; });
  return { id, name: 'Runde ' + nr, type: 'phase', start, end, children: kids, owner: 'Du', tasks: [], kindLabel: 'Runde', spz: nr };
}
// Anzeigename des Vorgehens eines Projekts: Hybrid zeigt Rahmen und Arbeitsweisen („Hybrid: V-Modell mit Scrum“)
function ecModelLabel(u) {
  const m = (u && u.model) || ''; if (!u || !u.hybrid) return m;
  const used = []; (function w(l) { (l || []).forEach(n => { if (n.arbeit && EC_ARB[n.arbeit] && n.arbeit !== 'liste' && !used.includes(n.arbeit)) used.push(n.arbeit); w(n.children); }); })(u.tree || u.nodes || []);
  const base = /V-Modell/.test(m) ? 'V-Modell' : 'Gantt (Wasserfall)';
  return 'Hybrid: ' + base + ' mit ' + (used.length ? used.map(k => EC_ARB[k][1]).join(' und ') : 'Liste');
}
function ecModelShort(u) { const m = (u && u.model) || ''; return u && u.hybrid ? 'Hybrid' : (/Wasserfall/.test(m) ? 'Gantt (Wasserfall)' : (/Spiral/.test(m) ? 'Spiralmodell' : m.split(/[ ,]/)[0])); }
const P_TPL = {
  leer: { fam: 'liste', icon: '☐', name: 'Leer', desc: 'Nur Aufgaben, Board ab „Fortgeschritten“.', stufe: 1, model: 'Liste und Board', phases: [], tasks: [] },
  kan0: { fam: 'kanban', icon: '▥', name: 'Leer', desc: 'Board mit WIP-Limits, ohne Startaufgaben.', stufe: 1, model: 'Kanban mit WIP-Limits', phases: [], tasks: [] },
  wf0: { fam: 'wf', icon: '▭', name: 'Leer', desc: 'Eine Phase und ein Abnahme-Gate, den Rest baust du selbst.', stufe: 2, model: 'Gantt (Wasserfall) mit Quality Gates', phases: [['Umsetzung', 0, 30, 'Abnahme']], tasks: [] },
  v0: { fam: 'v', icon: 'V', name: 'Leer', desc: 'Die neun Ebenen des V: vier Spezifikationsebenen, Implementierung, vier Testebenen.', stufe: 4, model: 'V-Modell', phases: [['Anforderungsdefinition', 0, 14, 'Review Anforderungen'], ['Systementwurf', 15, 29, 'Systementwurf freigegeben'], ['Architektur / Grobentwurf', 30, 44, null], ['Modulentwurf', 45, 59, null], ['Implementierung', 60, 84, null], ['Modultest', 85, 94, null], ['Integrationstest', 95, 104, null], ['Systemtest', 105, 114, null], ['Abnahmetest', 115, 124, 'Abnahme']], tasks: [] },
  sc0: { fam: 'scrum', icon: '⟳', name: 'Leer', desc: 'Ein erster Sprint à 2 Wochen.', stufe: 2, model: 'Scrum, Sprints à 2 Wochen', phases: [['Sprint 1', 0, 13, 'Review Sprint 1']], tasks: [] },
  klein: { fam: 'liste', icon: '⚡', name: 'Kleines Vorhaben', desc: 'Board mit Buckets und 5 Startaufgaben.', stufe: 1, model: 'Board (Kanban)', phases: [], tasks: ['Ziel und Umfang klären', 'Material bestellen', 'Umsetzen', 'Testen', 'Übergabe und Doku'] },
  sm: { fam: 'wf', icon: '⚙', name: 'Sondermaschine', desc: 'Wasserfall: 4 Phasen, 4 Quality Gates mit Checklisten.', stufe: 3, model: 'Gantt (Wasserfall) mit Quality Gates', phases: [['Konzept', 0, 20, 'G1 Konzeptfreigabe'], ['Konstruktion', 21, 70, 'G2 Konstruktionsfreigabe'], ['Fertigung und Montage', 71, 120, 'G3 FAT'], ['Inbetriebnahme', 121, 150, 'G4 SAT / Abnahme']], tasks: ['Lastenheft prüfen', 'Pflichtenheft erstellen', 'Risikobeurteilung (CE)', 'Stückliste', 'Stromlaufplan', 'FAT-Protokoll vorbereiten'] },
  ibn: { fam: 'wf', icon: '▶', name: 'SPS-Inbetriebnahme', desc: 'Vorbereitung und IBN vor Ort, Abnahme als Gate.', stufe: 2, model: 'Gantt (Wasserfall)', phases: [['Vorbereitung', 0, 10, 'Bereit zur IBN'], ['IBN vor Ort', 11, 25, 'Abnahme']], tasks: ['IO-Test', 'Safety-Validierung', 'Parameter sichern', 'Einweisung Bediener'] },
  retro: { fam: 'wf', icon: '↻', name: 'Retrofit', desc: 'Bestandsaufnahme, Planung, Umbau im Stillstand.', stufe: 3, model: 'Gantt (Wasserfall) mit Quality Gates', phases: [['Bestandsaufnahme', 0, 15, 'G1 Ist-Analyse'], ['Planung', 16, 45, 'G2 Freigabe Umbau'], ['Umbau im Stillstand', 46, 60, 'G3 Wiederanlauf']], tasks: ['Altanlage dokumentieren', 'Stillstand mit Produktion abstimmen', 'Ersatzteile bestellen'] },
  kons: { fam: 'wf', icon: '✎', name: 'Konstruktionsprojekt', desc: 'Entwurf und Detail mit Zeichnungsfreigabe.', stufe: 2, model: 'Gantt (Wasserfall)', phases: [['Entwurf', 0, 20, 'Entwurfsreview'], ['Detailkonstruktion', 21, 50, 'Zeichnungsfreigabe']], tasks: ['Anforderungen sammeln', '3D-Modell', 'Zeichnungen ableiten', 'Normteile prüfen'] },
  sw: { fam: 'scrum', icon: '⌘', name: 'Softwareprojekt', desc: 'Sprints à 2 Wochen mit Review.', stufe: 2, model: 'Scrum, Sprints à 2 Wochen', phases: [['Sprint 1', 0, 13, 'Review Sprint 1'], ['Sprint 2', 14, 27, 'Review Sprint 2'], ['Sprint 3', 28, 41, 'Release']], tasks: ['Backlog füllen', 'Definition of Done festlegen', 'CI-Pipeline einrichten'] },
  v: { fam: 'v', icon: 'V', name: 'Sicherheitsfunktion', desc: 'Anforderungen bis Validierung, mit Nachweisen.', stufe: 4, model: 'V-Modell', phases: [['Anforderungen', 0, 20, 'Review Anforderungen'], ['Entwurf', 21, 45, 'Review Entwurf'], ['Umsetzung', 46, 75, 'Code-Review'], ['Verifikation und Validierung', 76, 110, 'Validierung (PL/SIL)']], tasks: ['Sicherheitsanforderungen (SRS)', 'PLr bestimmen', 'Testfälle ableiten', 'Validierungsbericht'] },
  wart: { fam: 'kanban', icon: '🔧', name: 'Wartungsplanung', desc: 'Board mit WIP-Limits und wiederkehrenden Aufgaben.', stufe: 1, model: 'Kanban mit WIP-Limits', phases: [], tasks: ['Wartungsplan anlegen', 'Ersatzteilliste prüfen'] },
  sp0: { fam: 'spirale', icon: '◎', name: 'Leer', desc: 'Eine Runde mit vier Schritten. Die nächste Runde startest du in der Spirale mit einem Klick.', stufe: 2, model: 'Spiralmodell (einfach)', phases: [['Runde 1', 0, 27, null]], tasks: [] },
  spx: { fam: 'spirale', icon: '🔩', name: 'Neue Fügetechnik – Prototyp', desc: 'Drei Runden: Machbarkeit, Prototyp, Erprobung. Jede Runde mit Zielen, Risiken, Entwickeln und Rückblick; die Aufgaben stehen schon in der passenden Runde.', stufe: 2, model: 'Spiralmodell (einfach)', phases: [['Runde 1', 0, 27, null], ['Runde 2', 28, 62, null], ['Runde 3', 63, 97, null]], tasks: ['Anforderungen an die Fügestelle sammeln', 'Verfahren vergleichen', 'Versuchsaufbau planen', 'Prototyp bauen', 'Prüfplan für die Versuche erstellen'] },
  hyg: { fam: 'hybrid', rahmen: 'wf', icon: '⧉', name: 'Gantt + Scrum in der Umsetzung', desc: 'Gantt (Wasserfall) als Rahmen. Konzept und Konstruktion als Liste, die Umsetzung in Sprints.', stufe: 3, model: 'Gantt (Wasserfall) mit Quality Gates', phases: [['Konzept', 0, 20, 'G1 Konzeptfreigabe', 'liste'], ['Konstruktion', 21, 70, 'G2 Konstruktionsfreigabe', 'liste'], ['Umsetzung', 71, 120, 'G3 FAT', 'scrum'], ['Inbetriebnahme', 121, 150, 'G4 Abnahme', 'liste']], tasks: ['Lastenheft prüfen', 'Pflichtenheft erstellen', 'Stückliste', 'Backlog für die Umsetzung füllen', 'FAT-Protokoll vorbereiten'] },
  hyv: { fam: 'hybrid', rahmen: 'v', icon: '⧉', name: 'V-Modell + Kanban in der Inbetriebnahme', desc: 'V-Modell als Rahmen. Entwurf als Liste, Tests und Inbetriebnahme als Kanban-Board.', stufe: 4, model: 'V-Modell', phases: [['Anforderungsdefinition', 0, 14, 'Review Anforderungen', 'liste'], ['Systementwurf', 15, 29, 'Systementwurf freigegeben', 'liste'], ['Architektur / Grobentwurf', 30, 44, null, 'liste'], ['Modulentwurf', 45, 59, null, 'liste'], ['Implementierung', 60, 84, null, 'liste'], ['Modultest', 85, 94, null, 'liste'], ['Integrationstest', 95, 104, null, 'kanban'], ['Systemtest', 105, 114, null, 'kanban'], ['Inbetriebnahme und Abnahme', 115, 134, 'Abnahme', 'kanban']], tasks: ['Anforderungen erfassen', 'Testfälle ableiten', 'Inbetriebnahme-Schritte aufs Board', 'Abnahmeprotokoll vorbereiten'] } };
// Einfache Vorlagen für Privat, Verein und Handwerk: ohne Fachwörter. Aufgaben als [Titel, Phase, Stunden, Checkliste, Tag ab Start (optional), Wiederholung (optional)].
// tasks/taskPh/taskX laufen parallel (taskX: Stunden, Checkliste, Fälligkeit, Wiederholung); einfach: true = im Assistenten für Privatkonten zuerst.
function ecVorlage(basis, liste) { const o = Object.assign({ fam: 'liste', stufe: 2, model: 'Liste und Board', einfach: true }, basis, { tasks: [], taskPh: [], taskX: [] }); liste.forEach(([t, ph, h, ck, day, rep]) => { o.tasks.push(t); o.taskPh.push(ph); o.taskX.push({ h: h || 2, ck: ck || [], day: day == null ? null : day, rep: rep || null }); }); return o; }
P_TPL.umzug = ecVorlage({ icon: '📦', name: 'Umzug', desc: 'Von der Kündigung bis zur Schlüsselübergabe: vier Abschnitte mit Checklisten.', phases: [['Vorbereiten', 0, 24, 'Alles gekündigt und angemeldet'], ['Packen', 25, 39, 'Alles verpackt'], ['Umzugstag', 40, 42, 'Umgezogen'], ['Ankommen', 43, 60, 'Alte Wohnung übergeben']] }, [
  ['Alte Wohnung kündigen und Übergabetermin klären', 0, 1, ['Kündigungsfrist im Mietvertrag prüfen', 'Kündigung schriftlich abschicken', 'Bestätigung abheften', 'Übergabetermin mit dem Vermieter ausmachen']],
  ['Umzugstermin festlegen, Helfer oder Umzugsfirma anfragen', 0, 2, ['Wunschtermin festlegen', 'Freunde und Familie als Helfer fragen', 'Oder drei Angebote von Umzugsfirmen einholen', 'Halteverbot vor der Tür beantragen']],
  ['Verträge und Adressen ummelden', 0, 3, ['Nachsendeauftrag bei der Post', 'Einwohnermeldeamt (Frist beachten)', 'Strom, Gas und Internet', 'Bank, Versicherungen, Arbeitgeber', 'Handy, Zeitschriften, Rundfunkbeitrag'], 21],
  ['Kartons und Packmaterial besorgen', 1, 1, ['Kartons (auch gebrauchte)', 'Packband und Filzstift', 'Luftpolsterfolie oder Zeitungspapier']],
  ['Ausmisten: verkaufen, verschenken, wegwerfen', 1, 4, ['Keller und Abstellraum', 'Kleiderschrank', 'Küche und Bad']],
  ['Zimmer für Zimmer packen und beschriften', 1, 8, ['Wohnzimmer', 'Küche', 'Schlafzimmer', 'Bad', 'Kiste mit dem Nötigsten für den ersten Tag']],
  ['Umzugstag: Transporter, Helfer und Essen', 2, 8, ['Transporter abholen', 'Zählerstände der alten Wohnung fotografieren', 'Zählerstände der neuen Wohnung fotografieren', 'Verpflegung für die Helfer']],
  ['Alte Wohnung übergeben', 3, 3, ['Besenrein reinigen', 'Übergabeprotokoll unterschreiben', 'Alle Schlüssel zurückgeben', 'Kaution zurückfordern']],
  ['Auspacken und einrichten', 3, 8, ['Betten und Küche zuerst', 'Möbel aufbauen', 'Kartons zum Weitergeben bereitstellen']]]);
P_TPL.abschluss = ecVorlage({ icon: '🎓', name: 'Abschlussarbeit (Bachelor/Master)', desc: 'Von der Anmeldung bis zur Abgabe: Thema, Literatur, Schreiben, Überarbeiten.', phases: [['Thema und Betreuung', 0, 14, 'Arbeit angemeldet'], ['Literatur und Gliederung', 15, 45, 'Gliederung abgestimmt'], ['Schreiben', 46, 110, 'Rohfassung fertig'], ['Überarbeiten und Abgabe', 111, 140, 'Arbeit abgegeben']] }, [
  ['Thema eingrenzen und Betreuerin oder Betreuer finden', 0, 6, ['Drei mögliche Themen aufschreiben', 'Mit Betreuung besprechen', 'Frage der Arbeit in einem Satz formulieren']],
  ['Arbeit beim Prüfungsamt anmelden', 0, 2, ['Formular besorgen und ausfüllen', 'Unterschriften der Betreuung holen', 'Abgabefrist notieren und im Kalender eintragen']],
  ['Literatur sammeln und ordnen', 1, 12, ['Literaturverwaltung einrichten', 'Mindestens 15 Quellen finden', 'Wichtigste Quellen lesen und Notizen machen']],
  ['Gliederung schreiben und mit der Betreuung abstimmen', 1, 6, ['Kapitel und Unterkapitel festlegen', 'Seitenzahl je Kapitel schätzen', 'Rückmeldung einarbeiten']],
  ['Zeitplan rückwärts von der Abgabe machen', 1, 2, ['Abgabedatum eintragen', 'Pufferwoche vor der Abgabe einplanen', 'Wöchentliches Schreibziel festlegen']],
  ['Praktischen Teil durchführen (Versuch, Umfrage, Programm)', 2, 40, ['Vorgehen beschreiben', 'Durchführen und Ergebnisse sichern', 'Ergebnisse auswerten']],
  ['Kapitel schreiben', 2, 40, ['Einleitung', 'Grundlagen', 'Hauptteil', 'Fazit']],
  ['Abbildungen und Tabellen erstellen', 2, 8, ['Alle Abbildungen mit Beschriftung', 'Verzeichnisse aktualisieren']],
  ['Korrektur lesen lassen und überarbeiten', 3, 12, ['Zwei Personen lesen lassen', 'Rechtschreibung prüfen', 'Quellenangaben auf Vollständigkeit prüfen']],
  ['Formatieren und abgeben', 3, 6, ['Deckblatt und Eigenständigkeitserklärung', 'Inhalts- und Literaturverzeichnis', 'Drucken und binden oder als PDF hochladen', 'Abgabe bestätigen lassen']],
  ['Vortrag oder Kolloquium vorbereiten', 3, 8, ['Folien erstellen', 'Probevortrag halten', 'Mögliche Fragen aufschreiben']]]);
P_TPL.fest = ecVorlage({ icon: '🎉', name: 'Fest oder Veranstaltung mit Helfern', desc: 'Sommerfest, Vereinsfeier, Flohmarkt: Planung, Helfer, Aufbau, Abbau und Abrechnung.', phases: [['Planung', 0, 21, 'Termin, Ort und Budget stehen'], ['Organisation', 22, 49, 'Alles besorgt, Helfer eingeteilt'], ['Aufbau und Fest', 50, 52, 'Fest ist gelaufen'], ['Abbau und Abrechnung', 53, 70, 'Abgerechnet und bedankt']] }, [
  ['Termin, Ort und Budget festlegen', 0, 3, ['Termin prüfen (Ferien, andere Feste)', 'Ort reservieren', 'Budget und erwartete Einnahmen aufschreiben']],
  ['Genehmigungen und Anmeldungen klären', 0, 2, ['Ordnungsamt oder Vermieter fragen', 'Musik anmelden (GEMA)', 'Versicherung prüfen']],
  ['Helfer suchen und Aufgaben verteilen', 1, 4, ['Aufbau', 'Essen und Getränke', 'Kasse', 'Kinderprogramm', 'Abbau und Aufräumen']],
  ['Einkaufsliste für Essen, Getränke und Material', 1, 3, ['Essen', 'Getränke', 'Becher, Teller, Servietten', 'Müllsäcke']],
  ['Tische, Bänke, Zelt und Technik leihen', 1, 3, ['Tische und Bänke', 'Zelt oder Pavillons', 'Strom und Beleuchtung', 'Musikanlage']],
  ['Einladung und Werbung verschicken', 1, 2, ['Einladungstext schreiben', 'Aushang und Social Media', 'Zusagen sammeln'], 28],
  ['Ablaufplan für den Tag schreiben', 1, 2, ['Aufbau ab wann', 'Programmpunkte mit Uhrzeit', 'Wer hat wann Schicht']],
  ['Aufbau am Festtag', 2, 6, ['Tische und Bänke stellen', 'Technik testen', 'Kasse mit Wechselgeld vorbereiten']],
  ['Abbau und Aufräumen', 3, 4, ['Geliehenes zurückbringen', 'Müll entsorgen', 'Fläche sauber übergeben']],
  ['Abrechnen und Danke sagen', 3, 3, ['Einnahmen und Ausgaben zusammenrechnen', 'Belege abheften', 'Allen Helfern danken', 'Was lief gut, was beim nächsten Mal besser?']]]);
P_TPL.reno = ecVorlage({ icon: '🛠', name: 'Renovierung', desc: 'Wohnung oder Haus: Budget, Angebote, Material, Umbau und Abnahme.', phases: [['Planen', 0, 14, 'Budget und Angebote entschieden'], ['Vorbereiten', 15, 28, 'Material da, Raum leer'], ['Umbauen', 29, 60, 'Arbeiten fertig'], ['Abnehmen', 61, 70, 'Abgenommen und gereinigt']] }, [
  ['Umfang und Budget festlegen', 0, 3, ['Was soll gemacht werden (Liste)', 'Budget mit 10 % Reserve', 'Reihenfolge der Gewerke festlegen']],
  ['Angebote von Handwerkern einholen', 0, 4, ['Mindestens drei Angebote anfragen', 'Preise und Termine vergleichen', 'Referenzen oder Bewertungen prüfen', 'Auftrag schriftlich bestätigen']],
  ['Material und Farben auswählen und bestellen', 1, 4, ['Muster ansehen', 'Mengen berechnen', 'Liefertermine prüfen']],
  ['Räume ausräumen und Böden abdecken', 1, 5, ['Möbel zusammenstellen oder auslagern', 'Boden und Fenster abkleben', 'Strom und Wasser an Baustellen prüfen']],
  ['Altes entfernen (Tapete, Boden, Putz)', 2, 12, ['Tapete lösen', 'Löcher und Risse spachteln', 'Entsorgung klären']],
  ['Elektrik und Sanitär durch Fachbetriebe', 2, 8, ['Termine bestätigen', 'Arbeiten abnehmen lassen']],
  ['Streichen und Boden verlegen', 2, 20, ['Grundieren', 'Zwei Anstriche', 'Boden und Leisten', 'Silikonfugen']],
  ['Abnahme: Mängel notieren und beheben lassen', 3, 3, ['Alle Räume prüfen', 'Mängelliste an die Firma schicken', 'Frist zur Beseitigung setzen']],
  ['Endreinigung und Einrichten', 3, 8, ['Grobreinigung', 'Möbel zurückstellen', 'Rechnungen prüfen und bezahlen']]]);
P_TPL.auftrag = ecVorlage({ icon: '🏗', name: 'Kundenauftrag / Baustelle', desc: 'Für Handwerk und kleine Betriebe: Aufmaß, Angebot, Material, Arbeit, Abnahme und Rechnung.', phases: [['Angebot', 0, 7, 'Auftrag erteilt'], ['Planung und Material', 8, 21, 'Material und Termine stehen'], ['Ausführung', 22, 45, 'Arbeit fertig'], ['Abnahme und Rechnung', 46, 60, 'Rechnung bezahlt']] }, [
  ['Aufmaß und Wünsche vor Ort aufnehmen', 0, 2, ['Maße und Fotos', 'Wünsche des Kunden notieren', 'Besonderheiten (Zugang, Strom, Parken)']],
  ['Angebot schreiben und senden', 0, 2, ['Leistungen und Mengen', 'Preis und Zahlungsbedingungen', 'Gültigkeit und Starttermin']],
  ['Auftrag bestätigen und Termine abstimmen', 1, 1, ['Auftragsbestätigung schicken', 'Starttermin mit Kunde und Team abstimmen']],
  ['Material bestellen und Lieferung prüfen', 1, 3, ['Bestellliste', 'Liefertermin', 'Lieferung vollständig?']],
  ['Team und Fahrzeug einteilen', 1, 1, ['Wer ist an welchem Tag auf der Baustelle', 'Werkzeug und Fahrzeug']],
  ['Arbeit ausführen und täglich Fotos machen', 2, 24, ['Vorher-Fotos', 'Zwischenstand-Fotos', 'Nachher-Fotos', 'Zusatzwünsche schriftlich festhalten']],
  ['Abnahme mit dem Kunden', 3, 2, ['Rundgang mit Kunde', 'Mängel ins Protokoll', 'Unterschrift auf dem Abnahmeprotokoll']],
  ['Rechnung schreiben und Zahlung prüfen', 3, 1, ['Rechnung mit Stundenzetteln und Material', 'Zahlungsfrist notieren', 'Bei Verzug erinnern']]]);
// Anlagenbau-Vorlage „Wartungsplanung“: mit echten wiederkehrenden Aufgaben (Wiederholung wie im Anlegen-Dialog)
(function () { const w = P_TPL.wart; w.tasks = ['Wartungsplan anlegen', 'Ersatzteilliste prüfen', 'Sichtprüfung Anlage (Verschleiß, Leckagen, Geräusche)', 'Schmierstellen abschmieren', 'Sicherheitseinrichtungen prüfen (Not-Halt, Schutztüren)', 'Jährliche Prüfung (z. B. Hallenkran, Leitern)'];
  w.taskX = [{ h: 2, ck: [], day: 3 }, { h: 1, ck: [], day: 7 }, { h: 1, ck: ['Leckagen', 'Ungewöhnliche Geräusche', 'Verschleißteile'], day: 7, rep: 'wöchentlich' }, { h: 2, ck: ['Schmierplan prüfen', 'Fett oder Öl bereitstellen', 'Schmierstellen abhaken'], day: 28, rep: 'monatlich' }, { h: 1, ck: ['Not-Halt auslösen', 'Schutztüren und Lichtvorhänge', 'Ergebnis eintragen'], day: 30, rep: 'quartalsweise' }, { h: 4, ck: ['Prüftermin mit Prüfer vereinbaren', 'Prüfbericht ablegen'], day: 90, rep: 'jährlich' }]; })();
const P_MODS = [['tasks', 'Aufgaben, Board, Liste, Kalender, Dateien', 1], ['plan', 'Meilensteine, Phasen, Zeitplan', 2], ['zeit', 'Zeiterfassung', 2], ['docs', 'Dokumente', 2], ['res', 'Ressourcen und Kapazität', 3], ['budget', 'Budget und Rechnungen', 3], ['risk', 'Risiken', 3], ['raci', 'RACI / AKV', 3], ['status', 'Statusbericht', 3], ['opl', 'Offene Punkte und Entscheidungen', 2], ['close', 'Projektabschluss', 2], ['req', 'Anforderungen mit Verfolgbarkeit', 4], ['cr', 'Change Requests', 4], ['test', 'Testfälle', 4], ['audit', 'Audit-Ansicht', 4]];
const STUFEN = [[1, 'Liste', 'Aufgaben und Board. Sonst nichts.'], [2, 'Projekt', '+ Meilensteine, Zeitplan, Zeiten, Dokumente'], [3, 'Gesteuertes Projekt', '+ Kapazität, Budget, Risiken, RACI, Statusbericht'], [4, 'Reguliert / komplex', '+ Anforderungen, Change Requests, Testfälle, Audit']];
const RISK_SEED = { sm42: [['Lieferverzug Servoantriebe', 4, 4, 'Zweitlieferant anfragen, Liefertermin wöchentlich prüfen', 'Du'], ['Abnahme Schutztür durch Sicherheitsfachkraft verzögert sich', 2, 5, 'Termin früh blocken, Unterlagen vorab senden', 'T. Brandt'], ['Inbetriebnehmer in KW 50 nicht verfügbar', 3, 3, 'Vertretung einplanen', 'S. Keller']],
  rl2: [['Altsteuerung nicht dokumentiert', 4, 3, 'Programm vorab auslesen und sichern', 'T. Brandt'], ['Stillstandsfenster zu kurz für Umbau', 3, 5, 'Umbau in zwei Wochenenden teilen', 'Du']],
  pd: [['Messunsicherheit über Toleranz', 3, 4, 'Vorversuch mit Referenzaufnehmer', 'N. Becker'], ['Kalibrierlabor ausgebucht', 2, 3, 'Termin jetzt reservieren', 'E. Lang']],
  ih: [['Ersatzteil Presse 3 nicht am Lager', 3, 4, 'Mindestbestand anlegen', 'R. Fischer']] };
const CRX_SEED = { rl2: [{ id: 'CR-01', t: 'Zusätzlicher Lichtvorhang an Station 4', art: 'Umfang', cost: 6800, days: 5, why: 'Forderung aus Gefährdungsbeurteilung', st: 'eingereicht', by: 'T. Brandt', d: '10.11.' }],
  pd: [{ id: 'CR-01', t: 'Messbereich auf 500 Nm erweitern', art: 'Umfang', cost: 12400, days: 10, why: 'Kundenwunsch nach Spezifikationsreview', st: 'genehmigt', by: 'N. Becker', d: '04.11.' }] };
const ABW_SEED = { sm42: [{ n: 'S. Keller', von: '2026-11-23', bis: '2026-11-27', art: 'Urlaub' }, { n: 'T. Brandt', von: '2026-12-02', bis: '2026-12-02', art: 'Schulung' }], rl2: [{ n: 'M. Yilmaz', von: '2026-11-16', bis: '2026-11-18', art: 'Dienstreise' }] };
const KT_SEED = { sm42: [{ n: 'Fr. Hartmann', f: 'Kunde, Werkleitung', e: 'hoch', c: 'Abnahme und Termine' }, { n: 'Hr. Ott', f: 'Lieferant Servoantriebe', e: 'mittel', c: 'Liefertermine' }, { n: 'Sicherheitsfachkraft', f: 'intern, Arbeitssicherheit', e: 'hoch', c: 'Abnahme Schutztür' }],
  rl2: [{ n: 'Hr. Kurz', f: 'Schichtleitung Linie 2', e: 'hoch', c: 'Stillstandsfenster' }], pd: [{ n: 'Dr. Weiß', f: 'Kunde, Entwicklung', e: 'hoch', c: 'Spezifikation' }] };
const DEP_SEED = {};
const OPL_SEED = { sm42: [{ id: 'OP-01', t: 'Kunde liefert Schraubfall-Spezifikation M8', who: 'Du', due: '2026-11-11', st: 'offen', src: 'Kunden-Call 04.11.' }, { id: 'OP-02', t: 'Klären: Not-Halt-Kreis zweikanalig bis Station 3?', who: 'T. Brandt', due: '2026-11-20', st: 'offen', src: 'Daily 12.11.' }, { id: 'OP-03', t: 'Angebot Schutzzaun zweiter Lieferant', who: 'L. Wagner', due: '2026-11-06', st: 'erledigt', src: 'Daily 03.11.' }] };
const DEC_SEED = { sm42: [{ id: 'E-01', t: 'Servoantriebe von Bosch Rexroth statt Siemens', why: 'Lieferzeit 6 statt 14 Wochen, Mehrkosten 1.200 € im Budget', by: 'Du, T. Brandt', d: '28.10.', src: 'Konstruktionsreview' }, { id: 'E-02', t: 'Gate G2 erst nach freigegebenem Stromlaufplan', why: 'Vermeidet Nacharbeit im Schaltschrankbau', by: 'Geschäftsführung', d: '04.11.', src: 'Gate-Vorbereitung' }] };
const KST0 = { sm42: '4711-SM', rl2: '4712-RL', pd: '4713-PD', ih: '4720-IH' }, IA0 = { sm42: 'IA-26-0412', pd: 'IA-26-0388' };
const PSET0 = { sm42: { stufe: 3, mods: {} }, rl2: { stufe: 2, mods: { res: true } }, pd: { stufe: 4, mods: {} }, ih: { stufe: 1, mods: { plan: true, docs: true, zeit: true } } };
const PCOLORS = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#C50F1F', '#107C10', '#8A3707', '#3B3A39'];
const KO0 = { status: 'offen', pl: 'M. Yilmaz', due: '2027-01-15', date: '2027-01-12', time: '10:00', dur: 2, place: 'Besprechungsraum 2', ppl: ['M. Yilmaz', (window.EC_CHEF || 'Geschäftsleitung'), 'S. Keller', 'E. Lang'], agenda: {},
  goal: 'Roboterzelle Linie 3 erkennt Teile per Kamera und wechselt den Greifer ohne Werkzeug, damit die Umrüstzeit sinkt.', ef: [], us: [], out: [], risks: [], model: null, vorlage: null, invited: false };
const NT_PROJ = ['Ohne Projekt', 'SM42 Schraubstation', 'Retrofit Linie 2', 'Prüfstand Drehmoment', 'Instandhaltung Halle 2'];
const NT_H = [0.5, 1, 2, 4, 8];
const REQ_ME = [
  { id: 'q1', from: 'M. Yilmaz', title: 'IBN-Checkliste Roboterzelle L3 übernehmen', proj: 'ohne Projekt', h: 4, due: '19.11.', kind: 'team' },
  { id: 'q2', from: 'R. Fischer', title: 'Greifer-Parameter Roboterzelle L3 prüfen', proj: 'ohne Projekt', h: 3, due: '18.11.', kind: 'extern' },
  { id: 'q3', from: 'T. Brandt', title: 'Safety-Konzept gegenlesen', proj: 'Retrofit Linie 2', h: 6, due: '24.11.', kind: 'projekt' }
];

// ── Verwaltung: Organisation ──
const ORG_UNITS = [
  { id: 'gf', name: 'Geschäftsführung', lead: (window.EC_CHEF || 'Geschäftsleitung'), parent: null, color: '#3B3A39' },
  { id: 'tech', name: 'Bereich Technik', lead: 'Du', parent: 'gf', color: '#4A4A8C' },
  { id: 'auto', name: 'Automatisierung', lead: 'S. Keller', parent: 'tech', color: '#5B2D90' },
  { id: 'kon', name: 'Konstruktion', lead: 'L. Wagner', parent: 'tech', color: '#0F6CBD' },
  { id: 'sw', name: 'Softwareentwicklung', lead: 'N. Becker', parent: 'tech', color: '#0E7A6E' },
  { id: 'ih', name: 'Instandhaltung', lead: 'R. Fischer', parent: 'tech', color: '#A33F06' }
];
const OU = {}; ORG_UNITS.forEach(u => { OU[u.id] = u; });
const ORG_INIT = { 'H. Lorenz': 'gf', 'Du': 'tech', 'S. Keller': 'auto', 'M. Yilmaz': 'auto', 'J. Novak': 'auto', 'L. Wagner': 'kon', 'T. Brandt': 'kon', 'P. Hoffmann': 'kon', 'N. Becker': 'sw', 'E. Lang': 'sw', 'F. Roth': 'sw', 'R. Fischer': 'ih', 'K. Weber': 'ih', 'A. Schulz': 'ih', 'D. Petrov': 'ih' };
const ROLE = { 'H. Lorenz': 'Geschäftsführer', 'Du': 'Bereichsleitung Technik', 'S. Keller': 'Teamleitung · SPS und IBN', 'M. Yilmaz': 'Robotik', 'J. Novak': 'Antriebstechnik', 'L. Wagner': 'Teamleitung · Mechanik', 'T. Brandt': 'Konstrukteur', 'P. Hoffmann': 'Technischer Zeichner', 'N. Becker': 'Teamleitung', 'E. Lang': 'Backend', 'F. Roth': 'HMI', 'R. Fischer': 'Teamleitung', 'K. Weber': 'Elektriker', 'A. Schulz': 'Mechatroniker', 'D. Petrov': 'Hydraulik' };
const FACH = { 'J. Novak': 'N. Becker (Antriebssoftware)', 'F. Roth': 'S. Keller (HMI-Standards)', 'K. Weber': 'S. Keller (Elektrosicherheit)' };
const TEAM_LOAD = { auto: '93 %', kon: '84 %', sw: '86 %', ih: '74 %' };
const AD_GROUPS = [
  { name: 'Gate-Prüfer Elektrik', members: ['S. Keller', 'K. Weber'], used: 'Gate G2 in SM42, Checkliste Inbetriebnahme Schaltschrank' },
  { name: 'Freigeber Rechnung', members: ['Du', (window.EC_CHEF || 'Geschäftsleitung')], used: 'Rechnungen ab 5.000 €, Nachträge' },
  { name: 'Sicherheitsbeauftragte', members: ['K. Weber', 'A. Schulz'], used: 'Automatisierung „Störung mit Sicherheitsbezug“' }
];

// ── Themen ──
const THEMES = [['qual', 'Qualität', '#0F6CBD'], ['umwelt', 'Umwelt', '#33691E'], ['audit', 'Audit und Normen', '#5C5C5C'], ['kosten', 'Kosteneinsparung', '#B4009E'], ['prod', 'Steigerung Produktivität', '#0E7A6E'], ['ress', 'Einsparung von Ressourcen', '#6B4E16'], ['entl', 'Entlastung Betriebspersonal', '#A33F06'], ['arb', 'Arbeitsbedingungen und Sicherheit', '#5B2D90']];
const TH = {}; THEMES.forEach(([k, n, c]) => { TH[k] = { name: n, color: c }; });
const PBRIEF = {
  sm42: { auf: 'Sondermaschine zum automatischen Verschrauben von Gehäusedeckeln (M8, 12 Nm) für das Werk Süd konstruieren, bauen, programmieren und beim Kunden in Betrieb nehmen.', ziel: 'FAT am 26.01.2027 bestanden: Taktzeit höchstens 12 s, Drehmoment 12 Nm ± 3 %, Verfügbarkeit mindestens 95 % im 8-h-Probelauf; Budget 480.000 €.', nutzen: 'Ersetzt zwei manuelle Schraubplätze: rund 1,5 Stellen je Schicht entlastet, jedes Drehmoment dokumentiert (Rückverfolgbarkeit), weniger Reklamationen.' },
  rl2: { auf: 'Linie 2 auf neue Sicherheitssteuerung und HMI umrüsten (Retrofit), ohne die Produktion länger als zwei Wochenenden zu stoppen.', ziel: 'Release 1 (HMI, Safety) bis Ende Januar 2027 in Betrieb, Stillstand höchstens 2 Wochenenden, Budget 180.000 €.', nutzen: 'Ersatzteilrisiko der alten Steuerung beseitigt, Rüstzeiten −15 %, Störungen im Klartext für die Bediener.' },
  pd: { auf: 'Prüfstand für Drehmomentsensoren nach V-Modell entwickeln: Mechanik, Messkette, Software und Prüfprotokoll.', ziel: 'Abnahme beim Kunden bis 31.03.2027, Messgenauigkeit ±0,5 %, 72-h-Dauerlauf ohne Ausfall.', nutzen: 'Sensorprüfung im Haus statt extern: Prüfkosten −40 %, Ergebnis in einem Tag statt zwei Wochen, auditfähige Dokumentation.' },
  ih: { auf: 'Wartung, Störungsbehebung und wiederkehrende Prüfungen in Halle 2 planen und abarbeiten (laufend).', ziel: 'Störungen binnen 24 h behoben, alle Prüffristen (UVV, DGUV V3) eingehalten.', nutzen: 'Weniger ungeplante Stillstände, sichere Arbeitsplätze, Entlastung der Schichtführer.' },
  mes: { auf: 'Halle 1 an das MES anbinden: Maschinendaten, Aufträge und Rückmeldungen automatisch übertragen.', ziel: 'Alle 12 Anlagen melden ab 30.06.2027 automatisch, Papier-Laufkarten entfallen.', nutzen: 'Kennzahlen (OEE) in Echtzeit, weniger Erfassungsaufwand, schnellere Reaktion auf Störungen.' },
  ets: { auf: 'Ersatzteillager digitalisieren: Bestand, Lagerplätze und Bestellvorschläge im System.', ziel: 'Bestand vollständig im System, Inventur in einem Tag, keine Fehlteile bei A-Teilen.', nutzen: 'Kapitalbindung −20 %, kürzere Suchzeiten, Ersatzteile bei Störungen sofort auffindbar.' },
  tl3: { auf: 'Kamerabasierte Teileerkennung an Linie 3 einführen.', ziel: 'Fehlererkennung mindestens 99,5 %, Pseudo-Ausschuss unter 0,3 %.', nutzen: 'Weniger Reklamationen, Entlastung der Sichtprüfung.' } };
const PTHEME = { sm42: ['prod', 'qual'], rl2: ['prod', 'kosten'], pd: ['qual', 'audit'], ih: ['entl', 'arb'], mes: ['kosten', 'prod'], ets: ['ress', 'kosten'], tl3: ['qual', 'entl'] };
const FOCUS_W = [0, 1, 2, 3];
const FOCUS_L = ['Kein', 'Niedrig', 'Mittel', 'Hoch'];

// ── Aufwand je Aufgabe (h) und Anforderungen SM42 ──
const EST = { t1: 2, t2: 0.5, t3: 4, t4: 3, t5: 4, t6: 3, t7: 1, t8: 1.5, t9: 6, t10: 8, t11: 2, t12: 1.5 };
const REQS_SM = [
  { id: 'A-01', text: 'Verschraubung 12 Nm ±3 %', ms: 'm51', tasks: ['t10', 't3'], test: 'FAT-03 Drehmomentprüfung' },
  { id: 'A-02', text: 'Schutztür mit Zuhaltung, PL d', ms: 'm22', tasks: ['t1', 't9'], test: 'Validierung SF-02 Schutztür' },
  { id: 'A-03', text: 'Taktzeit höchstens 12 s', ms: 'm51', tasks: ['t3'], test: 'FAT-05 Taktzeitmessung' },
  { id: 'A-04', text: 'Pneumatik mit Energietrennung', ms: 'm42', tasks: ['t12'], test: '' },
  { id: 'A-05', text: 'Dokumentation nach Maschinenrichtlinie', ms: 'g3', tasks: ['t5'], test: 'Abnahmeprotokoll FAT' },
  { id: 'A-06', text: 'Schutzzaun nach ISO 14120', ms: 'm42', tasks: ['t11'], test: '' }
];

// ── Scrum: Sprints als Meilensteine, Stories als Aufgaben ──
const SST_BUCKET = { 'To Do': 'Backlog', 'In Arbeit': 'Fokus', 'Review': 'Warten auf', 'Done': 'Erledigt' };
const RL_SPRINTS = [['rS1', 'Sprint 1', '2026-09-21', '2026-10-02'], ['rS2', 'Sprint 2', '2026-10-05', '2026-10-16'], ['rS3', 'Sprint 3', '2026-10-19', '2026-10-30'], ['rS4', 'Sprint 4', '2026-11-02', TODAY_ISO],
  ['rS5', 'Sprint 5', '2026-11-16', '2026-11-27'], ['rS6', 'Sprint 6', '2026-11-30', '2026-12-11'], ['rS7', 'Sprint 7', '2026-12-14', '2026-12-23'], ['rS8', 'Sprint 8', '2027-01-04', '2027-01-08']];
const RL_CHILD = RL_SPRINTS.map(([id, name, a, b], i) => { const n = { id, name, type: 'ms', start: a, end: b, owner: 'Du', tasks: [], done: i < 3, rl: true }; NODE[id] = n; PARENT[id] = 'rR1'; return n; });
NODE.rREL = { id: 'rREL', name: 'Release 1 (HMI, Safety)', type: 'gate', start: '2027-01-08', end: '2027-01-08', owner: 'Du', tasks: [], rl: true }; PARENT.rREL = 'rR1';
const RL_TREE = [{ id: 'rR1', name: 'Release 1', type: 'phase', start: '2026-09-21', end: '2027-01-08', owner: 'Du', children: RL_CHILD.concat([NODE.rREL]), rl: true }];
NODE.rR1 = RL_TREE[0];
Object.keys(STORIES).forEach((sid, i) => {
  const st = STORIES[sid], id = 'rt' + sid, sp = st.sprint === 4 ? 'rS4' : null;
  const x = { id, title: st.key + ' ' + st.title, proj: 'Retrofit Linie 2', due: st.sprint === 4 ? TODAY_ISO : (i < 7 ? '2026-11-27' : '2026-12-11'), bucket: 'Backlog',
    prio: st.mo === 'Must' ? 'Hoch' : (st.mo === 'Should' ? 'Mittel' : 'Niedrig'), owner: st.owner, mine: false, ms: sp, story: sid, est: st.sp * 3,
    desc: 'Als ' + st.role + ' möchte ich ' + st.goal + ', damit ' + st.benefit + '.' };
  TASKS.push(x); TASK[id] = x; if (sp) NODE[sp].tasks.push(id);
});

// Tasks zu Stories (Beispieldaten): Arbeitseinheiten der Story, Prüfung über die Akzeptanzkriterien der Story (Feld usOf)
[['s2', [['Störtexte und Abhilfen aus dem Katalog einlesen', 'F. Roth', 'Erledigt', 4], ['Störungshistorie 24 h speichern', 'F. Roth', 'Erledigt', 3], ['Quittieren nur für Instandhaltung freigeben', 'F. Roth', 'Fokus', 2]]],
  ['s3', [['Safety-SPS Not-Halt-Kreis verdrahten', 'J. Novak', 'Erledigt', 6], ['Diskrepanzüberwachung beider Kanäle programmieren', 'Du', 'Fokus', 5], ['Validierung nach ISO 13849-2 vorbereiten', 'J. Novak', 'Backlog', 4]]],
  ['s5', [['Schaltplan für die Zuhaltung ergänzen', 'Team', 'Backlog', 3], ['Türüberwachung auf PL d prüfen', 'Team', 'Backlog', 4]]]].forEach(([sid, tl]) => tl.forEach(([title, owner, bucket, est], i) => {
  const st = STORIES[sid], id = 'rtk' + sid + i, x = { id, title, proj: 'Retrofit Linie 2', due: st.sprint === 4 ? TODAY_ISO : '2026-11-27', bucket, prio: 'Mittel', owner, mine: owner === 'Du', ms: null, usOf: 'rt' + sid, est, desc: 'Task zur Story „' + st.title + '“' };
  TASKS.push(x); TASK[id] = x; }));

// ── Kanban: Karten als Aufgaben, Wartungstermine als Meilensteine ──
const KB_BUCKET = { neu: 'Backlog', eingang: 'Backlog', geplant: 'Backlog', arbeit: 'Fokus', teile: 'Warten auf', erledigt: 'Erledigt' };
const IH_DUE = { k1: TODAY_ISO, k4: '2026-11-16', k7: '2026-11-17', k2: TODAY_ISO, k6: '2026-11-30', k5: '2026-11-20', k11: '2026-11-19', k3: '2026-11-18', k8: '2026-11-12', k9: '2026-11-10', k10: '2026-11-12', k12: TODAY_ISO };
const IH_EST = { 'Störung': 3, 'Wartung': 4, 'Auftrag': 2 };
const IH_MS = [['iW1', 'Ölwechsel Presse 3', TODAY_ISO, TODAY_ISO, 'gate', 'D. Petrov', ['k2']], ['iW2', 'UVV-Prüfung Hallenkran', '2026-11-23', '2026-11-30', 'ms', 'R. Fischer', ['k6']],
  ['iW3', 'Jahreswartung Kompressoren', '2026-12-07', '2026-12-15', 'ms', 'A. Schulz', ['k5']], ['iW4', 'Großinspektion Presse 2 (Betriebsruhe)', '2026-12-21', '2026-12-31', 'ms', 'D. Petrov', ['k8']],
  ['iW5', 'DGUV V3 ortsveränderliche Geräte', '2027-01-11', '2027-01-22', 'ms', 'K. Weber', []]];
const IH_MS_OF = {}; IH_MS.forEach(m => m[6].forEach(k => { IH_MS_OF[k] = m[0]; }));
const IH_CHILD = IH_MS.map(([id, name, a, b, type, owner]) => { const n = { id, name, type, start: a, end: b, owner, tasks: [], ih: true }; NODE[id] = n; PARENT[id] = 'iP'; return n; });
const IH_TREE = [{ id: 'iP', name: 'Wartungsplan Halle 2', type: 'phase', start: TODAY_ISO, end: '2027-01-22', owner: 'R. Fischer', children: IH_CHILD, ih: true }];
NODE.iP = IH_TREE[0];
KB.forEach(k => {
  const id = 'ik' + k.id, ms = IH_MS_OF[k.id] || null;
  const x = { id, title: k.title, proj: 'Instandhaltung Halle 2', due: IH_DUE[k.id] || '2026-11-20', bucket: 'Backlog', prio: k.cls === 'Expedite' ? 'Hoch' : (k.cls === 'Fester Termin' ? 'Mittel' : 'Niedrig'), owner: k.owner, mine: false, ms, kb: k.id, est: IH_EST[k.type] || 2,
    desc: k.type + ' an ' + k.anlage + '. Serviceklasse: ' + k.cls + '.' };
  TASKS.push(x); TASK[id] = x; if (ms) NODE[ms].tasks.push(id);
});
const IH_SKILL = { 'K. Weber': 'Elektrofachkraft, DGUV V3', 'A. Schulz': 'Mechatronik, Kompressoren', 'D. Petrov': 'Hydraulik-Zertifikat', 'R. Fischer': 'Kranprüfer, Teamleitung', 'M. Yilmaz': 'Robotik', 'Du': 'Elektrofachkraft' };

// ── Projektanteile je Person (für die Ansicht Personen) ──
const PSHARE = {
  sm42: { 'Du': 0.6, 'T. Brandt': 0.5, 'S. Keller': 0.4, 'L. Wagner': 0.3 },
  rl2: { 'Du': 0.3, 'J. Novak': 1, 'S. Keller': 0.5, 'M. Yilmaz': 0.5, 'F. Roth': 0.3, 'E. Lang': 0.2 },
  pd: { 'N. Becker': 0.6, 'E. Lang': 0.5, 'F. Roth': 0.4, 'Kunde': 0.1 },
  ih: { 'R. Fischer': 0.5, 'K. Weber': 1, 'A. Schulz': 1, 'D. Petrov': 1, 'M. Yilmaz': 0.2, 'Du': 0.1 }
};

// ── Projekt-Reiter für alle Beispielprojekte ──
const PNAME_OF = { sm42: 'SM42 Schraubstation', rl2: 'Retrofit Linie 2', pd: 'Prüfstand Drehmoment', ih: 'Instandhaltung Halle 2' };
const PTREE_OF = { sm42: TREE, rl2: RL_TREE, pd: PD_TREE, ih: IH_TREE };
const BL_SEED = (() => { const map = {}; const walk = l => l.forEach(n => { map[n.id] = [n.start, n.end]; if (n.children) walk(n.children); }); walk(TREE);
  if (map.m23) map.m23 = ['2026-11-06', '2026-11-06']; if (map.m32) map.m32 = [map.m32[0], TODAY_ISO]; return { sm42: { date: '01.10.2026 (Projektstart)', map } }; })();
const MTA_REPORTS = ['2026-10-01', '2026-10-15', '2026-10-29'];
const MTA_HIST = { m22: ['2026-11-06', '2026-10-30', '2026-11-06'], m23: ['2026-11-06', '2026-11-06', '2026-11-10'], m32: [TODAY_ISO, TODAY_ISO, '2026-11-17'], m51: ['2026-11-27', '2026-11-27', '2026-11-27'], m52: ['2027-01-20', '2027-01-15', '2027-01-20'] };
const MTA_COLORS = ['#0F6CBD', '#C239B3', '#107C10', '#CA5010', '#5C2E91', '#038387', '#A4262C', '#8764B8', '#986F0B', '#4F6BED', '#00B7C3'];
const SITES = [['NW', 'Nordrhein-Westfalen'], ['HE', 'Hessen'], ['BW', 'Baden-Württemberg'], ['TH', 'Thüringen'], ['SN', 'Sachsen'], ['AT', 'Österreich'], ['CZ', 'Tschechien']];
const SITE0 = { 'T. Brandt': 'HE', 'L. Wagner': 'BW', 'M. Yilmaz': 'TH', 'J. Novak': 'CZ', 'A. Schulz': 'SN', 'D. Petrov': 'AT' };
const HOL_DE = { '2026-12-25': 'Weihnachten', '2026-12-26': '2. Weihnachtstag', '2027-01-01': 'Neujahr', '2027-03-26': 'Karfreitag', '2027-03-29': 'Ostermontag', '2027-05-01': 'Tag der Arbeit', '2027-05-06': 'Christi Himmelfahrt', '2027-05-17': 'Pfingstmontag', '2027-05-27': 'Fronleichnam' };
const HOL_SITE = { NW: {}, HE: {}, BW: { '2027-01-06': 'Heilige Drei Könige' }, TH: { '2027-05-27': null }, SN: { '2026-11-18': 'Buß- und Bettag', '2027-05-27': null },
  AT: { only: true, '2026-12-08': 'Mariä Empfängnis', '2026-12-25': 'Christtag', '2026-12-26': 'Stefanitag', '2027-01-01': 'Neujahr', '2027-01-06': 'Heilige Drei Könige', '2027-03-29': 'Ostermontag', '2027-05-01': 'Staatsfeiertag', '2027-05-06': 'Christi Himmelfahrt', '2027-05-17': 'Pfingstmontag', '2027-05-27': 'Fronleichnam' },
  CZ: { only: true, '2026-11-17': 'Tag des Kampfes für Freiheit', '2026-12-24': 'Heiliger Abend', '2026-12-25': '1. Weihnachtstag', '2026-12-26': '2. Weihnachtstag', '2027-01-01': 'Neujahr', '2027-03-26': 'Karfreitag', '2027-03-29': 'Ostermontag', '2027-05-01': 'Tag der Arbeit', '2027-05-08': 'Tag der Befreiung' } };
const BR_DE = { '2026-12-24': 'Betriebsruhe', '2026-12-28': 'Betriebsruhe', '2026-12-29': 'Betriebsruhe', '2026-12-30': 'Betriebsruhe', '2026-12-31': 'Betriebsruhe' };
const CAP_WEEK_H = 28; // 35 h × 80 % planbar = 100 %
function pctNum(p) { const m = /([0-9]+)/.exec(String(p || '')); return m ? +m[1] : 0; }
function projPctOf(name, skipPk) { let sum = 0; const list = []; for (const k in PMEMBERS) { if (k === skipPk || ((typeof EC_REAL !== 'undefined' && EC_REAL) && ['sm42', 'rl2', 'pd', 'ih'].includes(k))) continue; const r = PMEMBERS[k].find(x => x[0] === name && !x[4]); if (r && pctNum(r[3])) { sum += pctNum(r[3]); list.push([k, pctNum(r[3])]); } } return { sum, list }; }
function TODAY_ISO_EC() { return typeof TODAY_ISO !== 'undefined' ? TODAY_ISO : TODAY_ISO; }
function holAt(iso, site) { const S = HOL_SITE[site] || {}; if (S.only) return S[iso] || null; if (iso in S) return S[iso] || null; return HOL_DE[iso] || BR_DE[iso] || null; }
const CR_SEED = { sm42: [
  { id: 'CR-01', title: 'Schraubstation: Hub +50 mm für neues Teilespektrum', desc: 'Der Kunde will ab 2027 längere Bolzen verschrauben. Dafür braucht die Station 50 mm mehr Hub am Schraubzylinder.', reason: 'Kundenwunsch, neues Teilespektrum ab KW 3/2027', days: 7, cost: 4800, nodes: ['m42'], by: 'T. Brandt', when: '11.11.', status: 'bei ' + (window.EC_CHEF || 'Geschäftsleitung') + '' },
  { id: 'CR-02', title: 'Servoantriebe Rexroth statt Siemens', desc: 'Lieferzeit Siemens 9 Wochen, Rexroth 3 Wochen. Mehrpreis 6 %.', reason: 'Termin halten', days: 0, cost: 1100, nodes: ['m32'], by: 'Du', when: '04.11.', status: 'genehmigt', decided: 'Du, 04.11.' }] };
const PSTACEY = { sm42: [1, 0], rl2: [3, 3], pd: [2, 1], ih: [1, 1] };
const PMEMBERS = {
  sm42: [['Du', 'Owner', 'Automatisierung', '60 %'], ['T. Brandt', 'Bearbeiter', 'Konstruktion', '50 %'], ['S. Keller', 'Bearbeiter', 'Automatisierung', '40 %'], ['L. Wagner', 'Mitwirkender', 'Konstruktion', '30 %'], ['Kunde', 'Gast', 'extern', '–']],
  rl2: [['Du', 'Owner', 'Automatisierung', '30 %'], ['J. Novak', 'Bearbeiter', 'Automatisierung', '100 %'], ['S. Keller', 'Bearbeiter', 'Automatisierung', '50 %'], ['M. Yilmaz', 'Bearbeiter', 'Automatisierung', '50 %'], ['F. Roth', 'Bearbeiter', 'Softwareentwicklung', '30 %'], ['T. Brandt', 'Mitwirkender', 'Konstruktion', '20 %']],
  pd: [['N. Becker', 'Owner', 'Softwareentwicklung', '60 %'], ['E. Lang', 'Bearbeiter', 'Softwareentwicklung', '50 %'], ['F. Roth', 'Bearbeiter', 'Softwareentwicklung', '40 %'], ['Du', 'Leser', 'Bereich Technik', '–'], ['Kunde', 'Gast', 'extern', '10 %']],
  ih: [['R. Fischer', 'Owner', 'Instandhaltung', '50 %'], ['K. Weber', 'Bearbeiter', 'Instandhaltung', '100 %'], ['A. Schulz', 'Bearbeiter', 'Instandhaltung', '100 %'], ['D. Petrov', 'Bearbeiter', 'Instandhaltung', '100 %'], ['M. Yilmaz', 'Mitwirkender', 'Automatisierung', '20 %'], ['Du', 'Leser', 'Bereich Technik', '–']]
};
const PTEAM = {
  sm42: [['Du', 'Projektleitung', '60%'], ['T. Brandt', 'Elektrokonstruktion', '50%'], ['S. Keller', 'SPS / IBN', '40%'], ['L. Wagner', 'Mechanik', '30%']],
  rl2: [['Du', 'Product Owner', '30%'], ['J. Novak', 'Safety-SPS', '100%'], ['S. Keller', 'Scrum Master, IBN', '50%'], ['M. Yilmaz', 'Robotik, Rezepte', '50%'], ['F. Roth', 'HMI', '30%']],
  pd: [['N. Becker', 'Projektleitung', '60%'], ['E. Lang', 'Architektur, Integration', '50%'], ['F. Roth', 'Implementierung', '40%'], ['Kunde', 'Abnahme', '10%']],
  ih: [['R. Fischer', 'Teamleitung', '50%'], ['K. Weber', 'Elektrik', '100%'], ['A. Schulz', 'Mechanik', '100%'], ['D. Petrov', 'Hydraulik', '100%']]
};
const PRACI = {
  sm42: { rows: RACI_ROWS, cols: RACI_COLS, init: RACI_INIT },
  rl2: { rows: ['Epic HMI', 'Epic Safety', 'Epic Rezepte', 'Sprint-Planung', 'Review und Abnahme'], cols: ['Du', 'J. Novak', 'S. Keller', 'F. Roth', 'T. Brandt'],
    init: [['A', 'C', 'I', 'R', ''], ['A', 'R', 'C', 'I', 'C'], ['A', 'C', 'R', '', 'I'], ['A', 'R', 'R', 'R', 'I'], ['A', 'R', 'C', 'R', 'I']] },
  pd: { rows: ['Lastenheft und Abnahmekriterien', 'Systementwurf', 'Messverstärker-Modul', 'Modul- und Integrationstest', 'Abnahmetest'], cols: ['N. Becker', 'E. Lang', 'F. Roth', 'Du', 'Kunde'],
    init: [['A', 'C', '', 'I', 'R'], ['A', 'R', 'C', 'I', ''], ['C', 'A', 'R', '', ''], ['A', 'R', 'R', 'I', ''], ['R', 'C', 'C', 'I', 'A']] },
  ih: { rows: ['Störungsbehebung', 'Wartungsplan', 'UVV-Prüfungen', 'Ersatzteile', 'Sicherheitsfreigabe'], cols: ['R. Fischer', 'K. Weber', 'A. Schulz', 'D. Petrov', 'Du'],
    init: [['A', 'R', 'R', 'R', 'I'], ['A', 'C', 'R', 'R', ''], ['A', 'R', '', 'C', 'I'], ['A', '', 'C', 'R', 'I'], ['R', 'R', '', '', 'A']] }
};
const PAKV = {
  rl2: [['Du', 'Backlog priorisieren, Stories abnehmen', 'Priorität und Umfang', 'Produktwert und Release-Inhalt', false], ['J. Novak', 'Safety-SPS programmieren', 'TIA Safety, Elektrofachkraft', 'Funktionale Sicherheit der Linie', false],
    ['F. Roth', 'HMI entwickeln', 'WinCC Unified', 'Bedienbarkeit am HMI', false], ['S. Keller', 'Inbetriebnahme Linie 2', 'Freigabe IBN', 'Anlauf ohne Stillstand über Plan (keine Hoheit über Schichtplanung)', true]],
  pd: [['N. Becker', 'Projekt leiten, Kunde', 'Budget bis 50.000 €', 'Termin, Kosten, Abnahme', false], ['E. Lang', 'Architektur, Integrationstest', 'Technische Entscheidungen Software', 'Testabdeckung je Ebene', false],
    ['F. Roth', 'Implementierung, Modultest', 'Code-Freigabe', 'Modulqualität', false], ['Kunde', 'Abnahmetest', 'Abnahme unterschreiben', 'Abnahmekriterien vollständig (noch nicht unterschrieben)', true]],
  ih: [['R. Fischer', 'Aufträge priorisieren, Team einsetzen', 'Fremdfirmen bis 5.000 €', 'Verfügbarkeit Halle 2', false], ['K. Weber', 'Elektrische Störungen, DGUV V3', 'Elektrofachkraft', 'Elektrische Sicherheit', false],
    ['A. Schulz', 'Mechanik, Kompressoren', 'Mechatroniker', 'Wartung nach Plan', false], ['D. Petrov', 'Hydraulik, Pressen', 'Hydraulik-Zertifikat', 'Ölwechsel und Dichtigkeit', false]]
};
const PDOCS = {
  rl2: [['DOC', '#2B5797', 'Product Vision Retrofit L2', 'Vision', 'Release 1', 'v1', 'final', '21.09. · Du'], ['XLS', '#107C10', 'Definition of Done', 'Arbeitsvereinbarung', 'alle Sprints', 'v2', 'final', '05.10. · Team'],
    ['PDF', '#A4262C', 'Sicherheitskonzept Linie 2', 'Sicherheitsnachweis', 'Epic Safety', 'v0.8', 'pruefung', '11.11. · J. Novak'], ['PNG', '#5B2D90', 'HMI-Grundbild Entwurf', 'Design', 'RL-11', 'v3', 'pruefung', '10.11. · F. Roth'], ['DOC', '#2B5797', 'Retro Sprint 3', 'Protokoll', 'Sprint 3', 'v1', 'final', '30.10. · Du']],
  pd: [['PDF', '#A4262C', 'Lastenheft Prüfstand', 'Lastenheft', 'Anforderungsdefinition', 'v2.0', 'final', '30.06. · N. Becker'], ['DOC', '#2B5797', 'Systemspezifikation', 'Spezifikation', 'Systementwurf', 'v1.3', 'final', '31.07. · N. Becker'],
    ['DOC', '#2B5797', 'Feinentwurf Messverstärker', 'Modulentwurf', 'Modulentwurf', 'v0.7', 'entwurf', '09.11. · E. Lang'], ['XLS', '#107C10', 'Testspezifikation Modultest', 'Testfälle', 'Modultest', 'v0.4', 'pruefung', '12.11. · F. Roth'], ['PDF', '#A4262C', 'Abnahmeprotokoll (Vorlage)', 'Prüfprotokoll', 'Abnahmetest', 'v0.1', 'entwurf', '01.10. · Kunde']],
  ih: [['PDF', '#A4262C', 'Wartungsplan Halle 2 2026', 'Wartungsplan', 'Wartungsplan Halle 2', 'v4', 'final', '02.01. · R. Fischer'], ['PDF', '#A4262C', 'Prüfbuch Hallenkran', 'Prüfnachweis', 'UVV-Prüfung Hallenkran', 'v12', 'final', '30.11.2025 · R. Fischer'],
    ['XLS', '#107C10', 'Ersatzteilliste Presse 2', 'Ersatzteile', 'Großinspektion Presse 2', 'v3', 'pruefung', '10.11. · D. Petrov'], ['JPG', '#33691E', 'Foto Leckage Ventilblock V2', 'Foto', 'Presse 3', 'v1', 'final', '14.09. · D. Petrov'], ['PDF', '#A4262C', 'Gefährdungsbeurteilung Hydraulik', 'Sicherheitsnachweis', 'Presse 3', 'v2', 'pruefung', '05.11. · R. Fischer']]
};
const PLOG = {
  rl2: [['F. Roth', 'heute 09:40', 'HMI-Grundbild an Bediener verteilt, drei Rückmeldungen.'], ['J. Novak', 'gestern', 'Not-Halt-Kreis auf Safety-SPS umgestellt, Validierung offen.'], ['Du', '11.11.', 'RL-14 Rezepte: Akzeptanzkriterium 2 präzisiert.'], ['S. Keller', '06.11.', 'Retro: Daily mit Instandhaltung beibehalten.']],
  pd: [['E. Lang', 'heute 07:55', 'Feinentwurf Messverstärker v0.7 hochgeladen, Review angefragt.'], ['N. Becker', 'gestern', 'Kunde bestätigt Genauigkeit ±0,5 %, Nachtrag in Arbeit.'], ['F. Roth', '10.11.', 'Modultests MT-01 bis MT-04 bestanden.'], ['N. Becker', '06.11.', 'Modulentwurf überfällig, neuer Termin 20.11.']],
  ih: [['D. Petrov', 'heute 10:05', 'Servomotor Presse 2: Lieferant bestätigt 18.11.'], ['K. Weber', 'gestern', 'Lichtvorhang Station 3 gereinigt, Wochenwartung ergänzt.'], ['R. Fischer', '11.11.', 'WIP-Limit „In Arbeit“ bleibt bei 3.'], ['A. Schulz', '09.11.', 'Ansaugfilter Kompressor 1 bestellt.']]
};
const PFIN = {
  rl2: { B: [['Budget (Plan)', 180000], ['Ist', 96000], ['Obligo', 22000], ['Prognose', 172000]], hours: [['J. Novak', 290, 40], ['S. Keller', 150, 30], ['M. Yilmaz', 140, 20], ['F. Roth', 120, 24]], hmax: 340,
    inv: [['Leistungsverrechnung Q3', '58.000 € · gebucht 30.09.', 'bezahlt'], ['Leistungsverrechnung Q4', 'fällig 31.12.', 'plan'], ['Safety-SPS Hardware', '24.000 € · bestellt 20.10.', 'bestellt']] },
  pd: { B: [['Budget (Plan)', 290000], ['Ist', 310000], ['Obligo', 18000], ['Prognose', 352000]], hours: [['N. Becker', 300, 20], ['E. Lang', 280, 40], ['F. Roth', 230, 30]], hmax: 340,
    inv: [['Anzahlung 40 %', '116.000 € · bezahlt 15.06.', 'bezahlt'], ['Nachtrag Genauigkeit ±0,5 %', '42.000 € · beim Kunden in Prüfung', 'pruefung'], ['Schlussrechnung', 'nach Abnahme 31.03.2027', 'entwurf']] },
  ih: { B: [['Budget 2026 (Plan)', 120000], ['Ist', 41000], ['Obligo', 9500], ['Prognose', 108000]], hours: [['K. Weber', 610, 40], ['D. Petrov', 600, 50], ['A. Schulz', 590, 30], ['R. Fischer', 300, 20]], hmax: 700,
    inv: [['Fremdfirma Kranprüfung', '2.400 € · beauftragt für 30.11.', 'bestellt'], ['Ersatzteile Servomotor', '6.800 € · bestellt 03.11.', 'bestellt'], ['Hydrauliköl 400 l', '1.900 € · bezahlt 28.10.', 'bezahlt']] }
};

// ── Projekteinstellungen ──
const BCAT = { offen: ['Offen', '#5C5C5C'], aktiv: ['In Arbeit', '#0F6CBD'], wartet: ['Wartet', '#A33F06'], fertig: ['Erledigt', '#107C10'] };
const DEF_BUCKETS = [{ key: 'Backlog', name: 'Backlog', cat: 'offen', color: BUCKET['Backlog'] }, { key: 'Fokus', name: 'Fokus', cat: 'aktiv', color: BUCKET['Fokus'] },
  { key: 'Warten auf', name: 'Warten auf', cat: 'wartet', color: BUCKET['Warten auf'] }, { key: 'Erledigt', name: 'Erledigt', cat: 'fertig', color: BUCKET['Erledigt'] }];
const PK_OF = { 'SM42 Schraubstation': 'sm42', 'Retrofit Linie 2': 'rl2', 'Prüfstand Drehmoment': 'pd', 'Instandhaltung Halle 2': 'ih' };
const RIGHTS = ['Ablaufplan ändern', 'Aufgaben anlegen und zuweisen', 'Eigene Aufgaben bearbeiten', 'Dateien ablegen', 'Budget und Finanzen sehen', 'Mitglieder und Rollen verwalten', 'Automatisierungen anlegen'];
const RIGHTS_INIT = [[true, true, false, false, false], [true, true, false, false, false], [true, true, true, false, false], [true, true, true, false, false], [true, true, false, false, false], [true, false, false, false, false], [true, true, false, false, false]];
const RULES_INIT = [{ text: 'Wenn sich der Status einer meiner Aufgaben ändert, dann Mail an mich.', on: true, runs: '3× ausgelöst in 30 Tagen' },
  { text: 'Wenn ein Meilenstein überfällig wird, dann Teams-Nachricht an die Projektleitung.', on: true, runs: 'zuletzt am 10.11.' },
  { text: 'Wenn eine Aufgabe 5 Tage in „Warten auf“ liegt, dann Erinnerung an den Bearbeiter.', on: false, runs: '' }];
// Automatisierungen (Projekt › Einstellungen): [Schlüssel, Knopf, Satzteil]; Schlüssel wie in server/automatik.py
const AUTO_TRIG = [['status', 'Status ändert sich', 'den Bucket wechselt'], ['ueberfaellig', 'Termin überschritten', 'überfällig wird'], ['liegt', 'Liegt 5 Tage im selben Bucket', '5 Tage im selben Bucket liegt'],
  ['neu', 'Neue Aufgabe angelegt', 'neu angelegt wird'], ['erledigt', 'Aufgabe erledigt', 'erledigt wird'], ['kommentar', 'Neuer Kommentar', 'einen neuen Kommentar bekommt']];
const AUTO_OBJ = [['alle', 'jede Aufgabe', 'eine Aufgabe'], ['meine', 'meine Aufgaben', 'eine meiner Aufgaben'], ['fokus', 'Aufgaben im Bucket Fokus', 'eine Aufgabe im Bucket Fokus']];
const AUTO_ACT = [['mail', 'Nachricht und Mail', 'Nachricht und Mail'], ['chat', 'Teams/Slack-Kanal', 'Nachricht in den Teams-/Slack-Kanal'], ['fokus', 'In den Fokus', 'Aufgabe in den Fokus'], ['folge', 'Folgeaufgabe anlegen', 'Folgeaufgabe „Nachfassen“ anlegen']];
const AUTO_TO = [['ich', 'an mich', 'an mich'], ['bearbeiter', 'an den Bearbeiter', 'an den Bearbeiter'], ['leitung', 'an die Projektleitung', 'an die Projektleitung']];
const AUTO_REZEPTE = [{ text: 'Wenn eine meiner Aufgaben überfällig wird, dann Nachricht und Mail an mich.', trig: 'ueberfaellig', obj: 'meine', act: 'mail', to: 'ich' },
  { text: 'Wenn eine Aufgabe 5 Tage im selben Bucket liegt, dann Erinnerung an den Bearbeiter.', trig: 'liegt', obj: 'alle', act: 'mail', to: 'bearbeiter' },
  { text: 'Wenn eine Aufgabe überfällig wird, dann in den Fokus.', trig: 'ueberfaellig', obj: 'alle', act: 'fokus' },
  { text: 'Wenn eine Aufgabe erledigt wird, dann Nachricht in den Teams-/Slack-Kanal.', trig: 'erledigt', obj: 'alle', act: 'chat' },
  { text: 'Wenn eine neue Aufgabe angelegt wird, dann Nachricht an die Projektleitung.', trig: 'neu', obj: 'alle', act: 'mail', to: 'leitung' },
  { text: 'Wenn eine Aufgabe erledigt wird, dann Folgeaufgabe „Nachfassen“ anlegen.', trig: 'erledigt', obj: 'alle', act: 'folge' }];
const RECIPES = ['Jeden Morgen um 7 Uhr: Sammelmail mit meinen überfälligen Aufgaben', 'Wenn ein Gate erreicht ist, dann Freigabe beim Chef anfragen', 'Wenn eine Störung „Expedite“ eingeht, dann Push an die Bereitschaft', 'Wenn ein Lieferant den Termin nicht bestätigt, dann Erinnerung an den Einkauf'];
