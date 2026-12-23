/* Wird von build_real.py in app.js eingesetzt (gleicher Gültigkeitsbereich wie die App-Konstanten).
   ecRealReset() entfernt die Beispielinhalte der Vorlage und richtet Personen/Teams aus echten Benutzern ein. */
function ecRealReset(users, me) {
  const clr = get => { try { const o = get(); if (Array.isArray(o)) o.length = 0; else if (o && typeof o === 'object') Object.keys(o).forEach(k => { delete o[k]; }); } catch (e) { /* in dieser Version nicht vorhanden */ } };
  // Beispielinhalte (Aufgaben, Posteingang, Wissen, Portfolio, Akten, Verläufe …)
  [() => TASKS, () => TASK, () => COMMENTS, () => INBOX, () => WISSEN, () => PORT, () => LPA_SEED, () => AKTE_SEED, () => PLOG, () => RISK_SEED, () => REQS_SM,
    () => CR_SEED, () => CRX_SEED, () => REQ_ME, () => KT_SEED, () => OPL_SEED, () => DEC_SEED, () => HIST_SEED, () => BL_SEED, () => CHK_SEED, () => MTA_HIST, () => ABW_SEED,
    () => LBL_SEED, () => LNK_SEED, () => DEP_SEED, () => PROJ_OPEN].forEach(clr);
  const others = users.filter(u => u.id !== me.id);
  // Beispielprojekte aus den Auswahllisten (Aufgabe anlegen, Element anlegen): nur „Ohne Projekt“ und eigene Projekte (die kommen über ecRegProject dazu)
  try { NT_PROJ.length = 0; NT_PROJ.push('Ohne Projekt'); } catch (e) { /* ohne Liste */ }
  try { ['sm42', 'rl2', 'pd', 'ih'].forEach(k => { if (PNAME_OF[k]) { delete PK_OF[PNAME_OF[k]]; delete PNAME_OF[k]; } }); } catch (e) { /* ohne Namen */ }
  // Kürzel → voller Name (für Berichte und Exporte, die andere lesen; in der App bleibt „Du“)
  try { const N = {}; users.forEach(u => { N[u.kuerzel] = String(u.name || u.kuerzel || '').trim(); }); N.Du = String(me.name || me.kuerzel || '').trim(); window.ecNames = N; } catch (e) { /* ohne Namen */ }
  // Personen: Farben und Verzeichnis aus echten Benutzern
  users.forEach((u, i) => { if (!AV[u.kuerzel]) AV[u.kuerzel] = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8A3707', '#2B5797', '#107C10', '#C239B3', '#004E8C', '#8E562E'][i % 10]; });
  try { DIR.length = 0; others.forEach(u => DIR.push([u.kuerzel, u.team || ''])); } catch (e) { /* ohne Verzeichnis */ }
  try { NT_PEOPLE.length = 0; others.forEach(u => NT_PEOPLE.push(u.kuerzel)); } catch (e) { /* ohne */ }
  // Teams: bis eigene Teams gepflegt werden (Release 1.1) ein Team „Alle“ mit allen Benutzern
  try {
    const oldKeys = Object.keys(TEAMS); oldKeys.forEach(k => { delete TEAMS[k]; });
    const lead = (users.find(u => u.rolle === 'admin') || me).kuerzel;
    TEAMS.alle = { name: 'Alle', code: 'AL', color: '#0F6CBD', lead: lead === me.kuerzel ? 'Du' : lead,
      members: users.map(u => [u.id === me.id ? 'Du' : u.kuerzel, u.titel || (u.rolle === 'admin' ? 'Admin' : 'Mitarbeiter'), [0, 0, 0, 0, 0, 0]]),
      skills: [], levels: {}, inbox: [], certs: [] };
    users.forEach(u => { const n = u.id === me.id ? 'Du' : u.kuerzel; TEAMS.alle.levels[n] = []; });
    // alte Team-Schlüssel der Vorlage unsichtbar auf „Alle“ zeigen lassen (keine Abstürze, keine Doppelungen in Listen)
    oldKeys.forEach(k => { if (k !== 'alle') Object.defineProperty(TEAMS, k, { value: TEAMS.alle, enumerable: false, configurable: true, writable: true }); });
  } catch (e) { /* ohne Teams */ }
}
// Platzhalter, damit leere Listen (Posteingang …) die Oberfläche nicht stören
const EC_LEER_MAIL = { id: '__leer', type: 'system', typeLabel: 'Hinweis', from: 'System', time: '', context: '', title: 'Keine Nachrichten', sub: '', body: 'Hier erscheinen Freigaben, Anfragen, Erwähnungen und Hinweise, sobald es welche gibt.' };
// Eigenes Projekt wie ein Standardprojekt anmelden (Stammdaten, die die Projektseite je Projekt erwartet)
function ecRegProject(u) {
  if (!u || !u.key) return;
  const k = u.key, mem = (PMEMBERS[k] || (u.members || ['Du']).map(m => [m, m === (PL_OF[k] || 'Du') ? 'Owner' : 'Bearbeiter'])).filter(m => !m[4]);
  if (!PMEMBERS[k]) PMEMBERS[k] = mem;
  PNAME_OF[k] = u.name; PK_OF[u.name] = k; if (!PL_OF[k]) PL_OF[k] = 'Du'; PCODE[u.name] = u.code;
  if (u.tree) { PTREE_OF[k] = u.tree; const reg = (l, p) => l.forEach(n => { n.children = n.children || []; n.tasks = n.tasks || []; NODE[n.id] = n; PARENT[n.id] = p; reg(n.children, n.id); }); reg(u.tree, null); }
  else if (!PTREE_OF[k]) PTREE_OF[k] = [];
  const rows = (PTREE_OF[k] || []).map(n => n.name).slice(0, 12), cols = mem.map(m => m[0]).slice(0, 8);
  if (!PTHEME[k]) PTHEME[k] = [];
  if (!PRACI[k] || PRACI[k].cols.join() !== cols.join() || PRACI[k].rows.join() !== (rows.length ? rows : ['Planung', 'Umsetzung', 'Abnahme']).join()) PRACI[k] = { rows: rows.length ? rows : ['Planung', 'Umsetzung', 'Abnahme'], cols, init: (rows.length ? rows : [1, 2, 3]).map(() => cols.map(() => '')) };
  if (!PBRIEF[k]) PBRIEF[k] = { auf: u.desc || '', ziel: '', nutzen: '' };
  PTEAM[k] = mem.map(m => [m[0], m[1], m[3] || '']);
  if (!PAKV[k]) PAKV[k] = [];
  if (!PDOCS[k]) PDOCS[k] = [];
  const cost = (u.costs || []).reduce((a, c) => a + (+c[1] || 0), 0);
  PFIN[k] = { B: [['Budget (Plan)', u.budget || 0], ['Ist', cost], ['Obligo', 0], ['Prognose', cost]], hours: [], hmax: 1, inv: [] };
  if (!PSTACEY[k]) PSTACEY[k] = [1, 0];
  [() => PLOG, () => OPL_SEED, () => DEC_SEED, () => RISK_SEED, () => CRX_SEED, () => ABW_SEED, () => KT_SEED, () => CR_SEED, () => LPA_SEED].forEach(g => { try { const m = g(); if (m && !Array.isArray(m) && m[k] === undefined) m[k] = []; } catch (e) { /* ohne */ } });
  if (!PSHARE[k]) PSHARE[k] = {};
  try { if (!PSET0[k]) PSET0[k] = { stufe: u.stufe || 2, mods: u.mods || {} }; } catch (e) { /* ohne */ }
}
// darf die Standard-Projektseite dieses Projekt öffnen?
let EC_UKEYS = new Set();
function ecIsProj(k) { return ['sm42', 'rl2', 'pd', 'ih'].includes(k) || EC_UKEYS.has(k); }
// Posteingang aus echten Nachrichten füllen (state.ecMsgs, vom Abgleich geliefert)
const EC_MSG_TYP = { zuweisung: ['freigabe', 'Aufgabe'], kommentar: ['erwaehnung', 'Kommentar'], erledigt: ['system', 'Erledigt'], projekt: ['system', 'Projekt'], erwaehnung: ['erwaehnung', 'Erwähnung'], antrag: ['antrag', 'Antrag'], system: ['system', 'Hinweis'] };
function ecRel(iso) { if (!iso) return ''; const d = new Date(iso), m = Math.round((Date.now() - d) / 60000); if (m < 1) return 'gerade eben'; if (m < 60) return 'vor ' + m + ' Min.'; if (m < 60 * 24) return 'vor ' + Math.round(m / 60) + ' Std.'; return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.'; }
function ecFillInbox(s) {
  const L = Object.values(s.ecMsgs || {}).filter(m => m && m.toMe).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  INBOX.length = 0; Object.keys(INB).forEach(k => { delete INB[k]; });
  L.forEach(m => { const ty = EC_MSG_TYP[m.typ] || EC_MSG_TYP.system, ref = m.ref || {};
    const an = ref.antrag ? (s.antraege || {})[ref.antrag] : null, offen = an && an.an === 'Du' && ['eingereicht', 'bewertung'].includes(an.status);
    const it = { id: m.id, ec: true, type: ty[0], typeLabel: ty[1], from: m.from || 'System', time: ecRel(m.at), context: m.ctx || '', title: m.titel || '', sub: String(m.text || '').slice(0, 110), body: (m.text || '') + (an && !offen && an.an === 'Du' ? ' – Stand: ' + ({ genehmigt: 'genehmigt', abgelehnt: 'abgelehnt', rueckfrage: 'Rückfrage gestellt' }[an.status] || an.status) + '.' : ''),
      act: (app, label) => (offen && /^Genehmigen/.test(label) ? (app.antragDecide(ref.antrag, label), true) : false),
      needs: offen ? { [m.id + '|Rückfrage stellen']: { title: 'Rückfrage an ' + an.von, ph: 'Was fehlt dir für die Entscheidung?', chips: ['Welche Einsparung erwartest du pro Jahr?', 'Wer ist im Team, mit wie viel Zeit?', 'Gibt es ein Angebot oder eine Kostenschätzung?', 'Bis wann muss es fertig sein?'], send: 'Rückfrage senden', err: 'Bitte die Frage kurz formulieren.', res: v => { window.dcApp.antragDecide(ref.antrag, 'Rückfrage', v); return 'Rückfrage an ' + an.von + ' gesendet: „' + v + '“'; } },
        [m.id + '|Ablehnen']: { title: 'Begründung für ' + an.von, ph: 'Warum nicht? Was müsste anders sein?', chips: ['Kein Budget in diesem Jahr', 'Nutzen nicht belegt', 'Andere Projekte haben Vorrang', 'Bitte später neu einreichen'], send: 'Ablehnen und senden', optional: true, res: v => { window.dcApp.antragDecide(ref.antrag, 'Ablehnen', v || ''); return 'Abgelehnt' + (v ? ': „' + v + '“' : '') + '. ' + an.von + ' ist informiert.'; } } } : null,
      acts: offen ? [['Genehmigen und Projekt anlegen', null, 'p'], ['Rückfrage stellen', null, 's'], ['Ablehnen', null, 's']] : (ref.task || ref.proj ? [[ref.task ? 'Aufgabe öffnen' : 'Projekt öffnen', null, 'p'], ['Erledigt', 'Erledigt.', 's']] : [['Erledigt', 'Erledigt.', 'p']]),
      go: app => (ref.task && TASK[ref.task] ? app.openTask(ref.task, 'eingang') : (ref.proj ? app.openProject(ref.proj) : null)) };
    INBOX.push(it); INB[it.id] = it; });
}
// Dashboard mit echten Daten: Wochen ab heute, Auslastung aus eigenen Aufgaben und Projektanteilen
function ecMonday(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function ecIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function ecKw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - n + 3); const f = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((t - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7); }
function ecKws() { const m = ecMonday(TODAY), out = []; for (let i = 0; i < 6; i++) { const d = new Date(m); d.setDate(m.getDate() + 7 * i); out.push('KW ' + ecKw(d)); } return out; }
function ecDays() { const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], out = []; const d = new Date(TODAY); while (out.length < 5) { if (d.getDay() > 0 && d.getDay() < 6) out.push([WD[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.', ecIso(d)]); d.setDate(d.getDate() + 1); } return out; }
function ecMyLoad(app) { const m = ecMonday(TODAY), share = projPctOf('Du').sum, out = [];
  for (let i = 0; i < 6; i++) { const a = new Date(m); a.setDate(m.getDate() + 7 * i); const b = new Date(a); b.setDate(a.getDate() + 6); const A = ecIso(a), B = ecIso(b);
    const h = ecWeekH(app, 'Du', A, B, i === 0);
    out.push(Math.round(h / CAP_WEEK_H * 100 + share)); }
  return out; }
// leere Besprechung als Platzhalter (bis die erste angelegt ist)
const EC_LEER_MTG = { id: '__keine', day: '', time: '', title: 'Noch keine Besprechung', proj: 'Ohne Projekt', who: ['Du'], agenda: [], notes: '' };
// Glocke: dieselben echten Nachrichten wie im Posteingang
function ecNtf(app) { const IC = { zuweisung: ['frist', '📋'], projekt: ['freigabe', '👥'], erwaehnung: ['mention', '@'], antrag: ['freigabe', '✔'], system: ['frist', 'ℹ'] };
  return Object.values(app.state.ecMsgs || {}).filter(m => m && m.toMe).sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 30)
    .map(m => { const ic = IC[m.typ] || IC.system; return [m.id, ic[0], ic[1], m.titel || '', m.ctx || '', ecRel(m.at), () => app.openInbox(m.id)]; }); }
// Startseite: echte Fälligkeiten und Tutorial „Erste Schritte“ (normale Oberfläche)
function ecDueText(app) { const mine = TASKS.filter(x => app.ownerOf(x) === 'Du' && !x.zs && !app.isDone(x)), iso = ecIso(TODAY), o = mine.filter(x => x.due < iso).length, h = mine.filter(x => x.due === iso).length;
  return (o || h ? (o ? o + (o === 1 ? ' Aufgabe ist' : ' Aufgaben sind') + ' überfällig' : '') + (o && h ? ', ' : '') + (h ? h + ' heute fällig' : '') : 'Nichts überfällig, nichts heute fällig') + ' · Kacheln lassen sich per Ziehen umordnen'; }
function ecTutorial(app) { const s = app.state, mine = TASKS.filter(x => app.ownerOf(x) === 'Du'), U = s.uprojs || [];
  const invited = U.some(u => (PMEMBERS[u.key] || []).filter(m => !m[4]).length > 1) || !!s.mbrLink;
  const dash = Object.keys(s.dHidden || {}).some(k => !s.dHidden[k]);
  const go = p => () => app.setState(Object.assign({ panel: null }, p));
  const S = [['Lege deine erste Aufgabe an', 'Meine Arbeit › „Aufgabe hinzufügen“: Titel, Termin, Enter.', mine.length > 0, go({ screen: 'arbeit', arbTab: 'aufgaben' })],
    ['Hake eine Aufgabe ab', 'Auf den Kreis vor der Aufgabe klicken. Erledigtes verschwindet nach zwei Monaten aus den Listen.', mine.some(x => app.isDone(x)), go({ screen: 'arbeit', arbTab: 'aufgaben' })],
    ['Lege dein erstes Projekt an', 'Projekte › „+ Neues Projekt“: Vorgehen und Vorlage wählen, Name, Stufe, Team.', U.length > 0, go({ screen: 'projekte' })],
    ['Hol Kollegen ins Projekt', 'Im Projekt › Team › „+ Person oder Team einladen“: aus der Liste wählen oder einen Einladungslink schicken.', invited, () => (U.length ? app.setState({ screen: 'projekt', proj: U[0].key, ptab: 'team', panel: null }) : app.setState({ screen: 'projekte', panel: null }))],
    ['Richte deine Startseite ein', 'Hier oben „Dashboard anpassen“: Kacheln einblenden, ziehen, Größe ändern.', dash, go({ screen: 'start', editDash: true })]];
  const n = S.filter(x => x[2]).length, show = !s.tutDone && n < S.length;
  return { show, title: 'Erste Schritte', sub: n + ' von ' + S.length + ' erledigt', w: Math.round(n / S.length * 100) + '%',
    steps: S.map(([l, tx, d, g], i) => ({ nr: String(i + 1), label: l, text: tx, mark: d ? '✓' : String(i + 1), bg: d ? '#107C10' : 'transparent', fg: d ? '#FFFFFF' : '#5E5E5E', strike: d ? 'line-through' : 'none', todo: !d, go: g })),
    hide: () => app.setState({ tutDone: true }) }; }
// Berichte/Portfolio aus echten Projekten; Kapazität je echtem Team
function ecPorder(app) { const act = (app.state.uprojs || []).filter(u => !Object.assign({}, (app.state.psetBy || {})[u.key]).archived).map(u => u.key);
  return (app.state.porder || []).filter(k => act.includes(k)).concat(act.filter(k => !(app.state.porder || []).includes(k))); }
function ecPortSync(app) { const s = app.state;
  for (let i = PORT.length - 1; i >= 0; i--) { delete PORTK[PORT[i].key]; PORT.splice(i, 1); }
  CAP_TEAMS.length = 0; Object.keys(TEAMS).forEach(k => CAP_TEAMS.push([k, TEAMS[k].name, TEAMS[k].members.length]));
  const teamKeyOf = n => Object.keys(TEAMS).find(k => TEAMS[k].members.some(m => m[0] === n));
  (s.uprojs || []).forEach(u => { const k = u.key, tree = PTREE_OF[k] || [], flat = []; (function w(l) { l.forEach(n => { flat.push(n); w(n.children || []); }); })(tree);
    const tk = TASKS.filter(x => x.proj === u.name), open = tk.filter(x => !app.isDone(x)), iso = ecIso(TODAY);
    const lateN = flat.filter(n => n.type !== 'phase' && app.nodeStatus(n) === 'ueberfaellig').length + open.filter(x => x.due < iso).length;
    const cost = (u.costs || []).reduce((a, c) => a + (+c[1] || 0), 0), bud = u.budget || 0;
    const nx = flat.filter(n => n.type !== 'phase' && app.nodeStatus(n) !== 'erledigt').sort((a, b) => (a.end < b.end ? -1 : 1))[0] || open.slice().sort((a, b) => (a.due < b.due ? -1 : 1)).map(x => ({ name: x.title, end: x.due }))[0];
    const pst = Object.assign({}, (s.psetBy || {})[k]).pstatus || null;
    const demand = {}; if (!pst) (PMEMBERS[k] || []).forEach(m => { const t0 = teamKeyOf(m[0]), p = pctNum(m[3]); if (t0 && p) demand[t0] = (demand[t0] || 0) + Math.round(p / 100 * CAP_WEEK_H); });
    const d0 = flat.length ? flat.reduce((a, n) => (n.start < a ? n.start : a), flat[0].start) : (u.start || iso), d1 = flat.length ? flat.reduce((a, n) => (n.end > a ? n.end : a), flat[0].end) : (u.end && u.end > d0 ? u.end : app.isoAdd(d0, 60));
    const x = { key: k, code: u.code, name: u.name, color: u.color, model: ecModelShort(u), pl: PL_OF[k] || 'Du', status: pst && pst.s === 'pausiert' ? 'pausiert' : 'laufend', pgrund: pst ? pst.grund : '', start: d0, end: d1, ec: true,
      budget: [Math.round(cost / 1000), Math.round(bud / 1000)], amp: [lateN ? 'rot' : 'gruen', bud ? (cost > bud ? 'rot' : 'gruen') : 'weiss', 'weiss'],
      next: nx ? nx.name + ' ' + fmt(D(nx.end)) : '–', nextEnd: nx ? nx.end : '', ms: flat.filter(n => n.type !== 'phase').map(n => [n.end, n.name, app.nodeStatus(n)]), demand,
      stand: open.length + ' offene, ' + (tk.length - open.length) + ' erledigte Aufgaben' + (lateN ? ', ' + lateN + ' überfällig' : '') + '.', schritte: nx ? 'Als Nächstes: ' + nx.name + ' (' + fmt(D(nx.end)) + ').' : '', bedarf: lateN ? lateN + ' überfällige Punkte klären.' : '',
      progress: (tk.length ? Math.round((tk.length - open.length) / tk.length * 100) : 0) + '%' };
    PORT.push(x); PORTK[k] = x; PROJ_OPEN[k] = true; });
  // gespeicherte Portfolio-Reihenfolge bereinigen: unbekannte Kennungen raus, neue Projekte hinten dran
  const po = Array.isArray(s.porder) ? s.porder : []; if (po.some(k => !PORTK[k]) || PORT.some(x => !po.includes(x.key))) s.porder = po.filter(k => PORTK[k]).concat(PORT.map(x => x.key).filter(k => !po.includes(k)));
}
// Roadmap-Zeitraum aus den Projekten: vom frühesten Start bis zum spätesten Ende (mindestens 6 Monate)
function ecRoadRange() { const ds = PORT.map(x => [x.start, x.end]).flat().filter(Boolean).sort(), t0 = ecIso(TODAY);
  const a = D(ds.length ? (ds[0] < t0 ? ds[0] : t0) : t0), b = D(ds.length ? ds[ds.length - 1] : t0);
  const s0 = new Date(a.getFullYear(), a.getMonth(), 1); let e0 = new Date(b.getFullYear(), b.getMonth() + 2, 1);
  if ((e0 - s0) / 864e5 < 180) e0 = new Date(s0.getFullYear(), s0.getMonth() + 6, 1);
  R0.setTime(s0.getTime()); R1.setTime(e0.getTime()); }
function ecRoadMonths() { const MN = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], out = [], span = dd(R0, R1);
  for (let m = new Date(R0); m < R1; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) out.push({ label: MN[m.getMonth()] + (m.getMonth() === 0 || !out.length ? ' ' + String(m.getFullYear()).slice(2) : ''), left: pct(dd(R0, m) / span * 100) });
  return out; }
// V-Modell aus den Phasen eines eigenen Projekts: linker Ast (Spezifikation), unten Umsetzung, rechter Ast (Tests); Gegenstücke verbunden
function ecIsOwnV(app, key) { const u = (app.state.uprojs || []).find(x => x.key === key); return !!u && /V-Modell/.test(u.model || ''); }
function ecVNodes(app, key) {
  const u = (app.state.uprojs || []).find(x => x.key === key); if (!u) return [];
  const ph = (u.tree || []).filter(n => n.type === 'phase'), n = ph.length; if (!n) return [];
  // Spitze unten = Umsetzung (am Namen erkannt), sonst die mittlere Phase; davor linker Ast, danach rechter Ast
  let b = ph.findIndex(p => /umsetz|implement|realisier|codier|fertigung|bau|herstell|programmier/i.test(p.name));
  if (b < 0) b = n % 2 === 1 ? Math.floor(n / 2) : -1;
  const left = b >= 0 ? ph.slice(0, b) : ph.slice(0, n / 2), right = b >= 0 ? ph.slice(b + 1) : ph.slice(n / 2);
  // Äste weiter außen, damit auch die unterste Ebene Platz für „verifiziert“ zwischen den Kästen hat
  const pos = (i, cnt) => ({ x: Math.round(11 + (cnt > 1 ? i * 23 / (cnt - 1) : 12)), y: Math.round(11 + (cnt > 1 ? i * 60 / (cnt - 1) : 40)) });
  const kidsOf = p => (p.children || []).map(c => [c.name, c.end, app.nodeStatus(c) === 'erledigt']);
  const mk = (p, side, x, y, pair) => { const k = kidsOf(p), dn = k.filter(z => z[2]).length; return { id: p.id, nodeId: p.id, name: p.name, x, y, side, pair, start: p.start, end: p.end, owner: p.owner, kids: k, cov: k.length ? Math.round(dn / k.length * 100) : 0 }; };
  const out = [], R = right.length, Lc = left.length;
  left.forEach((p, i) => { const q = pos(i, Lc), r = right[R - 1 - i]; out.push(mk(p, 'L', q.x, q.y, r ? r.id : null)); });
  if (b >= 0) out.push(mk(ph[b], 'B', 50, 89, null));
  right.forEach((p, j) => { const l = left[R - 1 - j], q = l ? pos(R - 1 - j, Lc) : pos(R - 1 - j, R); out.push(mk(p, 'R', 100 - q.x, q.y, l ? l.id : null)); });
  return out;
}
// Scrum: Sprints = Phasen eines eigenen Projekts; Aufgaben je Sprint (verknüpft oder fällig im Sprint), Board des laufenden Sprints
function ecScrum(app, key, t, accent) {
  const u = (app.state.uprojs || []).find(x => x.key === key); if (!u) return { none: true, sprints: [], cols: [], hasCur: false, curName: '' };
  const iso = ecIso(TODAY), ph = ecScSprints(u);
  const sub = p => { const ids = new Set([p.id]); (function w(l) { (l || []).forEach(c => { ids.add(c.id); w(c.children); }); })(p.children); return ids; };
  const tk = TASKS.filter(x => x.proj === u.name), used = new Set();
  const tasksOf = p => { const a = p.sc ? tk.filter(x => x.sprint === p.id) : (ids => tk.filter(x => ids.has(x.ms) || (!x.ms && x.due >= p.start && x.due <= p.end)))(sub(p)); a.forEach(x => used.add(x.id)); return a; };
  const scM = ph.some(p => p.sc), cur = scM ? (ph.find(p => p.status === 'laufend') || null) : (ph.find(p => p.start <= iso && iso <= p.end) || ph.find(p => p.start > iso) || ph[ph.length - 1]);
  const scGo = v => () => app.setState({ upPlanV: Object.assign({}, app.state.upPlanV, { [key]: v }) });
  const sprints = ph.map((p, i) => { const a = tasksOf(p), dn = a.filter(x => app.isDone(x)).length, past = p.end < iso, now = p === cur;
    return { name: p.name, range: fmt(D(p.start)) + ' – ' + fmt(D(p.end)), count: a.length + (a.length === 1 ? ' Aufgabe' : ' Aufgaben') + (a.length ? ', ' + dn + ' erledigt' : ''), pct: (a.length ? Math.round(dn / a.length * 100) : 0) + '%',
      state: now ? 'läuft' : (past ? 'abgeschlossen' : 'geplant'), ring: now ? accent : t.border, bg: now ? t.soft : t.surface, fw: now ? '700' : '600', open: p.sc ? scGo(now ? 'sprint' : 'velo') : () => app.openNode(p.id, 'planung') }; });
  const curTasks = cur ? tasksOf(cur) : [];
  const COLS = [['Backlog', 'Offen'], ['Fokus', 'In Arbeit'], ['Warten auf', 'Wartet'], ['Erledigt', 'Erledigt']];
  const cols = COLS.map(([b, l]) => { const it = curTasks.filter(x => (app.isDone(x) ? 'Erledigt' : (COLS.some(c => c[0] === app.bucketOf(x)) ? app.bucketOf(x) : 'Backlog')) === b);
    return { name: l, n: String(it.length), items: it.map(x => ({ title: x.title, who: app.ownerOf(x) === 'Du' ? 'du' : app.ownerOf(x), due: x.due ? fmt(D(x.due)) : '', open: () => app.openTask(x.id, 'projekt') })), empty: !it.length }; });
  const back = tk.filter(x => !used.has(x.id) && !app.isDone(x)).length;
  // Werte für den Scrum-Zyklus der Vorlage
  const GR = '#107C10', node = (sub, go, hot) => ({ sub, go, bd: hot ? accent : t.border, bg: hot ? t.soft : t.surface });
  // ohne laufenden Sprint: der nächste geplante Sprint (die Grafik erscheint trotzdem, als Übersicht des Ablaufs)
  const ci = cur ? ph.indexOf(cur) : -1, nxt = ci >= 0 ? ph[ci + 1] : (ph.find(p => (p.sc ? p.status === 'geplant' : p.start > iso)) || null), curDone = curTasks.filter(x => app.isDone(x)).length;
  const days = cur ? Math.max(1, Math.round((D(cur.end) - D(cur.start)) / 864e5) + 1) : 1, day = cur ? Math.min(days, Math.max(1, Math.round((TODAY - D(cur.start)) / 864e5) + 1)) : 0;
  const openNode = p => () => (p ? (p.sc ? scGo(p.status === 'laufend' ? 'sprint' : 'velo')() : app.openNode(p.id, 'planung')) : null), toTasks = scM || u.scrum ? scGo('backlog') : () => app.setState({ ptab: 'aufgaben' });
  const zy = { backlog: node((back ? back : 0) + (back === 1 ? ' Aufgabe' : ' Aufgaben') + ' ohne Sprint', toTasks),
    planning: node(nxt ? nxt.name + ' ab ' + fmt(D(nxt.start)) : 'kein weiterer Sprint geplant', openNode(nxt)),
    sprintBacklog: node(curTasks.length + (curTasks.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' im Sprint', openNode(cur)),
    sprint: cur ? { go: openNode(cur), day: 'Tag ' + day + ' / ' + days, sp: curDone + ' von ' + curTasks.length + ' erledigt', aria: cur.name + ', Tag ' + day + ' von ' + days + ', ' + curDone + ' von ' + curTasks.length + ' Aufgaben erledigt.' }
      : { go: nxt ? openNode(nxt) : toTasks, day: '–', sp: nxt ? 'startet ' + fmt(D(nxt.start)) : 'noch kein Sprint', aria: 'Gerade läuft kein Sprint.' + (nxt ? ' ' + nxt.name + ' startet am ' + fmt(D(nxt.start)) + '.' : ' Plane den ersten Sprint.') },
    increment: node(curDone + (curDone === 1 ? ' Aufgabe fertig' : ' Aufgaben fertig'), openNode(cur)),
    review: node(cur && cur.end === iso ? 'heute: Ergebnisse vorstellen' : (cur ? 'am ' + fmt(D(cur.end)) : '–'), openNode(cur), !!(cur && cur.end === iso)),
    retro: node('Verbesserungen im Wissen festhalten', () => app.setState({ screen: 'wissen' })),
    range: cur ? fmt(D(cur.start)) + '–' + fmt(D(cur.end)) : '', label: cur ? cur.name.toUpperCase() : 'SPRINT', ziel: cur && cur.desc ? 'Ziel: ' + cur.desc : (cur ? 'Sprintziel in der Phase eintragen' : ''),
    end: u.end ? 'Ende ' + fmt(D(u.end)) : 'Projektende', reviewTag: cur && cur.end === iso ? 'heute' : 'Sprintende' };
  const ring = { time: Math.round(597 * (cur ? day / days : 0)) + ' 597', sp: Math.round(490 * (curTasks.length ? curDone / curTasks.length : 0)) + ' 490' };
  const strip = ph.map(p => { const a2 = tasksOf(p), d2 = a2.filter(x => app.isDone(x)).length, past = p.end < iso, now = p === cur;
    return { label: p.name, sub: past ? '✓ ' + d2 + ' von ' + a2.length + ' erledigt' : (now ? 'läuft · bis ' + fmt(D(p.end)) : 'geplant · ab ' + fmt(D(p.start))), bg: past ? GR : (now ? accent : t.surface), fg: past || now ? '#FFFFFF' : t.text, bd: past ? GR : (now ? accent : t.border), go: openNode(p) }; });
  const lastP = ph[ph.length - 1], nStart = lastP ? ecIsoPlus(lastP.end, 1) : ecIso(TODAY);
  const noneText = !ph.length ? (scM || u.scrum ? 'Noch kein Sprint. Im Reiter „⟳ Sprint“ planst du den ersten; die Grafik zeigt dir schon jetzt den Ablauf.' : 'Noch keine Sprints. In der Ansicht „Gantt“ für jeden Sprint eine Phase anlegen (z. B. „Sprint 1“, 2 Wochen).')
    : (!cur ? 'Gerade läuft kein Sprint' + (nxt ? ': ' + nxt.name + ' startet am ' + fmt(D(nxt.start)) + '.' : '.') : '');
  return { showZy: true, noneText, hasNone: !!noneText, next: u.scrum ? scGo('backlog') : () => ecNextSprint(app, key), nextTitle: 'Sprint ' + (ph.length + 1) + ' anlegen: ' + fmt(D(nStart)) + ' – ' + fmt(D(ecIsoPlus(nStart, 13))) + ' (2 Wochen, mit Review am Ende)', zy, ring, strip, none: !ph.length, sprints, cols, hasCur: !!cur, curName: cur ? cur.name + ' · ' + fmt(D(cur.start)) + ' – ' + fmt(D(cur.end)) : '', backlog: back ? back + (back === 1 ? ' Aufgabe' : ' Aufgaben') + ' im Produkt-Backlog (keinem Sprint zugeordnet)' : '' };
}

// Feiertags-Regionen: bei Firmen nur die vom Firmen-Admin freigegebenen
const EC_REGIONEN = [['NW', 'Nordrhein-Westfalen'], ['HE', 'Hessen'], ['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['TH', 'Thüringen'], ['SN', 'Sachsen'], ['NI', 'Niedersachsen'], ['RP', 'Rheinland-Pfalz'], ['BE', 'Berlin'], ['HH', 'Hamburg'], ['ST', 'Sachsen-Anhalt'], ['BB', 'Brandenburg'], ['MV', 'Mecklenburg-Vorpommern'], ['SH', 'Schleswig-Holstein'], ['SL', 'Saarland'], ['HB', 'Bremen'], ['AT', 'Österreich'], ['CZ', 'Tschechien'], ['CH', 'Schweiz']];
function ecSites(def) { const f = window.EC_FIRMA_CFG; if (!f || !Array.isArray(f.feiertage) || !f.feiertage.length) return def; return EC_REGIONEN.filter(r => f.feiertage.includes(r[0])); }

// KI auf dem Cockpit-Server: Projektstand zusammenfassen (Ergebnis bleibt privat in kiSum)
function ecKiSum(app, key, fakten) {
  if (app.state.kiBusy) return;
  app.setState({ kiBusy: key, kiErr: '' });
  fetch('api/v1/ki/text', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aufgabe: 'zusammenfassung', eingabe: fakten }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => {
      if (!ok) return app.setState({ kiBusy: null, kiErr: j.fehler || j.detail || 'Die KI ist gerade nicht erreichbar.' });
      const d = new Date(), am = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '. ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      app.setState({ kiBusy: null, kiSum: Object.assign({}, app.state.kiSum, { [key]: { text: j.text, am, dauer: j.dauer } }) });
    })
    .catch(() => app.setState({ kiBusy: null, kiErr: 'Server nicht erreichbar, bitte später erneut versuchen.' }));
}

// KI auf dem Server: Besprechungsprotokoll. Regeln (ausdrückliche „Beschluss:“-Zeilen) + KI zusammengeführt.
function ecKiProt(app, m, notizen, regel, alt, setProt, dueDef) {
  if (app.state.kiBusy) return;
  const leute = (m.who || []).map(n => String(n).replace(' (extern)', ''));
  const norm = x => String(x || '').toLowerCase().replace(/[^a-zäöüß0-9 ]/g, '').trim();
  const wer = w => { const n = norm(w); if (!n) return 'Du';
    const hit = leute.find(p => { const q = norm(p), last = q.split(' ').pop(), first = q.split(' ')[0]; return q === n || (last.length > 2 && n.split(' ').includes(last)) || (first.length > 2 && n.split(' ')[0] === first); });
    return hit || 'Du'; };
  const dazu = (liste, neu) => { neu.forEach(x => { const k = norm(x); if (k && !liste.some(y => norm(y).includes(k) || k.includes(norm(y)))) liste.push(x); }); return liste; };
  app.setState({ kiBusy: 'prot', mtMsg: '✨ Die KI schreibt das Protokoll … das dauert etwa 20 Sekunden.' });
  fetch('api/v1/ki/protokoll', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notizen, teilnehmer: leute, datum: m.day }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => {
      app.setState({ kiBusy: null });
      const keep = alt ? alt.acts.filter(a => a.task) : [];
      if (!ok) { const pr = regel; setProt(Object.assign(pr, { acts: keep.concat(pr.acts.filter(a => !keep.some(k => k.text === a.text))) }), 'Die KI war nicht erreichbar (' + (j.fehler || j.detail || 'Fehler') + '). Protokoll nach festen Regeln erstellt.'); return; }
      const dec = dazu(regel.dec.slice(), j.dec || []), info = dazu((j.info || []).slice(), []);
      const acts = (j.acts || []).filter(a => a && a.text).map(a => ({ text: a.text.charAt(0).toUpperCase() + a.text.slice(1), who: wer(a.who), due: a.due || dueDef, task: null }));
      regel.acts.forEach(a => { if (!acts.some(b => norm(b.text).includes(norm(a.text).slice(0, 18)))) acts.push(a); });
      const pr = { dec, info: info.filter(x => !dec.some(d => norm(d) === norm(x))), acts: keep.concat(acts.filter(a => !keep.some(k => k.text === a.text))), sent: alt ? !!alt.sent : false, ki: true };
      setProt(pr, '✨ Protokoll von der KI (' + String(j.dauer).replace('.', ',') + ' s): ' + pr.dec.length + ' Beschlüsse, ' + pr.acts.length + ' Maßnahmen, ' + pr.info.length + ' Informationen. Bitte prüfen, vor allem Wer und Bis.');
    })
    .catch(() => { app.setState({ kiBusy: null }); setProt(regel, 'Server nicht erreichbar. Protokoll nach festen Regeln erstellt.'); });
}

// KI auf dem Server: Risiken für ein Projekt vorschlagen (Vorschläge nur in der Sitzung)
function ecKiRisk(app, pk, text, vorhanden) {
  if (app.state.kiBusy) return;
  const setErr = m => app.setState({ kiBusy: null, rkErr: Object.assign({}, app.state.rkErr, { [pk]: m }) });
  app.setState({ kiBusy: 'risk:' + pk, rkErr: Object.assign({}, app.state.rkErr, { [pk]: '' }) });
  fetch('api/v1/ki/risiken', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projekt: text, vorhanden }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => { if (!ok) return setErr(j.fehler || j.detail || 'Die KI ist gerade nicht erreichbar.');
      app.setState({ kiBusy: null, rkSug: Object.assign({}, app.state.rkSug, { [pk]: j.risiken || [] }) }); })
    .catch(() => setErr('Server nicht erreichbar, bitte später erneut versuchen.'));
}

// KI auf dem Server: Planentwurf aus dem Fachinterview (nur Vorschlag; fertig(fehler, plan))
function ecKiPlan(interview, modell, phasen, fertig) {
  fetch('api/v1/ki/plan', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ interview, modell, phasen }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => (ok ? fertig(null, j) : fertig(j.fehler || j.detail || 'Die KI ist gerade nicht erreichbar.')))
    .catch(() => fertig('Server nicht erreichbar.'));
}

// Einstellungen › API und MCP: Schlüssel laden, erzeugen, widerrufen (nur Anzeige-Zustand, Daten liegen auf dem Server)
let ecApiLaedt = false;
function ecApiLoad(app) {
  if (ecApiLaedt) return; ecApiLaedt = true;
  fetch('api/v1/schluessel', { credentials: 'same-origin' }).then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => { ecApiLaedt = false; app.setState(ok ? { apiKeys: j } : { apiKeys: [], apiMsg: j.fehler || j.detail || 'Schlüssel konnten nicht geladen werden.' }); })
    .catch(() => { ecApiLaedt = false; app.setState({ apiKeys: [], apiMsg: 'Server nicht erreichbar.' }); });
}
// Firmen-Admin (Rolle aus /auth/ich): darf Schlüssel für die ganze Firma anlegen
function ecFirmAdmin() { return typeof window !== 'undefined' && !!(window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.rolle === 'admin'); }
function ecApiVals(app, t, accent) {
  const s = app.state, base = location.origin + location.pathname.replace(/[^/]*$/, '');
  if (s.prfCat === 'api' && s.screen === 'profil' && s.apiKeys === undefined) setTimeout(() => ecApiLoad(app), 0);
  const dm = iso => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '');
  const recht = s.apiRecht || 'lesen', keys = s.apiKeys || [];
  const call = (m, p, b) => fetch('api/v1/' + p, { method: m, credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }).then(r => r.json().then(j => [r.ok, j]));
  const neu = s.apiNeu || null, tok = neu ? neu.schluessel : 'ec_DEIN_SCHLUESSEL';
  return {
    name: s.apiName || '', setName: e => app.setState({ apiName: e && e.target ? e.target.value : '' }),
    rechte: [['lesen', 'nur lesen'], ['schreiben', 'lesen und schreiben']].concat(ecFirmAdmin() ? [['firma', 'ganze Firma lesen (Admin)']] : []).map(([k, l]) => ({ label: l, pressed: recht === k ? 'true' : 'false', ring: recht === k ? accent : t.border, bg: recht === k ? t.soft : t.surface, go: () => app.setState({ apiRecht: k }) })),
    create: () => { const n = (app.state.apiName || '').trim(); if (!n) return app.setState({ apiMsg: 'Erst einen Namen eingeben, z. B. „Claude Desktop“.' });
      call('POST', 'schluessel', { name: n, rechte: app.state.apiRecht || 'lesen' }).then(([ok, j]) => { if (!ok) return app.setState({ apiMsg: j.fehler || j.detail || 'Fehler beim Erzeugen.' }); app.setState({ apiNeu: j, apiName: '', apiMsg: '', apiCopied: false, apiKeys: undefined }); })
        .catch(() => app.setState({ apiMsg: 'Server nicht erreichbar.' })); },
    hasNeu: !!neu, neuTok: neu ? neu.schluessel : '', neuName: neu ? neu.name : '', copyLabel: s.apiCopied ? '✓ kopiert' : 'Kopieren',
    copy: () => { try { navigator.clipboard.writeText(neu.schluessel).then(() => app.setState({ apiCopied: true })).catch(() => app.setState({ apiMsg: 'Kopieren nicht erlaubt – bitte markieren und mit Strg+C kopieren.' })); } catch (e) { app.setState({ apiMsg: 'Bitte markieren und mit Strg+C kopieren.' }); } },
    hideNeu: () => app.setState({ apiNeu: null, apiCopied: false }),
    hasMsg: !!s.apiMsg, msg: s.apiMsg || '',
    none: keys.length === 0, noneText: s.apiKeys === undefined ? 'Lädt …' : 'Noch keine Schlüssel.',
    firmHint: recht === 'firma' ? 'Ganze Firma: liest alles, was die Mitglieder deiner Firma sehen – Firmenbereich, ihre Projekte und Aufgaben. Nie private Einträge anderer und keine Nachrichten zwischen anderen. Nur lesen; gilt nur, solange du Firmen-Admin bist.' : '', hasFirmHint: recht === 'firma',
    list: keys.map(k => ({ name: k.name, rechte: k.rechte === 'schreiben' ? 'lesen und schreiben' : (k.rechte === 'firma' ? 'ganze Firma lesen' : 'nur lesen'), chipBg: k.rechte === 'schreiben' ? '#A33F06' : (k.rechte === 'firma' ? '#5B2D90' : '#107C10'),
      sub: k.anfang + '… · erstellt ' + dm(k.erstellt) + ' · ' + (k.zuletzt ? 'zuletzt genutzt ' + dm(k.zuletzt) : 'noch nie genutzt'),
      del: () => call('DELETE', 'schluessel/' + k.id).then(([ok, j]) => app.setState(ok ? { apiKeys: undefined, apiMsg: 'Schlüssel „' + k.name + '“ widerrufen.' } : { apiMsg: j.fehler || j.detail || 'Fehler.' })) })),
    mcpUrl: base + 'mcp',
    cc: 'claude mcp add --transport http engineering-cockpit ' + base + 'mcp --header "Authorization: Bearer ' + tok + '"',
    cd: JSON.stringify({ mcpServers: { 'engineering-cockpit': { command: 'npx', args: ['mcp-remote', base + 'mcp', '--header', 'Authorization: Bearer ${EC_KEY}'], env: { EC_KEY: tok } } } }, null, 2),
    rest: 'GET  ' + base + 'api/v1/ext/projekte\nGET  ' + base + 'api/v1/ext/aufgaben?projekt=…&nur_offen=true&nur_meine=false&suche=…\nPOST ' + base + 'api/v1/ext/aufgaben   {"titel": "…", "projekt": "…", "faellig": "2026-12-01", "prioritaet": "Hoch"}\nPOST ' + base + 'api/v1/ext/aufgaben/{id}/erledigt   {"erledigt": true}\n\nBeispiel (PowerShell):\nInvoke-RestMethod ' + base + 'api/v1/ext/aufgaben -Headers @{ Authorization = "Bearer ' + tok + '" }'
  };
}

// ---------- Assistent: Datum relativ zu heute ----------
function ecPlus(n) { const d = new Date(TODAY); d.setDate(d.getDate() + n); return ecIso(d); }
function ecWD() { const N = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'], o = {}; for (let i = 1; i <= 7; i++) { const d = new Date(TODAY); d.setDate(d.getDate() + i); o[N[d.getDay()]] = ecIso(d); } return o; }
function ecNextMonday() { const d = new Date(TODAY); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return ecIso(d); }
function ecMonthEnd() { return ecIso(new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0)); }
function ecDmIso(t, m, j) { let y = j ? +j : TODAY.getFullYear(); if (y < 100) y += 2000; let d = new Date(y, m - 1, t); if (!j && d < new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - 60)) d = new Date(y + 1, m - 1, t); return ecIso(d); }
// „Lege eine Aufgabe Test123 an, die fällig ist“ → „Test123“
function ecTitleClean(t) {
  return String(t || '')
    .replace(/^(bitte\s+)?(leg(e)?|erstell(e)?|mach(e)?|notier(e)?|schreib(e)?|trag(e)?)\s+(mir\s+|uns\s+)?(eine?n?\s+)?(neue\s+)?(aufgabe|to-?do|erinnerung|notiz)\s*(an\s*)?[:,-]?\s*/i, '')
    .replace(/^(eine?n?\s+)?(neue\s+)?(aufgabe|to-?do)\s*[:,-]?\s*/i, '')
    .replace(/[\s,]+an(\s*[,.]?\s*(die|das|der|welche)\b.*)?$/i, '')
    .replace(/[\s,]+(die|das|welche)\s+(ist\s+)?fällig(\s+ist|\s+wird|\s+sein soll)?\s*$/i, '')
    .replace(/[\s,]+(ist\s+)?fällig(\s+ist|\s+am|\s+bis)?\s*$/i, '')
    .replace(/(^|\s)(übermorgen|morgen|heute)(?=\s|$)/gi, ' ')
    .replace(/^\s*(an|daran,?|dass)\s+/i, '')
    .replace(/\s+/g, ' ').replace(/^[\s,:.-]+|[\s,:.-]+$/g, '');
}

// ---------- Assistent: Fragen an die KI mit echten Daten ----------
function ecFindProj(app, tx) {
  const U = (app.state.uprojs || []).filter(u => u && u.name), q = ' ' + String(tx).toLowerCase() + ' ';
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return U.find(u => q.includes(u.name.toLowerCase())) || U.find(u => u.code && new RegExp('[^a-z0-9äöü]' + esc(u.code.toLowerCase()) + '[^a-z0-9äöü]').test(q))
    || U.find(u => u.name.toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length >= 4).some(w => new RegExp('[^a-z0-9äöüß]' + esc(w) + '[^a-z0-9äöüß]').test(q)));
}
function ecProjFakten(app, u) {
  const T = TASKS.filter(x => x.proj === u.name), heute = TODAY_ISO, offen = T.filter(x => !app.isDone(x)), dmy = iso => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : 'ohne Termin');
  const ueber = offen.filter(x => x.due && x.due < heute).sort((a, b) => (a.due < b.due ? -1 : 1));
  const naechste = offen.filter(x => !x.due || x.due >= heute).sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1)).slice(0, 5);
  const nodes = []; (function walk(l) { (l || []).forEach(n => { if (n) { nodes.push(n); walk(n.children); } }); })(u.tree || u.nodes || []);
  const st = n => { try { return NODE[n.id] ? app.nodeStatus(NODE[n.id]) : ''; } catch (e) { return ''; } };
  const ms = nodes.filter(n => n.type !== 'phase'), msNext = ms.filter(n => (n.end || n.start || '') >= heute && st(n) !== 'erledigt').sort((a, b) => ((a.end || a.start) < (b.end || b.start) ? -1 : 1)).slice(0, 3);
  const msUeber = ms.filter(n => (n.end || n.start) && (n.end || n.start) < heute && st(n) !== 'erledigt');
  const phase = nodes.find(n => n.type === 'phase' && n.start <= heute && (n.end || '9') >= heute);
  let R = []; try { R = app.risksOf(u.key) || []; } catch (e) { R = u.risks || []; }
  const Rh = R.filter(r => r.st !== 'geschlossen' && (r.w || 0) * (r.a || 0) >= 12);
  const pl = (typeof PL_OF !== 'undefined' && PL_OF[u.key]) || (u.members || [])[0] || '';
  const L = ['Projekt: ' + u.name + (u.code ? ' (' + u.code + ')' : '') + ', Vorgehen ' + (ecModelLabel(u) || '–') + (pl ? ', Projektleitung ' + (pl === 'Du' ? 'die fragende Person' : pl) : '') + (u.archived ? ', archiviert' : ''),
    'Heute ist der ' + dmy(heute) + '.' + (phase ? ' Aktuelle Phase: ' + phase.name + ' (bis ' + dmy(phase.end) + ').' : ''),
    'Aufgaben: ' + T.length + ' insgesamt, ' + (T.length - offen.length) + ' erledigt, ' + offen.length + ' offen, davon ' + ueber.length + ' überfällig.'];
  if (ueber.length) L.push('Überfällige Aufgaben: ' + ueber.slice(0, 6).map(x => '„' + x.title + '“ (fällig ' + dmy(x.due) + ', ' + (app.ownerOf(x) === 'Du' ? 'du' : app.ownerOf(x)) + ')').join('; ') + '.');
  if (naechste.length) L.push('Nächste offene Aufgaben: ' + naechste.map(x => '„' + x.title + '“ (' + dmy(x.due) + ')').join('; ') + '.');
  if (msUeber.length) L.push('Überfällige Meilensteine/Gates: ' + msUeber.slice(0, 4).map(n => '„' + n.name + '“ (' + dmy(n.end || n.start) + ')').join('; ') + '.');
  if (msNext.length) L.push('Nächste Meilensteine/Gates: ' + msNext.map(n => '„' + n.name + '“ am ' + dmy(n.end || n.start)).join('; ') + '.'); else if (!ms.length) L.push('Es sind keine Meilensteine geplant.');
  L.push('Risiken: ' + R.filter(r => r.st !== 'geschlossen').length + ' offen' + (Rh.length ? ', hoch bewertet: ' + Rh.map(r => '„' + r.t + '“').join(', ') : ', keines hoch bewertet') + '.');
  if (u.budget) L.push('Budget: ' + Math.round(u.budget).toLocaleString('de-DE') + ' €.');
  return L.join('\n');
}
function ecMeineFakten(app) {
  const heute = TODAY_ISO, mine = TASKS.filter(x => app.ownerOf(x) === 'Du' && !x.zs && !app.isDone(x)), dmy = iso => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' : '–');
  const U = (app.state.uprojs || []).filter(u => !u.archived);
  return ['Heute ist der ' + heute.slice(8, 10) + '.' + heute.slice(5, 7) + '.' + heute.slice(0, 4) + '.',
    'Offene Aufgaben der Person: ' + mine.length + ', überfällig ' + mine.filter(x => x.due && x.due < heute).length + ', heute fällig ' + mine.filter(x => x.due === heute).length + '.',
    'Die nächsten: ' + mine.slice().sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1)).slice(0, 8).map(x => '„' + x.title + '“ (' + dmy(x.due) + (x.proj ? ', ' + x.proj : '') + ')').join('; ') + '.',
    'Projekte: ' + U.slice(0, 20).map(u => u.name + ' (' + TASKS.filter(x => x.proj === u.name && !app.isDone(x)).length + ' offene Aufgaben)').join(', ') + '.',
    'Hilfe zur Bedienung: Aufgaben unter „Meine Arbeit“, Projekte unter „Projekte“, Gelöschtes im Papierkorb (Symbol neben der Glocke), Einstellungen über das eigene Bild oben rechts, Verwaltung nur für Admins.'].join('\n');
}
function ecAsk(app, tx, help) {
  const id = 'q' + Date.now().toString(36), u = ecFindProj(app, tx);
  const btns = u ? [{ label: 'Zum Projekt ' + u.name + ' ›', patch: { screen: 'projekt', proj: u.key, ptab: 'uebersicht' } }] : [];
  const chat0 = app.state.chat || [];
  app.setState({ chatIn: '', chat: chat0.concat([{ who: 'me', kind: 'text', text: tx }, { who: 'bot', kind: 'text', text: '… die KI denkt nach (einige Sekunden)', ecQ: id }]) });
  const setA = (text, b) => app.setState({ chat: (app.state.chat || []).map(m => (m && m.ecQ === id ? { who: 'bot', kind: b && b.length ? 'help' : 'text', text, btns: b || [] } : m)) });
  // Bedienfragen („Wie lege ich …“, „Wo finde ich …“) mit der Bedienhilfe beantworten, sonst mit den eigenen Daten
  const how = !u && /^(wie|wo|womit|wohin|kann ich|könnte ich|gibt es eine möglichkeit)\b/i.test(String(tx).trim()), hilfe = (help || []).map(h => '- ' + h[1]).join('\n');
  const eingabe = 'Frage: ' + tx + '\n\n' + (how && hilfe ? 'Bedienhilfe des Cockpits (nur daraus antworten, kurz und konkret: wo klicken):\n' + hilfe : 'Kontext aus dem Cockpit:\n' + (u ? ecProjFakten(app, u) : ecMeineFakten(app)));
  fetch('api/v1/ki/text', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aufgabe: 'frage', eingabe }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => setA(ok ? j.text + '\n\n(KI auf dem Cockpit-Server, bitte prüfen)' : (j.fehler || 'Die KI ist gerade nicht erreichbar.') + (u ? '\n\nDie Fakten:\n' + ecProjFakten(app, u) : ''), btns))
    .catch(() => setA('Server nicht erreichbar.' + (u ? '\n\nDie Fakten:\n' + ecProjFakten(app, u) : ''), btns));
}

// ---------- Vorgehensmodelle ----------
function ecIsoPlus(iso, n) { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00'); d.setDate(d.getDate() + n); return ecIso(d); }
// Kanban-Projekte: Fluss mit WIP-Limits (gleiche Schlüssel wie die Standard-Buckets, damit Fokus/Erledigt weiter stimmen)
function ecKanbanDef(app, pk) {
  const u = (app.state.uprojs || []).find(x => x.key === pk);
  if (!u || !/Kanban/.test(u.model || '')) return null;
  return ecKanbanLim(app, pk, [{ key: 'Backlog', name: 'Backlog', cat: 'offen', color: '#5C5C5C' }, { key: 'Fokus', name: 'In Arbeit', cat: 'aktiv', color: '#0F6CBD', lim: 3 },
    { key: 'Warten auf', name: 'Prüfung / Warten', cat: 'wartet', color: '#A33F06', lim: 2 }, { key: 'Erledigt', name: 'Erledigt', cat: 'fertig', color: '#107C10' }]);
}
// Scrum: nächsten Sprint (2 Wochen, Review am Ende) hinter den letzten hängen
function ecNextSprint(app, key) {
  const u = (app.state.uprojs || []).find(x => x.key === key); if (!u) return;
  u.tree = u.tree || [];
  const ph = u.tree.filter(n => n.type === 'phase').sort((a, b) => (a.start < b.start ? -1 : 1)), last = ph[ph.length - 1];
  const nr = ph.length + 1, start = last ? ecIsoPlus(last.end, 1) : ecIso(TODAY), end = ecIsoPlus(start, 13), id = key + 'x' + Object.keys(NODE).length + 's';
  const rv = { id: id + 'r', name: 'Review Sprint ' + nr, type: 'gate', start: end, end, owner: 'Du', tasks: [], msPoint: false, kindLabel: 'Quality Gate', checks: ['Inkrement vorgestellt', 'Feedback aufgenommen', 'Backlog aktualisiert'], children: [] };
  const n = { id, name: 'Sprint ' + nr, type: 'phase', start, end, children: [rv], owner: 'Du', tasks: [], kindLabel: 'Phase' };
  u.tree.push(n); NODE[id] = n; PARENT[id] = null; NODE[rv.id] = rv; PARENT[rv.id] = id;
  u.tree.sort((a, b) => (a.start < b.start ? -1 : 1));
  app.setState({ rev: (app.state.rev || 0) + 1, uprojs: (app.state.uprojs || []).slice(), pnMsg: 'Sprint ' + nr + ' angelegt: ' + fmt(D(start)) + ' – ' + fmt(D(end)) + '. Sprintziel im Detail des Sprints eintragen.' });
}
// Abwesenheiten: je Person an- und abwählbar (Firmen-Admins können sie zusätzlich für alle ausschalten)
function ecAbsCls(app) {
  const firmaAus = !!(window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false), aus = firmaAus || !!app.state.absOff;
  if (document.body.classList.contains('ec-no-abs') !== aus) document.body.classList.toggle('ec-no-abs', aus);
  return '';
}
function ecAbsSw(app, t, accent) {
  const firmaAus = !!(window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false), on = !app.state.absOff;
  return { show: !firmaAus, checked: on ? 'true' : 'false', track: on ? '#107C10' : t.strong, justify: on ? 'flex-end' : 'flex-start',
    sub: on ? 'Urlaub, Krankheit, Schulung und Dienstreisen eintragen; die Tage sind in der Planung gesperrt.' : 'Aus: Reiter „Abwesenheit“ und alle Abwesenheits-Bereiche sind ausgeblendet.',
    toggle: () => app.setState({ absOff: !app.state.absOff }), hide: () => app.setState({ absOff: true }) };
}

// ================= Scrum als eigenes Verfahren (ohne Meilensteine/Gates) =================
// Daten im Projekt: u.tiefe (Methodentreue 5–100 %), u.scrum = { ziel, len, dod[], rollen{po,sm}, sprints[] }
// Backlog-Einträge = Aufgaben des Projekts mit x.sp (Story Points), x.sprint (Sprint-ID oder null), x.rank (Reihenfolge)
const EC_SP = [1, 2, 3, 5, 8, 13];
function ecScDefault() {
  return { ziel: '', len: 14, rollen: { po: 'Du', sm: '' }, sprints: [],
    dod: ['Akzeptanzkriterien erfüllt', 'Vom Team geprüft (Review / Vier-Augen)', 'Getestet', 'Dokumentation aktualisiert', 'Vom Product Owner abgenommen'],
    dor: ['Als User Story formuliert (wer, was, wozu)', 'Akzeptanzkriterien beschrieben', 'Geschätzt (Story Points)', 'Abhängigkeiten und Zulieferungen geklärt', 'Passt in einen Sprint'] };
}
function ecTiefe(u) { const v = +(u && u.tiefe); return v >= 5 && v <= 100 ? v : 50; }
function ecScLevel(v) { return v <= 25 ? 1 : (v <= 50 ? 2 : (v <= 75 ? 3 : 4)); }
function ecScFeat(v) { const L = ecScLevel(v); return { L, sp: L >= 2, ziel: L >= 2, velo: L >= 2, burn: L >= 3, daily: L >= 3, retro: L >= 3, pgoal: L >= 3, dod: L >= 3, dor: L >= 3, dodCheck: L >= 4, usFormat: L >= 4, estReq: L >= 4, roles: L >= 4 }; }
function ecScSprints(u) {
  if (u.scrum) return (u.scrum.sprints || []).map(sp => ({ id: sp.id, sc: true, name: 'Sprint ' + sp.nr, start: sp.start, end: sp.end, desc: sp.ziel || '', status: sp.status }));
  return (u.tree || []).filter(n => n.type === 'phase').slice().sort((a, b) => (a.start < b.start ? -1 : 1));
}
// ---------- Rechte nach Rolle (REQ-SCRUM-014) ----------
// u.scrum.rechte = { aktion: ['po'|'sm'|'dev'|'andere', …] }; fehlt sie, gilt „Lehrbuch“. Die Projektleitung steht nie darin: sie darf immer alles.
// Dieselbe Logik wie server/regeln.py (ScrumRollen): Die Tabelle gilt, sobald ein Product Owner eingetragen ist UND (Tabelle gespeichert ODER Methodentreue > 75 %).
const EC_SC_AKT = [['ordnen', 'Backlog ordnen', 'ordnen'], ['story', 'Stories anlegen und bearbeiten', 'Stories pflegen'], ['ak', 'Akzeptanzkriterien pflegen', 'Akzeptanzkriterien'], ['schaetzen', 'Story Points schätzen', 'schätzen'],
  ['tasks', 'Stories in Tasks zerlegen, Tasks übernehmen', 'Tasks'], ['planen', 'Story in den Sprint holen, Sprint anlegen und starten', 'Sprint planen'], ['ziel', 'Produkt- und Sprintziel setzen', 'Ziele setzen'],
  ['abnehmen', 'Abnehmen (Done)', 'abnehmen'], ['beenden', 'Sprint beenden (Review)', 'Sprint beenden'], ['rollen', 'Rollen und Rechte ändern', 'Rechte ändern']];
const EC_SC_ROL = [['po', 'Product Owner'], ['sm', 'Scrum Master'], ['dev', 'Entwicklungsteam'], ['andere', 'Übrige Mitglieder']];
// Muss genau SCRUM_LEHRBUCH in server/regeln.py entsprechen (prüft check_real.js und server/tests/test_scrum_lehrbuch.py).
const EC_SC_LEHRBUCH = { ordnen: ['po'], story: ['po', 'dev'], ak: ['po'], schaetzen: ['dev'], tasks: ['dev'], planen: ['po', 'dev'], ziel: ['po'], abnehmen: ['po'], beenden: ['po', 'sm'], rollen: ['po'] };
const EC_SC_GRUND = { ordnen: 'Das Product Backlog ordnen', story: 'Stories anlegen und bearbeiten', ak: 'Akzeptanzkriterien pflegen', schaetzen: 'Story Points schätzen', tasks: 'Stories in Tasks zerlegen und Tasks übernehmen',
  planen: 'Sprint Planning (Story in den Sprint holen, Sprint anlegen und starten)', ziel: 'Produkt- und Sprintziel setzen', abnehmen: 'Abnehmen (Done)', beenden: 'Den Sprint beenden (Review)', rollen: 'Scrum-Rollen, Rechte und Methodentreue ändern' };
function ecScRechteOK(r) { return !!r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).every(k => EC_SC_AKT.some(a => a[0] === k) && Array.isArray(r[k]) && r[k].every(x => EC_SC_ROL.some(q => q[0] === x))); }
function ecScTab(sc) { const t = {}; EC_SC_AKT.forEach(([k]) => { t[k] = EC_SC_LEHRBUCH[k].slice(); }); if (sc && ecScRechteOK(sc.rechte)) Object.keys(sc.rechte).forEach(k => { t[k] = sc.rechte[k].slice(); }); return t; }
function ecScLehrbuch() { const t = {}; EC_SC_AKT.forEach(([k]) => { t[k] = EC_SC_LEHRBUCH[k].slice(); }); return t; }
function ecScLocker() { const t = {}; EC_SC_AKT.forEach(([k]) => { t[k] = EC_SC_ROL.map(q => q[0]); }); return t; }
function ecScLeitung(u, kz) { if (!u || !u.key) return false; return kz === 'Du' ? ecArbLeitung(u.key) : (PL_OF[u.key] || 'Du') === kz; }
// u = Projekt (oder Plan-Element als Projekt verkleidet: scrum, tiefe, members); kz = 'Du' oder Kürzel
function ecScCtx(u, kz) {
  const sc = (u && u.scrum) || {}, ro = sc.rollen || {}, po = ro.po || '', sm = ro.sm || '', mem = ((u && u.members) || ['Du']).filter(m => typeof m === 'string' && m).slice(0, 12), devs = mem.filter(m => m !== po && m !== sm);
  const expl = ecScRechteOK(sc.rechte), tie = ecTiefe(u), meine = [];
  if (kz && kz === po) meine.push('po');
  if (kz && kz === sm) meine.push('sm');
  if (devs.includes(kz) || (!devs.length && kz !== sm)) meine.push('dev');
  if (!meine.length) meine.push('andere');
  return { po, sm, devs, expl, tab: ecScTab(sc), an: !!po && (expl || tie > 75), meine, lead: ecScLeitung(u, kz) };
}
function ecScDarf(u, kz, aktion) { const c = ecScCtx(u, kz); if (!c.an || c.lead) return true; return (c.tab[aktion] || []).some(r => c.meine.includes(r)); }
// Seitenfeld einer User Story oder eines Tasks: Rechte nach Rolle, Methodentreue, Sprint und Definition of Done (gleiche Auflösung wie ecScrum2, auch im Hybrid-Element). null = kein Scrum
function ecScPanelInfo(app, x) {
  const st = x && x.usOf ? TASK[x.usOf] : x; if (!st) return null;
  const U0 = (app.state.uprojs || []).find(z => z.name === st.proj); if (!U0) return null;
  let EN = null;
  if (U0.hybrid) { const a = st.ms && NODE[st.ms] ? ecArbOf(NODE[st.ms]) : null; if (!a || a.k !== 'scrum' || !a.from) return null; EN = a.from; }
  else if (!/Scrum/.test(U0.model || '')) return null;
  const u = EN ? Object.assign({}, U0, { scrum: EN.scrum && !ecScRechteOK(EN.scrum.rechte) && U0.scrum && ecScRechteOK(U0.scrum.rechte) ? Object.assign({}, EN.scrum, { rechte: U0.scrum.rechte }) : EN.scrum, tiefe: EN.tiefe || U0.tiefe, tree: [] }) : U0;
  const sc = Object.assign(ecScDefault(), u.scrum || {}), uu = Object.assign({}, u, { scrum: sc }), F = ecScFeat(ecTiefe(u)), RC = ecScCtx(uu, 'Du'), rr = {};
  EC_SC_AKT.forEach(([k]) => { rr[k] = ecScDarf(uu, 'Du', k); });
  const my = !RC.an ? '' : (RC.lead ? ['Projektleitung'] : []).concat(RC.meine.map(r => ({ po: 'Product Owner', sm: 'Scrum Master', dev: 'Entwicklungsteam', andere: 'Übriges Mitglied' })[r])).join(' und ');
  return { rr, F, dod: sc.dod || [], sprint: (sc.sprints || []).find(z => z.id === st.sprint) || null, grund: k => ecScGrund(uu, k) + (my ? ' Deine Rolle: ' + my + '.' : '') };
}
// „Das dürfen: …“ – nennt Rollen und Personen, damit klar ist, wen man fragen kann
function ecScGrund(u, aktion) {
  const c = ecScCtx(u, 'Du'), nm = m => (m === 'Du' ? 'du' : m), wer = [];
  EC_SC_ROL.forEach(([r, l]) => { if (!(c.tab[aktion] || []).includes(r)) return; const n = ({ po: [c.po], sm: [c.sm], dev: c.devs, andere: [] })[r].filter(Boolean).map(nm); wer.push(l + (n.length ? ' (' + n.join(', ') + ')' : '')); });
  wer.push('die Projektleitung');
  return EC_SC_GRUND[aktion] + ' dürfen: ' + wer.join(', ') + '.';
}
// Hybrid: Ein Plan-Element aus einem Scrum-Teil herauslösen (löschen oder unter ein anderes Eltern-Element ziehen) braucht dieselben Rechte wie eine Änderung im
// Scrum-Teil (Server: regeln.py, _scrum_heraus_im_plan). dest = neues Eltern-Element (null = oberste Ebene), 'del' = löschen. Rückgabe: Meldung oder '' (erlaubt).
function ecScLeave(app, nid, dest) {
  const n = NODE[nid]; if (!n) return '';
  const a = ecArbOf(n); if (a.k !== 'scrum' || !a.from) return '';
  const U0 = app.nodeOwner ? app.nodeOwner(nid) : null; if (!U0 || !U0.hybrid) return '';
  if (dest !== 'del' && a.from !== n) { const b = dest ? ecArbOf(dest) : null; if (b && b.k === 'scrum' && b.from === a.from) return ''; }
  if (dest !== 'del' && a.from === n) return '';
  const EN = a.from, akt = EN === n ? 'rollen' : 'story';
  const u = Object.assign({}, U0, { scrum: EN.scrum && !ecScRechteOK(EN.scrum.rechte) && U0.scrum && ecScRechteOK(U0.scrum.rechte) ? Object.assign({}, EN.scrum, { rechte: U0.scrum.rechte }) : EN.scrum, tiefe: EN.tiefe || U0.tiefe, tree: [] });
  const uu = Object.assign({}, u, { scrum: Object.assign(ecScDefault(), u.scrum || {}) });
  if (ecScDarf(uu, 'Du', akt)) return '';
  return 'Aus einem Scrum-Teil herausschieben darf nur, wer dort auch ändern darf. ' + ecScGrund(uu, akt);
}
// Tabelle „Rechte nach Rolle“: Zeilen = Aktionen, Spalten = Rollen (Projektleitung fest ✓); schmal als Karte je Rolle. Bearbeiten nur mit dem Recht „Rollen und Rechte ändern“.
function ecScRechteUI(app, uu, t, accent, save, wer, hybrid, openSettings) {
  const c = ecScCtx(uu, 'Du'), edit = ecScDarf(uu, 'Du', 'rollen'), tab = c.tab, nm = m => (m === 'Du' ? 'du' : m), key = hybrid ? 'scMsg' : 'setMsg';
  const names = { po: c.po ? nm(c.po) : 'noch niemand', sm: c.sm ? nm(c.sm) : 'noch niemand', dev: c.devs.map(nm).join(', ') || 'alle außer dem Scrum Master', andere: 'alle übrigen Mitglieder' };
  const order = EC_SC_ROL.map(q => q[0]);
  const speichern = (neu, m) => save(x => { if (neu === null) delete x.scrum.rechte; else x.scrum.rechte = neu; return x; }, { [key]: m });
  // Mit Rückgängig: merkt sich die eigene gespeicherte Tabelle (bei Hybrid die des Elements, nicht die geerbte) und stellt sie wieder her.
  const mitRueck = (neu, m) => { let alt; save(x => { alt = x.scrum.rechte; if (neu === null) delete x.scrum.rechte; else x.scrum.rechte = neu; return x; }, { [key]: m });
    const toast = window.ecMenu && window.ecMenu.toast; if (toast) toast(m, { l: '↶ Rückgängig', run: () => save(x => { if (alt === undefined) delete x.scrum.rechte; else x.scrum.rechte = alt; return x; }, { [key]: 'Rückgängig: Die Rechtetabelle ist wieder wie vorher.' }) }); };
  // Zurücksetzen = genau der Lehrbuch-Stand: alle zehn Aktionen ausdrücklich gespeichert (so gilt die Tabelle sofort, auch bei niedriger Methodentreue,
  // und ein Scrum-Element im Hybrid-Projekt erbt nicht mehr die Tabelle des Projekts). Vorher fragt die App nach.
  const zuruecksetzen = () => { const tun = () => mitRueck(ecScLehrbuch(), 'Zurückgesetzt: ' + wer + ' hat wieder genau die Rechte nach Lehrbuch.'), md = window.ecMenu && window.ecMenu.modal;
    if (!md) return tun();
    md('Alle Rechte auf Lehrbuch zurücksetzen?', b => { const d = document.createElement('div'); d.style.cssText = 'overflow-wrap:anywhere'; d.textContent = wer + ': Die Tabelle „Rechte nach Rolle“ wird auf die Vorgabe nach Lehrbuch gesetzt. Deine Änderungen daran gehen dabei verloren. Du kannst es danach rückgängig machen.'; b.appendChild(d); },
      [{ l: 'Abbrechen' }, { l: 'Ja, zurücksetzen', primary: true, run: tun }]); };
  const sperre = () => app.setState({ [key]: ecScGrund(uu, 'rollen') + ' Du kannst die Tabelle nur lesen.' });
  const kopie = () => { const k = {}; EC_SC_AKT.forEach(([a]) => { k[a] = tab[a].slice(); }); return k; };
  const zelle = (aktion, label, rolle) => { const on = tab[aktion].includes(rolle), rl = EC_SC_ROL.find(q => q[0] === rolle)[1];
    return { aria: rl + ': ' + label, pressed: on ? 'true' : 'false', mark: on ? '✓' : '', bg: on ? t.soft : t.surface, bd: on ? accent : t.strong, dis: edit ? 'false' : 'true', op: edit ? '1' : '0.7',
      go: () => { if (!edit) return sperre(); const next = on ? tab[aktion].filter(r => r !== rolle) : tab[aktion].concat([rolle]), k = kopie(); k[aktion] = order.filter(r => next.includes(r));
        speichern(k, rl + (on ? ' darf nicht mehr: ' : ' darf jetzt: ') + label + '.'); } }; };
  const fest = (label) => ({ aria: 'Projektleitung: ' + label + ' (immer erlaubt)', pressed: 'true', mark: '✓', bg: t.surface2, bd: t.border, dis: 'true', op: '0.8', go: () => app.setState({ [key]: 'Die Projektleitung darf immer alles. Das lässt sich nicht abschalten.' }) });
  const rows = EC_SC_AKT.map(([a, l]) => ({ label: l, cells: [zelle(a, l, 'po'), zelle(a, l, 'sm'), zelle(a, l, 'dev'), fest(l), zelle(a, l, 'andere')] }));
  const cols = [['po', 'Product Owner'], ['sm', 'Scrum Master'], ['dev', 'Entwicklungs­team'], [null, 'Projektleitung'], ['andere', 'Übrige Mitglieder']].map(([r, l]) => ({ label: l, sub: r ? names[r] : 'immer alles' }));
  const cards = cols.map((col, ci) => ({ label: col.label.replace('­', ''), sub: col.sub, items: rows.map(r => Object.assign({ label: r.label }, r.cells[ci])) }));
  const gilt = c.an ? 'Die Tabelle gilt jetzt.' : (!c.po ? 'Die Tabelle gilt, sobald ein Product Owner eingetragen ist (Planung › Scrum Team).' : 'Ohne eigene Tabelle gilt Lehrbuch erst ab Methodentreue über 75 %. Sobald du hier etwas änderst, gilt die Tabelle sofort.');
  const vorgabe = (lbl, aria, neu, m) => ({ label: lbl, aria, go: () => (edit ? mitRueck(neu, m) : sperre()), dis: edit ? 'false' : 'true', op: edit ? '1' : '0.6' });
  return { has: true, hybrid: !!hybrid, showHere: !!hybrid, showLink: !hybrid, canEdit: edit, cols, rows, cards, gilt,
    intro: wer + ': Wer darf was? ' + (hybrid ? 'Hat dieses Element keine eigene Tabelle, gilt die des Projekts, sonst Lehrbuch. ' : '') + 'Die Projektleitung darf immer alles.',
    hint: edit ? '' : ecScGrund(uu, 'rollen') + ' Du kannst die Tabelle nur lesen.', hasHint: !edit,
    // Zwei Knöpfe: „Auf Lehrbuch zurücksetzen“ (mit Rückfrage und Rückgängig) und „Locker“ (alle dürfen alles)
    presets: [{ label: 'Auf Lehrbuch zurücksetzen', aria: 'Alle Rechte auf Lehrbuch zurücksetzen', go: () => (edit ? zuruecksetzen() : sperre()), dis: edit ? 'false' : 'true', op: edit ? '1' : '0.6' },
      vorgabe('Locker', 'Vorgabe Locker übernehmen: alle dürfen alles', ecScLocker(), 'Vorgabe Locker übernommen: alle Mitglieder dürfen alles.')],
    openSettings, openLabel: 'Rechte nach Rolle: Projekteinstellungen › Vorgehensmodell' };
}
function ecSaveU(app, key, fn, extra) {
  app.setState(Object.assign({ uprojs: (app.state.uprojs || []).map(x => (x.key === key ? fn(Object.assign({}, x, { scrum: Object.assign({}, x.scrum || ecScDefault()) })) : x)) }, extra || {}));
}
// ---------- Hybrid: Arbeitsweise je Plan-Element (REQ-HYB-001/002/005) ----------
// n.arbeit = 'liste' | 'kanban' | 'scrum' | 'spirale'; ohne Angabe erbt das Element vom Eltern-Element, sonst Liste.
// EC_ARB steht in 00_konstanten.js (gilt auch in der Vorschau). Alte Daten mit arbeit: 'wasserfall' zählen als nicht gesetzt.
function ecArbOf(n) { let x = n; while (x) { if (x.arbeit && EC_ARB[x.arbeit]) return { k: x.arbeit, own: x === n, from: x }; x = NODE[PARENT[x.id]]; } return { k: 'liste', own: false, from: null }; }
function ecArbTasks(nid) { return TASKS.filter(x => ecInNode(x, nid)); }
// Wer die Arbeitsweise festlegt: nur die Projektleitung (Owner oder eingetragene Projektleitung), nicht Bearbeiter
function ecArbLeitung(pk) { const r = (PMEMBERS[pk] || []).find(x => x[0] === 'Du'); return (PL_OF[pk] || 'Du') === 'Du' || !!(r && r[1] === 'Owner'); }
// Läuft das Element schon? Dann ist die Arbeitsweise gesperrt (nur Korrektur einer Fehlauswahl)
function ecArbStarted(app, n) { return !!n && (n.start <= TODAY_ISO || ecArbTasks(n.id).some(x => app.isDone(x) || app.catOf(x, app.bucketOf(x)) === 'aktiv')); }
// ---------- Spirale (einfach): Runden mit vier Schritten, geführt ----------
// Daten je Runde (Zyklus-Knoten z, z.spz = Nummer): ziele [{ t, ok }], risiken [{ t, lvl: ''|'niedrig'|'mittel'|'hoch', ok }], pos (aktueller Schritt 1–4),
// done, review ('weiter'|'anpassen'|'ende'), von (Nummer der Vorrunde). Schritt-Knoten (spq 1–4): done = Schritt abgeschlossen.
// Alte Daten ohne pos: der erste Schritt ohne done ist der aktuelle. Aufgaben der Runde: Aufgaben mit ms am Zyklus oder an einem seiner Schritte.
const EC_SP_KURZ = ['Ziele festlegen', 'Risiken analysieren', 'Entwickeln und testen', 'Nächste Runde planen'];
const EC_SP_LANG = ['Ziele festlegen', 'Risiken analysieren und Prototyp bauen', 'Entwickeln und testen', 'Nächste Runde planen'];
const EC_SP_FARBE = ['#0F6CBD', '#B26A00', '#107C10', '#7A3FB0'];
const EC_SP_SATZ = ['Lege fest, was diese Runde erreichen soll. Zwei bis fünf Ziele reichen.', 'Überlege, was schiefgehen kann, und bewerte jedes Risiko. Bei großer Unsicherheit baust du einen kleinen Prototyp.', 'Arbeite die Aufgaben dieser Runde ab und teste das Ergebnis.', 'Schau zurück: Was hat geklappt, was nicht? Danach startest du die nächste Runde.'];
const EC_SP_LVL = [['niedrig', 'Niedrig', '#107C10'], ['mittel', 'Mittel', '#B26A00'], ['hoch', 'Hoch', '#C50F1F']];
// Gate gilt als erledigt, wenn es abgehakt ist oder mit „Bestanden“ bzw. „Auflage“ bewertet wurde; „Nicht bestanden“ zählt nie
function ecGateOk(s, g, st) { const all = Object.assign({}, s.upGate || {}, s.gateRes || {}), v = all[g.id], r = v ? String(v.r || v) : ''; if (/nicht|nein/.test(r)) return false; return !!r || st === 'erledigt'; }
function ecSpSteps(z) { return (z.children || []).filter(k => k.spq).sort((a, b) => a.spq - b.spq); }
function ecSpClosed(z) { const q = ecSpSteps(z); return !!z.done || (q.length > 0 && q.every(k => k.done)); }
function ecSpPos(z) { if (z.pos >= 1 && z.pos <= 4) return z.pos; const i = ecSpSteps(z).findIndex(k => !k.done); return i < 0 ? 4 : i + 1; }
function ecSpKey(pk, nid) { return pk + '|' + (nid || ''); }
function ecSpCan(app, pk) { return !!(app.canPlan(pk) || PL_OF[pk] === 'Du'); }
// Spirale: Runden eines Elements (oder oberste Ebene des Projekts), jede Runde mit ihren vier Schritten
function ecSpScope(app, pk, nid) { const u = (app.state.uprojs || []).find(x => x.key === pk); if (!u) return null;
  const list = nid ? ((NODE[nid] && NODE[nid].children) || []) : (u.tree || []), cyc = list.filter(n => n.spz).sort((a, b) => (a.spz - b.spz)), cur = cyc.find(z => !ecSpClosed(z)) || null;
  cyc.forEach(z => { if (/^Zyklus \d+$/.test(z.name || '')) z.name = 'Runde ' + z.spz; if (z.kindLabel === 'Zyklus') z.kindLabel = 'Runde'; });  // ältere Projekte: „Runde“ statt „Zyklus“
  return { u, host: nid ? NODE[nid] : null, cur, ende: !cur && cyc.length > 0 && cyc[cyc.length - 1].review === 'ende',
    cycles: cyc.map(z => { const q = ecSpSteps(z), done = ecSpClosed(z), pos = done ? 4 : ecSpPos(z); return { z, q, done, pos, act: z === cur ? (q[pos - 1] || null) : null }; }) }; }
// Aufgaben einer Runde: Stunden (Schätzung), erledigte Stunden, Kosten (falls an den Aufgaben vorhanden)
function ecSpStats(app, u, z) { const L = TASKS.filter(x => x.proj === u.name && ecInNode(x, z.id)), w = x => (+x.est > 0 ? +x.est : 0), rate = ecRate(u), h = L.reduce((s, x) => s + w(x), 0);
  // pers: Personalaufwand = Stunden × Stundensatz aus den Projekteinstellungen (0, wenn kein Satz gesetzt ist)
  return { L, h, hd: L.filter(x => app.isDone(x)).reduce((s, x) => s + w(x), 0), cost: L.reduce((s, x) => s + (+x.cost > 0 ? +x.cost : 0), 0), rate, pers: rate * h, open: L.filter(x => !app.isDone(x)) }; }
function ecSpQOf(z, x) { let m = x.ms; while (m && m !== z.id) { const n = NODE[m]; if (n && n.spq) return n.spq; m = PARENT[m]; } return 0; }
function ecSpSave(app, msg, extra) { app.setState(Object.assign({ uprojs: (app.state.uprojs || []).slice(), rev: (app.state.rev || 0) + 1, spMsg: msg || '' }, extra || {})); }
function ecSpMake(app, pk, nid, opts) { opts = opts || {}; const sc = ecSpScope(app, pk, nid); if (!sc) return null;
  const cyc = sc.cycles.map(x => x.z), last = cyc[cyc.length - 1], host = sc.host, nr = (last ? last.spz : 0) + 1, prefix = host ? host.id : pk;
  let a, b; if (last) { const len = opts.len > 0 ? Math.min(365, Math.round(opts.len)) : Math.max(7, dd(D(last.start), D(last.end)) + 1); a = last.end >= TODAY_ISO ? ecAddIso(last.end, 1) : TODAY_ISO; b = ecAddIso(a, len - 1); } else { a = host ? host.start : sc.u.start; b = host ? host.end : ecAddIso(a, 27); }
  const z = ecSpZyklus(prefix, nr, a, b); let ext = ''; z.pos = 1; z.ziele = opts.ziele || []; z.risiken = opts.risiken || []; if (opts.von) z.von = opts.von;
  if (host) { z.children.forEach(k => { k.owner = host.owner || 'Du'; }); z.owner = host.owner || 'Du'; host.children = (host.children || []).concat([z]);
    for (let p = host; p; p = NODE[PARENT[p.id]]) if (p.end < b) { p.end = b; ext = ' Der Zeitraum von „' + host.name + '“ reicht jetzt bis ' + fmt(D(b)) + D(b).getFullYear() + '.'; } }
  else { sc.u.tree.push(z); sc.u.tree.sort((x, y) => (x.start < y.start ? -1 : 1)); }
  (function reg(n, par) { NODE[n.id] = n; PARENT[n.id] = par; (n.children || []).forEach(k => reg(k, n.id)); })(z, host ? host.id : null);
  return { z, msg: 'Runde ' + nr + ' ist angelegt: ' + fmt(D(a)) + ' – ' + fmt(D(b)) + '.' + ext }; }
function ecSpNext(app, pk, nid, quiet, opts) { const r = ecSpMake(app, pk, nid, opts); if (!r) return; if (quiet) return r.msg; ecSpSave(app, r.msg, { pnMsg: r.msg, akMsg: r.msg, spSel: Object.assign({}, app.state.spSel, { [ecSpKey(pk, nid)]: { r: r.z.spz, q: 0 } }) }); }
// einen Schritt weiter (d = 1) oder zurück (d = -1); nach Schritt 4 öffnet sich der Dialog „Nächste Runde“
function ecSpStep(app, pk, nid, d) { if (!ecSpCan(app, pk)) return; const sc = ecSpScope(app, pk, nid), c = sc && sc.cycles.find(x => x.z === sc.cur); if (!c) return;
  if (d > 0) { if (c.pos >= 4) return app.setState({ spDlg: { key: ecSpKey(pk, nid), ch: 'weiter', pz: {}, pr: {}, pa: {}, add: '', len: '' } }); c.q[c.pos - 1].done = true; c.z.pos = c.pos + 1; }
  else { if (c.pos <= 1) return; c.z.pos = c.pos - 1; c.q[c.z.pos - 1].done = false; }
  ecSpSave(app, '', { spSel: Object.assign({}, app.state.spSel, { [ecSpKey(pk, nid)]: { r: c.z.spz, q: 0 } }) }); }
// Runde abschließen: Überblick, was in die nächste Runde mitgenommen wird
function ecSpFinish(app, pk, nid) { if (!ecSpCan(app, pk)) return; const sc = ecSpScope(app, pk, nid), dl = app.state.spDlg; if (!sc || !dl) return;
  const c = sc.cycles.find(x => x.z === sc.cur) || sc.cycles[sc.cycles.length - 1]; if (!c) return; const z = c.z, st = ecSpStats(app, sc.u, z), ch = dl.ch;
  const onZ = i => (dl.pz[i] === undefined ? !(z.ziele[i] && z.ziele[i].ok) : dl.pz[i]), onR = i => (dl.pr[i] === undefined ? true : dl.pr[i]), onA = id => (dl.pa[id] === undefined ? true : dl.pa[id]);
  z.done = true; z.pos = 4; c.q.forEach(k => { k.done = true; }); z.review = ch;
  if (ch === 'ende') return ecSpSave(app, 'Die Spirale ist beendet. Runde ' + z.spz + ' war die letzte.', { spDlg: null });
  const ziele = (z.ziele || []).filter((g, i) => onZ(i)).map(g => ({ t: g.t, ok: false })).concat(dl.add && dl.add.trim() ? [{ t: dl.add.trim(), ok: false }] : []);
  const risiken = (z.risiken || []).filter((r, i) => !r.ok && onR(i)).map(r => ({ t: r.t, lvl: r.lvl || '', ok: false })), len = ch === 'anpassen' ? parseInt(dl.len, 10) : 0;
  // vorab angelegte Folgerunde (z. B. aus der Vorlage) weiterverwenden statt eine neue dahinter anzuhängen
  const nx = sc.cycles.find(c => c.z.spz > z.spz && !c.done), has = (l, t) => (l || []).some(g => g.t === t);
  const r = nx ? { z: nx.z } : ecSpMake(app, pk, nid, { ziele, risiken, len: len > 0 ? len : 0, von: z.spz }); if (!r) return;
  if (nx) { const y = nx.z; y.ziele = (y.ziele || []).concat(ziele.filter(g => !has(y.ziele, g.t))); y.risiken = (y.risiken || []).concat(risiken.filter(g => !has(y.risiken, g.t))); y.von = z.spz; if (!y.pos) y.pos = 1;
    if (len > 0) { y.end = ecAddIso(y.start, Math.min(365, len) - 1); ecSpSteps(y).forEach(k => { if (k.end > y.end) k.end = y.end; if (k.start > y.end) k.start = y.end; }); } }
  // mitgenommene Aufgaben hängen am Schritt 3 der neuen Runde und werden dort fällig, statt sofort überfällig zu sein
  const mv = st.open.filter(x => onA(x.id)), q3 = ecSpSteps(r.z)[2]; mv.forEach(x => { x.ms = q3.id; if (!x.due || x.due < q3.start || x.due > q3.end) x.due = q3.end; });
  const msg = 'Runde ' + z.spz + ' ist abgeschlossen. Runde ' + r.z.spz + ' startet mit ' + ziele.length + (ziele.length === 1 ? ' Ziel, ' : ' Zielen, ') + risiken.length + (risiken.length === 1 ? ' Risiko' : ' Risiken') + ' und ' + mv.length + (mv.length === 1 ? ' Aufgabe' : ' Aufgaben') + '.';
  ecSpSave(app, msg, { spDlg: null, pnMsg: msg, akMsg: msg, spSel: Object.assign({}, app.state.spSel, { [ecSpKey(pk, nid)]: { r: r.z.spz, q: 0 } }) }); }
// Spiralgrafik: archimedische Spirale von innen nach außen, vier Schritte je Umlauf (links oben beginnend, im Uhrzeigersinn)
function ecSpiralUI(app, pk, nid, t, accent) {
  const sc = ecSpScope(app, pk, nid), none = { none: true, hasCyc: false, noCyc: false, segs: [], wedges: [], marks: [], qlabs: [], legend: [], cycles: [], title: '', sub: '', box: {}, dlg: { open: false }, help: {}, det: {}, canAdd: false };
  if (!sc) return none;
  const cyc = sc.cycles, n = cyc.length, can = ecSpCan(app, pk), key = ecSpKey(pk, nid), host = sc.host, st = app.state, dk = t.bg === '#1B1B1B';
  const f = v => Math.round(v * 10) / 10, W = 560, C = 280, R0 = 34, RM = 236, nR = Math.max(n, 1), tot3 = Math.max(n + 1, 3), kk = (RM - R0) / tot3, sw = Math.max(5, Math.min(14, kk * 0.45)), pc = v => f(v / W * 100) + '%';
  const P = tt => { const r = R0 + kk * tt, a = (180 + 360 * tt) * Math.PI / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const line = (t1, t2) => { const m = Math.max(4, Math.ceil((t2 - t1) * 40)); let d = ''; for (let i = 0; i <= m; i++) { const p = P(t1 + (t2 - t1) * i / m); d += (i ? ' L' : 'M') + f(p[0]) + ' ' + f(p[1]); } return d; };
  const wedge = j => { const a1 = (180 + 90 * j) * Math.PI / 180, a2 = a1 + Math.PI / 2, Rw = 262; return 'M' + C + ' ' + C + ' L' + f(C + Rw * Math.cos(a1)) + ' ' + f(C + Rw * Math.sin(a1)) + ' A' + Rw + ' ' + Rw + ' 0 0 1 ' + f(C + Rw * Math.cos(a2)) + ' ' + f(C + Rw * Math.sin(a2)) + ' Z'; };
  const hl = h => (Math.round(h * 10) / 10).toLocaleString('de-DE') + ' h', eur = v => Math.round(v).toLocaleString('de-DE') + ' €', eurH = v => v.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' € je Stunde';
  const cur = sc.cur, curC = cyc.find(c => c.z === cur) || null, last = cyc[n - 1] || null, S = st.spSel && st.spSel[key];
  const selC = (S && cyc.find(c => c.z.spz === S.r)) || curC || last, selQ = S && selC && S.r === selC.z.spz && S.q ? S.q : 0;
  const setSel = (r, q) => app.setState({ spSel: Object.assign({}, st.spSel, { [key]: { r, q } }) });
  const stOf = (c, j) => (c.done ? 'fertig' : (cur === c.z ? (j + 1 < c.pos ? 'fertig' : (j + 1 === c.pos ? 'jetzt' : 'offen')) : 'offen')), SL = { fertig: 'erledigt', jetzt: 'jetzt dran', offen: 'noch offen' };
  const foc = id => setTimeout(() => { const e = typeof document !== 'undefined' && document.getElementById ? document.getElementById(id) : null; if (e && e.focus) e.focus(); }, 60);
  const act = fn => () => { if (can) fn(); };
  // ----- Grafik -----
  const wedges = [0, 1, 2, 3].map(j => ({ d: wedge(j), fill: EC_SP_FARBE[j] + (dk ? '38' : '1F') }));
  const markT = curC && curC.pos <= 2 ? 0.75 : 0.25;  // Marken liegen auf der Achse, die vom Punkt „Du bist hier“ abgewandt ist
  const segs = [], marks = []; const stats = cyc.map(c => ecSpStats(app, sc.u, c.z));
  cyc.forEach((c, i) => { c.q.forEach((q, j) => { const s = stOf(c, j), isSel = selC === c && selQ === j + 1;
      segs.push({ d: line(i + j / 4, i + (j + 1) / 4), hit: String(Math.max(sw + 12, 24)), col: s === 'fertig' ? GREEN : (s === 'jetzt' ? accent : t.strong), sw: String(f(s === 'jetzt' ? sw * 1.3 : sw)), op: s === 'offen' ? '0.55' : '1', sel: isSel, halo: String(f(sw + 7)), haloCol: t.text,
        aria: 'Runde ' + c.z.spz + ', Schritt ' + (j + 1) + ': ' + EC_SP_KURZ[j] + ', ' + SL[s] + '. Aufgaben dieses Schritts anzeigen', go: () => setSel(c.z.spz, isSel ? 0 : j + 1), key: e => { if (e && (e.key === 'Enter' || e.key === ' ')) { if (e.preventDefault) e.preventDefault(); setSel(c.z.spz, isSel ? 0 : j + 1); } } }); });
    const p = P(i + markT), sx = stats[i]; marks.push({ x: pc(p[0]), y: pc(p[1] + (markT > 0.5 ? 1 : -1) * (sw / 2 + 13)), label: 'R' + c.z.spz + ' · ' + hl(sx.h) + (sx.rate > 0 && sx.h > 0 ? ' · ' + eur(sx.pers) : (sx.cost > 0 ? ' · ' + eur(sx.cost) : '')), title: 'Runde ' + c.z.spz + ': ' + hl(sx.h) + ' geschätzt, davon ' + hl(sx.hd) + ' erledigt' + (sx.rate > 0 && sx.h > 0 ? ', Personalaufwand ' + eur(sx.pers) + ' (' + hl(sx.h) + ' × ' + eurH(sx.rate) + '; Quelle: Stundensatz aus den Projekteinstellungen)' : '') + (sx.cost > 0 ? ', Kosten ' + eur(sx.cost) : '') + '. Antippen zeigt die Runde.',
      bd: selC === c ? accent : t.strong, bg: t.surface, go: () => setSel(c.z.spz, 0) }); });
  let dot = null, tag = null;
  if (curC) { const ci = cyc.indexOf(curC), p = P(ci + (curC.pos - 1) / 4 + 0.125), dx = p[0] - C, dy = p[1] - C, ln = Math.hypot(dx, dy) || 1; dot = { cx: f(p[0]), cy: f(p[1]), r: String(f(Math.max(8, sw * 0.85))), r2: String(f(Math.max(8, sw * 0.85) + 6)) }; tag = { x: pc(p[0] + dx / ln * 40), y: pc(p[1] + dy / ln * 40) }; }
  const where = curC ? 'Runde ' + curC.z.spz + ' · ' + EC_SP_KURZ[curC.pos - 1] : (sc.ende ? 'Spirale beendet' : (n ? 'Alle Runden abgeschlossen' : 'Noch keine Runde'));
  const qpos = ['left: 0; top: 0', 'right: 0; top: 0', 'right: 0; bottom: 0', 'left: 0; bottom: 0'];
  const qlabs = EC_SP_KURZ.map((nm, j) => ({ n: String(j + 1), name: nm, pos: qpos[j], col: EC_SP_FARBE[j] }));
  const legend = EC_SP_KURZ.map((nm, j) => ({ n: String(j + 1), name: nm, col: EC_SP_FARBE[j], on: selQ === j + 1, bd: selQ === j + 1 ? t.text : t.border, go: () => selC && setSel(selC.z.spz, selQ === j + 1 ? 0 : j + 1), aria: 'Nur Schritt ' + (j + 1) + ' ' + nm + ' zeigen' }));
  // ----- Was jetzt? -----
  const gi = z => (z.ziele || []), ri = z => (z.risiken || []);
  let btn = '', go = null, say = '', skipL = '', skip = null, backL = '', back = null, info = '';
  if (!n) { say = 'Noch keine Runde. Starte die erste Runde der Spirale.'; btn = 'Ziele der ersten Runde festlegen'; go = () => { ecSpNext(app, pk, nid); foc('sp-ziel'); }; }
  else if (!curC) { say = sc.ende ? 'Du hast die Spirale nach Runde ' + n + ' beendet.' : 'Alle Runden sind abgeschlossen.'; btn = sc.ende ? 'Doch weiter: nächste Runde starten' : 'Nächste Runde starten'; go = () => app.setState({ spDlg: { key, ch: 'weiter', pz: {}, pr: {}, pa: {}, add: '', len: '' } }); }
  else { const z = curC.z, pos = curC.pos, cs = stats[cyc.indexOf(curC)], adv = () => ecSpStep(app, pk, nid, 1); say = EC_SP_SATZ[pos - 1];
    if (pos === 1) { if (!gi(z).length) { btn = z.spz === 1 ? 'Ziele der ersten Runde festlegen' : 'Ziele dieser Runde eintragen'; go = () => foc('sp-ziel'); skipL = 'Ohne Ziele weiter'; skip = adv; } else { btn = 'Weiter zu: ' + EC_SP_KURZ[1]; go = adv; } }
    else if (pos === 2) { if (!ri(z).length) { btn = 'Risiken eintragen'; go = () => foc('sp-risiko'); skipL = 'Ohne Risiken weiter'; skip = adv; } else if (ri(z).some(r => !r.lvl)) { btn = 'Risiken bewerten'; go = () => foc('sp-risiken'); skipL = 'Ohne Bewertung weiter'; skip = adv; } else { btn = 'Weiter zu: ' + EC_SP_KURZ[2]; go = adv; } }
    else if (pos === 3) { if (!cs.L.length) { btn = 'Erste Aufgabe anlegen'; go = () => foc('sp-aufg'); skipL = 'Ohne Aufgaben weiter'; skip = adv; } else { btn = 'Weiter zu: ' + EC_SP_KURZ[3]; go = adv; if (cs.open.length) say += ' Noch offen: ' + cs.open.length + (cs.open.length === 1 ? ' Aufgabe.' : ' Aufgaben.'); } }
    else { btn = 'Runde abschließen und nächste starten'; go = adv; }
    if (pos > 1) { backL = 'Zurück zu: ' + EC_SP_KURZ[pos - 2]; back = () => ecSpStep(app, pk, nid, -1); } }
  if (!can) info = 'Du kannst die Spirale ansehen. Bedienen darf sie die Projektleitung oder wer im Projekt planen darf.';
  const box = { where, say, btn, hasBtn: can && !!btn, go: act(go || (() => {})), hasSkip: can && !!skip, skipL, skip: act(skip || (() => {})), hasBack: can && !!back, backL, back: act(back || (() => {})), info, hasInfo: !!info,
    steps: EC_SP_KURZ.map((nm, j) => { const s = curC ? stOf(curC, j) : 'offen'; return { n: String(j + 1), name: nm, mark: s === 'fertig' ? '✓' : String(j + 1), bg: s === 'fertig' ? GREEN : (s === 'jetzt' ? accent : 'transparent'), fg: s === 'offen' ? t.muted : '#FFFFFF', bd: s === 'offen' ? t.strong : (s === 'fertig' ? GREEN : accent), fw: s === 'jetzt' ? '700' : '500', aria: 'Schritt ' + (j + 1) + ' ' + nm + ', ' + SL[s] }; }) };
  // ----- Runde im Detail: Ziele, Risiken, Aufgaben -----
  const sIdx = selC ? cyc.indexOf(selC) : -1, sz = selC ? selC.z : null, ss = sIdx >= 0 ? stats[sIdx] : null, sin = st.spIn || {}, inp = fld => e => app.setState({ spIn: Object.assign({}, app.state.spIn, { [fld]: e && e.target ? e.target.value : '' }) });
  const clr = fld => app.setState({ spIn: Object.assign({}, app.state.spIn, { [fld]: '' }) });
  const addZ = act(() => { const v = (sin.z || '').trim(); if (!v || !sz) return; sz.ziele = gi(sz).concat([{ t: v, ok: false }]); clr('z'); ecSpSave(app, ''); });
  const addR = act(() => { const v = (sin.r || '').trim(); if (!v || !sz) return; sz.risiken = ri(sz).concat([{ t: v, lvl: '', ok: false }]); clr('r'); ecSpSave(app, ''); });
  const qStep = sz ? (selQ || (selC === curC ? selC.pos : 3)) : 3;
  const addA = act(() => { const v = (sin.a || '').trim(), q = sz ? ecSpSteps(sz)[qStep - 1] : null; if (!v || !q) return; app.quickTask({ title: v, proj: sc.u.name, ms: q.id, due: q.end, h: 2 }); clr('a'); ecSpSave(app, ''); });
  const key2 = fn => e => { if (e && e.key === 'Enter') { if (e.preventDefault) e.preventDefault(); fn(); } };
  const tasks = ss ? ss.L.filter(x => !selQ || ecSpQOf(sz, x) === selQ).slice(0, 40) : [];
  const det = sz ? { has: true, title: 'Runde ' + sz.spz + (selC === curC ? ' (aktuell)' : (selC.done ? ' (abgeschlossen)' : '')), sub: fmt(D(sz.start)) + ' – ' + fmt(D(sz.end)) + ' · Aufwand ' + hl(ss.h) + ' geschätzt, ' + hl(ss.hd) + ' erledigt' + (ss.rate > 0 && ss.h > 0 ? ' · Personalaufwand ' + eur(ss.pers) : '') + (ss.cost > 0 ? ' · Kosten ' + eur(ss.cost) : ''), von: sz.von ? 'Übernommen aus Runde ' + sz.von + '.' : '', hasVon: !!sz.von,
    ziele: gi(sz).map((g, i) => ({ t: g.t, ok: !!g.ok, mark: g.ok ? '✓' : '○', fg: g.ok ? GREEN : t.muted, tf: g.ok ? t.muted : t.text, deco: g.ok ? 'line-through' : 'none', aria: (g.ok ? 'Ziel wieder öffnen: ' : 'Ziel als erreicht markieren: ') + g.t, toggle: act(() => { g.ok = !g.ok; ecSpSave(app, ''); }), del: act(() => { sz.ziele = gi(sz).filter((x, k) => k !== i); ecSpSave(app, ''); }), delAria: 'Ziel entfernen: ' + g.t })), noZiele: !gi(sz).length,
    risiken: ri(sz).map((r, i) => ({ t: r.t, ok: !!r.ok, mark: r.ok ? '✓' : '○', fg: r.ok ? GREEN : t.muted, tf: r.ok ? t.muted : t.text, deco: r.ok ? 'line-through' : 'none', aria: (r.ok ? 'Risiko wieder öffnen: ' : 'Risiko als entschärft markieren: ') + r.t, toggle: act(() => { r.ok = !r.ok; ecSpSave(app, ''); }), del: act(() => { sz.risiken = ri(sz).filter((x, k) => k !== i); ecSpSave(app, ''); }), delAria: 'Risiko entfernen: ' + r.t,
      lvls: EC_SP_LVL.map(([k, nm, col]) => ({ label: nm, on: r.lvl === k, bg: r.lvl === k ? col : 'transparent', fg: r.lvl === k ? '#FFFFFF' : t.text, bd: r.lvl === k ? col : t.strong, aria: 'Risiko „' + r.t + '“ bewerten: ' + nm, go: act(() => { r.lvl = r.lvl === k ? '' : k; ecSpSave(app, ''); }) })), unrated: !r.lvl })), noRisiken: !ri(sz).length,
    tasks: tasks.map(x => ({ title: x.title, meta: (+x.est > 0 ? hl(+x.est) : 'ohne Schätzung') + (ecSpQOf(sz, x) ? ' · Schritt ' + ecSpQOf(sz, x) : ''), done: app.isDone(x), mark: app.isDone(x) ? '✓' : '○', fg: app.isDone(x) ? GREEN : t.muted, tf: app.isDone(x) ? t.muted : t.text, deco: app.isDone(x) ? 'line-through' : 'none', aria: (app.isDone(x) ? 'Wieder öffnen: ' : 'Erledigt: ') + x.title, toggle: act(() => app.toggleDone(x.id)), open: () => app.openTask(x.id, 'pn') })),
    noTasks: !tasks.length, taskHead: 'Aufgaben in Runde ' + sz.spz + (selQ ? ', Schritt ' + selQ + ' ' + EC_SP_KURZ[selQ - 1] : ''), filtered: !!selQ, unfilter: () => setSel(sz.spz, 0), unfilterL: 'Alle Schritte zeigen',
    vz: sin.z || '', vr: sin.r || '', va: sin.a || '', setZ: inp('z'), setR: inp('r'), setA: inp('a'), addZ, addR, addA, keyZ: key2(addZ), keyR: key2(addR), keyA: key2(addA), aPh: 'Neue Aufgabe zu Schritt ' + qStep, canEdit: can } : { has: false };
  // ----- Dialog: nächste Runde -----
  const dl = st.spDlg && st.spDlg.key === key ? st.spDlg : null; let dlg = { open: false };
  if (dl) { const c = curC || last, z = c.z, cs = stats[cyc.indexOf(c)], setD = o => app.setState({ spDlg: Object.assign({}, app.state.spDlg, o) });
    const onZ = i => (dl.pz[i] === undefined ? !(z.ziele[i] && z.ziele[i].ok) : dl.pz[i]), onR = i => (dl.pr[i] === undefined ? true : dl.pr[i]), onA = id => (dl.pa[id] === undefined ? true : dl.pa[id]), ende = dl.ch === 'ende';
    const mk = (on, txt, fn) => ({ t: txt, on, mark: on ? '☑' : '☐', aria: (on ? 'Nicht übernehmen: ' : 'Übernehmen: ') + txt, toggle: fn });
    const chs = [['weiter', 'Weiter wie geplant'], ['anpassen', 'Anpassen'], ['ende', 'Projekt beenden']];
    dlg = { open: true, title: ende ? 'Spirale beenden' : 'Runde ' + z.spz + ' abschließen', ende, notEnde: !ende, anpassen: dl.ch === 'anpassen',
      review: 'Rückblick: ' + (cs.L.length ? cs.L.length - cs.open.length + ' von ' + cs.L.length + ' Aufgaben erledigt' : 'keine Aufgaben') + ', ' + gi(z).filter(g => g.ok).length + ' von ' + gi(z).length + ' Zielen erreicht.',
      question: 'Wie geht es weiter?', choices: chs.map(([k, nm]) => ({ label: nm, on: dl.ch === k, bg: dl.ch === k ? accent : 'transparent', fg: dl.ch === k ? '#FFFFFF' : t.text, bd: dl.ch === k ? accent : t.strong, go: () => setD({ ch: k }) })),
      hint: ende ? 'Die Runde wird abgeschlossen und keine neue gestartet. Du kannst später weitermachen.' : 'Das nimmt die nächste Runde mit. Hakenfeld abwählen, was nicht mit soll.',
      ziele: gi(z).map((g, i) => mk(onZ(i), g.t + (g.ok ? ' (erreicht)' : ''), () => setD({ pz: Object.assign({}, dl.pz, { [i]: !onZ(i) }) }))), hasZ: gi(z).length > 0,
      risiken: ri(z).map((r, i) => r.ok ? null : mk(onR(i), r.t + (r.lvl ? ' (' + r.lvl + ')' : ''), () => setD({ pr: Object.assign({}, dl.pr, { [i]: !onR(i) }) }))).filter(Boolean), hasR: ri(z).some(r => !r.ok),
      aufg: cs.open.map(x => mk(onA(x.id), x.title, () => setD({ pa: Object.assign({}, dl.pa, { [x.id]: !onA(x.id) }) }))), hasA: cs.open.length > 0,
      add: dl.add || '', setAdd: e => setD({ add: e && e.target ? e.target.value : '' }), len: dl.len || '', setLen: e => setD({ len: e && e.target ? e.target.value : '' }), lenPh: String(Math.max(7, dd(D(z.start), D(z.end)) + 1)),
      ok: ende ? 'Spirale beenden' : 'Nächste Runde starten', go: act(() => ecSpFinish(app, pk, nid)), cancel: () => app.setState({ spDlg: null }) }; }
  // ----- Hilfe -----
  let gone = false; try { gone = typeof localStorage !== 'undefined' && localStorage.getItem('ec_sp_help') === '1'; } catch (e) { gone = false; }
  const helpOn = st.spHelp === undefined ? !gone : !!st.spHelp, mini = (() => { const m = []; for (let i = 0; i <= 60; i++) { const a = (180 + 540 * i / 60) * Math.PI / 180, r = 8 + 40 * (i / 60); m.push((i ? 'L' : 'M') + f(60 + r * Math.cos(a)) + ' ' + f(60 + r * Math.sin(a))); } return m.join(' '); })();
  const help = { open: helpOn, hide: () => { try { localStorage.setItem('ec_sp_help', '1'); } catch (e) { /* ohne Speicher */ } app.setState({ spHelp: false }); }, show: () => app.setState({ spHelp: true }), toggleAria: helpOn ? 'Erklärung ausblenden' : 'So funktioniert die Spirale',
    mini, wedges: [0, 1, 2, 3].map(j => { const a1 = (180 + 90 * j) * Math.PI / 180, a2 = a1 + Math.PI / 2; return { d: 'M60 60 L' + f(60 + 56 * Math.cos(a1)) + ' ' + f(60 + 56 * Math.sin(a1)) + ' A56 56 0 0 1 ' + f(60 + 56 * Math.cos(a2)) + ' ' + f(60 + 56 * Math.sin(a2)) + ' Z', fill: EC_SP_FARBE[j] + (dk ? '38' : '26') }; }) };
  // ----- Rundenliste -----
  const rounds = cyc.map((c, i) => { const s = stats[i], sk = c.done ? 'fertig' : (cur === c.z ? 'jetzt' : 'folgt'); return { name: 'Runde ' + c.z.spz, when: fmt(D(c.z.start)) + ' – ' + fmt(D(c.z.end)), st: sk === 'fertig' ? '✓ abgeschlossen' : (sk === 'jetzt' ? '● läuft: ' + EC_SP_KURZ[c.pos - 1] : '○ folgt'), col: sk === 'fertig' ? GREEN : (sk === 'jetzt' ? accent : t.muted),
    aufw: hl(s.h) + (s.rate > 0 && s.h > 0 ? ' · ' + eur(s.pers) : (s.cost > 0 ? ' · ' + eur(s.cost) : '')), cnt: gi(c.z).length + (gi(c.z).length === 1 ? ' Ziel · ' : ' Ziele · ') + ri(c.z).length + (ri(c.z).length === 1 ? ' Risiko · ' : ' Risiken · ') + s.L.length + (s.L.length === 1 ? ' Aufgabe' : ' Aufgaben'), bd: selC === c ? accent : t.border, show: () => setSel(c.z.spz, 0), open: () => app.openNode(c.z.id, 'planung'), openAria: 'Runde ' + c.z.spz + ' im Detailfeld öffnen', showAria: 'Runde ' + c.z.spz + ' anzeigen' }; });
  const tot = stats.reduce((q, s) => q + s.h, 0), totC = stats.reduce((q, s) => q + (s.rate > 0 && s.h > 0 ? s.pers : s.cost), 0);
  return { none: false, hasCyc: n > 0, noCyc: n === 0, canAdd: false, segs, wedges, marks, qlabs, legend, dot, hasDot: !!dot, tag, vb: '0 0 ' + W + ' ' + W, track: '', trackW: String(f(Math.max(2, sw * 0.3))), trackCol: t.strong, ghost: line(nR, tot3), centerCol: t.muted,
    title: host ? 'Spirale in „' + host.name + '“' : 'Spiralmodell', where, sub: n ? n + (n === 1 ? ' Runde' : ' Runden') + ' · Aufwand gesamt ' + hl(tot) + (totC > 0 ? ' · ' + eur(totC) : '') : 'Noch keine Runde.', box, det, dlg, help, cycles: rounds, msg: st.spMsg || '', hasMsg: !!st.spMsg, dismissMsg: () => app.setState({ spMsg: '' }) };
}
// Seitenfeld einer Runde oder eines Schritts: Ziele, Risiken (mit Bewertung) und Notizen der Runde direkt bearbeiten, Reiter „Ziele und Risiken“
function ecSpRunde(n) { return n && n.spz ? n : (n && n.spq ? NODE[PARENT[n.id]] || null : null); }
function ecSpName(n) { return n && n.spz && /^Zyklus \d+$/.test(n.name || '') ? 'Runde ' + n.spz : (n ? n.name : ''); }
function ecSpPanel(app, n, t, accent) {
  const z = ecSpRunde(n); if (!z || !z.spz) return { has: false, ziele: [], risiken: [], noZiele: true, noRisiken: true };
  const own = app.nodeOwner(z.id), pk = own ? own.key : null, can = !!pk && ecSpCan(app, pk), key = z.id, sin = app.state.spPin || {}, v = sin[key] || {};
  const save = () => ecSpSave(app, ''), deny = () => app.setState({ akMsg: 'Ziele und Risiken pflegt die Projektleitung oder wer im Projekt planen darf.' });
  const act = fn => () => (can ? fn() : deny());
  const setIn = (f, val) => app.setState({ spPin: Object.assign({}, app.state.spPin, { [key]: Object.assign({}, (app.state.spPin || {})[key], { [f]: val }) }) });
  const gi = () => z.ziele || [], ri = () => z.risiken || [];
  const addZ = act(() => { const s = String(v.z || '').trim(); if (!s) return app.setState({ akMsg: 'Erst ein Ziel eingeben.' }); z.ziele = gi().concat([{ t: s, ok: false }]); setIn('z', ''); save(); });
  const addR = act(() => { const s = String(v.r || '').trim(); if (!s) return app.setState({ akMsg: 'Erst ein Risiko eingeben.' }); z.risiken = ri().concat([{ t: s, lvl: '', ok: false }]); setIn('r', ''); save(); });
  const enter = fn => e => { if (e && e.key === 'Enter') { if (e.preventDefault) e.preventDefault(); fn(); } };
  const pos = ecSpPos(z), done = ecSpClosed(z), st = n.spq || 0, host = NODE[PARENT[z.id]] || null;
  const hoch = ri().filter(r => !r.ok && r.lvl === 'hoch').length, offenR = ri().filter(r => !r.ok).length, okZ = gi().filter(g => g.ok).length;
  const openSp = () => { if (!pk) return; app.openProject(pk); app.setState({ ptab: 'planung', upArb: host && host.arbeit === 'spirale' ? { pk, nid: host.id } : null, upPlanV: Object.assign({}, app.state.upPlanV, { [pk]: 'spirale' }), spSel: Object.assign({}, app.state.spSel, { [ecSpKey(pk, host && host.arbeit === 'spirale' ? host.id : null)]: { r: z.spz, q: st } }) }); };
  return { has: true, can, ro: !can, roText: 'Du kannst Ziele und Risiken ansehen. Pflegen darf sie die Projektleitung oder wer im Projekt planen darf.',
    head: 'Runde ' + z.spz + (done ? ' · abgeschlossen' : ' · jetzt dran: Schritt ' + pos + ' ' + EC_SP_KURZ[pos - 1]),
    stepInfo: st ? 'Schritt ' + st + ' von 4: ' + EC_SP_LANG[st - 1] + '. ' + EC_SP_SATZ[st - 1] : 'Jede Runde hat vier Schritte: Ziele festlegen, Risiken analysieren, Entwickeln und testen, nächste Runde planen.',
    sum: gi().length + (gi().length === 1 ? ' Ziel' : ' Ziele') + (gi().length ? ' (' + okZ + ' erreicht)' : '') + ' · ' + ri().length + (ri().length === 1 ? ' Risiko' : ' Risiken') + (offenR ? ' (' + offenR + ' offen' + (hoch ? ', ' + hoch + ' hoch' : '') + ')' : ''),
    ziele: gi().map((g, i) => ({ t: g.t, mark: g.ok ? '✓' : '○', fg: g.ok ? '#107C10' : t.muted, tf: g.ok ? t.muted : t.text, deco: g.ok ? 'line-through' : 'none', aria: (g.ok ? 'Ziel wieder öffnen: ' : 'Ziel als erreicht markieren: ') + g.t,
      toggle: act(() => { g.ok = !g.ok; save(); }), del: act(() => { z.ziele = gi().filter((x, k) => k !== i); save(); }), delAria: 'Ziel entfernen: ' + g.t })), noZiele: !gi().length,
    risiken: ri().map((r, i) => ({ t: r.t, mark: r.ok ? '✓' : '○', fg: r.ok ? '#107C10' : t.muted, tf: r.ok ? t.muted : t.text, deco: r.ok ? 'line-through' : 'none', aria: (r.ok ? 'Risiko wieder öffnen: ' : 'Risiko als entschärft markieren: ') + r.t,
      toggle: act(() => { r.ok = !r.ok; save(); }), del: act(() => { z.risiken = ri().filter((x, k) => k !== i); save(); }), delAria: 'Risiko entfernen: ' + r.t,
      lvls: EC_SP_LVL.map(([k, nm, col]) => ({ label: nm, pressed: r.lvl === k ? 'true' : 'false', bg: r.lvl === k ? col : 'transparent', fg: r.lvl === k ? '#FFFFFF' : t.text, bd: r.lvl === k ? col : t.strong, aria: 'Risiko „' + r.t + '“ bewerten: ' + nm, go: act(() => { r.lvl = r.lvl === k ? '' : k; save(); }) })) })), noRisiken: !ri().length,
    vz: v.z || '', vr: v.r || '', setZ: e => setIn('z', e && e.target ? e.target.value : ''), setR: e => setIn('r', e && e.target ? e.target.value : ''), addZ, addR, keyZ: enter(addZ), keyR: enter(addR),
    notiz: z.notiz || '', setNotiz: e => { if (!can) return deny(); z.notiz = e && e.target ? String(e.target.value).slice(0, 4000) : ''; save(); },
    notizPh: 'z. B. Prototyp gebaut, Ergebnis der Tests, was wir in der nächsten Runde anders machen',
    open: openSp };
}
// Arbeitsweise eines Elements ändern (nur Projektleitung; nach dem Start nur als Korrektur mit Begründung)
function ecArbSet(app, n, k, grund) { const pk = (app.nodeOwner(n.id) || {}).key, a = ecArbOf(n), von = EC_ARB[a.k][1], msg = m => app.setState({ akMsg: m });
  if (!pk) return;
  if (!ecArbLeitung(pk)) return msg('Die Arbeitsweise legt die Projektleitung fest.');
  if (a.k === k && a.own) return msg('„' + n.name + '“ arbeitet schon mit ' + EC_ARB[k][1] + '.');
  const started = ecArbStarted(app, n);
  if (started && !(grund || '').trim()) return msg('Dieses Element läuft schon. Für die Korrektur einer Fehlauswahl bitte eine kurze Begründung eintragen.');
  if (k === 'spirale' && (n.children || []).length) return msg('Die Spirale braucht ein Element ohne Unterelemente: „' + n.name + '“ hat schon ' + n.children.length + '. Wähle ein anderes Element oder entferne zuerst dessen Unterelemente.');
  n.arbeit = k; const extra = k === 'spirale' ? ' ' + ecSpNext(app, pk, n.id, true) : '';
  if (k === 'scrum' && !n.scrum) { n.scrum = ecScDefault(); n.scrum.len = Math.max(7, Math.min(14, app.dayDiff(n.end, n.start) + 1 || 14)); }
  if (started) { n.arbeitKorr = (n.arbeitKorr || []).concat([{ von: a.k, nach: k, grund: grund.trim(), am: TODAY_ISO, wer: 'Du' }]); }
  app.setState({ uprojs: (app.state.uprojs || []).slice(), rev: (app.state.rev || 0) + 1, arbKorr: null, arbKorrTxt: '',
    akMsg: started ? 'Fehlauswahl korrigiert: „' + n.name + '“ arbeitet jetzt mit ' + EC_ARB[k][1] + ' statt ' + von + '. Grund: ' + grund.trim().replace(/[.!?]+$/, '') + '. Die Aufgaben bleiben erhalten.' + extra : '„' + n.name + '“ arbeitet jetzt mit ' + EC_ARB[k][1] + (a.k !== k ? ' (vorher ' + von + ')' : '') + '. Die Aufgaben bleiben erhalten.' + (k === 'scrum' ? ' Unten „Öffnen“: Backlog und Sprints nur für dieses Element.' : '') + extra });
}
function ecArbProg(app, nid) { const n = NODE[nid], a = ecArbOf(n), L = ecArbTasks(nid);
  if (a.k === 'scrum') { const st = L.filter(x => !x.usOf), sp = x => (typeof x.sp === 'number' ? x.sp : 1), tot = st.reduce((q, x) => q + sp(x), 0), dn = st.filter(x => app.isDone(x)).reduce((q, x) => q + sp(x), 0);
    const sprints = ((n && n.scrum && n.scrum.sprints) || []), cur = sprints.find(z => z.status === 'laufend');
    return { pct: tot ? Math.round(dn / tot * 100) : 0, txt: tot ? dn + '/' + tot + ' SP' : 'noch keine Stories', sub: cur ? 'Sprint ' + cur.nr + ' läuft' : (sprints.length ? sprints.length + ' Sprints' : 'noch kein Sprint') }; }
  const w = x => (+x.est > 0 ? +x.est : 1), tot = L.reduce((q, x) => q + w(x), 0), dn = L.filter(x => app.isDone(x)).reduce((q, x) => q + w(x), 0), nd = L.filter(x => app.isDone(x)).length;
  if (a.k === 'spirale') { const host = a.from, cyc = ((host && host.children) || []).filter(z => z.spz), qs = [].concat(...cyc.map(z => (z.children || []).filter(k => k.spq))), qd = qs.filter(k => k.done || app.nodeStatus(k) === 'erledigt').length, cur = cyc.find(z => !ecSpClosed(z));
    return { pct: tot ? Math.round(dn / tot * 100) : (qs.length ? Math.round(qd / qs.length * 100) : 0), txt: L.length ? nd + '/' + L.length + ' erledigt' : (qs.length ? qd + '/' + qs.length + ' Schritte' : 'noch keine Runde'), sub: cyc.length ? (cur ? 'Runde ' + cur.spz : 'alle ' + cyc.length + ' Runden fertig') + ' von ' + cyc.length : '' }; }
  return { pct: tot ? Math.round(dn / tot * 100) : 0, txt: L.length ? nd + '/' + L.length + ' erledigt' : 'noch keine Aufgaben', sub: '' }; }
function ecArbOpen(app, pk, nid) { const a = ecArbOf(NODE[nid]), s = app.state;
  if (a.k === 'liste' || a.k === 'kanban') { const MF0 = { who: null, prio: null, due: null, lbl: null, art: null, q: '' };
    app.openProject(pk); app.setState({ ptab: 'aufgaben', mview: Object.assign({}, app.state.mview, { [pk]: a.k === 'kanban' ? 'board' : 'liste' }), mvf: Object.assign({}, app.state.mvf, { [pk]: Object.assign({}, MF0, { el: nid }) }), boardMsg: '„' + NODE[nid].name + '“ als ' + EC_ARB[a.k][1] + ' – Filter „Element“ oben wieder entfernen, um alle Aufgaben zu sehen.' }); return; }
  if (a.k === 'scrum') { app.openProject(pk); app.setState({ ptab: 'planung', upArb: { pk, nid: a.from ? a.from.id : nid }, upPlanV: Object.assign({}, app.state.upPlanV, { [pk]: 'backlog' }) }); return; }
  if (a.k === 'spirale') { app.openProject(pk); app.setState({ ptab: 'planung', upArb: { pk, nid: a.from ? a.from.id : nid }, upPlanV: Object.assign({}, app.state.upPlanV, { [pk]: 'spirale' }) }); return; }
  app.openProject(pk); app.setState({ ptab: 'planung', upArb: null, upPlanV: Object.assign({}, app.state.upPlanV, { [pk]: 'gantt' }), pnExp: Object.assign({}, app.state.pnExp, { [nid]: true }) }); }
// ---------- Methodentreue: eingestellt in Projekteinstellungen › Vorgehensmodell oder beim Anlegen, in der Planung nur angezeigt ----------
function ecTieEdit(app) { app.setState({ panel: { kind: 'settings', id: 'settings', from: 'projekt' }, setSub: 'modell', setMsg: '' }); }
function ecRechteFor(app, pk, t, accent) { const u = (app.state.uprojs || []).find(x => x.key === pk); if (!u || u.hybrid || !/Scrum/.test(u.model || '')) return null;
  try { const r = ecScrum2(app, pk, t, accent); return r && r.rechte ? Object.assign({}, r.rechte, { openSettings: null }) : null; } catch (e) { return null; } }
function ecTieFor(app, pk, t, accent) { const u = (app.state.uprojs || []).find(x => x.key === pk), m = (u && u.model) || ''; if (!u) return null;
  const f = /Scrum/.test(m) ? ecScrum2 : (/V-Modell/.test(m) ? ecVxt : (/Wasserfall/.test(m) ? ecWf : (/Kanban/.test(m) ? ecKb : (/Liste/.test(m) ? ecLst : null))));
  try { const r = f ? f(app, pk, t, accent) : null; if (!(r && r.tie && r.tie.set)) return null; const L = ecScLevel(+r.tie.val || 50);
    return Object.assign({ marks: EC_TIE_LV.map(([n], i) => ({ label: n, fw: i + 1 === L ? '700' : '500', fg: i + 1 <= L ? t.text : t.muted })) }, r.tie); } catch (e) { return null; } }
const EC_TIE_LV = [['Leicht', 'Nur das Nötigste, wenig Pflichtschritte.'], ['Mittel', 'Die üblichen Werkzeuge des Vorgehens.'], ['Fortgeschritten', 'Fast vollständig, mit Prüfschritten.'], ['Lehrbuch', 'Streng nach Lehrbuch, mit Pflichtprüfungen und Rollen.']];
function ecInNode(x, nid) { if (!x) return false; const n = NODE[nid]; if (n && (n.tasks || []).includes(x.id)) return true; let m = x.ms; while (m) { if (m === nid) return true; m = PARENT[m]; } return false; }
// nid: Scrum nur innerhalb eines Plan-Elements (hybrides Vorgehen, REQ-HYB-003) – Daten am Element (n.scrum, n.tiefe), nur dessen Aufgaben
function ecScrum2(app, key, t, accent, nid) {
  const s = app.state, U0 = (s.uprojs || []).find(x => x.key === key); if (!U0) return { none: true };
  const EN = nid ? NODE[nid] : null; if (nid && !EN) return { none: true };
  // Hybrid: hat das Element eine eigene Rechtetabelle, gilt sie; sonst die des Projekts, sonst Lehrbuch
  const u = EN ? Object.assign({}, U0, { scrum: EN.scrum && !ecScRechteOK(EN.scrum.rechte) && U0.scrum && ecScRechteOK(U0.scrum.rechte) ? Object.assign({}, EN.scrum, { rechte: U0.scrum.rechte }) : EN.scrum, tiefe: EN.tiefe || U0.tiefe, tree: [] }) : U0;
  const inEl = x => !EN || ecInNode(x, nid);
  const save = (fn, extra) => { if (!EN) return ecSaveU(app, key, fn, extra);
    const x = fn({ scrum: Object.assign({}, EN.scrum || ecScDefault()), tiefe: EN.tiefe || U0.tiefe }); EN.scrum = x.scrum; if (x.tiefe) EN.tiefe = x.tiefe;
    app.setState(Object.assign({ uprojs: (app.state.uprojs || []).slice(), rev: (app.state.rev || 0) + 1 }, extra || {})); };
  const sc = Object.assign(ecScDefault(), u.scrum || {}), tiefe = ecTiefe(u), F = ecScFeat(tiefe), iso = ecIso(TODAY), GR = '#107C10', RED = '#C50F1F';
  const dm = d => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' : '');
  const all = TASKS.filter(x => x.proj === u.name && inEl(x)), done = x => app.isDone(x), spOf = x => (typeof x.sp === 'number' ? x.sp : 0);
  const sprints = sc.sprints || [], cur = sprints.find(z => z.status === 'laufend') || null, closed = sprints.filter(z => z.status === 'abgeschlossen');
  const msg = m => app.setState({ scMsg: m });
  const touch = (m) => app.setState({ rev: (app.state.rev || 0) + 1, scMsg: m || '' });
  // ---------- Methodentreue ----------
  const LV = [[1, 'Leicht', 'Product Backlog und Sprints mit Board.'], [2, 'Mittel', '+ Sprintziel, Story Points, Velocity.'], [3, 'Fortgeschritten', '+ Produktziel, Burndown, Daily, Review und Retrospektive, Definition of Done.'], [4, 'Lehrbuch', '+ Rollen (PO, SM, Developers), User-Story-Format Pflicht, nur geschätzte Stories im Sprint, Done erst nach abgehakter DoD, feste Timebox.']];
  const tie = { edit: () => ecTieEdit(app), val: String(tiefe), pct: tiefe + ' %', level: LV[F.L - 1][1], desc: LV.filter(l => l[0] <= F.L).map(l => l[2]).join(' '),
    set: e => { if (rDeny(RR.rollen, 'rollen')) return; const v = Math.max(5, Math.min(100, Math.round((+(e && e.target ? e.target.value : 50)) / 5) * 5)); save(x => Object.assign(x, { tiefe: v })); },
    marks: LV.map(([l, n]) => ({ label: n, fw: l === F.L ? '700' : '500', fg: l <= F.L ? t.text : t.muted })), open: !!s.scTie, toggle: () => app.setState({ scTie: !app.state.scTie }), btn: s.scTie ? 'Weniger' : 'Was ist aktiv?' };
  // ---------- Product Backlog ----------
  const rkOf = x => (typeof x.rank === 'number' ? x.rank : 1e9);
  const bl = all.filter(x => !x.usOf && !x.sprint && !done(x)).sort((a, b) => (rkOf(a) - rkOf(b)) || (a.title < b.title ? -1 : 1));
  // „oben im Backlog“: Rang vor dem ersten Eintrag – die übrige Reihenfolge (Sache des PO) bleibt unangetastet
  const topRank = () => Math.min(1, ...bl.map(rkOf).filter(v => v < 1e9)) - 1;
  // Rechte nach Rolle (Tabelle, Vorgabe Lehrbuch; sobald ein Product Owner eingetragen ist): ecScDarf = dieselbe Logik wie der Server
  const uu = Object.assign({}, u, { scrum: sc }), RC = ecScCtx(uu, 'Du'), rPo = RC.po, rSm = RC.sm, rDevs = RC.devs, rNm = m => (m === 'Du' ? 'du' : m);
  const rOn = RC.an, mePo = RC.meine.includes('po'), meDev = RC.meine.includes('dev'), meSm = RC.meine.includes('sm');
  const rMy = !rOn ? '' : (RC.lead ? ['Projektleitung'] : []).concat(RC.meine.map(r => ({ po: 'Product Owner', sm: 'Scrum Master', dev: 'Entwicklungsteam', andere: 'Übriges Mitglied' })[r])).join(' und ');
  const RR = {}; EC_SC_AKT.forEach(([k]) => { RR[k] = ecScDarf(uu, 'Du', k); });
  const rDeny = (ok, k) => { if (ok) return false; msg(ecScGrund(uu, k) + ' Deine Rolle: ' + rMy + '.'); return true; };
  // Titel für gesperrte Knöpfe: nennt, wer es darf
  const rW = k => (RR[k] ? '' : ecScGrund(uu, k)), rO = k => (RR[k] ? '1' : '0.5');
  const reorder = (x, d) => { if (rDeny(RR.ordnen, 'ordnen')) return; const L = bl.slice(), i = L.indexOf(x), j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; L.forEach((y, k) => { y.rank = k + 1; }); touch(); };
  const pick = s.scPick || {}, picked = bl.filter(x => pick[x.id]), pickedSP = picked.reduce((a, x) => a + spOf(x), 0);
  const veloL = closed.slice(-3).map(z => z.doneSP || 0), avg = veloL.length ? Math.round(veloL.reduce((a, b) => a + b, 0) / veloL.length) : null;
  const NB = s.scNew || {}, setNB = k => e => app.setState({ scNew: Object.assign({}, app.state.scNew, { [k]: e && e.target ? e.target.value : '' }) });
  // Definition of Ready: abgehakte Punkte stehen als Text an der Story (x.dor), Pflicht ab Lehrbuch oder per Schalter
  const dorL = sc.dor || [], dorPfl = F.dor && dorL.length > 0 && (typeof sc.dorPflicht === 'boolean' ? sc.dorPflicht : F.L >= 4);
  const dorN = x => dorL.filter(d => (x.dor || []).includes(d)).length, isReady = x => dorN(x) === dorL.length;
  const notReady = x => '„' + x.title + '“ ist noch nicht bereit (Definition of Ready ' + dorN(x) + ' von ' + dorL.length + '). Im Backlog auf „DoR“ tippen und abhaken.';
  // Story → Tasks (Entwicklungsteam im Sprint Planning) und Akzeptanzkriterien (Product Owner)
  const subsOf = x => TASKS.filter(y => y && y.usOf === x.id), akOf = x => (Array.isArray(x.ak) ? x.ak : []), val = e => (e && e.target ? e.target.value : '');
  const subDue = x => { const z = x.sprint && sprints.find(q => q.id === x.sprint); subsOf(x).forEach(y => { if (!done(y)) y.due = z ? z.end : ''; }); };
  const tbox = x => { const subs = subsOf(x), dn = subs.filter(done).length, ak = akOf(x), akOk = ak.filter(a => a.ok).length, open = s.scOpen === x.id;
    return { open, toggle: () => app.setState({ scOpen: open ? null : x.id, scTk: '', scAk: '' }),
      label: (subs.length ? '☑ ' + dn + '/' + subs.length + ' Tasks' : '+ Tasks') + (ak.length ? ' · AK ' + akOk + '/' + ak.length : ' · + AK'),
      ring: (subs.length && dn === subs.length) || (ak.length && akOk === ak.length && !subs.length) ? GR : t.border, openA: open ? 'true' : 'false',
      hint: x.sprint ? 'Entwicklungsteam: Story in Tasks zerlegen, Tasks übernehmen und abhaken. Done geht erst, wenn alle Tasks erledigt und alle Akzeptanzkriterien erfüllt sind.' : 'Im Sprint Planning zerlegt das Entwicklungsteam die Story in Tasks. Die Akzeptanzkriterien formuliert der Product Owner.',
      tasks: subs.map(y => { const d = done(y); return { title: y.title, who: y.owner === 'Team' || !y.owner ? 'noch niemand' : (y.owner === 'Du' ? 'du' : y.owner), checked: d ? 'true' : 'false', mark: d ? '✓' : '', bd: d ? GR : t.strong, strike: d ? 'line-through' : 'none',
        toggle: () => { if (rDeny(RR.tasks, 'tasks')) return; app.toggleDone(y.id); touch(); }, canTake: (y.owner === 'Team' || !y.owner) && !d, take: () => { if (rDeny(RR.tasks, 'tasks')) return; y.owner = 'Du'; y.mine = true; touch('Du übernimmst „' + y.title + '“. Er steht jetzt auch in Meine Arbeit.'); },
        open: () => app.openTask(y.id, 'projekt'), del: () => { if (rDeny(RR.tasks, 'tasks')) return; app.trashTask(y.id); touch('Task „' + y.title + '“ liegt im Papierkorb.'); } }; }),
      none: !subs.length, newT: s.scTk || '', setNew: e => app.setState({ scTk: val(e) }),
      add: () => { if (rDeny(RR.tasks, 'tasks')) return; const v = (app.state.scTk || '').trim(); if (!v) return msg('Task kurz beschreiben, z. B. „Schnittstelle zur SPS anlegen“.');
        const id = app.quickTask({ title: v, proj: u.name, owner: 'Du' }), y = TASK[id]; const z = x.sprint && sprints.find(q => q.id === x.sprint);
        Object.assign(y, { ms: x.ms || nid || y.ms, owner: 'Team', mine: false, usOf: x.id, sprint: null, rank: null, due: z ? z.end : '', desc: 'Task zur Story „' + x.title + '“' });
        app.setState({ scTk: '' }); touch('Task „' + v + '“ zu „' + x.title + '“ angelegt' + (z ? '' : ' (fällig, sobald die Story im Sprint ist)') + '.'); },
      aks: ak.map((a, i) => ({ text: a.t, checked: a.ok ? 'true' : 'false', mark: a.ok ? '✓' : '', bd: a.ok ? GR : t.strong,
        go: () => { if (rDeny(RR.ak, 'ak')) return; x.ak = ak.map((b, k) => (k === i ? { t: b.t, ok: !b.ok } : b)); touch(); }, del: () => { if (rDeny(RR.ak, 'ak')) return; x.ak = ak.filter((b, k) => k !== i); touch(); } })),
      akNone: !ak.length, akT: s.scAk || '', setAk: e => app.setState({ scAk: val(e) }),
      addAk: () => { if (rDeny(RR.ak, 'ak')) return; const v = (app.state.scAk || '').trim(); if (!v) return msg('Akzeptanzkriterium formulieren, z. B. „Drehmoment wird in Nm mit einer Nachkommastelle angezeigt“.'); x.ak = ak.concat([{ t: v, ok: false }]); app.setState({ scAk: '' }); touch(); } }; };
  const blItems = bl.map((x, i) => { const est = typeof x.sp === 'number', rd = isReady(x);
    return { title: x.title, nr: String(i + 1), desc: x.us ? (x.desc || '') : '', hasDesc: !!(x.us && x.desc), sp: est ? x.sp + ' SP' : '?', spBg: est ? t.surface2 : '#FFF4CE', unest: F.sp && !est,
      chips: EC_SP.map(v => ({ label: String(v), pressed: x.sp === v ? 'true' : 'false', ring: x.sp === v ? accent : t.border, bg: x.sp === v ? t.soft : t.surface, go: () => { if (rDeny(RR.schaetzen, 'schaetzen')) return; x.sp = v; touch(); } })),
      spTitle: RR.schaetzen ? 'Story Points: Klick schaltet weiter (1, 2, 3, 5, 8, 13, ungeschätzt)' : rW('schaetzen'), spBtn: est ? x.sp + ' SP' : '? SP', spRing: est ? t.border : '#C19C00', spNext: () => { if (rDeny(RR.schaetzen, 'schaetzen')) return; const i = EC_SP.indexOf(x.sp); x.sp = i < 0 ? EC_SP[0] : (i === EC_SP.length - 1 ? null : EC_SP[i + 1]); touch(); },
      tb: tbox(x), dorHas: F.dor && dorL.length > 0, dorTxt: (rd ? '✓ ' : '') + 'DoR ' + dorN(x) + '/' + dorL.length, dorRing: rd ? GR : '#C19C00', dorFg: rd ? GR : '#8A6100', dorGo: () => app.setState({ scDor: app.state.scDor === x.id ? null : x.id }),
      toCur: cur ? 'In Sprint ' + cur.nr : '', hasCur: !!cur, pull: () => { if (!cur) return; if (rDeny(RR.planen, 'planen')) return; if (F.estReq && typeof x.sp !== 'number') return msg('Lehrbuch-Scrum: erst schätzen, dann in den Sprint holen.'); if (dorPfl && !isReady(x)) return msg(notReady(x)); x.sprint = cur.id; x.due = cur.end; subDue(x);
        save(y => { y.scrum.sprints = y.scrum.sprints.map(z => (z.id === cur.id ? Object.assign({}, z, { added: (z.added || 0) + spOf(x) }) : z)); return y; }, { rev: (app.state.rev || 0) + 1, scMsg: '„' + x.title + '“ ist jetzt in Sprint ' + cur.nr + '.' + (F.L >= 3 ? ' Achtung: Nachträgliche Einträge dürfen das Sprintziel nicht gefährden.' : '') }); },
      up: () => reorder(x, -1), down: () => reorder(x, 1), open: () => app.openTask(x.id, 'projekt'),
      picked: pick[x.id] ? 'true' : 'false', pickMark: pick[x.id] ? '✓' : '', pickBg: pick[x.id] ? t.soft : t.surface, pickRing: pick[x.id] ? accent : t.border,
      togglePick: () => rDeny(RR.planen, 'planen') || app.setState({ scPick: Object.assign({}, app.state.scPick, { [x.id]: !pick[x.id] }) }) }; });
  const addStory = () => { if (rDeny(RR.story, 'story')) return; const N = app.state.scNew || {}, r = (N.r || '').trim(), z = (N.z || '').trim(), n2 = (N.n || '').trim(), tt = (N.t || '').trim();
    let title = tt, desc = '';
    if (F.usFormat || r || z) { if (!r || !z) return msg('User Story im Format: „Als …“ und „möchte ich …“ ausfüllen' + (F.usFormat ? ' (Pflicht bei Lehrbuch-Scrum).' : '.'));
      desc = 'Als ' + r + ' möchte ich ' + z + (n2 ? ', damit ' + n2 : '') + '.'; title = tt || (z.charAt(0).toUpperCase() + z.slice(1)); }
    if (!title) return msg('Erst eine Story oder einen Eintrag beschreiben.');
    const id = app.quickTask({ title, proj: u.name, owner: 'Du' }), x = TASK[id];
    Object.assign(x, EN ? { ms: nid } : {}, { owner: 'Team', mine: false, due: '', sprint: null, us: true, desc: desc || 'Product-Backlog-Eintrag', rank: bl.length + 1, sp: N.sp ? +N.sp : null });
    app.setState({ scNew: { sp: N.sp }, scMsg: '„' + title + '“ steht im Product Backlog (Platz ' + (bl.length + 1) + ').', rev: (app.state.rev || 0) + 1 }); };
  // ---------- Sprint Planning ----------
  const LENS = [[7, '1 Woche'], [14, '2 Wochen'], [21, '3 Wochen'], [28, '4 Wochen']], len = s.scLen || sc.len || 14;
  const startSprint = () => { if (rDeny(RR.planen, 'planen')) return;
    if (cur) return msg('Es läuft schon ' + 'Sprint ' + cur.nr + '. Erst abschließen, dann den nächsten planen.');
    if (!picked.length) return msg('Im Product Backlog die Einträge für den Sprint anhaken (Sprint Planning).');
    if (F.estReq && picked.some(x => typeof x.sp !== 'number')) return msg('Lehrbuch-Scrum: Alle Einträge im Sprint brauchen Story Points (Refinement).');
    if (dorPfl && picked.some(x => !isReady(x))) { const nr = picked.filter(x => !isReady(x)); return msg('Noch nicht bereit (Definition of Ready): ' + nr.map(x => '„' + x.title + '“ ' + dorN(x) + '/' + dorL.length).join(', ') + '. Im Backlog auf „DoR“ tippen und abhaken oder unter „DoD & DoR“ die Pflicht ausschalten.'); }
    const ziel = (s.scZiel || '').trim(); if (F.ziel && !ziel) return msg('Bitte ein Sprintziel formulieren: Was soll am Ende des Sprints nutzbar sein?');
    const nr = sprints.length + 1, last = sprints[sprints.length - 1], start = iso, end = ecIsoPlus(start, len - 1), id = 'sp' + Date.now().toString(36);
    picked.forEach(x => { x.sprint = id; x.due = end; subsOf(x).forEach(y => { if (!done(y)) y.due = end; }); });
    save(x => { x.scrum.len = len; x.scrum.sprints = (x.scrum.sprints || []).concat([{ id, nr, start, end, ziel, status: 'laufend', commit: pickedSP, daily: [] }]); return x; },
      { scPick: {}, scZiel: '', rev: (app.state.rev || 0) + 1, upPlanV: Object.assign({}, app.state.upPlanV, { [key]: 'sprint' }), scMsg: 'Sprint ' + nr + ' gestartet: ' + dm(start) + ' – ' + dm(end) + ', ' + picked.length + (picked.length === 1 ? ' Eintrag' : ' Einträge') + (F.sp ? ', ' + pickedSP + (pickedSP === 1 ? ' Story Point' : ' Story Points') : '') + '.' }); };
  // ---------- laufender Sprint ----------
  const inS = cur ? all.filter(x => !x.usOf && x.sprint === cur.id) : [];
  const COLS = [['Backlog', 'Offen'], ['Fokus', 'In Arbeit'], ['Warten auf', 'Review'], ['Erledigt', 'Done']];
  const colOf = x => (done(x) ? 'Erledigt' : (COLS.some(c => c[0] === app.bucketOf(x)) ? app.bucketOf(x) : 'Backlog'));
  const notDone = x => { const o = subsOf(x).filter(y => !done(y)).length, a = akOf(x).filter(z => !z.ok).length;
    return o || a ? '„' + x.title + '“ ist noch nicht Done: ' + [o ? o + (o === 1 ? ' Task offen' : ' Tasks offen') : '', a ? a + (a === 1 ? ' Akzeptanzkriterium' : ' Akzeptanzkriterien') + ' nicht erfüllt' : ''].filter(Boolean).join(', ') + '. Auf der Karte „Tasks“ öffnen.' : ''; };
  const moveTo = (x, b) => { if (b === 'Erledigt' && !done(x) && rDeny(RR.abnehmen, 'abnehmen')) return; if (b === 'Erledigt' && !done(x) && notDone(x)) return msg(notDone(x)); if (b === 'Erledigt' && F.dodCheck && !done(x)) return app.setState({ scDod: { id: x.id, ok: {} } }); app.bucketTo(x.id, b); };
  const cols = COLS.map(([b, l], ci) => { const it = inS.filter(x => colOf(x) === b);
    return { name: l, n: String(it.length), sp: F.sp ? it.reduce((a, x) => a + spOf(x), 0) + ' SP' : '', empty: !it.length,
      items: it.map(x => ({ title: x.title, sp: F.sp && typeof x.sp === 'number' ? x.sp + ' SP' : '', hasSp: F.sp && typeof x.sp === 'number', who: x.owner === 'Team' ? 'noch niemand' : (x.owner === 'Du' ? 'du' : x.owner),
        mine: x.owner === 'Team' && !done(x), take: () => { if (rDeny(RR.tasks, 'tasks')) return; x.owner = 'Du'; x.mine = true; touch('Du arbeitest an „' + x.title + '“.'); },
        canL: ci > 0, canR: ci < COLS.length - 1, rightWhy: ci === COLS.length - 2 && !RR.abnehmen ? rW('abnehmen') : 'Weiter', rightOp: ci === COLS.length - 2 ? rO('abnehmen') : '1', left: () => moveTo(x, COLS[ci - 1][0]), right: () => moveTo(x, COLS[ci + 1][0]), open: () => app.openTask(x.id, 'projekt'),
        tb: tbox(x), drag: app.dragStart('sc:' + x.id), back: () => { x.sprint = null; x.rank = topRank(); touch('„' + x.title + '“ ist zurück im Product Backlog (oben).'); }, canBack: !done(x) })),
      over: app.dragOver('sc|' + b), drop: app.dropOn('sc|' + b, id => { const x = typeof id === 'string' && id.indexOf('sc:') === 0 ? TASK[id.slice(3)] : null; if (x && colOf(x) !== b) moveTo(x, b); }), hot: s.dragOver === 'sc|' + b ? accent : t.border }; });
  const totalSP = inS.reduce((a, x) => a + (F.sp ? spOf(x) : 1), 0), doneNow = inS.filter(done).reduce((a, x) => a + (F.sp ? spOf(x) : 1), 0);
  // Burndown: Ideal (gerade Linie) und Ist (Rest am Tagesende, bis heute)
  // Zwei Größen aus derselben Rechnung: breit (Sprint-Reiter, scrollt am Handy) und kompakt (Kennzahlen, passt auf 390 px)
  const mkBd = (W, H, X0, Y0) => {
    const days = Math.max(1, Math.round((D(cur.end) - D(cur.start)) / 864e5) + 1), max = Math.max(1, totalSP);
    const px = i => X0 + Math.round(i * W / Math.max(1, days - 1)), py = v => Y0 + Math.round(H - v / max * H);
    const pts = []; for (let i = 0; i < days; i++) { const d = ecIsoPlus(cur.start, i); if (d > iso) break; const rest = totalSP - inS.filter(x => done(x) && x.doneAt && x.doneAt <= d).reduce((a, x) => a + (F.sp ? spOf(x) : 1), 0); pts.push(px(i) + ',' + py(rest)); }
    const ti = Math.min(days - 1, Math.max(0, Math.round((TODAY - D(cur.start)) / 864e5)));
    return { has: true, ideal: px(0) + ',' + py(max) + ' ' + px(days - 1) + ',' + py(0), actual: pts.join(' '), todayX: String(px(ti)), y0: String(Y0), y1: String(Y0 + H), x0: String(X0), x1: String(X0 + W), yb: String(Y0 + H),
      maxL: String(totalSP), unit: F.sp ? 'Story Points' : 'Einträge', startL: dm(cur.start), endL: dm(cur.end), lx: String(X0 + W), ly: String(Y0 + H + 16), rest: String(totalSP - doneNow),
      state: (() => { const rest = totalSP - doneNow, ideal = max - max * ti / Math.max(1, days - 1); return rest <= ideal + 0.01 ? 'Im Plan: ' + rest + ' von ' + totalSP + ' offen.' : 'Hinter dem Plan: ' + rest + ' offen, ideal wären ' + Math.round(ideal) + '.'; })() };
  };
  const bd = cur && F.burn ? mkBd(560, 180, 40, 10) : { has: false }, bdS = cur && F.burn ? mkBd(236, 104, 36, 24) : { has: false };
  const days = cur ? Math.max(1, Math.round((D(cur.end) - D(cur.start)) / 864e5) + 1) : 0, day = cur ? Math.min(days, Math.max(1, Math.round((TODAY - D(cur.start)) / 864e5) + 1)) : 0;
  const daily = cur ? (cur.daily || []).slice().reverse().map(d0 => ({ d: dm(d0.d), text: d0.text, hind: !!d0.h, bg: d0.h ? '#FDF3F4' : t.surface2 })) : [];
  const addDaily = h => () => { const v = (app.state.scDaily || '').trim(); if (!v) return msg('Kurz notieren: Was hat sich seit gestern bewegt, was blockiert?');
    save(x => { x.scrum.sprints = x.scrum.sprints.map(z => (z.id === cur.id ? Object.assign({}, z, { daily: (z.daily || []).concat([{ d: iso, text: v, h: !!h }]) }) : z)); return x; }, { scDaily: '', scMsg: h ? 'Hindernis festgehalten. Der Scrum Master kümmert sich darum.' : 'Daily-Notiz gespeichert.' }); };
  const E = s.scEnd || null, setE = k => e => app.setState({ scEnd: Object.assign({}, app.state.scEnd, { [k]: e && e.target ? e.target.value : '' }) });
  const endSprint = () => { if (rDeny(RR.beenden, 'beenden')) return; const E2 = app.state.scEnd || {};
    if (F.retro && !(E2.gut || E2.besser)) return msg('Retrospektive: Was lief gut, was verbessern wir? Mindestens eins ausfüllen.');
    const open = inS.filter(x => !done(x)), dSP = inS.filter(done).reduce((a, x) => a + spOf(x), 0);
    const top = topRank(); open.forEach((x, i) => { x.sprint = null; if (x.due === cur.end) x.due = ''; x.rank = top - open.length + 1 + i; });  // Sprintende als Termin entfällt im Backlog (sonst sofort überfällig)
    open.forEach(x => subDue(x));
    if (E2.mass) { const id = app.quickTask({ title: 'Retro-Maßnahme: ' + E2.mass, proj: u.name, owner: 'Du' }); Object.assign(TASK[id], EN ? { ms: nid } : {}, { rank: topRank() - open.length, desc: 'Aus der Retrospektive von Sprint ' + cur.nr }); }
    save(x => { x.scrum.sprints = x.scrum.sprints.map(z => (z.id === cur.id ? Object.assign({}, z, { status: 'abgeschlossen', end: z.end > iso ? iso : z.end, doneSP: F.sp ? dSP : inS.filter(done).length, doneN: inS.filter(done).length, review: E2.review || '', retro: { gut: E2.gut || '', besser: E2.besser || '', mass: E2.mass || '' } }) : z)); return x; },
      { scEnd: null, rev: (app.state.rev || 0) + 1, upPlanV: Object.assign({}, app.state.upPlanV, { [key]: 'backlog' }), scMsg: 'Sprint ' + cur.nr + ' abgeschlossen' + (F.sp ? ': ' + dSP + ' Story Points erledigt' : '') + '.' + (open.length ? ' ' + open.length + ' unfertige Einträge sind zurück im Product Backlog (oben).' : '') + ' Jetzt den nächsten Sprint planen.' }); };
  // DoD-Prüfung (Lehrbuch)
  const DQ = s.scDod || null, dqx = DQ ? TASK[DQ.id] : null;
  const dodQ = dqx ? { title: dqx.title, items: sc.dod.map((d0, i) => ({ text: d0, checked: DQ.ok[i] ? 'true' : 'false', mark: DQ.ok[i] ? '✓' : '', bd: DQ.ok[i] ? GR : t.strong,
      go: () => app.setState({ scDod: Object.assign({}, app.state.scDod, { ok: Object.assign({}, app.state.scDod.ok, { [i]: !DQ.ok[i] }) }) }) })),
    allOk: sc.dod.every((d0, i) => DQ.ok[i]), confirm: () => { if (!sc.dod.every((d0, i) => DQ.ok[i])) return msg('Erst alle Punkte der Definition of Done abhaken.'); app.bucketTo(dqx.id, 'Erledigt'); app.setState({ scDod: null, scMsg: '„' + dqx.title + '“ ist Done.' }); },
    cancel: () => app.setState({ scDod: null }) } : null;
  // DoR-Prüfung an einer Story (Backlog)
  const RQ = s.scDor && TASK[s.scDor] && bl.includes(TASK[s.scDor]) ? TASK[s.scDor] : null;
  const dorQ = RQ ? { title: RQ.title, n: dorN(RQ) + ' von ' + dorL.length + ' erfüllt' + (isReady(RQ) ? ' – bereit für den Sprint.' : (dorPfl ? ' – erst wenn alles abgehakt ist, darf der Eintrag in den Sprint.' : '.')),
    items: dorL.map(d => { const on = (RQ.dor || []).includes(d); return { text: d, checked: on ? 'true' : 'false', mark: on ? '✓' : '', bd: on ? GR : t.strong,
      go: () => { const L = (RQ.dor || []).filter(z => dorL.includes(z)); RQ.dor = on ? L.filter(z => z !== d) : L.concat([d]); touch(); } }; }),
    close: () => app.setState({ scDor: null }) } : null;
  // ---------- Velocity ----------
  const vmax = Math.max(1, ...closed.map(z => Math.max(z.commit || 0, z.doneSP || 0)));
  const velo = { none: !closed.length, avg: avg === null ? '–' : avg + (F.sp ? ' SP' : ''), bars: closed.map(z => ({ label: 'Sprint ' + z.nr, commit: String(z.commit || 0), done: String(z.doneSP || 0),
      h1: Math.round((z.commit || 0) / vmax * 140) + 'px', h2: Math.round((z.doneSP || 0) / vmax * 140) + 'px', ziel: z.ziel || '', retro: z.retro && (z.retro.gut || z.retro.besser) ? 'Retro: ' + [z.retro.gut && '+ ' + z.retro.gut, z.retro.besser && '△ ' + z.retro.besser].filter(Boolean).join(' · ') : '' })) };
  // ---------- Definition of Done / Rollen ----------
  const dod = { items: sc.dod.map((d0, i) => ({ text: d0, del: () => save(x => { x.scrum.dod = x.scrum.dod.filter((z, k) => k !== i); return x; }) })), newT: s.scDodNew || '',
    setNew: e => app.setState({ scDodNew: e && e.target ? e.target.value : '' }), add: () => { const v = (app.state.scDodNew || '').trim(); if (!v) return; save(x => { x.scrum.dod = (x.scrum.dod || []).concat([v]); return x; }, { scDodNew: '' }); } };
  const dor = { items: dorL.map((d0, i) => ({ text: d0, del: () => save(x => { x.scrum.dor = (x.scrum.dor || dorL).filter((z, k) => k !== i); return x; }) })), newT: s.scDorNew || '',
    setNew: e => app.setState({ scDorNew: e && e.target ? e.target.value : '' }), add: () => { const v = (app.state.scDorNew || '').trim(); if (!v) return; save(x => { x.scrum.dor = (x.scrum.dor || dorL).concat([v]); return x; }, { scDorNew: '' }); },
    pfl: dorPfl ? 'true' : 'false', pflMark: dorPfl ? '✓' : '', pflBd: dorPfl ? GR : t.strong,
    pflTxt: dorPfl ? 'Pflicht: Nur Einträge mit erfüllter DoR kommen in den Sprint.' : 'Nur Hinweis: Die DoR wird angezeigt, der Sprint startet auch ohne.',
    togglePfl: () => save(x => { x.scrum.dorPflicht = !dorPfl; return x; }, { scMsg: !dorPfl ? 'Definition of Ready ist jetzt Pflicht für die Sprint-Planung.' : 'Definition of Ready ist jetzt nur ein Hinweis.' }) };
  const mem = (u.members || ['Du']).slice(0, 12), rolle = (k, lbl) => ({ label: lbl, opts: [''].concat(mem).map(m => ({ label: m || '–', pressed: (sc.rollen || {})[k] === m ? 'true' : 'false', ring: (sc.rollen || {})[k] === m ? accent : t.border, bg: (sc.rollen || {})[k] === m ? t.soft : t.surface,
    go: () => rDeny(RR.rollen, 'rollen') || save(x => { x.scrum.rollen = Object.assign({}, x.scrum.rollen, { [k]: m }); return x; }) })) });
  const legacy = !u.scrum ? (u.tree || []).filter(n => n.type === 'phase') : [];
  const migrate = () => { const ph = legacy.slice().sort((a, b) => (a.start < b.start ? -1 : 1)), sub2 = p => { const ids = new Set([p.id]); (function w(l) { (l || []).forEach(c => { ids.add(c.id); w(c.children); }); })(p.children); return ids; };
    const out = []; let nr = 0;
    ph.forEach(p => { const ids = sub2(p), tk = all.filter(x => ids.has(x.ms) || (!x.ms && x.due >= p.start && x.due <= p.end));
      if (p.start > iso) { tk.forEach(x => { x.sprint = null; x.ms = null; }); return; }
      nr++; const id = 'sp' + Date.now().toString(36) + nr, run = p.end >= iso && !out.some(z => z.status === 'laufend');
      tk.forEach(x => { x.sprint = id; x.ms = null; });
      out.push({ id, nr, start: p.start, end: p.end, ziel: p.desc || '', status: run ? 'laufend' : 'abgeschlossen', commit: tk.length, doneSP: tk.filter(done).length, doneN: tk.filter(done).length, daily: [] }); });
    all.filter(x => !x.sprint).forEach((x, i) => { x.rank = i + 1; x.ms = null; });
    save(y => { y.scrum = Object.assign(ecScDefault(), { sprints: out }); y.tree = []; y.tiefe = y.tiefe || 50; return y; }, { rev: (app.state.rev || 0) + 1, scMsg: 'Umgestellt: ' + out.length + ' Sprint(s) übernommen, Phasen entfernt. Story Points bitte im Backlog schätzen.' }); };
  return {
    none: false, F: Object.assign({}, F, { roles: F.roles || RC.expl || !!EN }), tie, legacy: legacy.length > 0, legacyTxt: legacy.length + (legacy.length === 1 ? ' Phase' : ' Phasen') + ' („' + legacy.map(p => p.name).slice(0, 3).join('“, „') + '“)', migrate, msg: s.scMsg || '', hasMsg: !!s.scMsg,
    roles: [rolle('po', 'Product Owner (ordnet das Backlog, nimmt ab)'), rolle('sm', 'Scrum Master (Prozess, beseitigt Hindernisse)')], devs: 'Developers: ' + (mem.filter(m => m !== (sc.rollen || {}).po && m !== (sc.rollen || {}).sm).join(', ') || mem.join(', ') + ' (im kleinen Team übernimmt eine Person auch eine zweite Rolle)'),
    pgoal: sc.ziel || '', setPgoal: e => rDeny(RR.ziel, 'ziel') || save(x => { x.scrum.ziel = e && e.target ? e.target.value : ''; return x; }),
    bl: { items: blItems, none: !blItems.length, count: blItems.length + (blItems.length === 1 ? ' Eintrag' : ' Einträge'), spSum: F.sp ? blItems.length ? bl.reduce((a, x) => a + spOf(x), 0) + ' SP gesamt' + (bl.some(x => typeof x.sp !== 'number') ? ' · ' + bl.filter(x => typeof x.sp !== 'number').length + ' noch nicht geschätzt (Refinement)' : '') : '' : '',
      t: NB.t || '', r: NB.r || '', z: NB.z || '', n: NB.n || '', setT: setNB('t'), setR: setNB('r'), setZ: setNB('z'), setN: setNB('n'), add: addStory,
      spNew: EC_SP.map(v => ({ label: String(v), pressed: String(NB.sp) === String(v) ? 'true' : 'false', ring: String(NB.sp) === String(v) ? accent : t.border, bg: String(NB.sp) === String(v) ? t.soft : t.surface, go: () => app.setState({ scNew: Object.assign({}, app.state.scNew, { sp: String(NB.sp) === String(v) ? null : v }) }) })) },
    plan: { can: !cur, running: !!cur, runTxt: cur ? 'Sprint ' + cur.nr + ' läuft bis ' + dm(cur.end) + ' Die nächste Planung startet nach dem Abschluss. Einzelne Einträge holst du links mit „→ In Sprint“ dazu.' : '',
      picked: picked.length + (picked.length === 1 ? ' Eintrag' : ' Einträge') + (F.sp ? ', ' + pickedSP + ' SP' : ''), cap: F.velo && avg !== null ? 'Velocity der letzten Sprints: Ø ' + avg + ' SP' + (pickedSP > avg ? ' – das ist mehr, als das Team bisher geschafft hat.' : '') : (F.velo ? 'Noch keine Velocity: Der erste Sprint zeigt, was das Team schafft.' : ''), capWarn: F.velo && avg !== null && pickedSP > avg, dorHint: F.dor && !dorPfl && picked.some(x => !isReady(x)) ? 'Hinweis: ' + picked.filter(x => !isReady(x)).length + ' der ausgewählten Einträge erfüllen die Definition of Ready noch nicht.' : '', hasDorHint: F.dor && !dorPfl && picked.some(x => !isReady(x)),
      ziel: s.scZiel || '', setZiel: e => app.setState({ scZiel: e && e.target ? e.target.value : '' }), start: startSprint, nr: String(sprints.length + 1),
      lens: LENS.map(([v, l]) => ({ label: l, pressed: len === v ? 'true' : 'false', ring: len === v ? accent : t.border, bg: len === v ? t.soft : t.surface, go: () => app.setState({ scLen: v }) })) },
    sp: { has: !!cur, none: !cur, name: cur ? 'Sprint ' + cur.nr : '', range: cur ? dm(cur.start) + ' – ' + dm(cur.end) + ' · Tag ' + day + ' von ' + days : '', ziel: cur && cur.ziel ? cur.ziel : '', hasZiel: !!(cur && cur.ziel),
      prog: totalSP ? Math.round(doneNow / totalSP * 100) + '%' : '0%', progTxt: doneNow + ' von ' + totalSP + (F.sp ? ' Story Points' : ' Einträgen') + ' erledigt', cols, bd, bdS,
      dodTxt: F.dod ? 'Done heißt: ' + sc.dod.join(' · ') : '', daily, noDaily: !daily.length, dailyIn: s.scDaily || '', setDaily: e => app.setState({ scDaily: e && e.target ? e.target.value : '' }), addDaily: addDaily(false), addHind: addDaily(true),
      endOpen: !!E, endBtn: () => app.setState({ scEnd: E ? null : {} }), review: (E || {}).review || '', gut: (E || {}).gut || '', besser: (E || {}).besser || '', mass: (E || {}).mass || '',
      setReview: setE('review'), setGut: setE('gut'), setBesser: setE('besser'), setMass: setE('mass'), end: endSprint, openN: String(inS.filter(x => !done(x)).length) },
    dodQ, hasDodQ: !!dodQ, velo, dod, dor, dorQ, hasDorQ: !!dorQ,
    rr: { on: rOn, my: 'Deine Rolle: ' + rMy + ' ·', what: !rOn ? '' : 'du darfst ' + (EC_SC_AKT.every(([k]) => RR[k]) ? 'alles.' : (EC_SC_AKT.filter(([k]) => RR[k]).map(q => q[2]).join(', ') || 'nur lesen') + '.'),
      ordOp: rO('ordnen'), devOp: rO('schaetzen'), planOp: rO('planen'), endOp: rO('beenden'), storyOp: rO('story'), tasksOp: rO('tasks'), akOp: rO('ak'), zielOp: rO('ziel'),
      ordWhy: rW('ordnen'), devWhy: rW('schaetzen'), planWhy: rW('planen'), endWhy: rW('beenden'), storyWhy: rW('story'), tasksWhy: rW('tasks'), akWhy: rW('ak'), zielWhy: rW('ziel') },
    rechte: ecScRechteUI(app, uu, t, accent, save, EN ? 'Dieses Scrum-Element' : 'Dieses Projekt', !!EN, () => ecTieEdit(app))
  };
}

// ================= V-Modell XT als eigenes Verfahren (Methodentreue 5–100 %) =================
// Daten im Projekt: u.tiefe, u.vxt = { typ, merk{hw,sw,sich,fp}, extra[], prod{pid:{st,wer}}, rollen{rid:name}, dp{dpid:{am,von}} }
const VXT_VB = [
  { id: 'pm', name: 'Projektmanagement', kern: true, prod: [['p_phb', 'Projekthandbuch'], ['p_plan', 'Projektplan'], ['p_risk', 'Risikoliste'], ['p_stat', 'Projektstatusbericht'], ['p_absch', 'Projektabschlussbericht']], rollen: [['r_pl', 'Projektleiter'], ['r_la', 'Lenkungsausschuss']] },
  { id: 'qs', name: 'Qualitätssicherung', kern: true, prod: [['p_qsh', 'QS-Handbuch'], ['p_pspd', 'Prüfspezifikation Dokument'], ['p_pprd', 'Prüfprotokoll Dokument']], rollen: [['r_qs', 'QS-Verantwortlicher'], ['r_pr', 'Prüfer']] },
  { id: 'km', name: 'Konfigurationsmanagement', kern: true, prod: [['p_kmh', 'KM-Handbuch'], ['p_konf', 'Produktkonfiguration']], rollen: [['r_km', 'KM-Verantwortlicher']] },
  { id: 'pam', name: 'Problem- und Änderungsmanagement', kern: true, prod: [['p_aea', 'Änderungsantrag / Problemmeldung'], ['p_aesl', 'Änderungsstatusliste']], rollen: [['r_ccb', 'Änderungssteuerungsgruppe']] },
  { id: 'af', name: 'Anforderungsfestlegung', ag: true, prod: [['p_anf', 'Anforderungen (Lastenheft)'], ['p_abn', 'Abnahmeerklärung']], rollen: [['r_ana', 'Anforderungsanalytiker (AG)']] },
  { id: 'se', name: 'Systemerstellung', an: true, prod: [['p_gss', 'Gesamtsystemspezifikation (Pflichtenheft)'], ['p_sarch', 'Systemarchitektur'], ['p_sspez', 'Systemspezifikation'], ['p_psps', 'Prüfspezifikation System'], ['p_sys', 'System (integriert)'], ['p_pprs', 'Prüfprotokoll System'], ['p_lief', 'Lieferung']], rollen: [['r_sa', 'Systemarchitekt'], ['r_si', 'Systemintegrator']] },
  { id: 'hw', name: 'Hardwareentwicklung', merk: 'hw', prod: [['p_hwa', 'Hardwarearchitektur'], ['p_hws', 'Hardwarespezifikation'], ['p_hwe', 'Hardwareelement'], ['p_pphw', 'Prüfprotokoll Hardware']], rollen: [['r_hwa', 'HW-Architekt'], ['r_hwe', 'HW-Entwickler']] },
  { id: 'sw', name: 'Softwareentwicklung', merk: 'sw', prod: [['p_swa', 'Softwarearchitektur'], ['p_sws', 'Softwarespezifikation'], ['p_swe', 'Softwareelement'], ['p_ppsw', 'Prüfprotokoll Software']], rollen: [['r_swa', 'SW-Architekt'], ['r_swe', 'SW-Entwickler']] },
  { id: 'sich', name: 'Sicherheit', merk: 'sich', prod: [['p_sana', 'Sicherheitsanalyse'], ['p_skon', 'Sicherheitskonzept']], rollen: [['r_sb', 'Sicherheitsbeauftragter']] },
  { id: 'fp', name: 'Evaluierung von Fertigprodukten', merk: 'fp', prod: [['p_mfp', 'Marktsichtung Fertigprodukte'], ['p_bfp', 'Bewertung Fertigprodukte']], rollen: [] },
  { id: 'ma', name: 'Messung und Analyse', opt: true, prod: [['p_mak', 'Messkonzept'], ['p_mdat', 'Messdaten und Auswertung']], rollen: [] },
  { id: 'kpm', name: 'Kaufmännisches Projektmanagement', opt: true, prod: [['p_kalk', 'Kalkulation'], ['p_nkalk', 'Nachkalkulation']], rollen: [] }
];
const VXT_DP = [
  ['dp1', 'Projekt genehmigt', []], ['dp2', 'Projekt definiert', ['p_phb', 'p_plan', 'p_qsh', 'p_kmh']], ['dp3', 'Anforderungen festgelegt', ['p_anf', 'p_sana', 'p_mfp']],
  ['dp4', 'System spezifiziert', ['p_gss', 'p_skon']], ['dp5', 'System entworfen', ['p_sarch', 'p_sspez', 'p_psps', 'p_bfp']], ['dp6', 'Feinentwurf abgeschlossen', ['p_hwa', 'p_hws', 'p_swa', 'p_sws']],
  ['dp7', 'Systemelemente realisiert', ['p_hwe', 'p_pphw', 'p_swe', 'p_ppsw']], ['dp8', 'System integriert', ['p_sys', 'p_pprs', 'p_konf']], ['dp9', 'Lieferung durchgeführt', ['p_lief']],
  ['dp10', 'Abnahme erfolgt', ['p_abn']], ['dp11', 'Projekt abgeschlossen', ['p_absch']]
];
const VXT_ST = [['offen', 'nicht begonnen', '#8A8886'], ['bearb', 'in Bearbeitung', '#0F6CBD'], ['vorg', 'vorgelegt (QS)', '#A33F06'], ['fertig', 'fertiggestellt', '#107C10']];
function ecVxtDefault() { return { typ: 'an', merk: { hw: true, sw: true, sich: false, fp: false }, extra: [], prod: {}, rollen: { r_pl: 'Du' }, dp: {} }; }
function ecVxtLevel(v) { const L = ecScLevel(v); return { L, prod: L >= 2, dp: L >= 3, rollen: L >= 3, tail: L >= 4, strict: L >= 4 }; }
function ecVxtVB(vx, F) {
  if (!F.tail) return VXT_VB.filter(b => b.kern || ['af', 'se'].includes(b.id));
  return VXT_VB.filter(b => b.kern || (b.ag && vx.typ !== 'an') || (b.an && vx.typ !== 'ag') || (b.merk && vx.merk[b.merk]) || (b.opt && (vx.extra || []).includes(b.id)));
}
function ecVxt(app, key, t, accent) {
  const s = app.state, u = (s.uprojs || []).find(x => x.key === key); if (!u) return { none: true };
  const vx = Object.assign(ecVxtDefault(), u.vxt || {}), tiefe = ecTiefe(u), F = ecVxtLevel(tiefe), iso = ecIso(TODAY), GR = '#107C10';
  const save = (fn, extra) => app.setState(Object.assign({ uprojs: (app.state.uprojs || []).map(x => (x.key === key ? fn(Object.assign({}, x, { vxt: Object.assign(ecVxtDefault(), x.vxt || {}) })) : x)) }, extra || {}));
  const msg = m => app.setState({ vxMsg: m });
  const dm = d => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '');
  const LV = [[1, 'Leicht', 'V-Darstellung mit Ebenen und Zeitplan.'], [2, 'Mittel', '+ Produkte (Ergebnisse) mit Zustand und Verantwortlichen.'], [3, 'Fortgeschritten', '+ Entscheidungspunkte (Freigabe erst mit fertigen Produkten), Rollen.'], [4, 'Lehrbuch', '+ Tailoring (Projektmerkmale → Vorgehensbausteine → Produkte und Rollen), Kernbausteine Pflicht, Entscheidungspunkte der Reihe nach, fertiggestellt nur über „vorgelegt“ (QS).']];
  const tie = { edit: () => ecTieEdit(app), val: String(tiefe), pct: tiefe + ' %', level: LV[F.L - 1][1], desc: LV.filter(l => l[0] <= F.L).map(l => l[2]).join(' '), open: !!s.vxTie, toggle: () => app.setState({ vxTie: !app.state.vxTie }), btn: s.vxTie ? 'Weniger' : 'Was ist aktiv?',
    set: e => { const v = Math.max(5, Math.min(100, Math.round((+(e && e.target ? e.target.value : 50)) / 5) * 5)); save(x => Object.assign(x, { tiefe: v })); } };
  const vbs = ecVxtVB(vx, F), active = {}; vbs.forEach(b => b.prod.forEach(([pid, n]) => { active[pid] = { n, vb: b.name }; }));
  const stOf = pid => ((vx.prod || {})[pid] || {}).st || 'offen', isF = pid => stOf(pid) === 'fertig';
  const mem = (u.members || ['Du']).slice(0, 12);
  // ---------- Produkte ----------
  const setProd = (pid, patch, m) => save(x => { x.vxt.prod = Object.assign({}, x.vxt.prod, { [pid]: Object.assign({}, (x.vxt.prod || {})[pid], patch) }); return x; }, { vxMsg: m || '' });
  const stepSt = (pid, d) => { const i = VXT_ST.findIndex(z => z[0] === stOf(pid)), j = Math.max(0, Math.min(VXT_ST.length - 1, i + d));
    if (F.strict && d > 0 && VXT_ST[j][0] === 'fertig' && stOf(pid) !== 'vorg') return msg('Lehrbuch: „' + active[pid].n + '“ erst vorlegen, die QS prüft und stellt dann fertig.');
    if (F.strict && d > 0 && VXT_ST[j][0] === 'vorg' && !(((vx.prod || {})[pid] || {}).files || []).length) return msg('Lehrbuch: Zum Vorlegen gehört das Dokument – erst „📎“ eine Datei anhängen.');
    setProd(pid, { st: VXT_ST[j][0], am: iso }, '„' + active[pid].n + '“: ' + VXT_ST[j][1] + '.'); };
  const groups = vbs.map(b => ({ name: b.name, tag: b.kern ? 'Kern' : (b.opt ? 'optional' : ''), hasTag: !!(b.kern || b.opt),
    rows: b.prod.map(([pid, n]) => { const st = stOf(pid), z = VXT_ST.find(q => q[0] === st), p = (vx.prod || {})[pid] || {};
      return { name: n, st: z[1], col: z[2], am: p.am ? 'seit ' + dm(p.am) : '', wer: p.wer || '–', canUp: st !== 'fertig', canDown: st !== 'offen', up: () => stepSt(pid, 1), down: () => stepSt(pid, -1),
        upL: st === 'vorg' ? 'Fertigstellen' : (st === 'bearb' ? 'Vorlegen' : (st === 'offen' ? 'Beginnen' : '')),
        who: mem.map(m => ({ label: m, pressed: p.wer === m ? 'true' : 'false', ring: p.wer === m ? accent : t.border, go: () => setProd(pid, { wer: p.wer === m ? '' : m }) })),
        files: (p.files || []).map(f => ({ name: f.n, url: f.url })), hasFiles: !!(p.files || []).length,
        upload: e => ecUploadOne(key, e, (f, err) => { if (!f) return msg(err); const cur = (((app.state.uprojs || []).find(x => x.key === key) || {}).vxt || {}).prod || {}; setProd(pid, { files: ((cur[pid] || {}).files || []).concat([f]) }, '„' + f.n + '“ an „' + n + '“ angehängt.'); }) }; }) }));
  const nP = Object.keys(active).length, nF = Object.keys(active).filter(isF).length;
  // ---------- Entscheidungspunkte ----------
  const dps = VXT_DP.map(([id, name, req], i) => ({ id, name, req: req.filter(p => active[p]), i })).filter(d => d.req.length || d.id === 'dp1');
  const dpRows = dps.map((d, k) => { const ok = d.req.every(isF), fr = (vx.dp || {})[d.id], prevOk = k === 0 || !!(vx.dp || {})[dps[k - 1].id];
    return { name: d.name, nr: String(k + 1), frei: !!fr, offen: !fr, frTxt: fr ? 'freigegeben ' + dm(fr.am) + (fr.von ? ' · ' + fr.von : '') : '', bd: fr ? GR : (ok ? accent : t.border), dot: fr ? GR : t.surface,
      req: d.req.map(p => ({ n: active[p].n, st: VXT_ST.find(q => q[0] === stOf(p))[1], col: VXT_ST.find(q => q[0] === stOf(p))[2] })), noReq: !d.req.length,
      can: !fr && ok && (!F.strict || prevOk), dis: !fr && ok && (!F.strict || prevOk) ? 'false' : 'true', op: !fr && ok && (!F.strict || prevOk) ? '1' : '0.45', why: fr ? '' : (!ok ? 'Fehlt: ' + d.req.filter(p => !isF(p)).map(p => active[p].n).join(', ') : (F.strict && !prevOk ? 'Erst „' + dps[k - 1].name + '“ freigeben (Reihenfolge).' : 'Bereit zur Entscheidung.')),
      go: () => { if (!(d.req.every(isF))) return msg('„' + d.name + '“: Erst alle Produkte fertigstellen.'); if (F.strict && !prevOk) return msg('Lehrbuch: Entscheidungspunkte der Reihe nach.');
        save(x => { x.vxt.dp = Object.assign({}, x.vxt.dp, { [d.id]: { am: iso, von: (x.vxt.rollen || {}).r_la || (x.vxt.rollen || {}).r_pl || 'Du' } }); return x; }, { vxMsg: 'Entscheidungspunkt „' + d.name + '“ freigegeben.' }); },
      undo: () => save(x => { const o = Object.assign({}, x.vxt.dp); delete o[d.id]; x.vxt.dp = o; return x; }, { vxMsg: '„' + d.name + '“ wieder offen.' }) }; });
  const nD = dps.filter(d => (vx.dp || {})[d.id]).length, nextDp = dpRows.find(d => d.offen);
  // ---------- Rollen ----------
  const rollen = []; vbs.forEach(b => b.rollen.forEach(([rid, n]) => { if (!rollen.some(r => r.rid === rid)) rollen.push({ rid, n, vb: b.name }); }));
  const rows = rollen.map(r => ({ name: r.n, vb: r.vb, wer: (vx.rollen || {})[r.rid] || '', none: !(vx.rollen || {})[r.rid],
    opts: mem.map(m => ({ label: m, pressed: (vx.rollen || {})[r.rid] === m ? 'true' : 'false', ring: (vx.rollen || {})[r.rid] === m ? accent : t.border, bg: (vx.rollen || {})[r.rid] === m ? t.soft : t.surface,
      go: () => save(x => { x.vxt.rollen = Object.assign({}, x.vxt.rollen, { [r.rid]: (x.vxt.rollen || {})[r.rid] === m ? '' : m }); return x; }) })) }));
  // ---------- Tailoring ----------
  const chip = (on, label, go, sub) => ({ label, sub: sub || '', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
  const tail = {
    typ: [['an', 'Auftragnehmer (wir entwickeln)'], ['ag', 'Auftraggeber (wir beauftragen)'], ['agan', 'beides (interne Entwicklung)']].map(([k, l]) => chip(vx.typ === k, l, () => save(x => { x.vxt.typ = k; return x; }))),
    merk: [['hw', 'Hardware wird entwickelt'], ['sw', 'Software wird entwickelt'], ['sich', 'Sicherheitsrelevant'], ['fp', 'Fertigprodukte (Zukauf) einsetzen']].map(([k, l]) => chip(!!vx.merk[k], l, () => save(x => { x.vxt.merk = Object.assign({}, x.vxt.merk, { [k]: !x.vxt.merk[k] }); return x; }))),
    extra: VXT_VB.filter(b => b.opt).map(b => chip((vx.extra || []).includes(b.id), b.name, () => save(x => { const e = x.vxt.extra || []; x.vxt.extra = e.includes(b.id) ? e.filter(z => z !== b.id) : e.concat([b.id]); return x; }))),
    vbs: vbs.map(b => ({ name: b.name, why: b.kern ? 'Kern, Pflicht' : (b.opt ? 'zusätzlich gewählt' : (b.merk ? 'aus Projektmerkmal' : 'aus Projekttyp')), n: b.prod.length + ' Produkte' + (b.rollen.length ? ', ' + b.rollen.length + ' Rollen' : '') })),
    sum: vbs.length + ' Vorgehensbausteine · ' + nP + ' Produkte · ' + rollen.length + ' Rollen · ' + dps.length + ' Entscheidungspunkte'
  };
  return { none: false, F, tie, msg: s.vxMsg || '', hasMsg: !!s.vxMsg,
    prod: { groups, sum: nF + ' von ' + nP + ' Produkten fertiggestellt', pct: (nP ? Math.round(nF / nP * 100) : 0) + '%', strictTxt: F.strict ? 'Lehrbuch: fertiggestellt nur über „vorgelegt“ (QS-Prüfung).' : '' },
    dp: { rows: dpRows, sum: nD + ' von ' + dps.length + ' Entscheidungspunkten freigegeben' + (nextDp ? ' · nächster: „' + nextDp.name + '“' : ' · alle durchlaufen') },
    rollen: { rows, sum: rows.filter(r => !r.none).length + ' von ' + rows.length + ' Rollen besetzt' }, tail };
}

// ================= Wasserfall / Gantt als eigenes Verfahren (Methodentreue 5–100 %) =================
// Daten: u.tiefe, u.wf = { abn{phaseId:{am,von,erg}}, doks{lh,ph:{st,ver,am}}, crUsed }
function ecWfLevel(v) { const L = ecScLevel(v); return { L, abn: L >= 2, doks: L >= 3, base: L >= 3, seq: L >= 3, strict: L >= 4 }; }
function ecWf(app, key, t, accent) {
  const s = app.state, u = (s.uprojs || []).find(x => x.key === key); if (!u) return { none: true };
  const wf = Object.assign({ abn: {}, doks: {}, crUsed: 0 }, u.wf || {}), tiefe = ecTiefe(u), F = ecWfLevel(tiefe), iso = ecIso(TODAY), GR = '#107C10', RED = '#C50F1F', AMB = '#A33F06';
  const save = (fn, extra) => app.setState(Object.assign({ uprojs: (app.state.uprojs || []).map(x => (x.key === key ? fn(Object.assign({}, x, { wf: Object.assign({ abn: {}, doks: {}, crUsed: 0 }, x.wf || {}) })) : x)) }, extra || {}));
  const msg = m => app.setState({ wfMsg: m });
  const dm = d => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '–');
  const LV = [[1, 'Leicht', 'Gantt mit Phasen.'], [2, 'Mittel', '+ Phasen mit Status und förmlicher Abnahme.'], [3, 'Fortgeschritten', '+ Lasten- und Pflichtenheft mit Freigabe, Baseline-Vergleich; Abnahme erst mit erledigten Aufgaben und Gates, Phasen der Reihe nach.'], [4, 'Lehrbuch', '+ Pflichtenheft erst nach freigegebenem Lastenheft, Abnahme ab Phase 2 nur mit beiden Dokumenten und Abnahmeprotokoll, Änderungen an freigegebenen Dokumenten und Terminen nur mit genehmigtem Change Request.']];
  const tie = { edit: () => ecTieEdit(app), val: String(tiefe), pct: tiefe + ' %', level: LV[F.L - 1][1], desc: LV.filter(l => l[0] <= F.L).map(l => l[2]).join(' '), open: !!s.wfTie, toggle: () => app.setState({ wfTie: !app.state.wfTie }), btn: s.wfTie ? 'Weniger' : 'Was ist aktiv?',
    set: e => { const v = Math.max(5, Math.min(100, Math.round((+(e && e.target ? e.target.value : 50)) / 5) * 5)); save(x => Object.assign(x, { tiefe: v })); } };
  // Change Requests des Projekts (Modul „Change Requests“)
  const CR = ((s.crBy || {})[key]) || [], crOk = CR.filter(c => c.st === 'genehmigt').length, crOpen = CR.filter(c => c.st === 'eingereicht').length, crFree = Math.max(0, crOk - (wf.crUsed || 0));
  const toCR = () => app.setState({ ptab: 'aenderungen' });
  // ---------- Dokumente ----------
  const DOKS = [['lh', 'Lastenheft', 'Was soll erreicht werden? (Auftraggeber: Anforderungen, Rahmenbedingungen, Abnahmekriterien)'], ['ph', 'Pflichtenheft', 'Wie wird es umgesetzt? (Auftragnehmer: Lösung, Technik, Prüfplan)']];
  const DST = [['entwurf', 'Entwurf', '#8A8886'], ['pruef', 'in Prüfung', AMB], ['frei', 'freigegeben', GR]];
  const dOf = k => Object.assign({ st: 'entwurf', ver: 0 }, (wf.doks || {})[k]), freiD = k => dOf(k).st === 'frei';
  const setD = (k, patch, m, extra) => save(x => { x.wf.doks = Object.assign({}, x.wf.doks, { [k]: Object.assign({}, dOf(k), patch) }); if (extra) extra(x); return x; }, { wfMsg: m || '' });
  const doks = DOKS.map(([k, n, sub]) => { const d = dOf(k), z = DST.find(q => q[0] === d.st);
    return { name: n, sub, st: z[1], col: z[2], ver: d.ver ? 'Version ' + d.ver + (d.am ? ' · freigegeben ' + dm(d.am) : '') : 'noch keine freigegebene Version', frei: d.st === 'frei', nichtFrei: d.st !== 'frei',
      nextL: d.st === 'entwurf' ? 'Zur Prüfung geben' : 'Freigeben',
      next: () => { if (F.strict && k === 'ph' && !freiD('lh')) return msg('Lehrbuch: Das Pflichtenheft baut auf dem freigegebenen Lastenheft auf.');
        if (d.st === 'entwurf' && F.strict && !(d.files || []).length) return msg('Lehrbuch: Erst das ' + n + ' als Datei anhängen („📎“), dann zur Prüfung geben.');
        if (d.st === 'entwurf') return setD(k, { st: 'pruef' }, n + ' liegt zur Prüfung vor.');
        setD(k, { st: 'frei', ver: (d.ver || 0) + 1, am: iso }, n + ' freigegeben (Version ' + ((d.ver || 0) + 1) + ').'); },
      files: (d.files || []).map(f => ({ name: f.n, url: f.url, am: f.am ? fmt(D(f.am)) : '' })), hasFiles: !!(d.files || []).length,
      upload: e => ecUploadOne(key, e, (f, err) => { if (!f) return msg(err); setD(k, { files: (dOf(k).files || []).concat([f]) }, '„' + f.n + '“ als ' + n + ' angehängt.'); }),
      change: () => { if (F.strict && crFree < 1) return msg('Lehrbuch: Ein freigegebenes ' + n + ' ändert sich nur über einen genehmigten Change Request (Reiter „Change Requests“).');
        setD(k, { st: 'entwurf' }, n + ' wird überarbeitet' + (F.strict ? ' (genehmigter Change Request verbraucht)' : '') + '.', F.strict ? x => { x.wf.crUsed = (x.wf.crUsed || 0) + 1; } : null); } }; });
  // ---------- Phasen ----------
  const ph = (u.tree || []).filter(n => n.type === 'phase').slice().sort((a, b) => (a.start < b.start ? -1 : 1));
  const T = TASKS.filter(x => x.proj === u.name);
  const sub = p => { const ids = new Set([p.id]), gates = []; (function w(l) { (l || []).forEach(c => { ids.add(c.id); if (c.type === 'gate') gates.push(c); w(c.children); }); })(p.children); return { ids, gates }; };
  const stN = n => { try { return NODE[n.id] ? app.nodeStatus(NODE[n.id]) : ''; } catch (e) { return ''; } };
  const E = s.wfErg || {};
  const phases = ph.map((p, i) => { const sb = sub(p), tk = T.filter(x => sb.ids.has(x.ms) || (!x.ms && x.due && x.due >= p.start && x.due <= p.end)), tkD = tk.filter(x => app.isDone(x)).length, gD = sb.gates.filter(g => ecGateOk(s, g, stN(g))).length;
    const a = (wf.abn || {})[p.id], prev = ph[i - 1], prevOk = !prev || !!(wf.abn || {})[prev.id], allDone = tkD === tk.length && gD === sb.gates.length;
    const status = a ? 'abgenommen' : (p.start > iso ? 'geplant' : (allDone && (tk.length || sb.gates.length) ? 'bereit zur Abnahme' : (p.end < iso ? 'überfällig' : 'läuft')));
    const col = { abgenommen: GR, geplant: '#8A8886', 'bereit zur Abnahme': accent, 'überfällig': RED, 'läuft': AMB }[status];
    const block = !a && F.seq && !prevOk && p.start <= iso ? 'Vorige Phase „' + prev.name + '“ ist noch nicht abgenommen.' : '';
    const why = () => { if (F.seq && !allDone) return 'Erst alle Aufgaben (' + tkD + '/' + tk.length + ') und Gates (' + gD + '/' + sb.gates.length + ') erledigen.';
      if (F.seq && !prevOk) return 'Erst „' + prev.name + '“ abnehmen (Reihenfolge).';
      if (F.strict && i > 0 && !(freiD('lh') && freiD('ph'))) return 'Lehrbuch: Ab Phase 2 müssen Lasten- und Pflichtenheft freigegeben sein.';
      if (F.strict && !(E[p.id] || '').trim()) return 'Lehrbuch: Abnahmeprotokoll (Ergebnis der Abnahme) eintragen.'; return ''; };
    return { id: p.id, nr: String(i + 1), name: p.name, range: dm(p.start) + ' – ' + dm(p.end), status, col, prog: tk.length ? Math.round(tkD / tk.length * 100) + '%' : (a ? '100%' : '0%'),
      sub: tkD + ' von ' + tk.length + ' Aufgaben · ' + gD + ' von ' + sb.gates.length + ' Gates', abg: !!a, offen: !a, abTxt: a ? 'abgenommen am ' + dm(a.am) + ' von ' + (a.von === 'Du' ? 'dir' : a.von) + (a.erg ? ': „' + a.erg + '“' : '') : '',
      block, hasBlock: !!block, erg: E[p.id] || '', setErg: e => app.setState({ wfErg: Object.assign({}, app.state.wfErg, { [p.id]: e && e.target ? e.target.value : '' }) }),
      abnehmen: () => { const w = why(); if (w) return msg(w); save(x => { x.wf.abn = Object.assign({}, x.wf.abn, { [p.id]: { am: iso, von: 'Du', erg: (E[p.id] || '').trim() } }); return x; }, { wfMsg: 'Phase „' + p.name + '“ abgenommen.' }); },
      undo: () => save(x => { const o = Object.assign({}, x.wf.abn); delete o[p.id]; x.wf.abn = o; return x; }, { wfMsg: 'Abnahme von „' + p.name + '“ zurückgenommen.' }),
      open: () => app.openNode(p.id, 'planung') }; });
  // ---------- Baseline ----------
  const bl = (s.blBy || {})[key], flat = []; (function w(l) { (l || []).forEach(n => { flat.push(n); w(n.children); }); })(u.tree || []);
  const dd = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  const blRows = bl ? flat.filter(n => bl.map && bl.map[n.id]).map(n => { const d = dd(bl.map[n.id][1], n.end); return { name: n.name, kind: n.type === 'phase' ? 'Phase' : (n.type === 'gate' ? 'Gate' : 'Meilenstein'), bl: dm(bl.map[n.id][1]), now: dm(n.end), d: d === 0 ? '±0' : (d > 0 ? '+' + d : String(d)) + ' Tage', col: d > 0 ? RED : (d < 0 ? GR : t.muted), late: d > 0 }; }) : [];
  const late = blRows.filter(r => r.late).length;
  const saveBl = () => { const map = {}; flat.forEach(n => { map[n.id] = [n.start, n.end]; }); app.setState({ blBy: Object.assign({}, app.state.blBy, { [key]: { date: dm(iso), iso, map } }), wfMsg: 'Baseline gespeichert. Ab jetzt zeigt das Cockpit jede Terminabweichung.' }); };
  return { none: false, F, tie, msg: s.wfMsg || '', hasMsg: !!s.wfMsg,
    phases, noPh: !phases.length, phSum: phases.filter(p => p.abg).length + ' von ' + phases.length + ' Phasen abgenommen',
    doks, crTxt: CR.length ? crOk + ' genehmigte, ' + crOpen + ' offene Change Requests' + (F.strict ? ' · ' + crFree + ' noch nicht für eine Änderung verwendet' : '') : 'noch keine Change Requests', toCR,
    bl: { has: !!bl, none: !bl, date: bl ? bl.date : '', rows: blRows, late: String(late), save: saveBl, warn: F.strict && late > 0 && crOk === 0, warnTxt: late + ' Termine liegen hinter der Baseline, aber es gibt keinen genehmigten Change Request. Lehrbuch: Planänderungen nur über Change Requests.' } };
}

// ================= Liste als eigenes Verfahren (Methodentreue 5–100 %) =================
// Daten: u.tiefe, u.lst = { review: 'JJJJ-MM-TT' }; Aufgaben: x.wichtig (Eisenhower)
function ecLstLevel(v) { const L = ecScLevel(v); return { L, termine: L >= 2, board: L >= 3, eisen: L >= 4, pflicht: L >= 4, review: L >= 4 }; }
function ecLstViews(u) { const F = ecLstLevel(ecTiefe(u)); return ['liste'].concat(F.eisen ? ['eisen'] : [], F.board ? ['board'] : [], F.termine ? ['kalender'] : [], F.board ? ['personen'] : []); }
function ecLstReq(app, pk, due) {
  const u = (app.state.uprojs || []).find(x => x.key === pk); if (!u || !/Liste/.test(u.model || '')) return '';
  return ecLstLevel(ecTiefe(u)).pflicht && !due ? 'Lehrbuch: Jede Aufgabe braucht eine Fälligkeit (Datum neben dem Titel) und eine verantwortliche Person.' : '';
}
function ecLst(app, key, t, accent) {
  const s = app.state, u = (s.uprojs || []).find(x => x.key === key); if (!u || !/Liste/.test(u.model || '')) return { show: false, Q: [], cls: '' };
  const tiefe = ecTiefe(u), F = ecLstLevel(tiefe), iso = ecIso(TODAY), lst = Object.assign({ review: '' }, u.lst || {});
  const save = (fn, extra) => app.setState(Object.assign({ uprojs: (app.state.uprojs || []).map(x => (x.key === key ? fn(Object.assign({}, x, { lst: Object.assign({ review: '' }, x.lst || {}) })) : x)) }, extra || {}));
  const LV = [[1, 'Leicht', 'Liste zum Abhaken.'], [2, 'Mittel', '+ Kalender, Termine und Verantwortliche.'], [3, 'Fortgeschritten', '+ Board, Personen-Ansicht, Etiketten und Filter.'], [4, 'Lehrbuch', '+ Eisenhower-Matrix (wichtig/dringend), Fälligkeit und Verantwortliche Pflicht, wöchentliche Durchsicht.']];
  const tie = { edit: () => ecTieEdit(app), val: String(tiefe), pct: tiefe + ' %', level: LV[F.L - 1][1], desc: LV.filter(l => l[0] <= F.L).map(l => l[2]).join(' '), open: !!s.lsTie, toggle: () => app.setState({ lsTie: !app.state.lsTie }), btn: s.lsTie ? 'Weniger' : 'Was ist aktiv?',
    set: e => { const v = Math.max(5, Math.min(100, Math.round((+(e && e.target ? e.target.value : 50)) / 5) * 5)); save(x => Object.assign(x, { tiefe: v })); } };
  const days = lst.review ? Math.round((TODAY - D(lst.review)) / 864e5) : null, due = F.review && (days === null || days >= 7);
  const T = TASKS.filter(x => x.proj === u.name && !app.isDone(x)), dringend = x => !!x.due && Math.round((D(x.due) - TODAY) / 864e5) <= 3, wichtig = x => x.wichtig === true || (x.wichtig === undefined && x.prio === 'Hoch');
  const card = x => ({ title: x.title, due: x.due ? fmt(D(x.due)) : 'ohne Termin', who: app.ownerOf(x) === 'Du' ? 'du' : app.ownerOf(x), star: wichtig(x) ? '★ wichtig' : '☆ wichtig', starFg: wichtig(x) ? '#A33F06' : t.muted,
    toggle: () => { x.wichtig = !wichtig(x); app.setState({ rev: (app.state.rev || 0) + 1 }); }, open: () => app.openTask(x.id, 'aufgaben'), done: () => app.toggleDone(x.id) });
  const Q = [['Sofort erledigen', 'wichtig und dringend', '#C50F1F', x => wichtig(x) && dringend(x)], ['Einplanen', 'wichtig, nicht dringend', '#0F6CBD', x => wichtig(x) && !dringend(x)],
    ['Delegieren', 'dringend, nicht wichtig', '#A33F06', x => !wichtig(x) && dringend(x)], ['Weglassen oder später', 'weder wichtig noch dringend', '#8A8886', x => !wichtig(x) && !dringend(x)]]
    .map(([n, sub, col, f]) => { const it = T.filter(f).map(card); return { name: n, sub, col, items: it, n: String(it.length), empty: !it.length }; });
  return { show: true, cls: F.L === 1 ? 'ec-l1' : (F.L === 2 ? 'ec-l2' : ''), F, tie, Q, review: F.review, reviewDue: due, reviewTxt: lst.review ? 'Letzte Durchsicht ' + fmt(D(lst.review)) + (days ? ' (vor ' + days + ' Tagen)' : ' (heute)') : 'Noch keine Durchsicht',
    reviewDo: () => save(x => { x.lst.review = iso; return x; }, { boardMsg: 'Durchsicht erledigt: Liste geprüft, Prioritäten und Termine aktuell.' }),
    pflichtTxt: F.pflicht ? 'Lehrbuch: Beim Anlegen sind Fälligkeit und Verantwortliche Pflicht. Dringend = fällig in höchstens 3 Tagen.' : '' };
}

// ================= Kanban als eigenes Verfahren (Methodentreue 5–100 %) =================
// Daten: u.tiefe, u.kbx = { regeln{bucketKey: text}, nachschub: 'JJJJ-MM-TT' }; Aufgaben: x.created, x.kbIn{bucket: datum}, x.klasse
const KB_KL = [['expedite', 'Expedite', '#C50F1F'], ['termin', 'Fester Termin', '#A33F06'], ['standard', 'Standard', '#0F6CBD'], ['intangibel', 'Intangibel', '#5C5C5C']];
function ecKbLevel(v) { const L = ecScLevel(v); return { L, wip: L >= 2, metrik: L >= 3, cfd: L >= 3, klassen: L >= 4, regeln: L >= 4, sle: L >= 4, nachschub: L >= 4 }; }
function ecIsKanban(app, pk) { const u = (app.state.uprojs || []).find(x => x.key === pk); return u && /Kanban/.test(u.model || '') ? u : null; }
// Spaltenwechsel merken (für Durchlaufzeit und Flussdiagramm)
function ecKbTrack(app, x, b) { if (!x || !ecIsKanban(app, ecPkOfTask(app, x))) return; x.kbIn = Object.assign({}, x.kbIn || {}, { [b]: x.kbIn && x.kbIn[b] && b !== 'Fokus' ? x.kbIn[b] : ecIso(TODAY) }); if (!x.created) x.created = ecIso(TODAY); }
function ecPkOfTask(app, x) { const u = (app.state.uprojs || []).find(z => z.name === x.proj); return u ? u.key : null; }
// Pull-Regeln: Expedite höchstens 1 in Arbeit (Lehrbuch)
function ecKbBlock(app, pk, x, c) {
  const u = ecIsKanban(app, pk); if (!u || !x) return ''; const F = ecKbLevel(ecTiefe(u));
  if (F.klassen && c === 'Fokus' && x.klasse === 'expedite' && TASKS.some(z => z !== x && z.proj === u.name && z.klasse === 'expedite' && !app.isDone(z) && app.bucketOf(z) === 'Fokus')) return 'Expedite: Es darf immer nur eine Expedite-Karte in Arbeit sein.';
  return '';
}
function ecKb(app, key, t, accent) {
  const s = app.state, u = ecIsKanban(app, key); if (!u) return { show: false };
  const tiefe = ecTiefe(u), F = ecKbLevel(tiefe), iso = ecIso(TODAY), kbx = Object.assign({ regeln: {}, nachschub: '' }, u.kbx || {});
  const save = (fn, extra) => app.setState(Object.assign({ uprojs: (app.state.uprojs || []).map(x => (x.key === key ? fn(Object.assign({}, x, { kbx: Object.assign({ regeln: {}, nachschub: '' }, x.kbx || {}) })) : x)) }, extra || {}));
  const LV = [[1, 'Leicht', 'Board mit Spalten, ohne Limits.'], [2, 'Mittel', '+ WIP-Limits (volle Spalte nimmt nichts mehr an).'], [3, 'Fortgeschritten', '+ Fluss-Kennzahlen (Durchlaufzeit, Durchsatz, Alter in Arbeit) und kumulatives Flussdiagramm.'], [4, 'Lehrbuch', '+ Service-Klassen (Expedite höchstens 1), Spaltenregeln, Service-Level-Ziel, wöchentliches Nachschub-Meeting.']];
  const tie = { edit: () => ecTieEdit(app), val: String(tiefe), pct: tiefe + ' %', level: LV[F.L - 1][1], desc: LV.filter(l => l[0] <= F.L).map(l => l[2]).join(' '), open: !!s.kbTie, toggle: () => app.setState({ kbTie: !app.state.kbTie }), btn: s.kbTie ? 'Weniger' : 'Was ist aktiv?',
    set: e => { const v = Math.max(5, Math.min(100, Math.round((+(e && e.target ? e.target.value : 50)) / 5) * 5)); save(x => Object.assign(x, { tiefe: v })); } };
  const T = TASKS.filter(x => x.proj === u.name), dd = (a, b) => Math.max(0, Math.round((D(b) - D(a)) / 864e5));
  const done = T.filter(x => app.isDone(x) && x.doneAt), lead = done.map(x => dd(x.created || (x.kbIn || {}).Backlog || x.doneAt, x.doneAt)), cyc = done.filter(x => (x.kbIn || {}).Fokus).map(x => dd(x.kbIn.Fokus, x.doneAt));
  const avg = a => (a.length ? Math.round(a.reduce((p, q) => p + q, 0) / a.length * 10) / 10 : null), p85 = a => { if (!a.length) return null; const b = a.slice().sort((p, q) => p - q); return b[Math.min(b.length - 1, Math.ceil(b.length * 0.85) - 1)]; };
  const thr7 = done.filter(x => x.doneAt > ecPlus(-7)).length, thr28 = done.filter(x => x.doneAt > ecPlus(-28)).length;
  const wip = T.filter(x => !app.isDone(x) && app.bucketOf(x) !== 'Backlog');
  const aging = wip.map(x => ({ title: x.title, tage: dd((x.kbIn || {})[app.bucketOf(x)] || (x.kbIn || {}).Fokus || x.created || iso, iso), col: app.bucketName ? app.bucketName(x, app.bucketOf(x)) : app.bucketOf(x) })).sort((a, b) => b.tage - a.tage).slice(0, 6)
    .map(a => ({ title: a.title, txt: a.tage + (a.tage === 1 ? ' Tag' : ' Tage') + ' in „' + a.col + '“', warn: p85(cyc) !== null && a.tage > p85(cyc), fg: p85(cyc) !== null && a.tage > p85(cyc) ? '#C50F1F' : t.text }));
  const fmtD = v => (v === null ? '–' : String(v).replace('.', ',') + ' Tage');
  // Kumulatives Flussdiagramm (28 Tage): Anzahl je Zustand pro Tag
  let cfd = { has: false };
  if (F.cfd) {
    const N = 28, W = 560, H = 160, X0 = 30, Y0 = 8, days = []; for (let i = N - 1; i >= 0; i--) days.push(ecPlus(-i));
    const stateAt = (x, d) => { if (x.doneAt && x.doneAt <= d) return 3; const k = x.kbIn || {}; if (k['Warten auf'] && k['Warten auf'] <= d) return 2; if (k.Fokus && k.Fokus <= d) return 1; return (x.created || k.Backlog || '0000') <= d ? 0 : -1; };
    const cnt = days.map(d => { const c = [0, 0, 0, 0]; T.forEach(x => { const st = stateAt(x, d); if (st >= 0) c[st]++; }); return c; });
    const max = Math.max(1, ...cnt.map(c => c[0] + c[1] + c[2] + c[3])), px = i => X0 + Math.round(i * W / (N - 1)), py = v => Y0 + Math.round(H - v / max * H);
    // gestapelt von unten: Erledigt, Prüfung/Warten, In Arbeit, Backlog
    const order = [3, 2, 1, 0], cum = cnt.map(c => { let acc = 0; return order.map(k => (acc += c[k])); });
    const poly = j => cnt.map((c, i) => px(i) + ',' + py(cum[i][j])).join(' ') + ' ' + cnt.map((c, i) => px(N - 1 - i) + ',' + py(j ? cum[N - 1 - i][j - 1] : 0)).join(' ');
    cfd = { has: true, done: poly(0), wait: poly(1), work: poly(2), back: poly(3), x0: String(X0), x1: String(X0 + W), yb: String(Y0 + H), from: fmt(D(days[0])), to: fmt(D(days[N - 1])), max: String(max), ly: String(Y0 + H + 14), lx: String(X0 + W) };
  }
  // Service-Klassen
  const open = T.filter(x => !app.isDone(x)).slice(0, 40);
  const klassen = open.map(x => ({ title: x.title, col: app.bucketName ? app.bucketName(x, app.bucketOf(x)) : app.bucketOf(x),
    opts: KB_KL.map(([k, l, c]) => ({ label: l, pressed: (x.klasse || 'standard') === k ? 'true' : 'false', ring: (x.klasse || 'standard') === k ? c : t.border, fg: (x.klasse || 'standard') === k ? c : t.muted, go: () => { x.klasse = k; app.setState({ rev: (app.state.rev || 0) + 1 }); } })) }));
  const BK = app.bucketsOf(key);
  const regeln = BK.map(b => ({ name: b.name, text: (kbx.regeln || {})[b.key] || '', set: e => save(x => { x.kbx.regeln = Object.assign({}, x.kbx.regeln, { [b.key]: e && e.target ? e.target.value : '' }); return x; }) }));
  const nd = kbx.nachschub ? dd(kbx.nachschub, iso) : null;
  return { show: true, F, tie, wip: String(wip.length),
    m: { lead: fmtD(avg(lead)), cyc: fmtD(avg(cyc)), thr7: String(thr7), thr28: String(thr28), n: String(done.length), aging, noAging: !aging.length,
      sle: p85(cyc) !== null ? '85 % der Karten sind nach höchstens ' + p85(cyc) + (p85(cyc) === 1 ? ' Tag' : ' Tagen') + ' in Arbeit fertig.' : 'Service-Level-Ziel entsteht, sobald Karten über „In Arbeit“ erledigt wurden.' },
    cfd, klassen, noKl: !klassen.length, regeln,
    nachschubDue: F.nachschub && (nd === null || nd >= 7), nachschubTxt: kbx.nachschub ? 'Letztes Nachschub-Meeting ' + fmt(D(kbx.nachschub)) : 'Noch kein Nachschub-Meeting',
    nachschubDo: () => save(x => { x.kbx.nachschub = iso; return x; }, { boardMsg: 'Nachschub-Meeting erledigt: Backlog geordnet, nächste Karten ausgewählt.' }) };
}
// Kanban Leicht: ohne WIP-Limits
function ecKanbanLim(app, pk, def) { const u = ecIsKanban(app, pk); if (!u || !def) return def; return ecKbLevel(ecTiefe(u)).wip ? def : def.map(b => Object.assign({}, b, { lim: null })); }

// Datei hochladen (Projekt-Dateiablage) und Ergebnis zurückgeben: { n, url }
function ecUploadOne(key, e, cb) {
  const f = e && e.target && e.target.files && e.target.files[0]; if (!f) return;
  const fd = new FormData(); fd.append('datei', f, f.name);
  fetch('api/v1/dateien?projekt=' + encodeURIComponent(key), { method: 'POST', body: fd, credentials: 'same-origin' }).then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => { if (e.target) e.target.value = ''; cb(ok && j.url ? { n: j.name, url: j.url.replace(/^\//, ''), am: ecIso(TODAY) } : null, ok ? '' : (j.fehler || j.detail || 'Hochladen fehlgeschlagen.')); })
    .catch(() => cb(null, 'Server nicht erreichbar.'));
}

// Teams aus dem Organigramm der Firma (je Abteilung ein Team, Teamleitung aus dem Organigramm). Eigene Änderungen am Team gehen vor.
function ecOrgTeams() {
  const org = window.EC_ORG || [], me = (window.EC_USERS || []).find(x => x.ich) || null, meK = me ? me.kuerzel : null, out = {}, COLS = ['#0F6CBD', '#0E7A6E', '#8764B8', '#A33F06', '#5C5C5C', '#B4009E'];
  const by = {}; org.forEach(p => { if (p.abt) (by[p.abt] = by[p.abt] || []).push(p); });
  Object.keys(by).sort().forEach((abt, i) => { const ps = by[abt], ld = ps.find(p => p.lead) || ps[0], nm = k => (k === meK ? 'Du' : k);
    out['org_' + abt.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_')] = { name: abt, code: abt.replace(/[^A-Za-zÄÖÜ]/g, '').slice(0, 2).toUpperCase() || 'TM', color: COLS[i % COLS.length], lead: nm(ld.k), org: true,
      members: ps.map(p => [nm(p.k), p === ld ? 'Teamleitung' : 'Mitarbeiter']), skills: [], levels: {} }; });
  return out;
}

// Eigene Vertretung (nur Firmenmitglieder)
function ecVertr(app, t, accent) {
  const org = window.EC_ORG || [], me = (window.EC_USERS || []).find(x => x.ich) || null, my = me ? org.find(p => p.k === me.kuerzel) : null, s = app.state;
  if (!window.EC_FIRMA_CFG || !me) return { show: false, opts: [] };
  const V = s.vtF || { k: (my && my.vertr) || '', von: (my && my.vvon) || '', bis: (my && my.vbis) || '' }, set = k => e => app.setState({ vtF: Object.assign({}, V, { [k]: e && e.target ? e.target.value : '' }) });
  const send = body => fetch('api/v1/firma/vertretung', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => { if (!ok) return app.setState({ vtMsg: j.fehler || j.detail || 'Speichern fehlgeschlagen.' }); if (my) { my.vertr = body.kuerzel || ''; my.vvon = body.von || ''; my.vbis = body.bis || ''; } app.setState({ vtF: null, vtMsg: body.kuerzel ? 'Vertretung gespeichert: ' + body.kuerzel + ' vom ' + fmt(D(body.von)) + ' bis ' + fmt(D(body.bis)) + '. Freigaben, die an dich gehen, landen in dieser Zeit dort.' : 'Vertretung entfernt.' }); })
    .catch(() => app.setState({ vtMsg: 'Server nicht erreichbar.' }));
  return { show: true, cur: my && my.vertr ? 'Aktuell: ' + my.vertr + ' vom ' + fmt(D(my.vvon)) + ' bis ' + fmt(D(my.vbis)) : 'Keine Vertretung eingetragen.', von: V.von, bis: V.bis, setVon: set('von'), setBis: set('bis'),
    opts: org.filter(p => p.k !== me.kuerzel).map(p => ({ label: p.n + ' (' + p.k + ')', pressed: V.k === p.k ? 'true' : 'false', ring: V.k === p.k ? accent : t.border, bg: V.k === p.k ? t.soft : t.surface, go: () => app.setState({ vtF: Object.assign({}, V, { k: V.k === p.k ? '' : p.k }) }) })),
    save: () => { if (!V.k) return app.setState({ vtMsg: 'Erst eine Person wählen.' }); send({ kuerzel: V.k, von: V.von, bis: V.bis }); }, clear: () => send({ kuerzel: '' }),
    msg: s.vtMsg || '', hasMsg: !!s.vtMsg, noOrg: !org.length };
}

// ================= Assistent: Aufgaben aus freiem Text verstehen =================
// Ist das ein Auftrag, eine Aufgabe anzulegen? (Frage oder Befehl, egal wie formuliert)
function ecIsTodoIntent(tx) {
  const s = String(tx || '').trim();
  if (/^(wie|wo|welche[rsmn]?|was|wann|warum|wieso|weshalb|gibt es|zeig)\b/i.test(s)) return false;
  if (/^(to-?do|todo|aufgabe|notiz|reminder)\b/i.test(s)) return true;
  return /\b(aufgabe|to-?do|todo|to-?do-?liste|aufgabenliste|erinnerung)\b/i.test(s) && /\b(anleg|erstell|leg|setz|plan|eintrag|trag|notier|merk|vormerk|hinzu|füg|aufnehm|aufschreib|schreib|mach|anlegen|neue?n?|für morgen|für heute|bitte|kannst|könntest|würdest)/i.test(s)
    || /\b(erinner|notier dir|merk dir|vormerken|einplanen|plane\b.*\bein\b|trag\b.*\bein\b)/i.test(s) || /\b(auf|in) (die|meine|unsere) (liste|to-?do)/i.test(s);
}
// Datum aus dem Text (immer nach festen Regeln, nie von der KI)
function ecTodoDate(s) {
  const t = ' ' + String(s || '').toLowerCase() + ' ', B = '(^|[^a-zäöüß])', E = '([^a-zäöüß]|$)';
  const dm = t.match(/(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?/); if (dm) return ecDmIso(+dm[1], +dm[2], dm[3]);
  if (new RegExp(B + 'übermorgen' + E).test(t)) return ecPlus(2);
  if (new RegExp(B + '(morgen|morgigen|morgige)' + E).test(t)) return ecPlus(1);
  if (new RegExp(B + '(heute|heutigen|heutige)' + E).test(t)) return ecPlus(0);
  const n = t.match(/in (\d{1,3}) (tag|tagen|woche|wochen)\b/); if (n) return ecPlus(+n[1] * (/woche/.test(n[2]) ? 7 : 1));
  if (/(ende|ende der|ende dieser) woche|bis freitag|zum wochenende/.test(t)) { const d = (5 - TODAY.getDay() + 7) % 7; return ecPlus(d === 0 && TODAY.getDay() !== 5 ? 7 : d); }
  if (/nächste[nr]? woche/.test(t)) return ecNextMonday();
  if (/ende des monats|monatsende|ende monat/.test(t)) return ecMonthEnd();
  const W = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
  for (let i = 0; i < 7; i++) if (new RegExp(B + W[i] + E).test(t)) { let d = (i - TODAY.getDay() + 7) % 7; if (d === 0) d = 7; return ecPlus(d); }
  return '';
}
// Titel aus dem Text: Anführungszeichen → nach dem Doppelpunkt → Satz ohne Bitte/Befehl/Zeitangabe; „zum Umprogrammieren der Maschine“ → „Maschine umprogrammieren“
function ecTodoText(line) {
  let s = String(line || '').trim(), title = '';
  const q = s.match(/[‚'"„“”«»‹›]([^‚'"„“”«»‹›]{2,140})[‘'"“”»«›‹]/); if (q) title = q[1];
  if (!title) { const c = s.match(/^([^:]{0,80}):\s*(.{2,})$/); if (c && /(aufgabe|to-?do|todo|notiz|erinner|morgen|heute|übermorgen|woche|montag|dienstag|mittwoch|donnerstag|freitag|bitte|neu|für)/i.test(c[1])) title = c[2]; }
  const DATE =/\s(für\s+)?(den\s+|am\s+|bis\s+(zum\s+)?|zum\s+)?(heutigen\s+tag|morgigen\s+tag|übermorgen|morgen|heute|nächste[nr]?\s+woche|ende\s+(der|dieser)\s+woche|ende\s+des\s+monats|monatsende|in\s+\d+\s+(tag|tagen|woche|wochen)|(nächsten\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|\d{1,2}\.\d{1,2}\.?(\d{2,4})?)(?=[\s,])/gi;
  if (title && !q) title = (' ' + title + ' ').replace(DATE, ' ').replace(/\s+/g, ' ').trim();
  if (!title) {
    // Nebensätze, die nur den Auftrag beschreiben („…, bitte als Aufgabe anlegen“), abtrennen
    const segs = s.replace(/[?!.]+\s*$/, '').split(/\s*,\s*/), keep = segs.filter(g => !/(aufgabe|to-?do|anlegen|erstellen|eintragen|notier|liste|einplanen)/i.test(g));
    let t = ' ' + (keep.length && keep.length < segs.length ? keep.join(', ') : segs.join(', ')) + ' ';
    t = t.replace(DATE, ' ');
    t = t.replace(/\s(muss|müssen|sollte|sollten|soll|möchte|will)\s+(ich|wir)\s/gi, ' ').replace(/\s(kannst|könntest|würdest|kann|könnte)\s+du\s/gi, ' ').replace(/\s(bitte|mal|doch|gerne|schnell|noch)\s/gi, ' ').replace(/\s(für\s+mich|für\s+uns)\s/gi, ' ').replace(/\s(mir|uns|mich)\s/gi, ' ')
      .replace(/\s(ich|wir)\s+(muss|müssen|sollte|sollten|möchte|möchten|will|wollen)\s/gi, ' ').replace(/\s(für\s+mich)\s/gi, ' ')
      .replace(/\serinnere?\s+(daran,?\s*)?/gi, ' ').replace(/\sdaran,?\s/gi, ' ').replace(/\sdass\s/gi, ' ')
      .replace(/\s(auf|in)\s+(meine|die|unsere)\s+(to-?do-?liste|todo-?liste|aufgabenliste|liste)\s/gi, ' ')
      .replace(/\s(eine|einen|die|der|neue|neuen|eine neue)?\s*(aufgabe|to-?do|todo|erinnerung|notiz)\s/gi, ' ')
      .replace(/\s(anlegen|erstellen|erstelle|anlege|eintragen|einplanen|notieren|notiere|vormerken|hinzufügen|aufnehmen|aufschreiben|setzen|setz|setze|plane|planen|leg|lege|trag|trage|füg|füge|merk|merke|mach|mache|machen)\s/gi, ' ')
      .replace(/\s(an|ein|vor|hinzu|auf)\s*$/i, ' ').replace(/\s(zum|zur|fürs|für das|für den|für die)\s*$/i, ' ');
    const nom = t.match(/(zum|zur|fürs|für das)\s+([A-ZÄÖÜ][a-zäöüß]+en)\s+(der|des|von|vom|von der|von den)\s+(.+?)\s*$/);
    if (nom) t = nom[4].replace(/^(der|die|das|den|dem|des)\s+/i, '') + ' ' + nom[2].toLowerCase();
    t = t.replace(/\b(\w+?)zu(\w{3,}en)\b/g, (m0, a, b) => (/^(um|an|auf|aus|ein|ab|nach|vor|mit|weg|zurück|durch|her|hin|fest|frei|los|zusammen|vorbei)$/i.test(a) ? a + b : m0)).replace(/\bzu\s+(\w+en)\b/g, '$1');
    title = t.replace(/\s+/g, ' ').trim().replace(/^(die|der|das|den|dem|eine|einen|ein)\s+/i, '');
  }
  if (!q && typeof ecTitleClean === 'function') title = ecTitleClean(title);
  title = title.replace(/\s+/g, ' ').replace(/^[\s,:;.\-–]+|[\s,:;.!?\-–]+$/g, '');
  title = title ? title.charAt(0).toUpperCase() + title.slice(1) : '';
  const ok = title.length >= 3 && title.split(' ').length <= 9 && !(!q && /\b(dass|damit|weil|ob)\s+(ich|wir|du)\b/i.test(s)) &&!/\b(bitte|kannst|könntest|aufgabe|to-?do|erstell\w*|anleg\w*|einplan\w*|liste|erinner\w*)\b/i.test(title);
  return { title, due: ecTodoDate(s), ok };
}
// Chat: Aufgabe anlegen – Regeln zuerst, bei unsicherem Titel die KI auf dem Server
function ecTodoChat(app, tx, parseTodo, makeTodo) {
  const items = String(tx).split(/\n+|;\s*|\s+und dann\s+/).map(l => l.trim()).filter(l => l.length > 2); if (!items.length) return false;
  const me = { who: 'me', kind: 'text', text: tx }, R = items.map(ecTodoText), sentOf = todos => (app.state.sent || []).concat(todos.filter(td => !td.id).map(td => ({ title: td.title, who: td.who, proj: 'Ohne Projekt', h: td.h, status: td.mode === 'annahme' ? 'annahme' : 'wartet', boss: td.boss })));
  const build = (l, r, kiTitle) => { const p = parseTodo(l); if (kiTitle || r.title) p.title = kiTitle || r.title; if (r.due) p.due = r.due; return p; };
  if (R.every(r => r.ok)) { const todos = items.map((l, i) => makeTodo(build(l, R[i])));
    app.setState({ chat: (app.state.chat || []).concat([me, { who: 'bot', kind: 'todo', text: todos.length === 1 ? 'Erledigt, ich habe angelegt:' : todos.length + ' To-dos angelegt:', todos }]), chatIn: '', rev: (app.state.rev || 0) + 1, sent: sentOf(todos) }); return true; }
  const id = 'kt' + Date.now().toString(36);
  app.setState({ chatIn: '', chat: (app.state.chat || []).concat([me, { who: 'bot', kind: 'text', text: '… die KI liest die Aufgabe heraus', ecQ: id }]) });
  Promise.all(items.map((l, i) => (R[i].ok ? Promise.resolve(null) : fetch('api/v1/ki/aufgabe', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: l }) })
    .then(r => (r.ok ? r.json() : null)).catch(() => null))))
    .then(K => { const todos = items.map((l, i) => makeTodo(build(l, R[i], K[i] && K[i].titel ? K[i].titel.charAt(0).toUpperCase() + K[i].titel.slice(1) : '')));
      app.setState({ chat: (app.state.chat || []).map(m => (m && m.ecQ === id ? { who: 'bot', kind: 'todo', text: (todos.length === 1 ? 'Erledigt, ich habe angelegt:' : todos.length + ' To-dos angelegt:') + (K.some(Boolean) ? ' (Titel von der KI erkannt, bitte kurz prüfen)' : ''), todos } : m)), rev: (app.state.rev || 0) + 1, sent: sentOf(todos) }); });
  return true;
}

// ================= Desktop-App: Outlook auf diesem PC (nur wenn window.ecDesktop da ist) =================
const EC_DL = 'https://engineering-cockpit.onrender.com/download';
let ecOL = {}, ecOLs = { started: false, ok: false, version: '', err: '', at: 0 };
function ecOlLoad(app) {
  const D0 = window.ecDesktop; if (!D0) return;
  ecOLs.at = Date.now();
  D0.outlook.status().then(st => { ecOLs.ok = !!(st && st.ok); ecOLs.version = (st && st.version) || ''; ecOLs.err = (st && st.fehler) || ''; });
  D0.outlook.termine(ecPlus(-7), ecPlus(42)).then(r => {
    if (!r || r.fehler) { ecOLs.err = (r && r.fehler) || 'Outlook antwortet nicht.'; app.setState({ olRev: Date.now() }); return; }
    const L = Array.isArray(r.termine) ? r.termine : (r.termine ? [r.termine] : []), m = {};
    L.forEach(x => { if (!x || !x.start || x.ganztags) return; const day = x.start.slice(0, 10), hh = x.start.slice(11, 16), h = Math.max(0.25, Math.round((new Date(x.ende) - new Date(x.start)) / 36e5 * 4) / 4);
      const kind = /fokus|focus|blocker/i.test((x.titel || '') + ' ' + (x.kategorien || '')) ? 'fokus' : (/mittag|pause/i.test(x.titel || '') ? 'pause' : 'termin');
      (m[day] = m[day] || []).push([hh, h, x.titel || '(ohne Titel)', x.ort || '', kind]); });
    ecOL = m; ecOLs.err = ''; app.setState({ olRev: Date.now() });
  });
}
// ================= Abwesenheiten aus dem Kalender: Outlook (Windows-Desktop), Apple Kalender (Mac-Desktop), Google Kalender (Server) =================
let ecKalSt = { google: null, laden: false, hash: false };
const EC_KAL_NAME = { outlook: 'Outlook', apple: 'Apple Kalender', google: 'Google Kalender' };
function ecAbwArt(t) {
  t = String(t || '');
  if (/krank|sick|arzt/i.test(t)) return 'Krank';
  if (/schulung|seminar|training|weiterbildung|kurs|konferenz/i.test(t)) return 'Schulung';
  if (/dienstreise|geschäftsreise|business trip|reise|messe/i.test(t)) return 'Dienstreise';
  if (/gleit|zeitausgleich|überstunden/i.test(t)) return 'Gleittag';
  return 'Urlaub';
}
function ecAbwQuellen(app) {
  if (!(typeof EC_REAL !== 'undefined' && EC_REAL)) return [];   // Beispieldaten ohne Server
  if (!ecKalSt.hash) { ecKalSt.hash = true; const h = String(location.hash || '');   // Rückkehr von Google
    const m = /^#kalender-(ok|fehler)=?(.*)$/.exec(h);
    if (m) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => { app.setState({ screen: 'arbeit', arbTab: 'abwesenheit', panel: null, absLast: null, absMsg: m[1] === 'ok' ? 'Google Kalender verbunden. Ich übernehme jetzt die Abwesenheiten …' : decodeURIComponent(m[2] || 'Verbinden fehlgeschlagen.') }); if (m[1] === 'ok') { ecKalSt.google = null; ecAbwHolen(app, 'google'); } }, 0); } }
  if (ecKalSt.google === null && !ecKalSt.laden) { ecKalSt.laden = true;
    fetch('api/v1/kalender/status', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { ecKalSt.google = (j && j.google) || { eingerichtet: false, verbunden: false }; ecKalSt.laden = false; app.setState({ olRev: Date.now() }); })
      .catch(() => { ecKalSt.google = { eingerichtet: false, verbunden: false }; ecKalSt.laden = false; }); }
  const D0 = window.ecDesktop, out = [], win = /Windows/i.test(navigator.userAgent);
  if (D0 && D0.outlook && D0.outlook.abwesenheiten && win) out.push({ label: '📅 Outlook', tip: 'Termine mit „Abwesend“ und ganztägige Termine wie Urlaub, krank, Dienstreise aus Outlook auf diesem PC', go: () => ecAbwHolen(app, 'outlook') });
  if (D0 && D0.apple && D0.apple.abwesenheiten) out.push({ label: '📅 Apple Kalender', tip: 'Ganztägige Termine wie Urlaub, krank, Dienstreise aus dem Kalender auf diesem Mac (auch iCloud und Gmail-Kalender, die dort eingebunden sind)', go: () => ecAbwHolen(app, 'apple') });
  const g = ecKalSt.google;
  if (g && g.eingerichtet) {
    out.push(g.verbunden ? { label: '📅 Google Kalender', tip: 'Abwesend-Termine und ganztägige Urlaubs-/Reisetermine aus deinem Google Kalender (Gmail-Konto)', go: () => ecAbwHolen(app, 'google') }
      : { label: '🔗 Google Kalender verbinden', tip: 'Einmal mit Google verbinden (nur Lesen). Danach werden Abwesenheiten übernommen.', go: () => { location.href = 'api/v1/kalender/google/start'; } });
    if (g.verbunden) out.push({ label: 'Google trennen', tip: 'Verbindung zum Google Kalender aufheben', go: () => fetch('api/v1/kalender/google', { method: 'DELETE', credentials: 'same-origin' }).then(() => { ecKalSt.google = null; app.setState({ absLast: null, absMsg: 'Google Kalender getrennt. Bereits übernommene Abwesenheiten bleiben.' }); }) });
  }
  return out;
}
function ecAbwHolen(app, q) {
  const von = ecPlus(-30), bis = ecPlus(365), D0 = window.ecDesktop, name = EC_KAL_NAME[q];
  app.setState({ absLast: null, absMsg: 'Lese Abwesenheiten aus ' + name + ' …' });
  const p = q === 'outlook' ? D0.outlook.abwesenheiten(von, bis) : (q === 'apple' ? D0.apple.abwesenheiten(von, bis)
    : fetch('api/v1/kalender/google/abwesenheiten', { credentials: 'same-origin' }).then(r => r.json().catch(() => ({})).then(j => (r.ok ? { ok: true, abwesenheiten: j.abwesenheiten || [] } : { fehler: j.fehler || 'Google Kalender antwortet nicht.' }))));
  Promise.resolve(p).then(r => {
    if (!r || r.fehler) return app.setState({ absMsg: (r && r.fehler) || name + ' antwortet nicht.' });
    const cur = app.state.absAdd || [], neu = [], fd = d => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';
    (r.abwesenheiten || []).forEach(a => { if (!a || !/^\d{4}-\d\d-\d\d$/.test(a.von || '')) return; const bisA = /^\d{4}-\d\d-\d\d$/.test(a.bis || '') && a.bis >= a.von ? a.bis : a.von;
      if (cur.concat(neu).some(x => x[3] === 'Du' && x[0] <= bisA && x[1] >= a.von)) return;   // überschneidet sich mit Vorhandenem
      neu.push([a.von, bisA, a.art || ecAbwArt(a.titel), 'Du', name]); });
    app.setState({ absAdd: cur.concat(neu), absMsg: neu.length ? neu.length + (neu.length === 1 ? ' Abwesenheit' : ' Abwesenheiten') + ' aus ' + name + ' übernommen: ' + neu.map(x => x[2] + ' ' + fd(x[0]) + (x[1] !== x[0] ? '–' + fd(x[1]) : '')).join(', ') + ' · Kollegen und Planung sehen sie sofort.'
      : 'Keine neuen Abwesenheiten in ' + name + ' gefunden (geprüft: letzte 30 Tage bis in einem Jahr; erkannt werden „Abwesend“-Termine und ganztägige Termine wie Urlaub, krank, Dienstreise, Schulung).' });
  }).catch(e => app.setState({ absMsg: name + ': ' + (e && e.message ? e.message : 'Fehler beim Lesen.') }));
}
function ecOlInit(app) {
  if (!window.ecDesktop || ecOLs.started) return '';
  ecOLs.started = true; document.body.classList.add('ec-desktop');
  setTimeout(() => { ecOlLoad(app); ecMailLoad(app); }, 0); setInterval(() => { ecOlLoad(app); ecMailLoad(app); }, 5 * 60e3);
  window.addEventListener('focus', () => { if (Date.now() - ecOLs.at > 60e3) ecOlLoad(app); if (Date.now() - ecMB.at > 60e3) ecMailLoad(app); });
  return '';
}
function ecOutlookMap() { return ecOL; }
function ecMeetMap() { const o = {}; Object.keys(ecOL).forEach(d => { o[d] = ecOL[d].filter(e => e[4] === 'termin').map(e => [e[0] + ' ' + e[2], e[3]]); }); return o; }
const ecHHMM = v => String(Math.floor(v)).padStart(2, '0') + ':' + String(Math.round((v % 1) * 60)).padStart(2, '0');
function ecDayToOutlook(app, dPlan, dIso) {
  if (!dPlan.length) return app.setState({ dayMsg: 'Noch nichts eingeplant.' });
  app.setState({ dayMsg: 'Trage ' + dPlan.length + ' Blöcke in Outlook ein …' });
  const run = (i, n) => { if (i >= dPlan.length) { app.setState({ dayMsg: n + ' Blöcke als „Fokuszeit“ in deinem Outlook-Kalender eingetragen. Kollegen sehen dich dort als beschäftigt.' }); ecOlLoad(app); return; }
    const p = dPlan[i], x = TASK[p.id];
    window.ecDesktop.outlook.termin({ titel: 'Fokuszeit: ' + (x ? x.title : 'Aufgabe'), start: dIso + 'T' + ecHHMM(p.start), ende: dIso + 'T' + ecHHMM(p.start + p.h), kategorie: 'Fokuszeit', text: x ? (x.proj ? 'Projekt: ' + x.proj + '\n' : '') + 'Aus dem Engineering Cockpit eingeplant.' : '' })
      .then(r => (r && r.fehler ? app.setState({ dayMsg: 'Outlook: ' + r.fehler }) : run(i + 1, n + 1))); };
  run(0, 0);
}
function ecMeetToOutlook(m) {
  const [h0, m0] = String(m.time || '09:00').split(':').map(Number), end = ecHHMM(h0 + (m0 || 0) / 60 + 1);
  window.ecDesktop.outlook.termin({ titel: m.title, start: m.day + 'T' + String(m.time || '09:00').slice(0, 5), ende: m.day + 'T' + end, ort: m.proj && m.proj !== 'Ohne Projekt' ? m.proj : '',
    text: ((m.agenda || []).length ? 'Tagesordnung:\n- ' + m.agenda.join('\n- ') + '\n\n' : '') + 'Teilnehmer: ' + (m.who || []).join(', ') + '\n(aus dem Engineering Cockpit)', anzeigen: true });
}
function ecOlNote() {
  if (window.ecDesktop) return ecOLs.err ? 'Desktop-App: ' + ecOLs.err : 'Verbunden mit Outlook auf diesem PC' + (ecOLs.version ? ' (Version ' + ecOLs.version + ')' : '') + '. „Mein Tag“ zeigt deine Termine; ins Outlook schreibt das Cockpit nur auf deinen Klick.';
  return 'Outlook gibt es in der Desktop-App „Engineering Cockpit“: dort zeigt „Mein Tag“ deine Termine, Fokuszeiten und Besprechungen landen in Outlook, Mail-Entwürfe öffnen sich dort. Im Browser ist Outlook ausgeblendet. Download: ' + EC_DL;
}

// ---------- Outlook-Mails → KI-Antwortentwürfe (nur Desktop-App, nur mit „KI-Hilfe mit Outlook“) ----------
// Die App liest ungelesene Mails (7 Tage), überspringt Newsletter und automatische Mails, ordnet sie einem Projekt zu
// und lässt die KI auf dem Server nacheinander einen Entwurf schreiben. Gesendet wird nie automatisch.
const ecMB = { list: [], err: '', at: 0, busy: false, dr: {} };
const EC_AUTO_VON = /no-?reply|do-?not-?reply|newsletter|news@|notification|notify|benachrichtigung|mailer-daemon|postmaster|@microsoft\.com|microsoftonline|power ?apps|power ?automate|sharepoint|yammer|linkedin|xing|marketing|bounce/i;
const EC_AUTO_BETR = /newsletter|abwesenheit|out of office|automatische antwort|automatic reply|unzustellbar|undeliverable|delivery status|abonnement|unsubscribe|webinar/i;
function ecMailAuto(m) { return (m.klasse && !/^IPM\.Note/i.test(m.klasse)) || EC_AUTO_VON.test((m.von || '') + ' ' + (m.adresse || '')) || EC_AUTO_BETR.test(m.betreff || '') || /abmelden|unsubscribe|abbestellen/i.test(String(m.text || '').slice(-1500)); }
function ecMailWann(iso) { if (!iso) return ''; const d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '. ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function ecMailLoad(app) {
  if (!window.ecDesktop || !window.ecDesktop.outlook || !window.ecDesktop.outlook.mails || ecMB.busy) return;
  const P = app.state.kiPref || {}; if (!P.outlook || !P.drafts || P.replies === false) return;
  if (window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.ki === false) { ecMB.list = []; ecMB.err = 'Die KI-Hilfe ist für deine Firma ausgeschaltet.'; return; }
  ecMB.busy = true;
  window.ecDesktop.outlook.mails(7, 25).then(r => {
    ecMB.busy = false; ecMB.at = Date.now();
    if (!r || r.fehler) { ecMB.err = (r && r.fehler) || 'Outlook antwortet nicht.'; app.setState({ olRev: Date.now() }); return; }
    ecMB.list = (Array.isArray(r.mails) ? r.mails : (r.mails ? [r.mails] : [])).filter(m => m && m.id && !ecMailAuto(m));
    ecMB.err = ''; app.setState({ olRev: Date.now() }); ecMailKi(app);
  }, () => { ecMB.busy = false; });
}
let ecMailKiLaeuft = false;
function ecMailKi(app) {
  if (ecMailKiLaeuft) return;
  const m = ecMB.list.find(x => !ecMB.dr[x.id] && !(app.state.drState || {})['m:' + x.id]); if (!m) return;
  ecMailKiLaeuft = true; ecMB.dr[m.id] = { busy: true }; app.setState({ olRev: Date.now() });
  let u = null; try { u = ecFindProj(app, (m.betreff || '') + ' ' + String(m.text || '').slice(0, 3000)); } catch (e) { u = null; }
  let fakten = ''; try { fakten = u ? ecProjFakten(app, u) : ecMeineFakten(app); } catch (e) { fakten = ''; }
  const eingabe = 'E-Mail von ' + (m.von || m.adresse || 'unbekannt') + ' am ' + ecMailWann(m.zeit) + '\nBetreff: ' + (m.betreff || '') + '\n\n' + String(m.text || '').slice(0, 3500)
    + (fakten ? '\n\nFakten aus dem Cockpit (nur diese verwenden):\n' + fakten : '');
  const fertig = (text, err) => { ecMB.dr[m.id] = { text: text || '', err: err || '', proj: u ? u.name : '' }; ecMailKiLaeuft = false; app.setState({ olRev: Date.now() }); setTimeout(() => ecMailKi(app), 200); };
  fetch('api/v1/ki/text', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aufgabe: 'mailantwort', eingabe }) })
    .then(r => r.json().then(j => [r.ok, j]))
    .then(([ok, j]) => (ok && j.text ? fertig(j.text) : fertig('', j.fehler || j.detail || 'Die KI ist gerade nicht erreichbar.')))
    .catch(() => fertig('', 'Server nicht erreichbar.'));
}
function ecMailDrafts(app) {
  if (!window.ecDesktop) return [];
  return ecMB.list.map(m => {
    const d = ecMB.dr[m.id], warte = !d || d.busy, vn = String(m.von || '').replace(/^.*,\s*/, '').split(' ')[0] || '';
    const text = warte ? '' : (d.text || ('Hallo ' + vn + ',\n\n[bitte ergänzen]\n\nViele Grüße'));
    return { id: 'm:' + m.id, olId: m.id, kind: 'Antwort auf Mail', icon: '✉', ch: 'mail', pref: 'replies',
      to: (m.von || '') + (m.adresse && m.adresse !== m.von ? ' <' + m.adresse + '>' : ''),
      subject: /^(aw|re|antw|wg|fw):/i.test(m.betreff || '') ? m.betreff : 'AW: ' + (m.betreff || '(ohne Betreff)'),
      why: (warte ? '⏳ Die KI schreibt gerade den Entwurf … ' : (d.err ? 'KI nicht verfügbar (' + d.err + '), Vorlage zum Ausfüllen. ' : ''))
        + (d && d.proj ? 'Passt zu Projekt „' + d.proj + '“.' : 'Ungelesene Mail, keinem Projekt zugeordnet.'),
      orig: { from: (m.von || '') + (m.adresse ? ' <' + m.adresse + '>' : ''), when: ecMailWann(m.zeit), subject: m.betreff || '', text: String(m.text || '').trim().slice(0, 1500) },
      vars: [['Entwurf', text]] };
  });
}
function ecMailOpen(app, d, text, done) {
  app.setState({ drMsg: 'Öffne die Antwort in Outlook …' });
  window.ecDesktop.outlook.antworten({ id: d.olId, text }).then(r => (r && r.fehler ? app.setState({ drMsg: 'Outlook: ' + r.fehler })
    : done('outlook', 'Die Antwort auf „' + d.orig.subject + '“ ist in Outlook geöffnet, dein Text steht über der Originalmail. Dort prüfen und selbst senden.')));
}
function ecMailNote() {
  if (!window.ecDesktop) return 'Antwortentwürfe auf deine Mails gibt es in der Desktop-App „Engineering Cockpit“: Sie liest deine ungelesenen Outlook-Mails, die KI schreibt einen Vorschlag, und „In Outlook öffnen“ öffnet die Antwort auf die Originalmail. Download: ' + EC_DL;
  return (ecMB.err ? 'Outlook: ' + ecMB.err + ' ' : '') + 'Die Desktop-App liest deine ungelesenen Mails der letzten 7 Tage aus Outlook (ohne Newsletter und automatische Mails). Die KI auf dem Cockpit-Server schreibt einen Vorschlag mit Fakten aus deinen Projekten; fehlende Angaben stehen als [bitte ergänzen] drin. „In Outlook öffnen“ öffnet die Antwort auf die Originalmail. Senden kannst nur du.';
}

// ---------- Profil › Meine Daten: Konto löschen (Export ist ein direkter Download) ----------
function ecDsgVals(app) {
  const s = app.state;
  // Meine Kontoaktivität: nur meine eigenen sicherheitsrelevanten Ereignisse (Anmeldungen, API-Schlüssel, Export, Passwort, Firmenzugehörigkeit), vom Server, nur für mich. Wird erst beim Öffnen der Rubrik „Meine Daten“ geladen.
  const A = s.aktSt || {}, setA = p => app.setState({ aktSt: Object.assign({}, app.state.aktSt, p) });
  const laden = seite => fetch('api/v1/ich/aktivitaet?seite=' + seite + '&pro_seite=20', { credentials: 'same-origin' }).then(r => r.json().catch(() => ({})).then(j => [r.ok, j]))
    .then(([ok, j]) => (ok ? setA({ laedt: false, geladen: true, fehler: '', liste: (seite > 1 ? (app.state.aktSt.liste || []) : []).concat(j.eintraege || []), seite: j.seite, seiten: j.seiten }) : setA({ laedt: false, geladen: true, fehler: j.fehler || 'Die Kontoaktivität ist gerade nicht erreichbar.' })))
    .catch(() => setA({ laedt: false, geladen: true, fehler: 'Server nicht erreichbar, bitte später erneut versuchen.' }));
  if (s.prfCat === 'daten' && !A.geladen && !A.laedt) { app.state.aktSt = Object.assign({}, A, { laedt: true }); setTimeout(() => laden(1), 0); }
  const wann = z => { try { return new Date(z).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } };
  const info = e => { const d = e.details || {}, me = window.ecMe || {}; return [e.ziel_typ === 'schluessel' && e.objekt ? e.objekt.replace(/^API-Schlüssel: /, '„') + '“' : '', d.anbieter ? 'über ' + d.anbieter : '', d.rechte ? ({ lesen: 'nur lesen', schreiben: 'lesen und schreiben', firma: 'ganze Firma' })[d.rechte] || d.rechte : '',
    d.rolle ? ({ admin: 'Rolle: Firmen-Admin', mitglied: 'Rolle: Mitglied' })[d.rolle] || '' : '', d.versuche ? d.versuche + ' Versuche' : '', e.akteur_id && e.akteur_id !== me.id && e.akteur ? 'durch ' + e.akteur : ''].filter(Boolean).join(' · '); };
  const liste = (A.liste || []).map(e => ({ text: e.text, info: info(e), zeit: wann(e.zeit) }));
  return {
    akt: liste, aktLeer: !!A.geladen && !A.fehler && !liste.length, aktLaedt: !A.geladen, aktFehler: A.fehler || '', aktHatFehler: !!A.fehler, aktMehr: !!A.seiten && (A.seite || 1) < A.seiten, aktMore: () => laden((A.seite || 1) + 1),
    best: s.dsgBest || '', msg: s.dsgMsg || '',
    setBest: e => app.setState({ dsgBest: e && e.target ? e.target.value : '', dsgMsg: '' }),
    del: () => {
      if (!(s.dsgBest || '').trim()) return app.setState({ dsgMsg: 'Bitte zur Bestätigung deine E-Mail-Adresse eintragen.' });
      if (!window.confirm('Konto wirklich endgültig löschen? Das lässt sich nicht rückgängig machen.')) return;
      fetch('api/v1/ich/loeschen', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bestaetigung: s.dsgBest }) })
        .then(r => r.json().then(j => [r.ok, j]))
        .then(([ok, j]) => { if (!ok) return app.setState({ dsgMsg: j.fehler || j.detail || 'Löschen fehlgeschlagen.' }); try { localStorage.clear(); } catch (e) { /* egal */ } location.replace(location.pathname); })
        .catch(() => app.setState({ dsgMsg: 'Server nicht erreichbar, bitte später erneut versuchen.' }));
    }
  };
}

// ---------- Profil › Firma: Firmenbereich selbst anlegen ----------
function ecFirmaVals(app) {
  const s = app.state, f = (window.ecMe && window.ecMe.firma) || null;
  return {
    drin: !!f, frei: !f && !!window.ecDarfGruenden, gesperrt: !f && !window.ecDarfGruenden, name: f ? f.name : '', rolle: f ? (f.rolle === 'admin' ? 'Admin' : 'Mitglied') : '',
    wert: s.fgrName || '', msg: s.fgrMsg || '',
    setWert: e => app.setState({ fgrName: e && e.target ? e.target.value : '', fgrMsg: '' }),
    go: () => {
      const n = (s.fgrName || '').trim(); if (n.length < 2) return app.setState({ fgrMsg: 'Bitte den Namen der Firma eingeben.' });
      if (!window.confirm('Firmenbereich „' + n + '“ anlegen? Du wirst Admin dieser Firma.')) return;
      fetch('api/v1/firma/gruenden', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n }) })
        .then(r => r.json().then(j => [r.ok, j]))
        .then(([ok, j]) => (ok ? location.reload() : app.setState({ fgrMsg: j.fehler || j.detail || 'Anlegen fehlgeschlagen.' })))
        .catch(() => app.setState({ fgrMsg: 'Server nicht erreichbar, bitte später erneut versuchen.' }));
    }
  };
}

// ---------- Profil › Abo (Paddle): Free, Pro, Pro Plus (für dich), Business (Firma), Nutzung und Grenzen ----------
function ecAboVals(app) {
  const s = app.state, h = s.aboSt || {}, set = p => app.setState({ aboSt: Object.assign({}, app.state.aboSt, p) });
  const call = (m, p, b) => fetch('api/v1/abo' + (p || ''), { method: m, credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }).then(r => r.json().catch(() => ({})).then(j => [r.ok, j]));
  const fehler = j => j.fehler || j.detail || 'Fehlgeschlagen.';
  const laden = () => call('GET').then(([ok, j]) => set({ d: ok ? j : null, geladen: true }), () => set({ geladen: true, msg: 'Server nicht erreichbar.' }));
  if (!h.geladen && !h.laedt) { app.state.aboSt = Object.assign({}, h, { laedt: true }); setTimeout(laden, 0); }
  const D = h.d || {}, G = D.grenzen || {}, N = D.nutzung || {}, P = D.privat || {}, F = D.firma || null, E = D.euro || {};
  const dat = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
  const NAME = { frei: 'Free', pro: 'Pro', proplus: 'Pro Plus', business: 'Business', test: 'Testphase' }, ZY = { monat: 'monatlich', jahr: 'jährlich · 17 % sparen' };
  const WAS = { pro: 'Für zwei: du und eine weitere Person in deinen Projekten. Beliebig viele Projekte, 5 GB für alle deine Projekte, KI-Assistent, Git, API und Webhooks.',
    proplus: 'Für ein kleines Team ohne Firmenkonto: du und bis zu 5 Personen (zusammen 6), die nichts zahlen. Alles aus Pro, 10 GB. Mit Business kostet dasselbe Team 60 € im Monat.',
    business: 'Für Firmen: beliebig viele Personen, je Nutzer abgerechnet. 10 GB je Platz als gemeinsamer Firmenspeicher, Firmen-Admin, Anmeldung mit dem Firmenkonto, Organigramm und Freigabewege.' };
  const preis = k => E[k] ? E[k] + ' €' + (k === 'business' ? ' je Nutzer' : '') + ' im Monat · jährlich ' + E[k] * 10 + ' € statt ' + E[k] * 12 + ' € (−17 %, 2 Monate gratis)' : '';
  const f = h.form || { tarif: (P.angebot || [])[0] || 'pro', zyklus: (D.zyklen || [])[0] || 'monat', plaetze: '', ok: false };
  const setF = p => set({ form: Object.assign({}, f, p), msg: '' });
  const pill = (aktiv, label, go) => ({ label: (aktiv ? '✓ ' : '') + label, pressed: aktiv ? 'true' : 'false', ring: aktiv ? '#0F6CBD' : 'transparent', go });
  const weiter = url => { if (url) window.location.href = url; };
  const zahl = (n, lim, einheit) => (lim === null || lim === undefined ? n + (einheit ? ' ' + einheit : '') + ' (unbegrenzt)' : (lim === 0 ? 'keine (nur du)' : n + ' von ' + lim + (einheit ? ' ' + einheit : '')));
  const quelle = F && (D.tarif === 'business' || D.tarif === 'test') ? ' über deine Firma ' + F.name : (P.laeuft ? ' (dein Abo)' : '');
  const kaufen = (tarif, extra) => { set({ msg: 'Kasse wird vorbereitet …' }); call('POST', '/kasse', Object.assign({ tarif, zyklus: f.zyklus }, extra || {})).then(([ok, j]) => (ok ? weiter(j.url) : set({ msg: fehler(j) })), () => set({ msg: 'Server nicht erreichbar.' })); };
  const portal = ziel => { set({ msg: 'Kundenportal wird geöffnet …' }); call('POST', '/portal', { ziel }).then(([ok, j]) => (ok ? weiter(j.url) : set({ msg: fehler(j) }))); };
  const aendern = (b, ok) => call('POST', '/aendern', b).then(([o, j]) => (o ? set({ d: j, msg: ok, form: Object.assign({}, f, { plaetze: '' }) }) : set({ msg: fehler(j) })));
  // für dich (Pro, Pro Plus)
  const pText = P.laeuft ? 'Du hast ' + NAME[P.tarif] + ' (' + (P.zyklus === 'jahr' ? 'jährlich' : 'monatlich') + '). ' + (P.kuendigung ? 'Gekündigt zum ' + dat(P.kuendigung) + '.' : 'Verlängert sich am ' + dat(P.bis) + '.')
    : 'Free: allein, bis 3 Projekte, 100 MB, ohne KI. Mehr mit Pro oder Pro Plus; kündbar zum Ende jeder Laufzeit.';
  const pWarn = P.status === 'past_due' ? 'Die letzte Zahlung ist fehlgeschlagen. Paddle versucht es erneut; bitte die Zahlungsart prüfen.' : '';
  // Firma (Business, Testphase)
  let fText = '', fWarn = '';
  if (F) {
    if (F.stufe === 'test') fText = 'Testphase von ' + F.name + ': noch ' + F.testTage + (F.testTage === 1 ? ' Tag' : ' Tage') + ' (bis ' + dat(F.testBis) + ') alles wie Business. Danach wird nichts automatisch bezahlt; geteilte Projekte werden schreibgeschützt, bis Business gebucht ist.';
    else if (F.stufe === 'business') fText = F.name + ' hat Business: ' + F.plaetze + (F.plaetze === 1 ? ' Platz' : ' Plätze') + ', ' + F.mitglieder + ' belegt. ' + (F.kuendigung ? 'Gekündigt zum ' + dat(F.kuendigung) + '.' : 'Verlängert sich am ' + dat(F.bis) + '.');
    else fText = 'Testphase bzw. Business-Abo von ' + F.name + ' ist abgelaufen. Für die Firma gilt dein eigener Tarif.';
    fWarn = F.status === 'past_due' ? 'Die letzte Zahlung der Firma ist fehlgeschlagen. Bitte unter „Rechnungen“ die Zahlungsart prüfen.' : '';
  }
  const fLaeuft = !!(F && F.laeuft);
  return {
    zeigen: !!h.geladen && !!D.an, aus: !!h.geladen && !D.an, msg: h.msg || '',
    titel: 'Dein Tarif: ' + (D.tarifName || '') + (quelle || ''),
    nutzung: [
      ['Weitere Personen in deinen Projekten', zahl(N.personen || 0, G.personen, G.personen === 1 ? 'Person' : 'Personen')],
      ['Eigene Projekte', zahl(N.projekte || 0, G.projekte, '')],
      ['Speicher (Dateien in deinen Projekten, egal wer sie hochlädt)', N.speicherText || ''],
      ['KI-Assistent', G.ki ? '✓ dabei' : '– ab Pro'],
      ['Git, API, Webhooks', G.integration ? '✓ dabei' : '– ab Pro'],
      ['Anmeldung mit dem Firmenkonto', G.sso ? '✓ dabei' : '– nur Business']].map(([k, v]) => ({ k, v })),
    pText, pWarn, hatPWarn: !!pWarn,
    pBuchen: !P.laeuft && !!D.kasse && (P.angebot || []).length > 0, pVerwalten: !!P.laeuft, kasseFehlt: !D.kasse,
    tarife: (P.angebot || []).map(k => Object.assign(pill(f.tarif === k, NAME[k] + ' · ' + E[k] + ' €', () => setF({ tarif: k })), {})),
    tarifWas: WAS[f.tarif] || '', tarifPreis: preis(f.tarif),
    zyklen: (D.zyklen || []).map(k => pill(f.zyklus === k, ZY[k], () => setF({ zyklus: k }))),
    pKasse: () => kaufen(f.tarif),
    pWechsel: (P.angebot || []).filter(k => P.laeuft && k !== P.tarif).map(k => ({ label: 'Zu ' + NAME[k] + ' wechseln (' + E[k] + ' €)', go: () => {
      if (!window.confirm('Zu ' + NAME[k] + ' wechseln? Der Unterschied wird anteilig sofort verrechnet.')) return;
      aendern({ ziel: 'privat', tarif: k }, '✓ Jetzt ' + NAME[k] + '.');
    } })),
    pPortal: () => portal('privat'),
    hatFirma: !!F, keineFirma: !F, fText, fWarn, hatFWarn: !!fWarn, fNurLesen: !!F && !F.admin,
    bizPreis: preis('business'), bizWas: WAS.business,
    fBuchen: !!F && F.admin && !fLaeuft && !!D.kasse && (F.angebot || []).length > 0, fVerwalten: !!F && F.admin && fLaeuft,
    plaetze: f.plaetze !== '' ? f.plaetze : String(Math.max((F && F.plaetze) || 0, (F && F.mitglieder) || 1)),
    setPlaetze: e => setF({ plaetze: e && e.target ? e.target.value : '' }),
    unternehmer: f.ok ? 'true' : 'false', unternehmerZeichen: f.ok ? '✓' : '', toggleU: () => setF({ ok: !f.ok }),
    fKasse: () => {
      if (!f.ok) return set({ msg: 'Bitte bestätigen, dass du für eine Firma bestellst.' });
      kaufen('business', { plaetze: Number(f.plaetze || (F && F.mitglieder) || 1), unternehmer: true });
    },
    fAendern: () => {
      const n = Number(f.plaetze || F.plaetze);
      if (!(n >= 1)) return set({ msg: 'Bitte eine Zahl ab 1 eingeben.' });
      if (n === F.plaetze) return set({ msg: 'Die Zahl der Plätze ist unverändert.' });
      if (!window.confirm('Auf ' + n + ' Plätze ändern? Der Unterschied wird anteilig sofort verrechnet.')) return;
      aendern({ ziel: 'firma', plaetze: n }, '✓ Jetzt ' + n + ' Plätze.');
    },
    fPortal: () => portal('firma')
  };
}

// ---------- Projekte › Import: ganzes Projekt aus MS Project (XML) oder Jira (CSV) ----------
function ecFremdVals(app) {
  const s = app.state, st = s.fiSt || {};
  return {
    msg: st.msg || '', farbe: st.fehler ? '#B42318' : (st.ok ? '#107C10' : 'inherit'),
    hinweise: (st.hinweise || []).map(t => ({ t })), hatHinweise: !!(st.hinweise && st.hinweise.length),
    pick: e => {
      const f = e && e.target && e.target.files && e.target.files[0]; if (!f) return;
      app.setState({ fiSt: { msg: '„' + f.name + '“ wird übernommen …' } });
      const fd = new FormData(); fd.append('datei', f, f.name);
      fetch('api/v1/import/projekt', { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(r => r.json().then(j => [r.ok, j]))
        .then(([ok, j]) => {
          if (e.target) e.target.value = '';
          if (!ok) return app.setState({ fiSt: { fehler: true, msg: j.fehler || j.detail || 'Import fehlgeschlagen.' } });
          app.setState({ fiSt: { ok: true, msg: j.hinweis + ' Das Projekt öffnet sich gleich.', hinweise: j.hinweise || [] } });
          const auf = () => { if ((app.state.uprojs || []).some(u => u.key === j.projekt.key)) app.openProject(j.projekt.key); };
          (window.ecSync && ecSync.pullNow ? ecSync.pullNow() : Promise.resolve()).then(() => setTimeout(auf, 300));
        })
        .catch(() => app.setState({ fiSt: { fehler: true, msg: 'Server nicht erreichbar, bitte später erneut versuchen.' } }));
    }
  };
}

// ---------- Projekteinstellungen › Git (GitHub/GitLab) ----------
function ecGitVals(app, pk) {
  const s = app.state, g = (s.gitSt && s.gitSt.pk === pk) ? s.gitSt : { pk };
  const call = (m, p, b) => fetch('api/v1/projekte/' + encodeURIComponent(pk) + '/git' + (p || ''), { method: m, credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }).then(r => r.json().then(j => [r.ok, j]));
  const laden = () => call('GET').then(([ok, j]) => app.setState({ gitSt: Object.assign({}, app.state.gitSt, { pk, liste: ok ? j : [], msg: ok ? '' : (j.fehler || 'Nicht verfügbar.'), geladen: true }) }));
  if (!g.geladen && !g.laedt) { app.state.gitSt = Object.assign({}, g, { laedt: true }); setTimeout(laden, 0); }
  const u = (s.uprojs || []).find(x => x.key === pk) || {}, code = (u.code || 'PR').toUpperCase();
  const leitung = (typeof PL_OF !== 'undefined' && PL_OF[pk] === 'Du') || ((typeof PMEMBERS !== 'undefined' && PMEMBERS[pk]) || []).some(m => m[0] === 'Du' && m[1] === 'Owner');
  const neu = anbieter => call('POST', '', { anbieter }).then(([ok, j]) => { if (!ok) return app.setState({ gitSt: Object.assign({}, app.state.gitSt, { msg: j.fehler || 'Fehlgeschlagen.' }) }); app.setState({ gitSt: Object.assign({}, app.state.gitSt, { neu: j, msg: '' }) }); laden(); });
  const dm = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '. ' + iso.slice(11, 16) : 'noch nichts empfangen';
  return {
    leitung, beispiel: code + '-101', msg: g.msg || '', msgFarbe: '#B42318',
    liste: (g.liste || []).map(v => ({ anbieter: v.anbieter === 'github' ? 'GitHub' : 'GitLab', repo: v.repo || '(Repository nach dem ersten Ereignis)', info: v.ereignisse + ' Ereignisse · zuletzt ' + dm(v.zuletzt),
      weg: () => { if (!window.confirm('Git-Verbindung trennen? Bisherige Einträge an den Aufgaben bleiben.')) return; call('DELETE', '/' + v.id).then(laden); } })),
    github: () => neu('github'), gitlab: () => neu('gitlab'),
    hatNeu: !!g.neu, neuName: g.neu && g.neu.anbieter === 'gitlab' ? 'GitLab' : 'GitHub',
    url: g.neu ? location.origin + g.neu.pfad : '', geheim: g.neu ? g.neu.geheimnis : '',
    schritt: g.neu && g.neu.anbieter === 'gitlab' ? 'GitLab › Projekt › Settings › Webhooks: URL und Secret token eintragen, „Push events“ und „Merge request events“ anhaken, speichern.'
      : 'GitHub › Repository › Settings › Webhooks › Add webhook: Payload URL und Secret eintragen, Content type „application/json“, Ereignisse „Pushes“, „Pull requests“ und „Branch or tag creation“, speichern.'
  };
}

// ---------- Projekteinstellungen › Stammdaten: Gehört zu Firma oder privat; Umwandeln nur von Privat zu Firma ----------
function ecArtVals(app, pk) {
  const s = app.state, a = (s.artSt && s.artSt.pk === pk) ? s.artSt : { pk };
  const set = p => app.setState({ artSt: Object.assign({}, app.state.artSt, p) });
  const call = (m, p) => fetch('api/v1/projekte/' + encodeURIComponent(pk) + p, { method: m, credentials: 'same-origin' }).then(r => r.json().catch(() => ({})).then(j => [r.ok, j]));
  const laden = () => call('GET', '/art').then(([ok, j]) => set(ok ? { pk, art: j.art, firma: j.firma || '', kann: !!j.kann_umwandeln, geladen: true } : { pk, geladen: true, art: null }));
  if (!a.geladen && !a.laedt) { app.state.artSt = Object.assign({}, a, { laedt: true }); setTimeout(laden, 0); }
  const firma = a.art === 'firma', eigene = (typeof window !== 'undefined' && window.EC_FIRMA) || '';
  // Privatpersonen sehen den Block nur, wenn sie in ein Firmenprojekt eingeladen wurden
  const show = !!a.art && (firma || !!eigene);
  const go = () => call('POST', '/in-firma-umwandeln').then(([ok, j]) => { set({ msg: ok ? 'Fertig: ' + (j.hinweis || '') : (j.fehler || j.detail || 'Das hat nicht geklappt.'), msgOk: ok }); if (ok) laden(); });
  return { show, text: firma ? 'Firma ' + (a.firma || '') : 'Privat (nur du und wen du einlädst)',
    hint: firma ? 'Firmenprojekt: Firmen-Admins helfen bei der Nachfolge der Projektleitung. Ein Firmenprojekt wird nie wieder privat, damit Firmendaten der Firma bleiben.'
      : 'Privates Projekt: die Firma hat keinen Zugriff und keine Admin-Nachfolge.' + (a.kann ? ' Die Projektleitung kann es einmalig in ein Firmenprojekt von ' + eigene + ' umwandeln, nie zurück.' : ''),
    kann: !!a.kann, go, hasMsg: !!a.msg, msg: a.msg || '', msgColor: a.msgOk === false ? '#B42318' : '#107C10' };
}

// ---------- Projekteinstellungen › Benachrichtigungen (Teams, Slack, Discord, Google Chat, JSON-Webhook) ----------
function ecHookVals(app, pk) {
  const s = app.state, h = (s.hookSt && s.hookSt.pk === pk) ? s.hookSt : { pk }, set = p => app.setState({ hookSt: Object.assign({}, app.state.hookSt, p) });
  const call = (m, p, b) => fetch('api/v1/projekte/' + encodeURIComponent(pk) + '/webhooks' + (p || ''), { method: m, credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }).then(r => r.json().catch(() => ({})).then(j => [r.ok, j]));
  const laden = () => call('GET').then(([ok, j]) => set({ pk, daten: ok ? j : null, msg: ok ? (app.state.hookSt || {}).msg || '' : (j.fehler || j.detail || 'Nicht verfügbar.'), geladen: true }));
  if (!h.geladen && !h.laedt) { app.state.hookSt = Object.assign({}, h, { laedt: true }); setTimeout(laden, 0); }
  const D = h.daten || { leitung: false, webhooks: [], arten: {}, ereignisse: {} }, f = h.form || { art: 'teams', url: '', name: '', ev: ['aufgabe.erledigt', 'kommentar.neu', 'release.freigegeben'] };
  const setF = p => set({ form: Object.assign({}, f, p) });
  const HILFE = { teams: 'Teams › Kanal › ⋯ › Workflows › „Beim Empfang einer Webhookanforderung in einem Kanal posten“ › Adresse kopieren.', slack: 'Slack › Apps › Incoming Webhooks › Kanal wählen › Webhook-URL kopieren.',
    discord: 'Discord › Kanal bearbeiten › Integrationen › Webhooks › Neuer Webhook › URL kopieren.', gchat: 'Google Chat › Bereich › Apps und Integrationen › Webhooks › URL kopieren.',
    json: 'Eigener Dienst bekommt JSON per POST, signiert mit HMAC-SHA256 (Kopfzeile X-Cockpit-Signatur). Den Schlüssel zeigen wir nach dem Anlegen einmal an.' };
  const fehler = j => j.fehler || j.detail || 'Fehlgeschlagen.';
  const evKeys = Object.keys(D.ereignisse || {});
  const dm = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '. ' + iso.slice(11, 16) : '';
  return {
    leitung: !!D.leitung, nichtLeitung: !D.leitung && !!h.geladen, msg: h.msg || '', hatGeheim: !!h.geheim, geheim: h.geheim || '',
    leer: !!h.geladen && !(D.webhooks || []).length,
    liste: (D.webhooks || []).map(w => ({ name: w.name, art: w.art_name === w.name ? '' : w.art_name, adresse: w.adresse || '', evs: w.ereignisse.map(e => D.ereignisse[e] || e).join(' · ') || 'keine Ereignisse',
      status: !w.aktiv ? (w.fehler ? '⏸ abgeschaltet nach ' + w.fehler + ' Fehlern' : '⏸ pausiert') : (w.letzter_status ? (w.fehler ? '⚠ ' : '✓ ') + w.letzter_status + (w.zuletzt ? ' · ' + dm(w.zuletzt) : '') + ' · ' + w.gesendet + ' gesendet' : 'noch nichts gesendet'),
      statusFarbe: !w.aktiv || w.fehler ? '#B42318' : '#107C10', aktivLabel: w.aktiv ? 'Pausieren' : 'Einschalten',
      evOpts: evKeys.map(e => { const on = w.ereignisse.includes(e); return { label: (on ? '✓ ' : '+ ') + D.ereignisse[e], pressed: on ? 'true' : 'false', ring: on ? '#0F6CBD' : 'transparent', go: () => call('PATCH', '/' + w.id, { ereignisse: on ? w.ereignisse.filter(z => z !== e) : w.ereignisse.concat([e]) }).then(([ok, j]) => { if (!ok) set({ msg: fehler(j) }); laden(); }) }; }),
      aktiv: () => call('PATCH', '/' + w.id, { aktiv: !w.aktiv }).then(laden),
      test: () => { set({ msg: 'Sende Testnachricht an „' + w.name + '“ …' }); call('POST', '/' + w.id + '/test').then(([ok, j]) => { set({ msg: ok && j.ok ? '✓ Testnachricht angekommen (' + j.status + '). Schau in den Kanal.' : '⚠ Test fehlgeschlagen: ' + (ok ? j.status : fehler(j)) }); laden(); }); },
      weg: () => { if (!window.confirm('Webhook „' + w.name + '“ entfernen?')) return; call('DELETE', '/' + w.id).then(laden); } })),
    arten: Object.keys(D.arten || {}).map(k => ({ label: D.arten[k], pressed: f.art === k ? 'true' : 'false', ring: f.art === k ? '#0F6CBD' : 'transparent', go: () => setF({ art: k }) })),
    evs: evKeys.map(e => { const on = f.ev.includes(e); return { label: (on ? '✓ ' : '+ ') + D.ereignisse[e], pressed: on ? 'true' : 'false', ring: on ? '#0F6CBD' : 'transparent', go: () => setF({ ev: on ? f.ev.filter(z => z !== e) : f.ev.concat([e]) }) }; }),
    hilfe: HILFE[f.art] || '', url: f.url, name: f.name,
    setUrl: e => setF({ url: e && e.target ? e.target.value : '' }), setName: e => setF({ name: e && e.target ? e.target.value : '' }),
    anlegen: () => { if (!f.url.trim()) return set({ msg: 'Bitte die Webhook-Adresse einfügen.' });
      call('POST', '', { art: f.art, url: f.url.trim(), name: f.name.trim(), ereignisse: f.ev }).then(([ok, j]) => { if (!ok) return set({ msg: '⚠ ' + fehler(j) });
        set({ form: null, geheim: j.geheimnis || '', msg: '✓ „' + j.name + '“ angelegt. Tipp: „Testen“ schickt eine Probenachricht.' }); laden(); }); }
  };
}

// ---------- @-Erwähnung: Vorschlagsliste wie in Teams/Outlook („Nachname, Vorname“, filtert beim Tippen) ----------
function ecNV(name) { var t = String(name || '').trim().split(/\s+/); return t.length > 1 ? t[t.length - 1] + ', ' + t.slice(0, -1).join(' ') : (t[0] || ''); }
function ecMentionName(k) { var u = (window.EC_USERS || []).filter(function (x) { return x.kuerzel === k || x.name === k; })[0]; return u && u.name ? ecNV(u.name) : k; }
(function () {
  if (typeof document === 'undefined') return;
  var box = null, list = [], idx = 0, feld = null, start = -1;
  function leute() { return (window.EC_USERS || []).filter(function (u) { return !u.ich && u.name; }); }
  function zu() { if (box) box.style.display = 'none'; list = []; feld = null; }
  function treffer(q) {
    var w = q.toLowerCase().replace(',', ' ').split(/\s+/).filter(Boolean);
    return leute().filter(function (u) { var hay = (u.name + ' ' + (u.kuerzel || '') + ' ' + (u.email || '')).toLowerCase().split(/[\s.@]+/);
      return w.every(function (x) { return hay.some(function (h) { return h.indexOf(x) === 0; }); }); })
      .sort(function (a, b) { return ecNV(a.name).localeCompare(ecNV(b.name), 'de'); }).slice(0, 8);
  }
  function zeigen(el) {
    if (!box) { box = document.createElement('div'); box.setAttribute('role', 'listbox'); box.className = 'ec-at';
      box.style.cssText = 'position:fixed;z-index:99999;min-width:240px;max-width:340px;background:var(--ec-surface,#fff);color:inherit;border:1px solid #8a8886;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:4px;font-size:13px';
      box.addEventListener('mousedown', function (e) { var it = e.target.closest('[data-i]'); if (it) { e.preventDefault(); waehlen(+it.getAttribute('data-i')); } });
      document.body.appendChild(box); }
    var bg = getComputedStyle(document.body).backgroundColor; box.style.background = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#fff';
    box.innerHTML = list.map(function (u, i) { return '<div data-i="' + i + '" role="option" aria-selected="' + (i === idx) + '" style="padding:6px 8px;border-radius:6px;cursor:pointer;display:flex;justify-content:space-between;gap:10px;' + (i === idx ? 'background:rgba(15,108,189,.14)' : '') + '"><b>' + ecNV(u.name).replace(/</g, '&lt;') + '</b><span style="opacity:.65">' + String(u.kuerzel || '').replace(/</g, '&lt;') + '</span></div>'; }).join('');
    var r = el.getBoundingClientRect(); box.style.left = Math.max(4, r.left) + 'px';
    var unten = r.bottom + 4, hoch = list.length * 32 + 10; box.style.top = (unten + hoch > innerHeight ? Math.max(4, r.top - hoch - 4) : unten) + 'px'; box.style.display = 'block';
  }
  function waehlen(i) {
    var u = list[i]; if (!u || !feld) return zu(); var el = feld, v = el.value, pos = el.selectionStart, ins = '@' + ecNV(u.name) + ' ';
    var neu = v.slice(0, start) + ins + v.slice(pos);
    var set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set; set.call(el, neu);
    el.dispatchEvent(new Event('input', { bubbles: true })); var p = start + ins.length; zu();
    setTimeout(function () { try { el.focus(); el.setSelectionRange(p, p); } catch (e) {} }, 0);
  }
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !(el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search')))) return;
    var vor = el.value.slice(0, el.selectionStart || 0), m = /(^|[\s(])@([^@\n]{0,40})$/.exec(vor);
    if (!m || !leute().length) return zu();
    var q = m[2]; if (/\s\s|[.!?;:]$/.test(q) || q.split(/\s+/).length > 3) return zu();
    list = treffer(q); if (!list.length) return zu();
    feld = el; start = vor.length - q.length - 1; if (idx >= list.length) idx = 0; zeigen(el);
  }, true);
  window.addEventListener('keydown', function (e) {
    if (!feld || !list.length || !box || box.style.display === 'none') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { idx = (idx + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length; zeigen(feld); }
    else if (e.key === 'Enter' || e.key === 'Tab') waehlen(idx);
    else if (e.key === 'Escape') zu();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  document.addEventListener('focusout', function () { setTimeout(function () { if (feld && document.activeElement !== feld) zu(); }, 150); }, true);
})();

// ================= Schichtbetrieb im Kanban-Projekt: Aufträge am Handy, Störung melden, Schichtübergabe, WIP-Anzeige =================
// Daten: Übergaben = Liste „uebergaben“ (jeder Eintrag einzeln gespeichert, Schreibrecht prüft der Server), Gelesen-Stand je Person „uebLes“ { Projekt: Zeitpunkt der zuletzt gelesenen Übergabe },
// Schichten = u.schichten [{ n, von, bis }] am Projekt, Zeitstempel an den Aufgaben: x.ev [[ISO, Art, wer]] (Art: aktiv, wartet, offen, fertig) und x.stAt (Störung gemeldet).
const EC_SH_VORLAGE = [{ n: 'Früh', von: '06:00', bis: '14:00' }, { n: 'Spät', von: '14:00', bis: '22:00' }, { n: 'Nacht', von: '22:00', bis: '06:00' }];
const EC_SH_DRING = [['Anlage steht', 'Dringend', 'Kritisch', '#C50F1F'], ['Läuft eingeschränkt', 'Hoch', 'Normal', '#A33F06'], ['Kann warten', 'Mittel', 'Gering', '#5C5C5C']];
function ecShMin(h) { const m = /^(\d{1,2}):(\d\d)$/.exec(String(h || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }
// Welche Schicht läuft gerade? { n, von, bis, start (Date) } oder null
function ecShJetzt(u, now) {
  const m = now.getHours() * 60 + now.getMinutes();
  for (const s of (u && u.schichten) || []) {
    const a = ecShMin(s.von), b = ecShMin(s.bis); if (a === null || b === null || a === b) continue;
    const in1 = a < b ? (m >= a && m < b) : (m >= a || m < b); if (!in1) continue;
    const st = new Date(now); st.setHours(Math.floor(a / 60), a % 60, 0, 0); if (a > b && m < b) st.setDate(st.getDate() - 1);
    return { n: s.n, von: s.von, bis: s.bis, start: st };
  }
  return null;
}
function ecShWann(iso) {
  const d = new Date(iso); if (isNaN(d)) return ''; const n = new Date(), p = v => String(v).padStart(2, '0'), hm = p(d.getHours()) + ':' + p(d.getMinutes()), tag = a => a.getFullYear() * 372 + a.getMonth() * 31 + a.getDate(), dd = tag(n) - tag(d);
  return dd === 0 ? 'heute ' + hm : (dd === 1 ? 'gestern ' + hm : p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ' + hm);
}
function ecShKurz(d) { const p = v => String(v).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function ecShAn(k) { return !k ? '' : (k === 'Du' ? 'dich' : (/^S:/.test(k) ? 'die ' + k.slice(2) + 'schicht' : ecShName(k))); }
function ecShName(k) { if (k === 'Du') { const me = (window.EC_USERS || []).find(x => x.ich); return me && me.name ? me.name : 'Du'; } const u = (window.EC_USERS || []).find(x => x.kuerzel === k || x.name === k); return u && u.name ? u.name : String(k || ''); }
// Zeitstempel an der Aufgabe (nur in Kanban-Projekten): wer hat wann begonnen, pausiert, erledigt
function ecShStamp(app, x, art) {
  if (!x || !ecIsKanban(app, ecPkOfTask(app, x))) return;
  x.ev = (x.ev || []).concat([[new Date().toISOString(), art, 'Du']]).slice(-8);
}
// WIP-Ausnahme „Trotzdem starten“: nur die Projektleitung darf trotz vollem Limit beginnen oder verschieben, mit Begründung (mind. 5 Zeichen).
// Der Vermerk steht an der Aufgabe (x.wipAusnahme = { von, at, grund }) und in der Schichtübergabe unter „begonnen“.
function ecShAusnahmeDarf(app, pk) { return !!pk && typeof ecArbLeitung === 'function' && ecArbLeitung(pk); }
function ecShAusnahmeNur(pk) { return 'Nur die Projektleitung kann eine Ausnahme machen (' + ecShName((typeof PL_OF !== 'undefined' && PL_OF[pk]) || 'Du') + ').'; }
// Liefert '' bei Erfolg, sonst den Grund der Abweisung
function ecShAusnahme(app, pk, id, col, grund) {
  const x = TASK[id], g = String(grund || '').trim();
  if (!x) return 'Die Aufgabe wurde nicht gefunden.';
  if (!ecShAusnahmeDarf(app, pk)) return ecShAusnahmeNur(pk);
  if (g.length < 5) return 'Bitte eine Begründung mit mindestens 5 Zeichen eintragen.';
  const gg = g.slice(0, 200), jetzt = new Date();
  x.wipAusnahme = { von: 'Du', at: jetzt.toISOString(), grund: gg };
  app.setState({ comments: Object.assign({}, app.state.comments, { [id]: ((app.state.comments || {})[id] || []).concat([['Du', ecShKurz(jetzt), 'Über WIP-Limit begonnen: ' + gg]]) }) });
  app.bucketTo(id, col);
  return '';
}
// Nachfrage im Board (nach dem Ziehen auf eine volle Spalte): Begründung eintragen, dann verschieben
function ecShWipFrage(app, pk) {
  const a = app.state.wipAsk; if (!a || a.pk !== pk || !TASK[a.id]) return { show: false };
  const txt = app.state.wipTxt || '', x = TASK[a.id];
  return { show: true, title: '„' + x.title + '“ trotzdem verschieben?', txt, set: e => app.setState({ wipTxt: e && e.target ? e.target.value : '' }),
    ok: () => { const r = ecShAusnahme(app, pk, a.id, a.c, txt); if (r) return app.setState({ boardMsg: r }); app.setState({ wipAsk: null, wipTxt: '', boardMsg: '„' + x.title + '“ über das WIP-Limit verschoben. Die Begründung steht an der Aufgabe.' }); },
    cancel: () => app.setState({ wipAsk: null, wipTxt: '', boardMsg: '' }) };
}
// Pause am Handy: Schnellgründe (Wer/Was wartet, Zusatz) für den vorhandenen Warte-Mechanismus (state.wait: { who, why, until, since })
const EC_SH_PAUSE = [['Wartet auf Teil', 'Teil', ''], ['Wartet auf Freigabe', 'Freigabe', ''], ['Anlage belegt', 'Anlage', 'belegt'], ['Wartet auf Kollegen', 'Kollegen', '']];
function ecShWarte(w) { return !w ? '' : (w.who === 'extern' && w.why ? 'wartet: ' + w.why : 'wartet auf ' + w.who + (w.why ? ': ' + w.why : '')); }
// Spalten mit WIP-Limit: Anzahl, Limit, voll (n ≥ Limit), überschritten (n > Limit)
function ecShWip(app, pk) {
  const u = (app.state.uprojs || []).find(x => x.key === pk); if (!u) return [];
  return app.bucketsOf(pk).filter(b => b.lim).map(b => { const n = TASKS.filter(x => x.proj === u.name && app.bucketOf(x) === b.key).length; return { key: b.key, name: b.name, n, lim: b.lim, full: n >= b.lim, over: n > b.lim }; });
}
function ecShUebergaben(app, pk) { return (app.state.uebergaben || []).filter(e => e && e.proj === pk).slice().sort((a, b) => (a.at < b.at ? 1 : -1)); }
// Ungelesene Übergaben anderer (neueste zuerst)
function ecShUngelesen(app, pk) { const les = (app.state.uebLes || {})[pk] || ''; return ecShUebergaben(app, pk).filter(e => e.von !== 'Du' && e.at > les); }
// Wovon seit wann berichtet wird: Schichtbeginn, letzte Übergabe oder die letzten 8 Stunden
function ecShSeit(app, u, art) {
  const now = new Date(), sch = ecShJetzt(u, now), last = ecShUebergaben(app, u.key)[0], h8 = new Date(now.getTime() - 8 * 36e5);
  const opts = [];
  if (sch) opts.push(['schicht', 'Seit Schichtbeginn (' + sch.n + ', ' + sch.von + ' Uhr)', sch.start.toISOString()]);
  opts.push(['letzte', last ? 'Seit letzter Übergabe (' + ecShWann(last.at) + ')' : 'Seit gestern früh', last ? last.at : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 6, 0).toISOString()]);
  opts.push(['8h', 'Letzte 8 Stunden', h8.toISOString()]);
  const cur = opts.find(o => o[0] === art) || opts[0];
  return { opts, cur, sch };
}
// Was in der Schicht passiert ist, aus den Zeitstempeln der Aufgaben zusammengestellt
function ecShSammeln(app, u, seit) {
  const T = TASKS.filter(x => x.proj === u.name), s = app.state, hat = (x, arten) => (x.ev || []).some(e => e[0] >= seit && arten.includes(e[1])), cat = x => app.catOf(x, app.bucketOf(x));
  const letzteNotiz = x => { const c = (s.comments || {})[x.id] || []; return c.length ? String(c[c.length - 1][2] || '') : ''; };
  const item = x => ({ id: x.id, title: x.title, anlage: x.anlage || '', col: app.bucketName(x, app.bucketOf(x)) });
  const wipEx = x => (x.wipAusnahme && x.wipAusnahme.at >= seit && x.wipAusnahme.grund ? String(x.wipAusnahme.grund) : '');
  const erledigt = T.filter(x => app.isDone(x) && hat(x, ['fertig'])).map(item);
  const begonnen = T.filter(x => !app.isDone(x) && hat(x, ['aktiv'])).map(x => Object.assign(item(x), { wip: wipEx(x) }));
  const stoer = T.filter(x => x.stoer && x.stAt && x.stAt >= seit).map(x => Object.assign(item(x), { dring: x.sev || '', fertig: app.isDone(x) }));
  const offen = T.filter(x => !app.isDone(x) && (['aktiv', 'wartet'].includes(cat(x)) || (x.stoer && x.stAt && x.stAt >= seit) || (x.due && x.due < TODAY_ISO))).map(x => Object.assign(item(x), { note: letzteNotiz(x), ueber: !!(x.due && x.due < TODAY_ISO), warte: cat(x) === 'wartet' ? ecShWarte((s.wait || {})[x.id]) : '' })).slice(0, 25);
  return { erledigt, begonnen, stoer, offen };
}
function ecSh(app, t, accent, accentText) {
  const s = app.state, RED = '#C50F1F', GRN = '#107C10';
  const kanbans = (s.uprojs || []).filter(u => /Kanban/.test(u.model || '') && u.key);
  // ----- Leiste im Projekt (Kanban): Knöpfe, ungelesene Übergabe, WIP-Warnung -----
  const bar = { show: false };
  const pkB = s.screen === 'projekt' ? s.proj : null, uB = pkB ? kanbans.find(u => u.key === pkB) : null;
  const wipTxt = pk => ecShWip(app, pk).filter(w => w.over).map(w => '„' + w.name + '“ ' + w.n + ' / ' + w.lim);
  const lesen = pk => { const ug = ecShUngelesen(app, pk); if (!ug.length) return; app.setState({ uebLes: Object.assign({}, app.state.uebLes, { [pk]: ug[0].at }), shMsg: '', shOk: true }); };
  const ungel = pk => { const ug = ecShUngelesen(app, pk), e = ug[0]; return e ? { has: true, von: ecShName(e.von), wann: ecShWann(e.at), an: e.an ? ' · an ' + ecShAn(e.an) : '', text: e.text || 'Keine Hinweise eingetragen.', more: ug.length > 1 ? '+ ' + (ug.length - 1) + ' weitere ungelesen' : '', hasMore: ug.length > 1, read: () => lesen(pk),
    counts: [e.erledigt && e.erledigt.length ? e.erledigt.length + ' erledigt' : '', e.begonnen && e.begonnen.length ? e.begonnen.length + ' begonnen' : '', e.stoer && e.stoer.length ? e.stoer.length + ' Störung' + (e.stoer.length > 1 ? 'en' : '') : '', e.offen && e.offen.length ? e.offen.length + ' offen' : ''].filter(Boolean).join(' · ') } : { has: false }; };
  if (uB) {
    const w = wipTxt(uB.key), ub = ungel(uB.key);
    Object.assign(bar, { show: true, open: () => app.setState({ screen: 'schicht', shPk: uB.key, shTab: 'heute', shMsg: '', panel: null }), uebergeben: () => app.setState({ screen: 'schicht', shPk: uB.key, shTab: 'ue', shMsg: '', panel: null }),
      ub, hasUb: ub.has, wipOver: w.length > 0, wipTxt: 'WIP-Limit überschritten: ' + w.join(', ') + '. Erst Karten abschließen, dann Neues beginnen.' });
  }
  // ----- Bildschirm „Aufträge am Handy“ -----
  const pk = s.screen === 'schicht' ? (s.shPk || (kanbans[0] && kanbans[0].key)) : null, u = pk ? kanbans.find(x => x.key === pk) : null;
  if (!u) return { show: false, bar };
  const msg = (text, ok) => app.setState({ shMsg: text, shOk: ok !== false });
  const tab = s.shTab || 'heute', now = new Date();
  const bks = app.bucketsOf(pk), aktivB = bks.find(b => b.cat === 'aktiv'), wartB = bks.find(b => b.cat === 'wartet'), offenB = bks.find(b => b.cat === 'offen') || bks[0];
  const T = TASKS.filter(x => x.proj === u.name), cat = x => app.catOf(x, app.bucketOf(x));
  const wip = ecShWip(app, pk), wipOver = wip.filter(x => x.over), wipFull = wip.filter(x => x.full && !x.over);
  const mine = x => app.ownerOf(x) === 'Du' || (app.coOf(x) || []).includes('Du');
  const alle = !!s.shAll;
  const open = T.filter(x => !app.isDone(x) && (alle || mine(x)) && ((x.due && x.due <= TODAY_ISO) || ['aktiv', 'wartet'].includes(cat(x))));
  const rank = x => (x.due && x.due < TODAY_ISO ? 0 : (cat(x) === 'aktiv' ? 1 : (x.due && x.due === TODAY_ISO ? 2 : 3)));
  open.sort((a, b) => rank(a) - rank(b) || String(a.due || '').localeCompare(String(b.due || '')));
  const ueber = open.filter(x => x.due && x.due < TODAY_ISO).length, inArb = open.filter(x => cat(x) === 'aktiv').length;
  const cnt = key => T.filter(x => app.bucketOf(x) === key).length;
  const chkOf = id => (s.chk || {})[id] || [];
  const setChk = (id, list) => app.setState({ chk: Object.assign({}, app.state.chk, { [id]: list }) });
  const cards = open.map(x => {
    const c = cat(x), over = x.due && x.due < TODAY_ISO, ck = chkOf(x.id), nOpen = ck.filter(i => !i.d).length, isOpen = s.shOpen === x.id;
    const stat = over ? ['Überfällig seit ' + fmt(D(x.due)), RED] : (c === 'aktiv' ? ['In Arbeit', accentText] : (c === 'wartet' ? ['Pausiert', '#A33F06'] : (x.due === TODAY_ISO ? ['Heute fällig', '#A33F06'] : ['Offen', t.muted])));
    const notes = ((s.comments || {})[x.id] || []).slice(-3).map(n => ({ who: ecShName(n[0]), when: String(n[1] || ''), text: String(n[2] || '') }));
    const ak = (s.akte || {})['t:' + x.id] || {}, fotos = (ak.files || []).filter(f => f[0] === 'IMG').length;
    const note = (s.shNote || {})[x.id] || '', ckNew = (s.shChk || {})[x.id] || '';
    const set = (k, v) => app.setState({ [k]: Object.assign({}, app.state[k], { [x.id]: v }) });
    const sid = x.id;
    const doPause = (who, why) => { const alt = (app.state.wait || {})[sid];
      app.setState({ wait: Object.assign({}, app.state.wait, { [sid]: { who, why, until: '', since: alt && alt.since ? alt.since : TODAY_DM } }), shPause: null, shPauseOwn: null });
      app.bucketTo(sid, wartB.key); app.setState({ panel: null, waitAsk: null }); msg('„' + x.title + '“ pausiert: ' + ecShWarte({ who, why }) + '. Die nächste Schicht sieht den Grund in der Übergabe.'); };
    const blockWip = () => { const w = aktivB && aktivB.lim ? cnt(aktivB.key) : 0; return aktivB && aktivB.lim && w >= aktivB.lim ? 'WIP-Limit „' + aktivB.name + '“ erreicht (' + w + ' von ' + aktivB.lim + '). Erst einen Auftrag abschließen oder pausieren, dann „' + x.title + '“ starten.' : ''; };
    return { id: sid, title: x.title, anlage: x.anlage || '', hasAnlage: !!x.anlage, stoer: !!x.stoer, status: stat[0], statusColor: stat[1], over: !!over, col: app.bucketName(x, app.bucketOf(x)),
      due: x.due ? 'fällig ' + fmt(D(x.due)) : 'ohne Termin', who: app.ownerOf(x) === 'Du' ? 'du' : ecShName(app.ownerOf(x)), showWho: alle && app.ownerOf(x) !== 'Du', rep: x.repeat ? '🔁 ' + x.repeat : '', hasRep: !!x.repeat,
      bd: over ? RED : t.border, bg: over ? (app.props && app.props.dark ? '#3A1F22' : '#FDF3F4') : t.surface,
      startOn: c === 'aktiv' ? 'true' : 'false', startBg: c === 'aktiv' ? accent : t.surface, startFg: c === 'aktiv' ? '#FFFFFF' : t.text,
      pauseOn: c === 'wartet' ? 'true' : 'false', pauseBg: c === 'wartet' ? '#A33F06' : t.surface, pauseFg: c === 'wartet' ? '#FFFFFF' : t.text,
      start: () => { if (!aktivB) return msg('Dieses Board hat keine Spalte „In Arbeit“. Anlegen unter Einstellungen › Buckets.', false); if (c === 'aktiv') return msg('„' + x.title + '“ läuft schon.');
        const w = blockWip();
        if (w) { if (!ecShAusnahmeDarf(app, pk)) return msg(w + ' ' + ecShAusnahmeNur(pk), false); return app.setState({ shWipAsk: sid, shPause: null, shMsg: w + ' Als Projektleitung kannst du mit Begründung trotzdem starten.', shOk: false }); }
        const b = typeof ecKbBlock === 'function' ? ecKbBlock(app, pk, x, aktivB.key) : ''; if (b) return msg(b, false);
        app.bucketTo(sid, aktivB.key); msg('„' + x.title + '“ gestartet.'); },
      hasAusn: c === 'aktiv' && !!(x.wipAusnahme && x.wipAusnahme.grund), ausnTxt: x.wipAusnahme ? 'Über WIP-Limit gestartet: ' + x.wipAusnahme.grund : '',
      wipAsk: s.shWipAsk === sid, wipGrund: (s.shWipTxt || {})[sid] || '', setWipGrund: e => set('shWipTxt', e && e.target ? e.target.value : ''),
      wipGo: () => { const b = typeof ecKbBlock === 'function' ? ecKbBlock(app, pk, x, aktivB.key) : ''; if (b) return msg(b, false); const r = ecShAusnahme(app, pk, sid, aktivB.key, (app.state.shWipTxt || {})[sid]); if (r) return msg(r, false);
        set('shWipTxt', ''); app.setState({ shWipAsk: null }); msg('„' + x.title + '“ über das WIP-Limit gestartet. Die Begründung steht am Auftrag und in der Schichtübergabe.'); },
      wipCancel: () => app.setState({ shWipAsk: null, shMsg: '' }),
      pause: () => { if (!wartB) return msg('Dieses Board hat keine Spalte „Wartet“. Anlegen unter Einstellungen › Buckets.', false); if (c === 'wartet') return msg('„' + x.title + '“ ist schon pausiert.');
        app.setState({ shPause: s.shPause === sid ? null : sid, shPauseOwn: null, shWipAsk: null, shMsg: '' }); },
      pauseAsk: s.shPause === sid, pauseOwn: s.shPauseOwn === sid, pauseList: s.shPauseOwn !== sid,
      pauseOpts: EC_SH_PAUSE.map(([lab, who, why]) => ({ label: lab, go: () => doPause(who, why) })).concat([{ label: 'Anderer Grund …', go: () => app.setState({ shPauseOwn: sid }) }]),
      pauseTxt: (s.shPauseTxt || {})[sid] || '', setPauseTxt: e => set('shPauseTxt', e && e.target ? e.target.value : ''),
      pauseGo: () => { const v = ((app.state.shPauseTxt || {})[sid] || '').trim(); if (!v) return msg('Bitte den Grund kurz eintippen.', false); doPause('extern', v.slice(0, 120)); set('shPauseTxt', ''); },
      pauseBack: () => app.setState({ shPause: null, shPauseOwn: null }),
      doneLabel: s.shAsk === sid ? 'Trotzdem erledigt' : '✓ Erledigt',
      done: () => { if (nOpen && s.shAsk !== sid) return app.setState({ shAsk: sid, shMsg: 'Noch ' + nOpen + (nOpen === 1 ? ' Punkt' : ' Punkte') + ' der Checkliste offen. Abhaken oder „Trotzdem erledigt“ tippen.', shOk: false });
        app.toggleDone(sid); app.setState({ shAsk: null, shOpen: null, shMsg: '„' + x.title + '“ erledigt.' + (x.repeat ? ' Die nächste ' + x.repeat + 'e Aufgabe ist angelegt.' : ''), shOk: true }); },
      isOpen, toggle: () => app.setState({ shOpen: isOpen ? null : sid, shAsk: null }), toggleLabel: isOpen ? '▴ Weniger' : '▾ Checkliste, Notiz, Foto' + (ck.length ? ' (' + (ck.length - nOpen) + '/' + ck.length + ')' : ''),
      checks: ck.map((i, n) => ({ text: i.t, pressed: i.d ? 'true' : 'false', mark: i.d ? '✓' : '', bg: i.d ? GRN : t.surface, bd: i.d ? GRN : t.strong, toggle: () => setChk(sid, ck.map((z, j) => (j === n ? Object.assign({}, z, { d: !z.d }) : z))) })), noChecks: !ck.length,
      ckNew, setCkNew: e => set('shChk', e && e.target ? e.target.value : ''), addCk: () => { const v = ckNew.trim(); if (!v) return; setChk(sid, ck.concat([{ t: v, d: false }])); set('shChk', ''); },
      note, setNote: e => set('shNote', e && e.target ? e.target.value : ''),
      saveNote: () => { const v = note.trim(); if (!v) return msg('Bitte erst eine Notiz eintippen.', false); app.setState({ comments: Object.assign({}, app.state.comments, { [sid]: ((app.state.comments || {})[sid] || []).concat([['Du', ecShKurz(new Date()), v]]) }) }); set('shNote', ''); msg('Notiz gespeichert. Die nächste Schicht sieht sie im Auftrag und in der Übergabe.'); },
      notes, hasNotes: notes.length > 0, fotoLabel: fotos ? '📷 Foto hinzufügen (' + fotos + ' vorhanden)' : '📷 Foto aufnehmen oder wählen',
      foto: e => { const f = e && e.target && e.target.files && e.target.files[0]; if (!f) return; const kb = Math.max(1, Math.round((f.size || 1024) / 1024)).toLocaleString('de-DE') + ' KB';
        msg('Foto wird hochgeladen …');
        ecUploadOne(pk, e, (fl, err) => { if (!fl) return msg(err || 'Das Foto konnte nicht hochgeladen werden.', false); FILE_URL[fl.n] = fl.url; const cur = Object.assign({ doku: [], files: [], times: [], inv: [] }, (app.state.akte || {})['t:' + sid] || {});
          cur.files = cur.files.concat([['IMG', fl.n, kb, 'Du', 'heute']]); app.setState({ akte: Object.assign({}, app.state.akte, { ['t:' + sid]: cur }) }); msg('Foto „' + fl.n + '“ am Auftrag abgelegt.'); }); },
      openFull: () => app.openTask(sid, 'proj') };
  });
  // ----- Störung melden -----
  const st = Object.assign({ titel: '', anlage: '', dring: 0 }, s.shSt || {}), setSt = p => app.setState({ shSt: Object.assign({}, app.state.shSt || { titel: '', anlage: '', dring: 0 }, p) });
  const stoerung = { titel: st.titel, anlage: st.anlage, setTitel: e => setSt({ titel: e && e.target ? e.target.value : '' }), setAnlage: e => setSt({ anlage: e && e.target ? e.target.value : '' }),
    dring: EC_SH_DRING.map((d, i) => ({ label: d[0], pressed: st.dring === i ? 'true' : 'false', ring: st.dring === i ? d[3] : t.border, bg: st.dring === i ? t.soft : t.surface, go: () => setSt({ dring: i }) })),
    send: () => { const titel = st.titel.trim(); if (!titel) return msg('Bitte einen Titel eingeben, z. B. „Presse 2: Hydraulikdruck schwankt“.', false);
      const d = EC_SH_DRING[st.dring], owner = (typeof PL_OF !== 'undefined' && PL_OF[pk]) || 'Du', anl = st.anlage.trim();
      const id = app.quickTask({ title: titel, proj: u.name, owner, bucket: offenB ? offenB.key : 'Backlog', art: 'bug', sev: d[2], due: TODAY_ISO }), x = TASK[id];
      if (x) { x.prio = d[1]; x.stoer = true; x.stAt = new Date().toISOString(); x.anlage = anl; x.desc = 'Störung gemeldet am Handy (' + ecShKurz(new Date()) + ')' + (anl ? ', Anlage/Ort: ' + anl : '') + ', Dringlichkeit: ' + d[0] + '.'; if (st.dring === 0) x.klasse = 'expedite'; ecShStamp(app, x, 'neu'); }
      app.setState({ shSt: { titel: '', anlage: '', dring: 0 }, shTab: 'heute', rev: (app.state.rev || 0) + 1, shMsg: 'Störung „' + titel + '“ gemeldet. Sie liegt als Aufgabe im Backlog' + (owner === 'Du' ? ' (bei dir).' : ' und ' + ecShName(owner) + ' ist als Projektleitung zuständig.'), shOk: true }); } };
  // ----- Schichtübergabe -----
  const seitArt = s.shSeit || '', sx = ecShSeit(app, u, seitArt), samm = ecShSammeln(app, u, sx.cur[2]), ue = Object.assign({ text: '', an: '', ex: {} }, s.shUe || {});
  const setUe = p => app.setState({ shUe: Object.assign({}, app.state.shUe || { text: '', an: '', ex: {} }, p) });
  const offenSel = samm.offen.filter(o => !ue.ex[o.id]);
  const members = ((typeof PMEMBERS !== 'undefined' && PMEMBERS[pk]) || []).map(m => m[0]).filter(n => n !== 'Du');
  const ansp = [['', 'Nächste Schicht (alle)']].concat((u.schichten || []).filter(z => !sx.sch || z.n !== sx.sch.n).map(z => ['S:' + z.n, z.n + 'schicht'])).concat(members.map(m => [m, ecShName(m)]));
  const rows = (arr, kind) => arr.map(i => ({ title: i.title, sub: [i.anlage, kind === 'offen' && i.ueber ? 'überfällig' : '', kind === 'begonnen' && i.wip ? 'über WIP-Limit: ' + i.wip : '', kind === 'stoer' && i.fertig ? 'schon behoben' : '', i.col && kind !== 'erledigt' ? i.col : ''].filter(Boolean).join(' · '), note: i.note || '', hasNote: !!i.note }));
  const sec = (key, label, arr, farbe) => ({ key, label, n: arr.length, has: arr.length > 0, none: arr.length === 0, color: farbe, rows: rows(arr, key) });
  const uebergeben = () => {
    if (!samm.erledigt.length && !samm.begonnen.length && !samm.stoer.length && !offenSel.length && !ue.text.trim()) return msg('Es gibt nichts zu übergeben: Schreibe einen Hinweis oder wähle einen anderen Zeitraum.', false);
    const e = { proj: pk, von: 'Du', at: new Date().toISOString(), seit: sx.cur[2], schicht: sx.sch ? sx.sch.n : '', an: ue.an, text: ue.text.trim(),
      erledigt: samm.erledigt.map(i => ({ id: i.id, title: i.title })), begonnen: samm.begonnen.map(i => (i.wip ? { id: i.id, title: i.title, wip: i.wip } : { id: i.id, title: i.title })), stoer: samm.stoer.map(i => ({ id: i.id, title: i.title, anlage: i.anlage })), offen: offenSel.map(i => (i.warte ? { id: i.id, title: i.title, note: i.note, warte: i.warte } : { id: i.id, title: i.title, note: i.note })) };
    app.setState({ uebergaben: (app.state.uebergaben || []).concat([e]), uebLes: Object.assign({}, app.state.uebLes, { [pk]: e.at }), shUe: { text: '', an: '', ex: {} }, shTab: 'heute', shMsg: 'Schicht übergeben. Die nächste Schicht sieht deine Übergabe beim Öffnen des Projekts, bis sie „Gelesen“ tippt.', shOk: true });
  };
  const verl = ecShUebergaben(app, pk).slice(0, 12).map((e, i) => { const op = s.shV === e.at + e.von;
    return { von: e.von === 'Du' ? 'Du' : ecShName(e.von), wann: ecShWann(e.at), schicht: e.schicht ? e.schicht + '-Schicht' : '', an: e.an ? 'an ' + ecShAn(e.an) : '', text: e.text || 'Keine Hinweise eingetragen.',
      counts: [(e.erledigt || []).length + ' erledigt', (e.begonnen || []).length + ' begonnen', (e.stoer || []).length + ' Störungen', (e.offen || []).length + ' offen'].join(' · '), open: op, toggle: () => app.setState({ shV: op ? null : e.at + e.von }), label: op ? '▴ Weniger' : '▾ Einzelheiten',
      detail: [].concat((e.erledigt || []).map(z => '✓ ' + z.title), (e.begonnen || []).map(z => '▶ ' + z.title + (z.wip ? ' (über WIP-Limit: ' + z.wip + ')' : '')), (e.stoer || []).map(z => '⚠ ' + z.title + (z.anlage ? ' (' + z.anlage + ')' : '')), (e.offen || []).map(z => '○ ' + z.title + (z.note ? ': ' + z.note : '') + (z.warte ? ' (' + z.warte + ')' : ''))).map(l => ({ l })) }; });
  const tabs = [['heute', 'Heute'], ['stoer', '+ Störung'], ['ue', 'Übergabe']].map(([k, l]) => ({ label: l, pressed: tab === k ? 'true' : 'false', bg: tab === k ? accent : t.surface, fg: tab === k ? '#FFFFFF' : t.text, bd: tab === k ? accent : t.strong, go: () => app.setState({ shTab: k, shMsg: '' }) }));
  const ub = ungel(pk);
  return { show: true, bar, name: u.name, tabs, isHeute: tab === 'heute', isStoer: tab === 'stoer', isUe: tab === 'ue', hasMsg: !!s.shMsg, msg: s.shMsg || '', msgBg: s.shOk === false ? '#FDE7E9' : t.soft, msgFg: s.shOk === false ? '#A4262C' : t.text,
    back: () => app.setState({ screen: 'projekt', proj: pk, ptab: 'aufgaben', shMsg: '' }), ub, hasUb: ub.has,
    wipOver: wipOver.length > 0, wipOverTxt: wipOver.map(w => '„' + w.name + '“ ' + w.n + ' / ' + w.lim).join(', ') + ': Limit überschritten. Erst Karten abschließen, dann Neues beginnen.',
    wipFull: wipFull.length > 0, wipFullTxt: wipFull.map(w => '„' + w.name + '“ ' + w.n + ' / ' + w.lim).join(', ') + ': Limit erreicht, nichts Neues starten.',
    kpis: [{ label: 'Heute offen', value: String(open.length), color: t.text }, { label: 'Überfällig', value: String(ueber), color: ueber ? RED : t.text }, { label: aktivB ? aktivB.name : 'In Arbeit', value: aktivB && aktivB.lim ? inArb + ' / ' + aktivB.lim : String(inArb), color: aktivB && aktivB.lim && inArb > aktivB.lim ? RED : t.text }],
    scopeBtns: [[false, 'Meine Aufträge'], [true, 'Alle im Projekt']].map(([v, l]) => ({ label: l, pressed: alle === v ? 'true' : 'false', bg: alle === v ? t.soft : t.surface, bd: alle === v ? accent : t.strong, go: () => app.setState({ shAll: v }) })),
    cards, noCards: cards.length === 0, emptyTxt: alle ? 'Im Projekt ist heute nichts fällig und nichts in Arbeit.' : 'Für dich ist heute nichts fällig und nichts in Arbeit. Wirf einen Blick ins Backlog oder melde eine Störung.', toBoard: () => app.setState({ screen: 'projekt', proj: pk, ptab: 'aufgaben' }),
    stoerung,
    ue: { seit: sx.opts.map(o => ({ label: o[1], pressed: sx.cur[0] === o[0] ? 'true' : 'false', bg: sx.cur[0] === o[0] ? t.soft : t.surface, bd: sx.cur[0] === o[0] ? accent : t.strong, go: () => app.setState({ shSeit: o[0] }) })),
      schichtTxt: sx.sch ? 'Du bist in der ' + sx.sch.n + '-Schicht (' + sx.sch.von + ' bis ' + sx.sch.bis + ' Uhr).' : 'Keine Schichtzeiten eingetragen: Die Übergabe gilt für den gewählten Zeitraum. Schichten legst du unter Einstellungen › Schichten und Übergabe fest.',
      secs: [sec('erledigt', '✓ Erledigt', samm.erledigt, GRN), sec('begonnen', '▶ Begonnen', samm.begonnen, accentText), sec('stoer', '⚠ Neu gemeldete Störungen', samm.stoer, RED)],
      offen: samm.offen.map(o => ({ title: o.title, sub: [o.anlage, o.ueber ? 'überfällig' : '', o.warte, o.col].filter(Boolean).join(' · '), note: o.note, hasNote: !!o.note, on: !ue.ex[o.id], mark: !ue.ex[o.id] ? '✓' : '', bg: !ue.ex[o.id] ? GRN : t.surface, bd: !ue.ex[o.id] ? GRN : t.strong, pressed: !ue.ex[o.id] ? 'true' : 'false', toggle: () => setUe({ ex: Object.assign({}, ue.ex, { [o.id]: !ue.ex[o.id] }) }) })),
      offenN: offenSel.length + ' von ' + samm.offen.length, noOffen: samm.offen.length === 0,
      an: ansp.map(([k, l]) => ({ label: l, pressed: ue.an === k ? 'true' : 'false', bg: ue.an === k ? t.soft : t.surface, bd: ue.an === k ? accent : t.strong, go: () => setUe({ an: k }) })),
      text: ue.text, setText: e => setUe({ text: e && e.target ? e.target.value : '' }), send: uebergeben, verl, hasVerl: verl.length > 0, noVerl: verl.length === 0 } };
}

// ---------- Projekteinstellungen › Schichten und Übergabe (Kanban): Schichtzeiten sind optional, ohne sie gilt „seit letzter Übergabe“ ----------
function ecSchichtSet(app, pk, t, accent) {
  const u = (app.state.uprojs || []).find(x => x.key === pk); if (!u) return { rows: [] };
  const list = u.schichten || [], save = (l, msg) => app.setState({ uprojs: (app.state.uprojs || []).map(x => (x.key === pk ? Object.assign({}, x, { schichten: l }) : x)), setMsg: msg || '', rev: (app.state.rev || 0) + 1 });
  const upd = (i, p) => save(list.map((z, j) => (j === i ? Object.assign({}, z, p) : z)));
  const rows = list.map((z, i) => ({ name: z.n, von: z.von, bis: z.bis, aria: 'Schicht ' + (i + 1), setName: e => upd(i, { n: e && e.target ? e.target.value : z.n }), setVon: e => upd(i, { von: e && e.target ? e.target.value : z.von }), setBis: e => upd(i, { bis: e && e.target ? e.target.value : z.bis }),
    bad: ecShMin(z.von) === null || ecShMin(z.bis) === null || ecShMin(z.von) === ecShMin(z.bis), del: () => save(list.filter((_, j) => j !== i), 'Schicht „' + z.n + '“ entfernt. Bisherige Übergaben bleiben erhalten.') }));
  const jetzt = ecShJetzt(u, new Date());
  return { rows, none: rows.length === 0, has: rows.length > 0, add: () => save(list.concat([{ n: 'Schicht ' + (list.length + 1), von: '06:00', bis: '14:00' }]), 'Schicht angelegt. Name und Zeiten direkt im Feld ändern.'),
    vorlage: () => save(EC_SH_VORLAGE.map(z => Object.assign({}, z)), 'Früh, Spät und Nacht eingetragen. Zeiten bei Bedarf anpassen.'),
    now: jetzt ? 'Jetzt läuft die ' + jetzt.n + '-Schicht (' + jetzt.von + ' bis ' + jetzt.bis + ' Uhr).' : (rows.length ? 'Gerade liegt keine Schicht an. Die Übergabe gilt dann seit der letzten Übergabe.' : 'Ohne Schichten gilt die Übergabe „seit der letzten Übergabe“.') };
}
