// ───────── Anforderungen und Testfälle: Darstellung (Reiter im Projekt, Seitenfeld, Verbindungen im Plan) ─────────
// Die Daten und Regeln stehen in 05_anforderungen.js. Hier entstehen nur die Werte für die Vorlage (pn.rq im Reiter, rt.rq im Seitenfeld).

const EC_ANF_NOCAN = 'Anforderungen und Testfälle schreiben Projektleitung, Bearbeiter und Mitwirkende. Du darfst sie ansehen.';
const EC_ANF_NODEL = 'Löschen dürfen Projektleitung und Bearbeiter.';

// Reiter „Anforderungen“ eines eigenen Projekts. c: { s, t, accent, accentText, u, pk, testOn }
function ecAnfUI(app, c) {
  const { s, t, accent, u, pk } = c, can = ecAnfCan(app, pk), canDel = ecAnfCanDel(app, pk), st = ecAnfStand(app, pk), GRAY = '#5C5C5C', AMB = '#A33F06';
  const testOn = c.testOn !== false, view = !testOn ? 'anf' : (s.anfV === 'tf' || s.anfV === 'mx' ? s.anfV : 'anf');
  const say = m => app.setState({ anfMsg: m });
  const chip = (on, label, go, extra) => Object.assign({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go }, extra || {});
  const open = (kind, k) => () => app.setState({ panel: { kind, id: k, from: 'anf' }, pSub: null, akMsg: '', pMsg: '', anfDr: {} });
  const byK = {}; st.A.forEach(a => { byK[a.k] = a; });
  const ST = { ohne: ['○', GRAY, 'ohne Testfall'], offen: ['◐', AMB, 'Tests offen'], bestanden: ['✓', GREEN, 'nachgewiesen'], fehlgeschlagen: ['✗', RED, 'Test fehlgeschlagen'] };
  const stChip = k => { const x = EC_ANF_STATUS.find(z => z[0] === k) || EC_ANF_STATUS[0]; return { label: x[1], bg: x[2], fg: '#FFFFFF', bd: x[2] }; };
  const ergOf = k => EC_TF_ERG.find(z => z[0] === k) || EC_TF_ERG[0];
  const q = (s.anfQ || '').trim().toLowerCase(), hit = (...parts) => !q || parts.join(' ').toLowerCase().indexOf(q) >= 0, nName = id => (id && NODE[id] ? NODE[id].name : '');
  const CAP = 200;

  // Anforderungen
  const F = s.anfF || 'alle', fOk = r => F === 'alle' || r.a.status === F || (F === 'ohne' && !r.ts.length && r.a.status !== 'abgelehnt') || (F === 'fehl' && r.nw === 'fehlgeschlagen');
  const fCount = k => st.rows.filter(r => (k === 'alle' ? true : (k === 'ohne' ? !r.ts.length && r.a.status !== 'abgelehnt' : (k === 'fehl' ? r.nw === 'fehlgeschlagen' : r.a.status === k)))).length;
  const filters = [['alle', 'Alle']].concat(EC_ANF_STATUS.map(x => [x[0], x[1]])).concat([['ohne', 'Ohne Testfall'], ['fehl', 'Test fehlgeschlagen']]).map(([k, l]) => chip(F === k, l + ' ' + fCount(k), () => app.setState({ anfF: k })));
  const rowsAll = st.rows.filter(r => fOk(r) && hit(r.a.id, r.a.titel, r.a.text, r.a.quelle));
  const rows = rowsAll.slice(0, CAP).map(r => { const a = r.a, x = ST[r.nw], meta = [ecAnfLbl(EC_ANF_ART, a.art), ecAnfLbl(EC_ANF_PRIO, a.prio), nName(a.ebene), a.quelle].filter(Boolean).join(' · ');
    const cov = r.ts.length ? r.ts.length + (r.ts.length === 1 ? ' Testfall' : ' Testfälle') + ' · ' + r.pass + ' bestanden' + (r.fail ? ' · ' + r.fail + ' fehlgeschlagen' : '') : 'ohne Testfall';
    return { id: a.id, title: a.titel, st: stChip(a.status), meta, parent: byK[a.eltern] ? 'verfeinert ' + byK[a.eltern].id : '', hasParent: !!byK[a.eltern], cov, covColor: r.nw === 'ohne' ? GRAY : x[1], sym: x[0], symColor: x[1], symLabel: x[2],
      dim: a.status === 'abgelehnt' ? '0.6' : '1', aria: a.id + ' ' + a.titel + ', ' + ecAnfLbl(EC_ANF_STATUS, a.status) + ', ' + cov, open: open('req', a.k) }; });

  // Testfälle
  const TFt = s.tfF || 'alle', tOk = f => TFt === 'alle' || f.ergebnis === TFt || (TFt === 'frei' && !(f.anf || []).some(k => byK[k]));
  const tCount = k => st.T.filter(f => (k === 'alle' ? true : (k === 'frei' ? !(f.anf || []).some(z => byK[z]) : f.ergebnis === k))).length;
  const tfilters = [['alle', 'Alle']].concat(EC_TF_ERG.map(x => [x[0], x[1]])).concat([['frei', 'Ohne Anforderung']]).map(([k, l]) => chip(TFt === k, l + ' ' + tCount(k), () => app.setState({ tfF: k })));
  const tfRows = st.T.filter(f => tOk(f) && hit(f.id, f.titel, f.schritte, f.erwartet, f.notiz)).slice(0, CAP).map(f => { const e = ergOf(f.ergebnis), links = (f.anf || []).map(k => byK[k]).filter(Boolean);
    return { id: f.id, title: f.titel, erg: e[1], ergSym: e[2], ergColor: e[3], meta: [nName(f.ebene), f.datum ? 'am ' + ecAnfDate(f.datum) : ''].filter(Boolean).join(' · '),
      reqs: links.slice(0, 6).map(a => ({ label: a.id, title: a.titel, open: open('req', a.k) })), noReqs: !links.length, more: links.length > 6 ? '+' + (links.length - 6) : '', hasMore: links.length > 6,
      states: EC_TF_ERG.map(z => ({ label: z[2] + ' ' + z[1], pressed: f.ergebnis === z[0] ? 'true' : 'false', ring: f.ergebnis === z[0] ? z[3] : t.border, bg: f.ergebnis === z[0] ? t.soft : t.surface, can,
        go: () => { if (!can) return say(EC_ANF_NOCAN); ecTfErgebnis(app, f, z[0]); say(f.id + ': ' + z[1] + '.'); } })),
      aria: f.id + ' ' + f.titel + ', ' + e[1], open: open('tf', f.k) }; });

  // Matrix: Anforderungen (Zeilen) × Testfälle (Spalten)
  const mxA = st.rows.filter(r => r.a.status !== 'abgelehnt'), MC = 40, mcols = st.T.slice(0, MC);
  const cell = (r, f) => { if (!(f.anf || []).includes(r.a.k)) return { has: false, none: true, sym: '·', aria: '' }; const e = ergOf(f.ergebnis);
    return { has: true, none: false, sym: e[2], color: e[3], aria: r.a.id + ' × ' + f.id + ': ' + e[1], title: f.id + ' ' + f.titel + ' · ' + e[1], open: open('tf', f.k) }; };
  const mx = { gridCols: 'minmax(200px, 280px) repeat(' + Math.max(1, mcols.length) + ', 52px)', cols: mcols.map(f => ({ id: f.id, title: f.titel, open: open('tf', f.k), aria: f.id + ' ' + f.titel })), cut: st.T.length > MC, cutText: 'Es sind ' + st.T.length + ' Testfälle; die Matrix zeigt die ersten ' + MC + '. Die Liste und der Export enthalten alle.',
    rows: mxA.slice(0, CAP).map(r => { const x = ST[r.nw]; return { id: r.a.id, title: r.a.titel, sym: x[0], symColor: x[1], symLabel: x[2], open: open('req', r.a.k), cells: mcols.map(f => cell(r, f)) }; }),
    list: mxA.slice(0, CAP).map(r => { const x = ST[r.nw]; return { id: r.a.id, title: r.a.titel, sym: x[0], symColor: x[1], symLabel: x[2], open: open('req', r.a.k), noTests: !r.ts.length,
      items: r.ts.map(f => { const e = ergOf(f.ergebnis); return { id: f.id, title: f.titel, sym: e[2], color: e[3], label: e[1], open: open('tf', f.k) }; }) }; }),
    legend: EC_TF_ERG.map(z => ({ sym: z[2], label: z[1], color: z[3] })).concat([{ sym: '·', label: 'nicht verknüpft', color: t.muted }]),
    has: mxA.length > 0 && st.T.length > 0, noData: !(mxA.length > 0 && st.T.length > 0), hidden: st.rows.length - mxA.length, hasHidden: st.rows.length > mxA.length,
    hint: !st.rows.length ? 'Lege zuerst Anforderungen an (Reiter „Anforderungen“).' : (!st.T.length ? 'Lege Testfälle an und verknüpfe sie mit den Anforderungen, dann füllt sich die Matrix.' : '') };

  // Neu anlegen (schnell: nur Titel, Einzelheiten im Seitenfeld)
  const addA = () => { const tt = (s.anfNew || '').trim(); if (!tt) return say('Erst einen Titel eingeben.'); if (!can) return say(EC_ANF_NOCAN); const it = ecAnfAdd(app, pk, 'anf', { titel: tt }); app.setState({ anfNew: '', anfMsg: it.id + ' „' + it.titel + '“ angelegt. Antippen öffnet die Einzelheiten.' }); };
  const addT = () => { const tt = (s.tfNew || '').trim(); if (!tt) return say('Erst einen Titel eingeben.'); if (!can) return say(EC_ANF_NOCAN); const it = ecAnfAdd(app, pk, 'tf', { titel: tt }); app.setState({ tfNew: '', anfMsg: it.id + ' „' + it.titel + '“ angelegt. Antippen öffnet die Einzelheiten, dort verknüpfst du die Anforderungen.' }); };

  // Export
  const dl = (was, name, label) => () => { const ok = ecAnfDownload(name + '_' + u.name.replace(/\W+/g, '_') + '.csv', ecAnfCsv(app, pk, was)); say(ok ? label + ' als CSV heruntergeladen (Semikolon, UTF-8, für Excel).' : 'Download im Browser nicht möglich.'); };
  // Import
  const impRaw = s.anfImp || '', P = ecAnfImportParse(impRaw), nImp = P.items.length;
  const imp = { open: !!s.anfImpOpen, toggle: () => app.setState({ anfImpOpen: !s.anfImpOpen }), raw: impRaw, setRaw: e => app.setState({ anfImp: e && e.target ? e.target.value : '', anfMsg: '' }),
    clear: () => app.setState({ anfImp: '' }), sample: () => app.setState({ anfImp: 'ID;Titel;Beschreibung;Art;Priorität;Quelle;Status\nA-1;Taktzeit;Die Station schafft 12 Teile pro Minute.;funktional;muss;Lastenheft 3.1;abgestimmt\nA-2;Schutzklasse;Der Schaltschrank hat mindestens IP54.;Randbedingung;soll;Norm EN 60529;entwurf', anfMsg: '' }),
    pick: e => { const f = e && e.target && e.target.files && e.target.files[0]; if (!f) return;
      if (/\.xlsx?$/i.test(f.name)) { if (typeof EC_REAL === 'undefined' || !EC_REAL) return say('Excel-Dateien liest nur die echte App. Hier: Zellen kopieren und einfügen, oder als CSV speichern.'); say('„' + f.name + '“ wird gelesen …'); const fd = new FormData(); fd.append('datei', f, f.name);
        return fetch('api/v1/import/xlsx', { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json().then(j => [r.ok, j])).then(([ok, j]) => (ok ? app.setState({ anfImp: j.text, anfMsg: '„' + f.name + '“ gelesen.' }) : say(j.fehler || 'Die Datei konnte nicht gelesen werden.'))).catch(() => say('Die Datei konnte nicht gelesen werden.')); }
      try { const rd = new FileReader(); rd.onload = () => app.setState({ anfImp: String(rd.result || ''), anfMsg: '„' + f.name + '“ gelesen.' }); rd.readAsText(f, 'utf-8'); } catch (er) { say('Die Datei konnte nicht gelesen werden.'); } },
    info: impRaw.trim() ? (P.err ? P.err : nImp + ' Anforderungen erkannt' + (P.cut ? ' (die ersten ' + EC_ANF_IMP_MAX + ')' : '') + '. Titel: „' + (P.items[0] ? P.items[0].titel.slice(0, 50) : '') + '“ …') : '', hasInfo: !!impRaw.trim(), infoColor: P.err ? RED : t.text,
    preview: P.items.slice(0, 5).map(x => ({ title: x.titel, meta: [ecAnfLbl(EC_ANF_ART, x.art), ecAnfLbl(EC_ANF_PRIO, x.prio), ecAnfLbl(EC_ANF_STATUS, x.status)].join(' · ') })),
    runLabel: nImp ? nImp + ' Anforderungen übernehmen' : 'Nichts zu übernehmen',
    run: () => { if (!can) return say(EC_ANF_NOCAN); if (!nImp) return say(P.err || 'Nichts zu übernehmen. Erst Zeilen einfügen oder eine Datei wählen.'); P.items.forEach(x => ecAnfAdd(app, pk, 'anf', x));
      app.setState({ anfImp: '', anfImpOpen: false, anfV: 'anf', anfF: 'alle', anfMsg: nImp + ' Anforderungen übernommen. Die Kennungen (REQ-…) vergibt das Cockpit.' }); } };
  // Übernahme der älteren Liste
  const nOld = (u.reqs || []).length + (((s.testsBy || {})[pk]) || []).length;

  return { show: true, can, canDel, noCan: !can, noCanText: EC_ANF_NOCAN, testOn, testOff: !testOn, view, isAnf: view === 'anf', isTf: view === 'tf', isMx: view === 'mx',
    views: [chip(view === 'anf', 'Anforderungen ' + st.A.length, () => app.setState({ anfV: 'anf', anfMsg: '' }))].concat(testOn ? [chip(view === 'tf', 'Testfälle ' + st.T.length, () => app.setState({ anfV: 'tf', anfMsg: '' })), chip(view === 'mx', 'Matrix', () => app.setState({ anfV: 'mx', anfMsg: '' }))] : []),
    kpi: { text: st.text, color: st.fail ? RED : (st.total && st.covered === st.total && st.ver === st.total ? GREEN : t.text), w: st.pct + '%', barColor: st.fail ? RED : (st.pct >= 100 ? GREEN : accent), has: st.total > 0 },
    msg: s.anfMsg || '', hasMsg: !!s.anfMsg, closeMsg: () => app.setState({ anfMsg: '' }),
    q: s.anfQ || '', setQ: e => app.setState({ anfQ: e && e.target ? e.target.value : '' }), filters, tfilters, rows, empty: !rowsAll.length, emptyText: st.A.length ? 'Keine Anforderung passt zum Filter.' : 'Noch keine Anforderungen. Unten die erste eintragen, z. B. „Die Station muss 12 Teile pro Minute schaffen“, oder mehrere über „Import“ einfügen.',
    cutA: rowsAll.length > CAP, cutText: '… und ' + (rowsAll.length - CAP) + ' weitere. Mit Suche und Filter eingrenzen; der Export enthält alle.',
    newText: s.anfNew || '', setNew: e => app.setState({ anfNew: e && e.target ? e.target.value : '' }), add: addA, newKey: e => { if (e && e.key === 'Enter') addA(); },
    tfRows, tEmpty: !tfRows.length, tEmptyText: st.T.length ? 'Kein Testfall passt zum Filter.' : 'Noch keine Testfälle. Unten den ersten eintragen, z. B. „Dauerlauf 30 Minuten mit Nennlast“.',
    tNewText: s.tfNew || '', setTNew: e => app.setState({ tfNew: e && e.target ? e.target.value : '' }), tAdd: addT, tNewKey: e => { if (e && e.key === 'Enter') addT(); },
    orphan: st.orphans.length ? st.orphans.length + (st.orphans.length === 1 ? ' Testfall ist mit keiner Anforderung verknüpft.' : ' Testfälle sind mit keiner Anforderung verknüpft.') : '', hasOrphan: st.orphans.length > 0,
    mx, exp: { open: !!s.anfExp, toggle: () => app.setState({ anfExp: !s.anfExp }), anf: dl('anf', 'Anforderungen', 'Anforderungen'), tf: dl('tf', 'Testfaelle', 'Testfälle'), mx: dl('mx', 'Nachverfolgbarkeit', 'Die Matrix'), hasTf: testOn },
    imp, legacy: { has: nOld > 0 && can, text: 'Aus der früheren Liste gibt es noch ' + (u.reqs || []).length + ' Anforderungen und ' + (((s.testsBy || {})[pk]) || []).length + ' Testfälle. Übernehmen macht daraus Einträge mit Kennung (REQ-…/TF-…); die alte Liste ist danach leer.',
      go: () => { const n = ecAnfLegacy(app, u); say(n + ' Einträge übernommen.'); } } };
}

// Reiter im Seitenfeld ergänzen (typ: 'req' oder 'tf'); p = Kopf des Seitenfelds. Gibt rt.rq zurück.
function ecAnfPanel(app, c, rt, p) {
  const { s, t, accent, accentText, pan, typ } = c, isA = typ === 'req', kind = isA ? 'anf' : 'tf', it = (s[kind] || []).find(x => x && x.k === pan.id);
  const GRAY = '#5C5C5C', on = k => c.act === k;
  const out = { has: !!it, missing: !it, reqUeb: false, reqTfs: false, reqAufg: false, tfUeb: false, tfAnfs: false, hist: false };
  rt.rq = out; rt.rqOn = true;
  if (!it) { p.kindLabel = isA ? 'Anforderung' : 'Testfall'; p.title = 'Nicht mehr vorhanden'; p.chip = { label: '–', bg: 'transparent', fg: t.muted, bd: t.border }; out.missingText = 'Diesen Eintrag gibt es nicht mehr (gelöscht oder in einem anderen Projekt).'; return out; }
  const pk = it.proj, u = (s.uprojs || []).find(x => x.key === pk), can = ecAnfCan(app, pk), canDel = ecAnfCanDel(app, pk), st = ecAnfStand(app, pk), byK = {}; st.A.forEach(a => { byK[a.k] = a; });
  const say = m => app.setState({ pMsg: m, akMsg: '' }), chip = (sel, label, go, extra) => Object.assign({ label, pressed: sel ? 'true' : 'false', ring: sel ? accent : t.border, bg: sel ? t.soft : t.surface, go: () => { if (!can) return say(EC_ANF_NOCAN); go(); } }, extra || {});
  const open = (k2, k) => () => app.setState({ panel: { kind: k2, id: k, from: 'anf' }, pSub: null, akMsg: '', pMsg: '', anfDr: {} });
  const nName = id => (id && NODE[id] ? NODE[id].name : '');
  const ergOf = k => EC_TF_ERG.find(z => z[0] === k) || EC_TF_ERG[0];
  const dr = s.anfDr || {}, drv = (f, v) => (dr[it.k + '.' + f] !== undefined ? dr[it.k + '.' + f] : v);
  // Eingaben: Titel darf nie leer gespeichert werden (der Server lehnt das ab); getippt wird im Entwurf, gespeichert, sobald etwas dasteht
  const field = f => ({ value: drv(f, it[f] || ''), set: e => { const v = e && e.target ? e.target.value : ''; if (!can) return say(EC_ANF_NOCAN); app.setState({ anfDr: Object.assign({}, app.state.anfDr, { [it.k + '.' + f]: v }) }); if (f !== 'titel' || v.trim()) ecAnfSet(app, it, { [f]: v }, ''); } });
  const ebenen = ecAnfEbenen(app, pk), pickQ = (key) => ((s.anfPick || {})[it.k + key] || ''), setPickQ = key => e => app.setState({ anfPick: Object.assign({}, app.state.anfPick, { [it.k + key]: e && e.target ? e.target.value : '' }) });
  const ebeneChips = [chip(!it.ebene, 'ohne', () => ecAnfSet(app, it, { ebene: '' }, 'Ebene: ohne'))].concat(ebenen.map(n => chip(it.ebene === n.id, (n.d ? '↳ ' : '') + n.name, () => ecAnfSet(app, it, { ebene: n.id }, 'Ebene: ' + n.name))));
  const verl = (it.hist || []).slice().reverse().slice(0, 30).map(h => ({ when: ecAnfDate(h[0]) + ' ' + String(h[0]).slice(11, 16), who: h[1] === 'Du' ? 'Du' : h[1], text: h[2] }));
  Object.assign(out, { id: it.id, can, noCan: !can, noCanText: EC_ANF_NOCAN, canDel, hist: on('hist2'), histRows: verl, histEmpty: !verl.length,
    von: 'angelegt von ' + (it.von === 'Du' ? 'dir' : it.von) + ' am ' + ecAnfDate(it.at) });
  p.crumbs = [{ label: u ? u.name : 'Projekt', open: () => app.setState({ screen: 'projekt', proj: pk, ptab: 'uebersicht', panel: null }) }, { label: isA ? 'Anforderungen' : 'Testfälle', open: () => app.setState({ screen: 'projekt', proj: pk, ptab: 'anf', anfV: isA ? 'anf' : 'tf', panel: null }) }];
  p.kindLabel = (isA ? 'Anforderung · ' : 'Testfall · ') + it.id; p.title = it.titel; p.dates = out.von;
  const delAsk = s.anfDel === it.k, delN = isA ? st.rows.find(r => r.a === it).ts.length : 0;
  Object.assign(out, { delAsk, delAskNot: !delAsk, delText: isA ? (delN ? 'Löschen? ' + delN + ' Testfall(e) sind mit ' + it.id + ' verknüpft. Die Verknüpfungen werden gelöst, die Testfälle bleiben bestehen.' : it.id + ' wirklich löschen? Die Nummer wird nicht noch einmal vergeben.') : it.id + ' wirklich löschen? Die Nummer wird nicht noch einmal vergeben.',
    delStart: () => { if (!canDel) return say(EC_ANF_NODEL); app.setState({ anfDel: it.k }); }, delNo: () => app.setState({ anfDel: null }),
    delYes: () => { const r = ecAnfRemove(app, kind, it); app.setState({ panel: null, anfDel: null, anfMsg: it.id + ' gelöscht' + (r.tests || r.kids ? '; ' + (r.tests ? r.tests + ' Verknüpfung(en) zu Testfällen gelöst, die Testfälle bleiben' : '') + (r.tests && r.kids ? ', ' : '') + (r.kids ? r.kids + ' Verfeinerung(en) ohne übergeordnete Anforderung' : '') : '') + '.' }); }, hasDel: canDel });
  const titel = field('titel');
  const pickAnf = (key, exclude, onPick) => { const qq = pickQ(key).trim().toLowerCase(); return { q: pickQ(key), setQ: setPickQ(key), hits: st.A.filter(a => !exclude(a) && (!qq || (a.id + ' ' + a.titel).toLowerCase().indexOf(qq) >= 0)).slice(0, 6).map(a => ({ id: a.id, title: a.titel, go: () => { if (!can) return say(EC_ANF_NOCAN); onPick(a); } })) }; };
  const hasHits = o => o.hits.length > 0;

  if (isA) {
    const row = st.rows.find(r => r.a === it), a = it, kids = st.A.filter(x => x.eltern === a.k), parent = byK[a.eltern], tests = row.ts;
    p.chip = (() => { const x = EC_ANF_STATUS.find(z => z[0] === a.status) || EC_ANF_STATUS[0]; return { label: x[1], bg: x[2], fg: '#FFFFFF', bd: x[2] }; })();
    const nwTxt = { ohne: 'ohne Testfall', offen: 'Tests offen', bestanden: 'alle Tests bestanden', fehlgeschlagen: 'Test fehlgeschlagen' }[row.nw];
    const parentPick = pickAnf('.eltern', x => x === a || x.eltern === a.k || x.k === a.eltern, x => { ecAnfSet(app, a, { eltern: x.k }, 'Übergeordnet: ' + x.id); app.setState({ anfPick: Object.assign({}, app.state.anfPick, { [a.k + '.eltern']: '' }) }); });
    Object.assign(out, { reqUeb: on('details'), reqTfs: on('tfs'), reqAufg: on('aufg'),
      titel, text: field('text'), quelle: field('quelle'),
      arts: EC_ANF_ART.map(([k, l]) => chip(a.art === k, l, () => ecAnfSet(app, a, { art: k }, 'Art: ' + l))), prios: EC_ANF_PRIO.map(([k, l]) => chip(a.prio === k, l, () => ecAnfSet(app, a, { prio: k }, 'Priorität: ' + l))),
      stati: EC_ANF_STATUS.map(([k, l]) => chip(a.status === k, l, () => ecAnfSet(app, a, { status: k }, 'Status: ' + ecAnfLbl(EC_ANF_STATUS, a.status) + ' → ' + l))), ebenen: ebeneChips, ebeneNow: nName(a.ebene) || 'ohne',
      nachweis: nwTxt, nachweisColor: { ohne: GRAY, offen: '#A33F06', bestanden: GREEN, fehlgeschlagen: RED }[row.nw],
      canVerify: can && row.nw === 'bestanden' && a.status !== 'verifiziert', verify: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfSet(app, a, { status: 'verifiziert' }, 'Status: ' + ecAnfLbl(EC_ANF_STATUS, a.status) + ' → Verifiziert (alle Testfälle bestanden)'); },
      hasParent: !!parent, parentLabel: parent ? parent.id + ' ' + parent.titel : '', parentOpen: parent ? open('req', parent.k) : () => {}, parentClear: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfSet(app, a, { eltern: '' }, 'Übergeordnet: keine'); },
      parentQ: parentPick.q, parentSetQ: parentPick.setQ, parentHits: parentPick.hits, parentHasHits: hasHits(parentPick),
      kids: kids.map(k => ({ id: k.id, title: k.titel, open: open('req', k.k) })), hasKids: kids.length > 0,
      tfs: tests.map(f => { const e = ergOf(f.ergebnis); return { id: f.id, title: f.titel, erg: e[1], ergSym: e[2], ergColor: e[3], open: open('tf', f.k), unlink: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfLink(app, f, a, false); }, unlinkAria: 'Verknüpfung mit ' + f.id + ' lösen' }; }), noTfs: !tests.length, tfSum: row.nw === 'ohne' ? 'Noch kein Testfall verknüpft.' : tests.length + ' Testfälle · ' + nwTxt + '.' });
    const tfPick = (() => { const qq = pickQ('.tf').trim().toLowerCase(); return { q: pickQ('.tf'), setQ: setPickQ('.tf'), hits: st.T.filter(f => !(f.anf || []).includes(a.k) && (!qq || (f.id + ' ' + f.titel).toLowerCase().indexOf(qq) >= 0)).slice(0, 6).map(f => ({ id: f.id, title: f.titel, go: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfLink(app, f, a, true); } })) }; })();
    const newTf = s.anfNewTf || '', addTf = () => { const tt = newTf.trim(); if (!tt) return say('Erst einen Titel für den Testfall eingeben.'); if (!can) return say(EC_ANF_NOCAN); const f = ecAnfAdd(app, pk, 'tf', { titel: tt, anf: [a.k], ebene: '' }); ecAnfHist(a, 'Testfall ' + f.id + ' angelegt und verknüpft'); app.setState({ anfNewTf: '', pMsg: f.id + ' angelegt und mit ' + a.id + ' verknüpft.' }); };
    Object.assign(out, { tfQ: tfPick.q, tfSetQ: tfPick.setQ, tfHits: tfPick.hits, tfHasHits: hasHits(tfPick), newTf, setNewTf: e => app.setState({ anfNewTf: e && e.target ? e.target.value : '' }), addTf, newTfKey: e => { if (e && e.key === 'Enter') addTf(); } });
    // Aufgaben
    const tks = TASKS.filter(x => u && x.proj === u.name && TASK[x.id]), linked = (a.aufgaben || []).map(id => TASK[id]).filter(Boolean), gone = (a.aufgaben || []).filter(id => !TASK[id]);
    const aq = pickQ('.aufg').trim().toLowerCase(), newT = s.anfNewTk || '';
    const addTk = () => { const tt = newT.trim() || (a.id + ': ' + a.titel); if (!can) return say(EC_ANF_NOCAN); if (!u) return; const id = app.quickTask({ title: tt.slice(0, 200), proj: u.name, owner: 'Du' }); ecAnfSet(app, a, { aufgaben: (a.aufgaben || []).concat([id]) }, 'Aufgabe angelegt: ' + tt.slice(0, 80)); app.setState({ anfNewTk: '', pMsg: 'Aufgabe angelegt und mit ' + a.id + ' verknüpft.' }); };
    Object.assign(out, { tasks: linked.map(x => ({ title: x.title, done: app.isDone(x), mark: app.isDone(x) ? '✓' : '○', markColor: app.isDone(x) ? GREEN : GRAY, due: ecAnfDate(x.due), open: () => app.openTask(x.id, 'pn'), unlink: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfSet(app, a, { aufgaben: a.aufgaben.filter(z => z !== x.id) }, 'Aufgabe gelöst: ' + x.title.slice(0, 80)); }, unlinkAria: 'Verknüpfung mit „' + x.title + '“ lösen' })),
      noTasks: !linked.length, goneText: gone.length ? gone.length + ' verknüpfte Aufgabe(n) gibt es nicht mehr.' : '', hasGone: gone.length > 0, cleanGone: () => ecAnfSet(app, a, { aufgaben: (a.aufgaben || []).filter(id => TASK[id]) }, 'Verknüpfungen zu gelöschten Aufgaben bereinigt'),
      tkQ: pickQ('.aufg'), tkSetQ: setPickQ('.aufg'), tkHits: tks.filter(x => !(a.aufgaben || []).includes(x.id) && (!aq || x.title.toLowerCase().indexOf(aq) >= 0)).slice(0, 6).map(x => ({ title: x.title, due: ecAnfDate(x.due), go: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfSet(app, a, { aufgaben: (a.aufgaben || []).concat([x.id]) }, 'Aufgabe verknüpft: ' + x.title.slice(0, 80)); } })),
      newTk: newT, setNewTk: e => app.setState({ anfNewTk: e && e.target ? e.target.value : '' }), addTk, newTkPh: a.id + ': ' + a.titel.slice(0, 40), newTkKey: e => { if (e && e.key === 'Enter') addTk(); } });
    out.tkHasHits = out.tkHits.length > 0;
  } else {
    const f = it, e = ergOf(f.ergebnis), links = (f.anf || []).map(k => byK[k]).filter(Boolean), lost = (f.anf || []).length - links.length;
    p.chip = { label: e[2] + ' ' + e[1], bg: e[3], fg: '#FFFFFF', bd: e[3] };
    const pick = pickAnf('.anf', a => (f.anf || []).includes(a.k), a => { ecAnfLink(app, f, a, true); app.setState({ anfPick: Object.assign({}, app.state.anfPick, { [f.k + '.anf']: '' }) }); });
    const mkFehler = () => { if (!can) return say(EC_ANF_NOCAN); if (!u) return; const id = app.quickTask({ title: 'Fehler beheben: ' + f.id + ' ' + f.titel, proj: u.name, owner: 'Du', art: 'bug' }); if (TASK[id]) { TASK[id].desc = 'Testfall ' + f.id + ' ist nicht bestanden (' + TODAY_DM + '). Nach der Behebung den Test erneut ausführen.'; TASK[id].prio = 'Hoch'; }
      links.forEach(a => { if (!(a.aufgaben || []).includes(id)) ecAnfSet(app, a, { aufgaben: (a.aufgaben || []).concat([id]) }, 'Fehleraufgabe zu ' + f.id + ' angelegt'); }); ecAnfHist(f, 'Fehleraufgabe angelegt'); app.setState({ pMsg: 'Fehleraufgabe angelegt (Bug, Priorität Hoch)' + (links.length ? ' und mit ' + links.length + ' Anforderung(en) verknüpft.' : '.') }); };
    Object.assign(out, { tfUeb: on('details'), tfAnfs: on('anfs'),
      titel, schritte: field('schritte'), erwartet: field('erwartet'), notiz: field('notiz'), ebenen: ebeneChips, ebeneNow: nName(f.ebene) || 'ohne',
      ergs: EC_TF_ERG.map(z => chip(f.ergebnis === z[0], z[2] + ' ' + z[1], () => { ecTfErgebnis(app, f, z[0]); app.setState({ pMsg: f.id + ': ' + z[1] + '.' }); }, { ring: f.ergebnis === z[0] ? z[3] : t.border })),
      datum: f.datum || '', datumText: f.datum ? 'Ergebnis vom ' + ecAnfDate(f.datum) : 'noch nicht ausgeführt', setDatum: ev => { const v = ev && ev.target ? ev.target.value : ''; if (!can) return say(EC_ANF_NOCAN); if (/^\d{4}-\d\d-\d\d$/.test(v) && +v.slice(0, 4) >= 2000) ecAnfSet(app, f, { datum: v }, 'Datum: ' + ecAnfDate(v)); },
      canFehler: can && f.ergebnis === 'nicht_bestanden', fehler: mkFehler,
      reqs: links.map(a => ({ id: a.id, title: a.titel, open: open('req', a.k), unlink: () => { if (!can) return say(EC_ANF_NOCAN); ecAnfLink(app, f, a, false); }, unlinkAria: 'Verknüpfung mit ' + a.id + ' lösen' })), noReqs: !links.length, lostText: lost > 0 ? lost + ' verknüpfte Anforderung(en) gibt es nicht mehr.' : '', hasLost: lost > 0, cleanLost: () => ecAnfSet(app, f, { anf: (f.anf || []).filter(k => byK[k]) }, 'Verknüpfungen zu gelöschten Anforderungen bereinigt'),
      reqQ: pick.q, reqSetQ: pick.setQ, reqHits: pick.hits, reqHasHits: hasHits(pick) });
  }
  return out;
}

// Verbindungen eines Meilensteins im Plan: die Anforderungen und Testfälle, die an dieser Ebene hängen (V-Modell und alle anderen)
EC_VERB_QUELLEN.push((app, node, t, accent) => {
  const pk = app.pkOfNode ? app.pkOfNode(node.id) : null; if (!pk) return null;
  const ids = new Set([node.id]); (function w(n) { (n.children || []).forEach(k => { ids.add(k.id); w(k); }); })(node);
  const A = ecAnfOf(app, pk).filter(x => ids.has(x.ebene)), T = ecTfOf(app, pk).filter(x => ids.has(x.ebene)); if (!A.length && !T.length) return null;
  const go = (kind, k) => () => app.setState({ panel: { kind, id: k, from: 'anf' }, pSub: null, akMsg: '', pMsg: '', anfDr: {} });
  return { titel: 'Anforderungen und Testfälle', hinweis: ecAnfAmText({ a: A.length, t: T.length }) + ' an dieser Ebene.', leer: '',
    items: A.map(x => ({ label: x.id + ' ' + x.titel, sub: 'Anforderung · ' + ecAnfLbl(EC_ANF_STATUS, x.status), go: go('req', x.k) })).concat(T.map(x => ({ label: x.id + ' ' + x.titel, sub: 'Testfall · ' + ecAnfLbl(EC_TF_ERG, x.ergebnis), go: go('tf', x.k) }))).slice(0, 30) };
});
