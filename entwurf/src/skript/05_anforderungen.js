// ───────── Anforderungen und Testfälle mit Nachverfolgbarkeit (Projekt-Reiter „Anforderungen“, Seitenfeld, Matrix, CSV, Import) ─────────
// Daten, je Projekt, synchronisiert als Listen mit einzeln gespeicherten Einträgen (sync.js ITEM_LISTS, Rechte und Kennung prüft der Server: server/anforderungen.py):
//   state.anf  [{ k, proj, id: 'REQ-001', nr, titel, text, art, prio, quelle, status, ebene (Meilenstein/Ebene im Plan), eltern (k der übergeordneten Anforderung), aufgaben [Aufgaben-IDs], von, at, hist }]
//   state.tf   [{ k, proj, id: 'TF-001', nr, titel, schritte, erwartet, ebene, anf [k der Anforderungen], ergebnis, datum, notiz, von, at, hist }]
//   state.anfNr  { Projekt: { anf: n, tf: m } }  höchste je vergebene Nummer (schreibt nur der Server; Nummern werden nach dem Löschen nie neu vergeben)
// Verknüpfungen laufen über den Schlüssel „k“, nicht über die Kennung: vergibt der Server beim gleichzeitigen Anlegen eine andere Nummer, bleibt alles heil.
// Einträge werden an Ort und Stelle geändert (nicht ersetzt), damit der Abgleich dieselbe Kennung behält und feldweise zusammenführen kann.

const EC_ANF_ART = [['funktional', 'Funktional'], ['nichtfunktional', 'Nicht funktional'], ['randbedingung', 'Randbedingung']];
const EC_ANF_PRIO = [['muss', 'Muss'], ['soll', 'Soll'], ['kann', 'Kann']];
const EC_ANF_STATUS = [['entwurf', 'Entwurf', '#5C5C5C'], ['abgestimmt', 'Abgestimmt', '#0F6CBD'], ['umgesetzt', 'Umgesetzt', '#5B2D90'], ['verifiziert', 'Verifiziert', '#107C10'], ['abgelehnt', 'Abgelehnt', '#C50F1F']];
const EC_TF_ERG = [['offen', 'Offen', '○', '#5C5C5C'], ['bestanden', 'Bestanden', '✓', '#107C10'], ['nicht_bestanden', 'Nicht bestanden', '✗', '#C50F1F'], ['blockiert', 'Blockiert', '⊘', '#A33F06']];
const EC_ANF_MAX = { titel: 200, text: 5000, quelle: 200, schritte: 5000, erwartet: 5000, notiz: 2000 };
const ecAnfLbl = (list, k) => { const x = list.find(z => z[0] === k); return x ? x[1] : String(k || ''); };
const ecAnfClip = (v, f) => String(v == null ? '' : v).slice(0, EC_ANF_MAX[f] || 200);
const ecAnfKey = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ecAnfPad = n => String(n).padStart(3, '0');

// Rechte (die Oberfläche zeigt sie an, der Server setzt sie durch): schreiben Projektleitung, Bearbeiter, Mitwirkende; löschen Projektleitung und Bearbeiter
function ecAnfRolle(pk) { const m = (PMEMBERS[pk] || []).find(x => x[0] === 'Du'); return m ? m[1] : null; }
function ecAnfCan(app, pk) { const r = ecAnfRolle(pk); return (PL_OF[pk] || '') === 'Du' || !r || r === 'Owner' || r === 'Bearbeiter' || r === 'Mitwirkender'; }
function ecAnfCanDel(app, pk) { const r = ecAnfRolle(pk); return (PL_OF[pk] || '') === 'Du' || !r || r === 'Owner' || r === 'Bearbeiter'; }

const ecAnfOf = (app, pk) => (app.state.anf || []).filter(a => a && a.proj === pk).sort((a, b) => a.nr - b.nr);
const ecTfOf = (app, pk) => (app.state.tf || []).filter(a => a && a.proj === pk).sort((a, b) => a.nr - b.nr);
const ecAnfByK = (app, pk) => { const o = {}; ecAnfOf(app, pk).forEach(a => { o[a.k] = a; }); return o; };

// Nächste Nummer (Vorschlag): höher als alles, was es gab; der Server vergibt endgültig und ändert sie, falls sie schon belegt ist
function ecAnfNextNr(app, pk, kind) {
  const s = app.state; let m = 0; (s[kind] || []).forEach(x => { if (x && x.proj === pk && x.nr > m) m = x.nr; });
  return Math.max(m, ((s.anfNr || {})[pk] || {})[kind] || 0, ((s.anfNrL || {})[pk] || {})[kind] || 0) + 1;
}
function ecAnfHist(it, text, wer) {
  const now = new Date().toISOString(); it.hist = (it.hist || []).concat([[now, wer || 'Du', String(text).slice(0, 300)]]).slice(-40);
}
function ecAnfAdd(app, pk, kind, f) {
  const s = app.state, isA = kind === 'anf', nr = ecAnfNextNr(app, pk, kind), now = new Date().toISOString();
  const base = isA ? { titel: '', text: '', art: 'funktional', prio: 'soll', quelle: '', status: 'entwurf', ebene: '', eltern: '', aufgaben: [] }
    : { titel: '', schritte: '', erwartet: '', ebene: '', anf: [], ergebnis: 'offen', datum: '', notiz: '' };
  const it = Object.assign(base, f || {}, { k: ecAnfKey(), proj: pk, nr, id: (isA ? 'REQ-' : 'TF-') + ecAnfPad(nr), von: 'Du', at: now, hist: [[now, 'Du', 'angelegt']] });
  Object.keys(EC_ANF_MAX).forEach(fl => { if (typeof it[fl] === 'string') it[fl] = ecAnfClip(it[fl], fl); });
  app.setState({ [kind]: (s[kind] || []).concat([it]), anfNrL: Object.assign({}, s.anfNrL, { [pk]: Object.assign({}, (s.anfNrL || {})[pk], { [kind]: nr }) }), rev: (s.rev || 0) + 1 });
  return it;
}
// Ändern an Ort und Stelle; text = Eintrag im Verlauf (leer: kein Eintrag, z. B. beim Tippen)
function ecAnfSet(app, it, patch, text) {
  const p = Object.assign({}, patch); Object.keys(p).forEach(fl => { if (typeof p[fl] === 'string' && EC_ANF_MAX[fl]) p[fl] = ecAnfClip(p[fl], fl); });
  Object.assign(it, p); if (text) ecAnfHist(it, text);
  app.setState({ rev: (app.state.rev || 0) + 1 });
}
// Löschen: Verknüpfungen werden gelöst, Testfälle und Verfeinerungen bleiben. Gibt zurück, was gelöst wurde.
function ecAnfRemove(app, kind, it) {
  const s = app.state, out = { tests: 0, kids: 0 };
  if (kind === 'anf') {
    (s.tf || []).forEach(f => { if (f && f.proj === it.proj && (f.anf || []).includes(it.k)) { f.anf = f.anf.filter(k => k !== it.k); ecAnfHist(f, 'Verknüpfung zu ' + it.id + ' gelöst (Anforderung gelöscht)'); out.tests++; } });
    (s.anf || []).forEach(a => { if (a && a.proj === it.proj && a.eltern === it.k) { a.eltern = ''; ecAnfHist(a, 'Übergeordnete Anforderung ' + it.id + ' gelöscht'); out.kids++; } });
  }
  app.setState({ [kind]: (s[kind] || []).filter(x => x !== it), rev: (s.rev || 0) + 1 });
  return out;
}
function ecAnfLink(app, f, a, on) {
  const has = (f.anf || []).includes(a.k); if (on === has) return false;
  f.anf = on ? (f.anf || []).concat([a.k]) : f.anf.filter(k => k !== a.k);
  ecAnfHist(f, (on ? 'Verknüpft mit ' : 'Verknüpfung gelöst: ') + a.id); ecAnfHist(a, (on ? 'Testfall ' : 'Testfall gelöst: ') + f.id + (on ? ' verknüpft' : ''));
  app.setState({ rev: (app.state.rev || 0) + 1 }); return true;
}
function ecTfErgebnis(app, f, erg) {
  if (f.ergebnis === erg) return;
  const alt = ecAnfLbl(EC_TF_ERG, f.ergebnis), p = { ergebnis: erg, datum: erg === 'offen' ? '' : TODAY_ISO };
  ecAnfSet(app, f, p, 'Ergebnis: ' + alt + ' → ' + ecAnfLbl(EC_TF_ERG, erg));
}

// Nachweis je Anforderung aus den verknüpften Testfällen und Kennzahlen des Projekts
function ecAnfStand(app, pk) {
  const A = ecAnfOf(app, pk), T = ecTfOf(app, pk), by = {}; A.forEach(a => { by[a.k] = []; });
  T.forEach(f => (f.anf || []).forEach(k => { if (by[k]) by[k].push(f); }));
  const rows = A.map(a => { const ts = by[a.k], n = e => ts.filter(f => f.ergebnis === e).length, pass = n('bestanden'), fail = n('nicht_bestanden'), blk = n('blockiert');
    const nw = !ts.length ? 'ohne' : (fail ? 'fehlgeschlagen' : (pass === ts.length ? 'bestanden' : 'offen'));
    return { a, ts, pass, fail, blk, nw }; });
  const act = rows.filter(r => r.a.status !== 'abgelehnt'), total = act.length, covered = act.filter(r => r.ts.length).length, ver = act.filter(r => r.nw === 'bestanden').length, fail = act.filter(r => r.nw === 'fehlgeschlagen').length;
  const pct = total ? Math.round(covered / total * 100) : 0;
  return { A, T, rows, total, covered, ver, ohne: total - covered, fail, pct, orphans: T.filter(f => !(f.anf || []).some(k => by[k])),
    text: total ? 'Abdeckung ' + covered + '/' + total + ' (' + pct + ' %) · verifiziert ' + ver + ' · ohne Test ' + (total - covered) + ' · fehlgeschlagen ' + fail : 'Noch keine Anforderungen' };
}

// CSV: Semikolon, UTF-8 mit BOM, Zellen, die mit = + - @ beginnen, bekommen ein Hochkomma (kein Formel-Einschleusen, wie server/protokoll.py)
function ecAnfZelle(v) { const s = v == null ? '' : String(v); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }
function ecAnfCsvText(head, rows) { const q = v => '"' + ecAnfZelle(v).replace(/"/g, '""') + '"'; return '\ufeff' + [head].concat(rows).map(r => r.map(q).join(';')).join('\r\n') + '\r\n'; }
function ecAnfDownload(name, text) {
  try { if (typeof document === 'undefined' || typeof Blob === 'undefined') return false; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); return true; } catch (e) { return false; }
}
const ecAnfDate = iso => (/^\d{4}-\d\d-\d\d/.test(String(iso || '')) ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '');
function ecAnfCsv(app, pk, was) {
  const st = ecAnfStand(app, pk), byK = {}; st.A.forEach(a => { byK[a.k] = a; });
  const nodeN = id => (id && NODE[id] ? NODE[id].name : ''), taskT = id => (TASK[id] ? TASK[id].title : id);
  if (was === 'anf') return ecAnfCsvText(['ID', 'Titel', 'Text', 'Art', 'Priorität', 'Quelle', 'Status', 'Ebene', 'Übergeordnet', 'Testfälle', 'Nachweis', 'Aufgaben'],
    st.rows.map(r => [r.a.id, r.a.titel, r.a.text, ecAnfLbl(EC_ANF_ART, r.a.art), ecAnfLbl(EC_ANF_PRIO, r.a.prio), r.a.quelle, ecAnfLbl(EC_ANF_STATUS, r.a.status), nodeN(r.a.ebene), byK[r.a.eltern] ? byK[r.a.eltern].id : '',
      r.ts.map(f => f.id).join(', '), { ohne: 'ohne Testfall', bestanden: 'bestanden', fehlgeschlagen: 'fehlgeschlagen', offen: 'offen' }[r.nw], (r.a.aufgaben || []).map(taskT).join(' | ')]));
  if (was === 'tf') return ecAnfCsvText(['ID', 'Titel', 'Schritte', 'Erwartet', 'Ebene', 'Anforderungen', 'Ergebnis', 'Datum', 'Notiz'],
    st.T.map(f => [f.id, f.titel, f.schritte, f.erwartet, nodeN(f.ebene), (f.anf || []).map(k => (byK[k] ? byK[k].id : '')).filter(Boolean).join(', '), ecAnfLbl(EC_TF_ERG, f.ergebnis), ecAnfDate(f.datum), f.notiz]));
  // Matrix: je Anforderung eine Zeile, je Testfall eine Spalte (Ergebnis des verknüpften Testfalls, sonst leer)
  return ecAnfCsvText(['Anforderung', 'Titel', 'Status', 'Nachweis'].concat(st.T.map(f => f.id)),
    st.rows.map(r => [r.a.id, r.a.titel, ecAnfLbl(EC_ANF_STATUS, r.a.status), { ohne: 'ohne Testfall', bestanden: 'bestanden', fehlgeschlagen: 'fehlgeschlagen', offen: 'offen' }[r.nw]].concat(st.T.map(f => ((f.anf || []).includes(r.a.k) ? ecAnfLbl(EC_TF_ERG, f.ergebnis) : '')))));
}
// Zeilen für die Präsentation (Lenkungskreis): null, wenn es nichts gibt
function ecAnfDeck(app, pk) {
  const st = ecAnfStand(app, pk); if (!st.A.length) return null;
  return { text: st.text, total: st.total, covered: st.covered, ver: st.ver, ohne: st.ohne, fail: st.fail, pct: st.pct,
    rows: st.rows.map(r => [r.a.id, r.a.titel, r.ts.length ? r.ts.map(f => f.id).join(', ') : '–', { ohne: 'ohne Testfall', bestanden: 'bestanden', fehlgeschlagen: 'fehlgeschlagen', offen: 'offen' }[r.nw]]) };
}

// Import: Anforderungen aus Excel oder CSV (Einfügen oder Datei). Die Kennung vergibt das Cockpit; eine Kennung aus der Datei steht in „Quelle“.
const EC_ANF_IMP_SYN = { id: /^(id|kennung|nr|nummer|req-?id|anforderungs-?id)$/i, titel: /^(titel|anforderung|name|kurztext|bezeichnung|überschrift)$/i, text: /^(text|beschreibung|inhalt|langtext|requirement)$/i, art: /^(art|typ|kategorie|type)$/i, prio: /^(prio|priorität|priority|wichtigkeit)$/i, quelle: /^(quelle|herkunft|source|ursprung)$/i, status: /^(status|stand|zustand)$/i };
const EC_ANF_IMP_MAX = 500;
function ecAnfImportParse(txt) {
  const lines = String(txt || '').replace(/\r/g, '').split('\n').filter(l => l.trim()); if (!lines.length) return { head: [], rows: [], items: [], err: '' };
  const delim = lines[0].indexOf('\t') >= 0 ? '\t' : ((lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',');
  const split = l => { const o = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === delim && !q) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
  const all = lines.map(split), head = all[0].map(h => h.replace(/^\ufeff/, '')), rows = all.slice(1);
  const col = {}; head.forEach((h, i) => { const k = Object.keys(EC_ANF_IMP_SYN).find(f => EC_ANF_IMP_SYN[f].test(h.trim())); if (k && col[k] === undefined) col[k] = i; });
  if (col.titel === undefined && col.text === undefined) return { head, rows, items: [], err: 'Keine Spalte „Titel“ oder „Beschreibung“ erkannt. Die erste Zeile muss die Spaltennamen enthalten.' };
  const get = (r, k) => (col[k] !== undefined ? (r[col[k]] || '').trim() : '');
  const items = rows.slice(0, EC_ANF_IMP_MAX).map(r => {
    let titel = get(r, 'titel'), text = get(r, 'text'); if (!titel) { titel = text.split(/[.\n]/)[0].slice(0, 120); }
    const a = get(r, 'art').toLowerCase(), p = get(r, 'prio').toLowerCase(), st = get(r, 'status').toLowerCase(), id = get(r, 'id');
    return { titel: ecAnfClip(titel, 'titel'), text: ecAnfClip(text, 'text'), quelle: ecAnfClip(get(r, 'quelle') || (id ? 'Import, ursprüngliche ID ' + id : ''), 'quelle'),
      art: /nicht|nfa|non/.test(a) ? 'nichtfunktional' : (/rand|constraint|rb/.test(a) ? 'randbedingung' : 'funktional'),
      prio: /muss|must|hoch|high|kritisch/.test(p) ? 'muss' : (/kann|may|nice|niedrig|low/.test(p) ? 'kann' : 'soll'),
      status: /abgest/.test(st) ? 'abgestimmt' : (/umges/.test(st) ? 'umgesetzt' : (/verif/.test(st) ? 'verifiziert' : (/abgel/.test(st) ? 'abgelehnt' : 'entwurf'))) };
  }).filter(x => x.titel);
  return { head, rows, items, col, err: '', cut: rows.length > EC_ANF_IMP_MAX };
}

// Ebenen des Plans (Meilensteine und Ebenen des V), die man einer Anforderung oder einem Testfall zuordnen kann
function ecAnfEbenen(app, pk) {
  const out = []; (function w(l, d) { (l || []).forEach(n => { if (!n || (n.type === 'gate' && !n.msPoint)) return; if (out.length < 40) out.push({ id: n.id, name: n.name, d }); if (d < 1) w(n.children, d + 1); }); })(PTREE_OF[pk] || [], 0);
  return out;
}
// Wie viele Anforderungen und Testfälle hängen an einem Element (mit seinen Untermeilensteinen)? Für das V-Modell
function ecAnfAmElement(app, pk, id) {
  if (!id || !NODE[id]) return { a: 0, t: 0 };
  const ids = new Set([id]); (function w(n) { (n.children || []).forEach(k => { ids.add(k.id); w(k); }); })(NODE[id]);
  return { a: ecAnfOf(app, pk).filter(x => ids.has(x.ebene)).length, t: ecTfOf(app, pk).filter(x => ids.has(x.ebene)).length };
}
const ecAnfAmText = n => (n.a || n.t ? n.a + (n.a === 1 ? ' Anforderung' : ' Anforderungen') + ' · ' + n.t + (n.t === 1 ? ' Testfall' : ' Testfälle') : '');

// Übernahme der älteren, einfachen Liste (u.reqs und testsBy) in die neue Form; danach sind die alten Listen leer
function ecAnfLegacy(app, u) {
  const s = app.state, old = u.reqs || [], olt = (s.testsBy || {})[u.key] || [];
  if (!old.length && !olt.length) return 0;
  const byOld = {}, tks = TASKS.filter(x => x.proj === u.name); let n = 0;
  old.forEach(r => { const link = tks.filter(x => (x.desc || '').indexOf(r.id) >= 0).map(x => x.id).slice(0, 200);
    byOld[r.id] = ecAnfAdd(app, u.key, 'anf', { titel: ecAnfClip(r.text, 'titel'), text: String(r.text || '').length > 200 ? ecAnfClip(r.text, 'text') : '', quelle: 'Übernommen, frühere Kennung ' + r.id, aufgaben: link }); n++; });
  olt.forEach(z => { const a = byOld[z.req]; ecAnfAdd(app, u.key, 'tf', { titel: ecAnfClip(z.title, 'titel'), anf: a ? [a.k] : [], ergebnis: z.st === 'bestanden' ? 'bestanden' : (z.st === 'fehlgeschlagen' ? 'nicht_bestanden' : 'offen'), datum: z.st === 'offen' ? '' : TODAY_ISO, notiz: 'Übernommen, frühere Kennung ' + z.id }); n++; });
  app.setState({ uprojs: (app.state.uprojs || []).map(x => (x.key === u.key ? Object.assign({}, x, { reqs: [] }) : x)), testsBy: Object.assign({}, app.state.testsBy, { [u.key]: [] }), rev: (app.state.rev || 0) + 1 });
  return n;
}

// Modulschalter: Anforderungen („req“) und Testfälle („test“) lassen sich in jedem Projekt einschalten; im V-Modell sind sie von Anfang an an, sonst aus
const ecModStd = (k, stufe, isV, lv) => ((k === 'req' || k === 'test') ? !!isV : (lv <= stufe));

const EC_TF_OFFEN_TXT = 'noch nicht ausgeführt';
