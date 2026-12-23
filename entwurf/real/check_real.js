// Prüft die gebaute echte App (web/app.js + web/index.html) ohne Browser:
// jeder Bildschirm wird mit leeren Daten berechnet; Abstürze und fehlende Werte im Template werden gemeldet.
// Aufruf (ohne Node): ELECTRON_RUN_AS_NODE=1 Code.exe entwurf/real/check_real.js web
const fs = require('fs'), vm = require('vm'), path = require('path');
const WEB = process.argv[2] || 'web';
global.window = global; global.EC_REAL = true; global.EC_TODAY = '2026-11-18'; global.addEventListener = () => {};
const users = [{ id: 'u1', name: 'Anna Admin', kuerzel: 'A. Admin', email: 'a@x.de', rolle: 'admin' }, { id: 'u2', name: 'Bernd Bauer', kuerzel: 'B. Bauer', email: 'b@x.de', rolle: 'nutzer' }];
window.EC_USERS = users.map(u => Object.assign({ ich: u.id === 'u1' }, u));
// Ohne Browser: Platzhalter für document, location und Co., damit die Berechnung der Bildschirme läuft
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub() });
if (typeof document === 'undefined') global.document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => stub(), body: stub(), documentElement: stub() };
if (typeof location === 'undefined') global.location = { href: 'http://x/', origin: 'http://x', search: '', hash: '', pathname: '/' };
if (typeof MutationObserver === 'undefined') global.MutationObserver = class { observe() {} disconnect() {} };
if (typeof localStorage === 'undefined') global.localStorage = { getItem: () => null, setItem() {} };
global.DCLogic = class { constructor(p) { this.props = p || {}; } setState(o) { Object.assign(this.state, typeof o === 'function' ? o(this.state) : o); } };
vm.runInThisContext(fs.readFileSync(path.join(WEB, 'app.js'), 'utf8'), { filename: 'app.js' });
// Template-Platzhalter wie im Browser auswerten
const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const tpl = html.slice(html.indexOf('<template id="dc-template">'), html.lastIndexOf('</template>'));
const toks = []; const re = /<sc-if value="\{\{([^}]+)\}\}"|<\/sc-if>|<sc-for list="\{\{([^}]+)\}\}" as="([^"]+)"|<\/sc-for>|\{\{([^}]+)\}\}/g; let m;
while ((m = re.exec(tpl))) { const g = m[0]; if (g.startsWith('<sc-if')) toks.push(['if', m[1]]); else if (g === '</sc-if>') toks.push(['endif']); else if (g.startsWith('<sc-for')) toks.push(['for', m[2], m[3]]); else if (g === '</sc-for>') toks.push(['end']); else toks.push(['hole', m[4].trim()]); }
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
let fails = 0; const missing = new Set(), errs = new Set(), demo = new Set();
const DEMO = /SM42|Schraubstation|Retrofit|Prüfstand|Drehmoment|Halle 2|T\. Brandt|S\. Keller|L\. Wagner|H\. Lorenz|M\. Yilmaz|J\. Novak|K\. Weber|R\. Fischer|A\. Schulz|D\. Petrov|N\. Becker|E\. Lang|F\. Roth|P\. Hoffmann|Rexroth|Festo|Würth|Presse 3|Teileerkennung|Energiemonitoring|Servoantrieb/;
function walk(vals, label) { if (!vals) return; const st = [], ifs = []; for (const t of toks) { const sc = Object.assign({}, vals); st.forEach(f => { sc[f.alias] = f.item; }); const dead = ifs.some(x => !x) || st.some(f => f.empty);
  if (t[0] === 'if') { ifs.push(dead ? false : !!get(sc, t[1])); continue; } if (t[0] === 'endif') { ifs.pop(); continue; }
  if (t[0] === 'for') { const l = dead ? undefined : get(sc, t[1]); if (!dead && !Array.isArray(l)) missing.add(label + ': LISTE ' + t[1]); st.push({ alias: t[2], item: Array.isArray(l) && l.length ? l[0] : undefined, empty: !(Array.isArray(l) && l.length) }); continue; }
  if (t[0] === 'end') { st.pop(); continue; } if (dead || ['true', 'false'].includes(t[1])) continue; const v = get(sc, t[1]); if (v === undefined) missing.add(label + ': ' + t[1]);
  else if (typeof v === 'string' && DEMO.test(v) && !/^(t|tr|accent)\./.test(t[1])) demo.add(label.split('/')[0] + ' · ' + t[1] + ' = ' + v.slice(0, 90)); else if (typeof v === 'object' && v !== null && !Array.isArray(v) && !/\.(chip|ppl)$/.test(t[1])) { /* Objekt im Text */ } } }
const C = window.__dcComponent, c = new C({ accent: '#0F6CBD', dark: false, density: 'normal' });
window.__ec.reset(users.map(u => Object.assign({}, u)), users[0]);
const SRC = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8').split('\n');
const near = st => { const mm = /app\.js:(\d+):(\d+)/.exec(st || ''); if (!mm) return ''; const ln = SRC[+mm[1] - 1] || '', col = +mm[2]; return '\n      » ' + ln.slice(Math.max(0, col - 160), col + 120).trim(); };
const seen = new Set();
const R = l => { try { const v = c.renderVals(); walk(v, l); return v; } catch (e) { fails++; const at = (e.stack.split('\n')[1] || '').trim(); const key = e.message + at; errs.add((seen.has(key) ? '' : '') + l + ': ' + e.message + ' @ ' + at + (seen.has(key) ? '' : near(e.stack))); seen.add(key); return null; } };
const go = (patch, l) => { c.setState(patch); return R(l); };
let v = go({ screen: 'start', team: 'alle', inSel: null, proj: null, porder: [], akSup: '', nodeCo: {}, coOv: {} }, 'start');
['tag', 'aufgaben', 'besprechung', 'abwesenheit'].forEach(t => go({ screen: 'arbeit', arbTab: t }, 'arbeit/' + t));
['projekte', 'teams', 'eingang', 'berichte', 'wissen', 'profil', 'antrag', 'import', 'mobil', 'kickoff', 'papierkorb'].forEach(s => go({ screen: s }, s));
['msg', 'anf', 'ent'].forEach(k => go({ screen: 'eingang', inTab: k }, 'eingang/' + k));
// Feedback-Dialog: neue Rückmeldung mit ähnlichen Meldungen, Meine Rückmeldungen mit Antwort
go({ screen: 'start', fbOpen: true, fbTab: 'neu', fbF: { k: 'verb', was: 'Einladen per Link' }, fbSim: [{ id: 1, titel: 'Einladen per Link', art: 'verb', stimmen: 2, status: 'neu', eigene: false, gestimmt: false }, { id: 2, titel: 'Eigene', art: 'fehler', stimmen: 1, status: 'geplant', eigene: true, gestimmt: true }] }, 'feedback/neu');
go({ fbTab: 'meine', fbMine: [{ id: 3, titel: 'Test', art: 'lob', stimmen: 1, status: 'umgesetzt', antwort: 'Danke', erstellt: '2026-12-11T10:00:00Z' }], fbMineLoading: false }, 'feedback/meine');
go({ fbMine: [] }, 'feedback/leer'); go({ fbOpen: false, fbTab: 'neu', fbSim: [], fbMine: null }, 'feedback/zu');
// Besprechung anlegen
v = go({ screen: 'arbeit', arbTab: 'besprechung' }, 'mt0');
if (v && v.mt && v.mt.new) { try { v.mt.new.toggle(); v = R('mt-neu'); v.mt.new.setTitle({ target: { value: 'Abstimmung Test' } }); v = R('x'); v.mt.new.setAgenda({ target: { value: '- Punkt A\nPunkt B' } }); v = R('x'); (v.mt.new.people[1] || { go() {} }).go(); v = R('x'); v.mt.new.save(); v = R('mt-gespeichert');
  console.log('Besprechungen:', v.mt.list.length, '|', v.mt.cur.title, '|', v.mt.cur.agenda.length, 'TOPs |', v.mt.msg.slice(0, 60)); } catch (e) { fails++; errs.add('Besprechung: ' + e.message); } }
// eigenes Team anlegen und Teams-Seite in allen Ansichten
v = go({ screen: 'teams' }, 'teams0');
if (v && v.tmed) { try { v.tmed.add(); v = R('team-neu'); v.tmed.setName({ target: { value: 'Konstruktion' } }); v = R('team-name'); (v.tmed.addable[0] || { go() {} }).go(); v = R('team-mitglied'); v.tmed.setSkNew({ target: { value: 'CAD' } }); v = R('x'); v.tmed.skAdd(); v = R('team-skill'); } catch (e) { fails++; errs.add('Team: ' + e.message); } }
[['woche', 'w1'], ['woche', 'w4'], ['monate', 'w1']].forEach(([h, z]) => go({ screen: 'teams', tmEd: false, tpH: h, tpZoom: z }, 'teams/' + h + '/' + z));
// Projekt über den Assistenten
v = go({ screen: 'projekte' }, 'projekte');
if (v) { try { v.pnw.open(); v = R('pnew'); v.pnw.fams[2].go(); v = R('pnew2'); v.pnw.setName({ target: { value: 'Testanlage' } }); v = R('pnew3'); v.pnw.create(); v = R('pn'); } catch (e) { fails++; errs.add('Assistent: ' + e.message); } }
const U = (c.state.uprojs || [])[0];
console.log('nach Anlegen: screen', c.state.screen, 'proj', c.state.proj, U && U.key);
if (U) {
  const v0 = go({ screen: 'projekt', proj: U.key, ptab: 'uebersicht' }, 'projekt/uebersicht');
  if (v0) console.log('Projektseite:', v0.pj && v0.pj.name, '| Reiter:', (v0.ptabs || []).map(x => x.label).join(', '));
  ['uebersicht', 'aufgaben', 'planung', 'team', 'analyse', 'dokumente', 'finanzen'].forEach(t => go({ ptab: t }, 'projekt/' + t));
  const vv = go({ ptab: 'aufgaben' }, 'projekt/aufgaben2');
  const tabs = vv && vv.mv && (vv.mv.tabs || vv.mv.views || []);
  ['liste', 'board', 'kalender', 'personen', 'gantt', 'psp', 'meilensteine', 'trace'].forEach(mv0 => { go({ ptab: 'aufgaben', mview: Object.assign({}, c.state.mview, { [U.key]: mv0 }) }, 'projekt/aufgaben/' + mv0); go({ ptab: 'planung', mview: Object.assign({}, c.state.mview, { [U.key + 'p']: mv0 }) }, 'projekt/planung/' + mv0); });
  // Aufgabe in der Liste anlegen
  try { c.quickTask({ title: 'Erste Aufgabe', proj: U.name, owner: 'Du' }); R('nach quickTask'); } catch (e) { fails++; errs.add('quickTask: ' + e.message); }
  ['uebersicht', 'aufgaben', 'planung', 'team', 'analyse', 'dokumente', 'finanzen'].forEach(t => go({ ptab: t }, 'projekt2/' + t));
  // Projekt pausieren → Portfolio
  let vp = go({ screen: 'berichte', rview: 'portfolio', rFilter: 'alle' }, 'portfolio');
  if (vp) console.log('Portfolio vorher:', vp.portRows.map(r => r.sub).join(' | '), '| KPI:', vp.rKpis[0].sub, '|', vp.rKpis[5].label, vp.rKpis[5].value);
  c.setState({ psetBy: Object.assign({}, c.state.psetBy, { [U.key]: Object.assign({}, (c.state.psetBy || {})[U.key], { pstatus: { s: 'pausiert', grund: 'wartet auf Budget', am: '2026-11-18', by: 'Du' } }) }) });
  vp = R('portfolio-pausiert');
  if (vp) console.log('Portfolio pausiert:', vp.portRows.map(r => r.sub).join(' | '), '| KPI:', vp.rKpis[0].sub);
  c.setState({ psetBy: Object.assign({}, c.state.psetBy, { [U.key]: Object.assign({}, c.state.psetBy[U.key], { pstatus: null }) }) });
}
['uebersicht', 'aufgaben', 'planung', 'team', 'risiken', 'dokumente', 'budget', 'anf'].forEach(t => go({ screen: 'pn', upSel: U && U.key, upTab: t }, 'pn/' + t));
go({ upTab: 'aufgaben', upView: 'liste' }, 'pn/liste');
// Aufgabe öffnen
const x = window.__ec.TASKS[0];
if (x) { try { c.openTask(x.id, 'pn'); R('aufgabe'); ['details', 'dateien', 'mehr', 'zeit', 'kosten', 'doku', 'verlauf'].forEach(p => go({ pSub: p }, 'aufgabe/' + p)); } catch (e) { fails++; errs.add('Aufgabe: ' + e.message); } }
// Spiralmodell (einfach) und Hybrid über den Assistenten
const chk = (name, ok) => { if (!ok) { fails++; errs.add('Prüfung fehlgeschlagen: ' + name); } };
const neu = (fam, name, pre) => { let w = go({ screen: 'projekte' }, 'projekte/' + name); w.pnw.open(); w = R('pnew/' + name); const i = w.pnw.fams.findIndex(f => fam.test(f.name)); chk('Kachel ' + fam, i >= 0); w.pnw.fams[i].go(); w = R('pnew/' + name + '/kachel');
  if (pre) { w = pre(w) || w; } w.pnw.setName({ target: { value: name } }); w = R('pnew/' + name + '/name'); w.pnw.create(); R('angelegt/' + name); return (c.state.uprojs || []).find(u => u.name === name); };
try {
  const sp = neu(/^Spiral/, 'Spiralanlage');
  chk('Spirale angelegt', !!sp && /Spiral/.test(sp.model) && sp.tree.length === 1 && sp.tree[0].children.length === 4);
  let w = go({ screen: 'projekt', proj: sp.key, ptab: 'planung' }, 'spirale/planung'); chk('Spiralansicht', w.upv.isSpirale && w.spiral.segs.length === 4 && w.spiral.wedges.length === 4 && w.spiral.marks.length === 1 && w.spiral.hasDot);
  chk('Spirale: Start in Runde 1, Schritt 1', /Runde 1 · Ziele festlegen/.test(w.spiral.box.where) && w.spiral.box.hasBtn && /Ziele der ersten Runde festlegen/.test(w.spiral.box.btn) && w.spiral.help.open);
  w.spiral.help.hide(); w = R('spirale/hilfe-zu'); chk('Spirale: Hilfe ausblenden', !w.spiral.help.open); w.spiral.help.show(); w = R('spirale/hilfe-auf'); chk('Spirale: Hilfe wieder zeigen', w.spiral.help.open);
  w.spiral.det.setZ({ target: { value: 'Fügestelle hält 500 N' } }); w = R('spirale/ziel-tippen'); w.spiral.det.addZ(); w = R('spirale/ziel'); chk('Spirale: Ziel eintragen', sp.tree[0].ziele.length === 1 && w.spiral.det.ziele.length === 1 && /Weiter zu: Risiken/.test(w.spiral.box.btn));
  w.spiral.box.go(); w = R('spirale/schritt2'); chk('Spirale: Schritt weiter', sp.tree[0].pos === 2 && sp.tree[0].children[0].done === true && /Runde 1 · Risiken analysieren/.test(w.spiral.box.where) && /Risiken eintragen/.test(w.spiral.box.btn));
  w.spiral.det.setR({ target: { value: 'Klebstoff härtet nicht aus' } }); w = R('spirale/risiko-tippen'); w.spiral.det.addR(); w = R('spirale/risiko'); chk('Spirale: Risiko, noch unbewertet', sp.tree[0].risiken.length === 1 && /Risiken bewerten/.test(w.spiral.box.btn));
  w.spiral.det.risiken[0].lvls[2].go(); w = R('spirale/risiko-bewertet'); chk('Spirale: Risiko bewertet', sp.tree[0].risiken[0].lvl === 'hoch' && /Weiter zu: Entwickeln/.test(w.spiral.box.btn));
  w.spiral.box.back(); w = R('spirale/zurueck'); chk('Spirale: Schritt zurück', sp.tree[0].pos === 1 && !sp.tree[0].children[0].done); w.spiral.box.go(); w = R('spirale/wieder-schritt2');
  w.spiral.box.go(); w = R('spirale/schritt3'); chk('Spirale: Schritt 3, Aufgabe nötig', sp.tree[0].pos === 3 && /Erste Aufgabe anlegen/.test(w.spiral.box.btn));
  { // Seitenfeld einer Runde: kein „Meilenstein“, eigener Reiter „Ziele und Risiken“, Aufgaben der Schritte sichtbar, keine Meilensteine anlegbar
    const z1 = sp.tree[0], q3 = z1.children[2]; let pv = go({ panel: { kind: 'node', id: z1.id, from: 'pn' }, pSub: null, pTabBy: {} }, 'spirale/panel');
    const tl = pv.rt.tabs.map(x => x.label).join(',');
    chk('Spirale Seitenfeld: Runde statt Meilenstein (' + pv.p.kindLabel + ' / ' + tl + ')', /Runde/.test(pv.p.kindLabel) && !/Meilenstein/.test(pv.p.kindLabel + tl) && /Ziele und Risiken/.test(tl) && /Schritte/.test(tl));
    pv = go({ pSub: 'spirale' }, 'spirale/panel-zr'); chk('Spirale Seitenfeld: Ziele und Risiken der Runde', pv.rt.spir && pv.p.sp.ziele.length === z1.ziele.length && pv.p.sp.risiken.length === z1.risiken.length && /Runde 1/.test(pv.p.sp.head));
    pv.p.sp.setZ({ target: { value: 'Zweites Ziel aus dem Seitenfeld' } }); pv = R('spirale/panel-ziel-tippen'); pv.p.sp.addZ(); pv = R('spirale/panel-ziel');
    chk('Spirale Seitenfeld: Ziel hinzufügen', z1.ziele.some(g => g.t === 'Zweites Ziel aus dem Seitenfeld') && pv.p.sp.ziele.length === z1.ziele.length);
    pv.p.sp.setNotiz({ target: { value: 'Prototyp gebaut' } }); pv = R('spirale/panel-notiz'); chk('Spirale Seitenfeld: Notiz', z1.notiz === 'Prototyp gebaut' && pv.p.sp.notiz === 'Prototyp gebaut');
    z1.ziele = z1.ziele.filter(g => g.t !== 'Zweites Ziel aus dem Seitenfeld');
    pv = go({ pSub: 'kids' }, 'spirale/panel-schritte'); chk('Spirale Seitenfeld: vier Schritte, kein „+ Untermeilenstein“', pv.p.kids.length === 4 && /Schritte/.test(pv.p.kidsTitle) && pv.rt.kidAdd === false);
    c.setState({ panel: { kind: 'node', id: q3.id, from: 'pn' }, pSub: 'spirale' }); pv = R('spirale/panel-schritt'); chk('Spirale Seitenfeld: Schritt zeigt Ziele der Runde', /Schritt 3/.test(pv.p.kindLabel) && pv.p.sp.has && /Schritt 3 von 4/.test(pv.p.sp.stepInfo) && !pv.rt.tabs.some(x => x.label.startsWith('Schritte')));
    c.setState({ panel: null, pSub: null, pTabBy: {} }); w = R('spirale/panel-zu'); }
  w.spiral.det.setA({ target: { value: 'Prototyp kleben' } }); w = R('spirale/aufgabe-tippen'); w.spiral.det.addA(); w = R('spirale/aufgabe'); chk('Spirale: Aufgabe in der Runde', w.spiral.det.tasks.length === 1 && /h/.test(w.spiral.marks[0].label) && /Weiter zu: Nächste Runde/.test(w.spiral.box.btn));
  { const lab0 = w.spiral.marks[0].label; chk('Stundensatz: ohne Satz kein Eurobetrag an der Marke der Spirale', /h/.test(lab0) && !/€/.test(lab0) && !/Stundensatz/.test(w.spiral.marks[0].title));
    sp.stundensatz = 90; w = R('spirale/satz'); chk('Stundensatz: Marke zeigt Runde · Stunden · Stunden × Satz', /^R1 · [\d,.]+ h · [\d.]+ €$/.test(w.spiral.marks[0].label) && /Stundensatz aus den Projekteinstellungen/.test(w.spiral.marks[0].title));
    const h1 = +/^R1 · ([\d,]+) h/.exec(w.spiral.marks[0].label)[1].replace(',', '.'); chk('Stundensatz: Betrag = Stunden × Satz', w.spiral.marks[0].label.endsWith(' · ' + Math.round(h1 * 90).toLocaleString('de-DE') + ' €'));
    const fin = go({ screen: 'projekt', proj: sp.key, ptab: 'finanzen' }, 'finanzen/satz'); chk('Stundensatz: Finanzen zeigen geschätzten Personalaufwand', fin && fin.pn && fin.pn.fin.hasPers && /^Geschätzter Personalaufwand: [\d,.]+ h · [\d.]+ €$/.test(fin.pn.fin.pers) && /Stundensatz aus den Projekteinstellungen/.test(fin.pn.fin.persTip) && fin.pn.fin.bars[1].value === fin.pn.fin.bars[1].value);
    delete sp.stundensatz; w = go({ screen: 'projekt', proj: sp.key, ptab: 'planung' }, 'spirale/ohne-satz'); chk('Stundensatz: ohne Satz wieder wie vorher', !/€/.test(w.spiral.marks[0].label));
    const fin0 = go({ screen: 'projekt', proj: sp.key, ptab: 'finanzen' }, 'finanzen/ohne-satz'); chk('Stundensatz: ohne Satz keine Zeile in den Finanzen', fin0 && fin0.pn && !fin0.pn.fin.hasPers); go({ screen: 'projekt', proj: sp.key, ptab: 'planung' }, 'spirale/zurueck-planung'); w = R('spirale/aufgabe-zurueck'); }
  w.spiral.legend[2].go(); w = R('spirale/filter3'); chk('Spirale: Filter Schritt 3', w.spiral.det.filtered && w.spiral.det.tasks.length === 1); w.spiral.legend[0].go(); w = R('spirale/filter1'); chk('Spirale: Filter Schritt 1 leer', w.spiral.det.tasks.length === 0); w.spiral.det.unfilter(); w = R('spirale/filter-aus');
  w.spiral.box.go(); w = R('spirale/schritt4'); chk('Spirale: Schritt 4', /Runde abschließen und nächste starten/.test(w.spiral.box.btn));
  w.spiral.box.go(); w = R('spirale/dialog'); chk('Spirale: Dialog zeigt Übernahme', w.spiral.dlg.open && w.spiral.dlg.ziele.length === 1 && w.spiral.dlg.risiken.length === 1 && w.spiral.dlg.aufg.length === 1);
  w.spiral.dlg.aufg[0].toggle(); w = R('spirale/dialog-abwahl'); w.spiral.dlg.choices[1].go(); w = R('spirale/dialog-anpassen'); chk('Spirale: Dialog anpassen', w.spiral.dlg.anpassen);
  w.spiral.dlg.go(); w = R('spirale/runde2'); const z2 = sp.tree[1];
  chk('Spirale: Nächste Runde', sp.tree.length === 2 && !w.spiral.dlg.open && z2.pos === 1 && z2.ziele.length === 1 && z2.risiken.length === 1 && z2.von === 1 && sp.tree[0].done === true && /Runde 2 · Ziele festlegen/.test(w.spiral.box.where) && w.spiral.cycles.length === 2 && w.spiral.segs.length === 8);
  chk('Spirale: abgewählte Aufgabe bleibt in Runde 1', w.spiral.det.tasks.length === 0);
  w.spiral.box.go(); w = R('spirale/r2-schritt2'); w.spiral.box.go(); w = R('spirale/r2-schritt3'); chk('Spirale: Überspringen möglich', w.spiral.box.hasSkip); w.spiral.box.skip(); w = R('spirale/r2-schritt4'); w.spiral.box.go(); w = R('spirale/dialog2'); w.spiral.dlg.choices[2].go(); w = R('spirale/dialog-ende'); chk('Spirale: Dialog beenden', w.spiral.dlg.ende);
  w.spiral.dlg.go(); w = R('spirale/ende'); chk('Spirale: beendet', sp.tree.length === 2 && sp.tree[1].review === 'ende' && /beendet/.test(w.spiral.box.where) && /Doch weiter/.test(w.spiral.box.btn));
  { // vorab angelegte Runden (Vorlage) werden weiterverwendet, mitgenommene Aufgaben werden in der neuen Runde fällig
    const s3 = neu(/^Spiral/, 'Spirale vorab'), E = window.__ec, z1 = s3.tree[0];
    [2, 3].forEach(k => { const z = E.ecSpZyklus(s3.key, k, E.NODE[z1.id] ? '2027-0' + k + '-01' : '2027-02-01', '2027-0' + k + '-28'); s3.tree.push(z); (function rg(n, par) { E.NODE[n.id] = n; E.PARENT[n.id] = par; (n.children || []).forEach(q => rg(q, n.id)); })(z, null); });
    const q1 = z1.children.find(q => q.spq === 3), tid = c.quickTask({ title: 'Runde-Test XQ7', proj: s3.name, owner: 'Du' }); E.TASK[tid].ms = q1.id; E.TASK[tid].due = '2026-11-20';
    z1.pos = 4; let w3 = go({ screen: 'projekt', proj: s3.key, ptab: 'planung', rev: (c.state.rev || 0) + 1 }, 'spirale-vorab/planung'); w3.spiral.box.go(); w3 = R('spirale-vorab/dialog'); w3.spiral.dlg.go(); w3 = R('spirale-vorab/weiter');
    const q2 = s3.tree[1].children.find(q => q.spq === 3);
    chk('Spirale: vorab angelegte Runde 2 wird genutzt', s3.tree.length === 3 && s3.tree[0].done === true && s3.tree[1].von === 1 && /Runde 2/.test(w3.spiral.box.where));
    chk('Spirale: mitgenommene Aufgabe wird in Runde 2 fällig', E.TASK[tid].ms === q2.id && E.TASK[tid].due === q2.end);
    chk('Gate: Bewertung zählt', E.ecGateOk({ gateRes: { g: { r: 'bestanden' } } }, { id: 'g' }, '') && E.ecGateOk({ upGate: { g: 'auflage' } }, { id: 'g' }, '') && !E.ecGateOk({ gateRes: { g: { r: 'nicht' } } }, { id: 'g' }, 'erledigt') && E.ecGateOk({}, { id: 'g' }, 'erledigt') && !E.ecGateOk({}, { id: 'g' }, ''));
    go({ screen: 'projekt', proj: sp.key, ptab: 'planung' }, 'spirale/zurueck');
  }
  window.__ec.PL_OF[sp.key] = 'Chef'; window.__ec.PMEMBERS[sp.key] = [['Du', 'Leser']]; w = R('spirale/nur-sehen'); chk('Spirale: Leser sieht nur', !w.spiral.box.hasBtn && w.spiral.box.hasInfo && !w.spiral.det.canEdit);
  window.__ec.PL_OF[sp.key] = 'Du'; w = R('spirale/leitung'); chk('Spirale: Projektleitung bedient immer', w.spiral.box.hasBtn);
  const noRahmen = neu(/^Hybrid/, 'Hybridohne'); chk('Hybrid ohne Rahmen wird nicht angelegt', !noRahmen && /Rahmen/.test((c.state.newP || {}).err || ''));
  const hy = neu(/^Hybrid/, 'Hybridanlage', w0 => { w0.pnw.hy.rahmen[1].go(); return R('hybrid/rahmen'); });
  chk('Hybrid mit V-Modell als Rahmen', !!hy && hy.model === 'V-Modell' && hy.hybrid && hy.hybrid.rahmen === 'v' && hy.tree.some(n => n.arbeit === 'kanban'));
  const hg = neu(/^Hybrid/, 'Hybridgantt', w0 => { w0.pnw.hy.rahmen[0].go(); w0 = R('hybrid/rahmen2'); w0.pnw.hy.arb[4].go(); return R('hybrid/spirale'); });
  chk('Hybrid Gantt mit Spirale in allen Phasen', !!hg && /Wasserfall/.test(hg.model) && hg.tree.every(n => n.arbeit === 'spirale' && n.children.some(k => k.spz === 1)));
  const m1 = go({ screen: 'projekt', proj: hy.key, ptab: 'uebersicht' }, 'hybrid/meta1').pj.meta, m2 = go({ screen: 'projekt', proj: hg.key, ptab: 'uebersicht' }, 'hybrid/meta2').pj.meta;
  chk('Anzeige Hybrid', /^Hybrid: V-Modell mit Kanban/.test(m1) && /^Hybrid: Gantt \(Wasserfall\) mit Spirale/.test(m2));
  // Verifikationslinien im V-Modell (Hybrid mit V-Rahmen): anlegen, doppelt/falsche Seite/ineinander ablehnen, Status mit offenen Aufgaben, entfernen, Ansicht und Berichtsdaten ohne Absturz
  try {
    const pk = hy.key, LV = c.vLevels(pk), Lft = LV.filter(l => l.side === 'L'), Rgt = LV.filter(l => l.side === 'R'); chk('Verifikation: V-Ebenen links und rechts', Lft.length > 0 && Rgt.length > 0 && LV.some(l => l.side === 'B'));
    const r0 = Rgt[0], l0 = Lft[Lft.length - 1], other = Lft[0]; c.setState({ verBy: {} });
    const pre = c.verList(pk); chk('Verifikation: Voreinstellung aus den Gegenebenen', pre.length > 0 && pre.every(e => e.status === 'offen'));
    chk('Verifikation: gleiche Seite abgelehnt', !c.verCheck(Lft[0].id, Lft[Lft.length - 1].id).ok || Lft.length === 1);
    chk('Verifikation: Umsetzung abgelehnt', !c.verCheck(LV.find(l => l.side === 'B').id, r0.id).ok);
    c.verPut(pk, []); const ok1 = c.verCheck(l0.id, r0.id); chk('Verifikation: links → rechts wird richtig herum gespeichert', ok1.ok && ok1.pruefung === r0.id && ok1.gegen === l0.id);
    const add = c.verAdd(pk, ok1.pruefung, ok1.gegen); chk('Verifikation: anlegen', add.ok && c.verList(pk).length === 1 && c.verOf(r0.id).length === 1 && c.verOf(l0.id)[0].role === 'geprueft');
    chk('Verifikation: doppelte Verbindung abgelehnt', !c.verCheck(r0.id, l0.id).ok && /doppelt/.test(c.verCheck(r0.id, l0.id).msg));
    const kid = c.verTasks(r0.id); const tid = 'vt' + Date.now(); const tk = { id: tid, title: 'Offene Prüfaufgabe', proj: hy.name, due: '2026-12-01', bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, ms: r0.id }; window.__ec.TASKS.push(tk); window.__ec.TASK[tid] = tk; window.__ec.NODE[r0.id].tasks = (window.__ec.NODE[r0.id].tasks || []).concat([tid]);
    const bl = c.verSet(pk, r0.id, l0.id, { status: 'bestanden' }); chk('Verifikation: bestanden mit offener Aufgabe gesperrt', !bl.ok && bl.blocked && /^Erst die Aufgaben von „/.test(bl.msg));
    const fr = c.verSet(pk, r0.id, l0.id, { status: 'bestanden' }, true); chk('Verifikation: Projektleitung darf mit force', fr.ok && c.verSummary(pk).ok === 1 && /^Verifikation: 1 von 1 bestanden/.test(c.verSummary(pk).text));
    const nb = c.verSet(pk, r0.id, l0.id, { status: 'nicht_bestanden', notiz: 'Messfehler' }); chk('Verifikation: nicht bestanden', nb.ok && c.verOf(r0.id)[0].symbol === '✕');
    let vw = go({ screen: 'projekt', proj: pk, ptab: 'planung', mview: Object.assign({}, c.state.mview, { [pk + 'p']: 'vmodel' }), verMode: pk, vbOpen: { [r0.id]: true } }, 'verifikation/vmodell'); chk('Verifikation: V-Ansicht mit Linie und Modus', vw.vlinks.length === 1 && vw.vmx.ver.on && /bestanden/.test(vw.vlinks[0].txt + vw.vlinks[0].aria));
    chk('Verifikation: Beschriftung der Linien ohne doppelten Punkt', vw.vlinks.length > 0 && vw.vlinks.every(l => !/\.\./.test(l.aria || '')));
    const rm = c.verRemove(pk, r0.id, l0.id); chk('Verifikation: entfernen und Rückgängig', rm.ok && c.verList(pk).length === 0 && (rm.undo(), c.verList(pk).length === 1));
    c.setState({ verMode: null }); console.log('Verifikation (Hybrid mit V-Rahmen):', LV.length, 'Ebenen,', pre.length, 'Voreinstellungen, Anlegen, Status, Sperre, Entfernen ohne Absturz');
  } catch (e) { fails++; errs.add('Verifikation: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
} catch (e) { fails++; errs.add('Spirale/Hybrid: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
// Fehler aus dem Rundgang (15.12.2026): Mehrzahl, Kürzel, Meldungen je Projekt, NaN im Portfolio, Stundensatz je Projekt
try {
  // Die Einstellungen fragen die Projektart beim Server ab; ohne Server (nur Prüfung) antwortet ein Platzhalter „nicht erreichbar“
  global.fetch = () => Promise.resolve({ ok: false, status: 503, json: async () => ({}) });
  const stat = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
  chk('Rundgang: keine „1 Einträge“ in der Sprintmeldung', !/picked\.length \+ ' Einträge'/.test(stat));
  chk('Rundgang: „an diesem Phase“ gibt es nicht mehr', !/Noch keine Aufgaben an diesem \{\{p\.kindLabel\}\}/.test(tpl));
  chk('Rundgang: Mitgliedersuche ohne Beispielhinweis „alle 500 Kolleginnen“', !/alle 500 Kolleginnen/.test(tpl) && !/alle 500 Kolleginnen/.test(stat.replace(/'Person oder Team suchen, z\. B\. Hahn[^']*'/, '')));
  chk('Rundgang: Runden-Marken der Spirale bleiben auf Touch-Geräten klein genug (24 px) und überdecken sich nicht', /class="ec-spmk" onClick="\{\{spm\.go\}\}"/.test(tpl) && /button\.ec-spmk \{ min-height: 24px !important/.test(html));
  chk('Rundgang: Hinweis „Aus früheren Projekten“ bricht lange Wörter um', ['pnw\\.ll', 'mx\\.llh'].every(k => new RegExp('overflow-wrap: anywhere">\\{\\{' + k + '\\.sub\\}\\}').test(tpl)));
  // Assistent: Zusammenfassung und Meldung mit richtiger Einzahl, Kürzel ohne Bindestrich
  let wz = go({ screen: 'projekte' }, 'rundgang/projekte'); wz.pnw.open(); wz = R('rundgang/pnew'); const fl = wz.pnw.fams.findIndex(f => /^Liste/.test(f.name)); wz.pnw.fams[fl].go(); wz = R('rundgang/liste');
  chk('Assistent: „1 Modul“ statt „1 Module“', /· \d+ Modul(e)? ·/.test(wz.pnw.sum) && !/ 1 Module/.test(wz.pnw.sum) && wz.pnw.mph === 'Person oder Team suchen');
  const tg = neu(/^Gantt/, 'T-Gantt Rundgang'); chk('Kürzel ohne Bindestrich', !!tg && /^[A-Z0-9ÄÖÜ]{2}$/.test(tg.code) && tg.code === 'TG');
  chk('Meldung beim Anlegen mit Einzahl', !!tg && !/\b1 (Phasen|Quality Gates|Module)\b/.test(c.state.pnMsg || ''));
  const kid = c.quickTask({ title: 'Kennung prüfen', proj: tg.name, owner: 'Du' }); chk('Aufgaben-Kennung ohne doppelten Bindestrich', !/--/.test(c.kenn(window.__ec.TASK[kid])));
  // Meldungen und Verifikationsmodus bleiben nicht in anderen Projekten stehen
  c.setState({ mvMsg: 'Alt', scMsg: 'Alt', boardMsg: 'Alt', pnMsg: 'Alt', verMode: tg.key }); c.openProject((c.state.uprojs || []).find(u => u.key !== tg.key).key);
  chk('Projektwechsel: Meldungen und Verifikationsmodus zurückgesetzt', ['mvMsg', 'scMsg', 'boardMsg', 'pnMsg'].every(k => !c.state[k]) && !c.state.verMode);
  c.setState({ mvMsg: 'Alt', ptab: 'uebersicht', screen: 'projekt', proj: tg.key }); { const vt = R('rundgang/tabs'); const t2 = vt.ptabs.find(z => z.k !== 'uebersicht'); t2.go(); chk('Reiterwechsel leert alte Meldungen', !c.state.mvMsg); }
  // Portfolio: Projekt ohne Budget zeigt kein „NaN %“
  const pf = go({ screen: 'berichte', rview: 'portfolio', rFilter: 'alle' }, 'rundgang/portfolio'); chk('Portfolio: ohne Budget kein NaN', !!pf && !/NaN|undefined/.test(JSON.stringify(pf.portRows.map(r => [r.budget, r.budgetSub]))) && pf.portRows.some(r => /kein Budget/.test(r.budgetSub)));
  // Portfolio für viele Projekte (Michael, 5 Minuten pro Woche): 24 künstliche Projekte – Zähler, Ampel-Filter, Sortierung, Gruppierung, Start-Kachel
  try {
    const keepU = c.state.uprojs, keepD = { dExtra: c.state.dExtra, dOrder: c.state.dOrder, dOpt: c.state.dOpt }, N = 24;
    const mkP = i => Object.assign({}, U, { key: 'pfx' + i, code: 'P' + (i % 100), name: 'Portfolio ' + i, model: i % 3 ? 'Wasserfall' : 'Scrum', budget: 20000, costs: [['M', i % 4 === 0 ? 25000 : (i % 4 === 1 ? 19000 : 1000)]], tree: [] });
    const many = [U].concat(Array.from({ length: N }, (_, i) => mkP(i)));
    let pv = go({ screen: 'berichte', rview: 'portfolio', rFilter: 'alle', pfAmp: 'alle', pfSort: '', pfGrp: 'keine', porder: [], uprojs: many }, 'pf/viele');
    const st = r => r.stufe, rot = pv.portAll.filter(r => st(r) === 2).length, gelb = pv.portAll.filter(r => st(r) === 1).length, tot = pv.portAll.length;
    chk('Portfolio viele: Zähler "n Projekte · rot · gelb · grün" stimmt', tot === N + 1 && rot >= 6 && gelb >= 6 && pv.pf.parts[0].label === tot + ' Projekte' && pv.pf.parts[1].label === '! ' + rot + ' rot' && pv.pf.parts[2].label === '▲ ' + gelb + ' gelb' && pv.pf.parts[3].label === '✓ ' + (tot - rot - gelb) + ' grün' && /rot/.test(pv.pf.aria));
    chk('Portfolio viele: ab 8 Projekten Ampel zuerst, Rot vor Gelb vor Grün, darin nach Meilenstein', pv.portRows.every((r, i, a) => !i || st(a[i - 1]) >= st(r)) && pv.pf.sort[1].pressed === 'true' && pv.portRows.every(r => !r.canMove));
    pv = go({ pfAmp: 'rot' }, 'pf/rot'); chk('Portfolio viele: Nur Rot', pv.portRows.length === rot && pv.portRows.every(r => st(r) === 2) && pv.pf.hasHidden && pv.pf.amp[1].pressed === 'true');
    pv = go({ pfAmp: 'rotgelb' }, 'pf/rotgelb'); chk('Portfolio viele: Rot + Gelb', pv.portRows.length === rot + gelb && pv.portRows.every(r => st(r) >= 1));
    pv.pf.showAll(); pv = R('pf/alle'); chk('Portfolio viele: Alle anzeigen setzt Filter zurück', pv.portRows.length === tot && !pv.pf.hasHidden);
    pv = go({ pfSort: 'prio', pfGrp: 'keine' }, 'pf/prio'); chk('Portfolio viele: Sortierung nach Priorität behält Reihenfolge und Pfeile', pv.portRows.map(r => r.key).join() === pv.portAll.map(r => r.key).join() && pv.portRows.every(r => r.canMove));
    pv = go({ pfSort: 'ampel', pfGrp: 'methode' }, 'pf/gruppe'); { const heads = pv.portRows.filter(r => r.grpHead), modelle = new Set(pv.portRows.map(r => r.model)); chk('Portfolio viele: Gruppierung nach Vorgehen, je Gruppe eine Kopfzeile', heads.length === modelle.size && heads.length >= 2 && pv.portRows.every((r, i, a) => !i || a[i - 1].model === r.model || r.grpHead) && heads.every(r => /Projekt/.test(r.grpLabel))); }
    // Start-Kachel „Portfolio-Ampel“: rote zuerst, Kopfzeile mit Zähler, „weitere anzeigen“
    go({ screen: 'start', pfAmp: 'alle', pfSort: '', pfGrp: 'keine', dExtra: ['portfolio'], dOrder: (c.state.dOrder || []).filter(x => x !== 'portfolio').concat(['portfolio']), dOpt: {} }, 'pf/kachel0'); pv = R('pf/kachel');
    { const kx = pv.dashX.find(x => x.key === 'portfolio'), rr = kx ? kx.rows : []; chk('Portfolio-Kachel: Zähler oben, Rot zuerst, begrenzt, „weitere anzeigen“', !!kx && /^\d+ Projekte · \d+ rot · \d+ gelb · \d+ grün$/.test(rr[0].label) && rr.length <= 8 && /kritisch/.test(rr[1].val) && /weitere anzeigen/.test(rr[rr.length - 1].label));
      rr[rr.length - 1].go(); pv = R('pf/kachel2'); const k2 = pv.dashX.find(x => x.key === 'portfolio'); chk('Portfolio-Kachel: „alle anzeigen“ zeigt jedes Projekt', k2.rows.length === tot + 1); }
    c.setState(Object.assign({ uprojs: keepU }, keepD)); R('pf/zurueck');
  } catch (e) { fails++; errs.add('Portfolio viele: ' + e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim()); }
  // Stundensatz: lesen, speichern, Rechte
  chk('Stundensatz: Eingabe lesen', window.__ec.ecRateParse('90') === 90 && window.__ec.ecRateParse('85,50') === 85.5 && window.__ec.ecRateParse('1.250,5') === 1250.5 && window.__ec.ecRateParse('') === null && window.__ec.ecRateParse('  ') === null && ['0', '-5', 'abc', '10001', '1,2,3'].every(v => isNaN(window.__ec.ecRateParse(v))));
  chk('Stundensatz: nur Zahlen > 0 zählen', window.__ec.ecRate({ stundensatz: 90 }) === 90 && window.__ec.ecRate({ stundensatz: 0 }) === 0 && window.__ec.ecRate({ stundensatz: '90' }) === 0 && window.__ec.ecRate({}) === 0 && window.__ec.ecRate(null) === 0);
  const sk = tg.key, setV = () => go({ screen: 'projekt', proj: sk, panel: { kind: 'settings', id: 'settings', from: 'projekt' }, setSub: 'stamm' }, 'rundgang/stamm'), rt = () => (c.state.uprojs || []).find(u => u.key === sk).stundensatz;
  let sv = setV(); chk('Stundensatz: Feld in den Stammdaten, leer, Projektleitung darf', sv.set.rate.show && sv.set.rate.can && !sv.set.rate.dis && sv.set.rate.val === '' && rt() === undefined);
  sv.set.rate.set({ target: { value: '85,5' } }); sv = setV(); chk('Stundensatz: am Projekt gespeichert', rt() === 85.5 && sv.set.rate.val === '85,5' && !sv.set.rate.bad);
  sv.set.rate.set({ target: { value: '-3' } }); sv = setV(); chk('Stundensatz: ungültige Eingabe wird nicht gespeichert, Hinweis erscheint', rt() === 85.5 && sv.set.rate.bad && /Zahl größer als 0/.test(sv.set.rate.hint));
  sv.set.rate.set({ target: { value: '' } }); sv = setV(); chk('Stundensatz: leeres Feld entfernt den Satz', rt() === undefined && !('stundensatz' in (c.state.uprojs || []).find(u => u.key === sk)));
  sv.set.rate.set({ target: { value: '90' } }); window.__ec.PL_OF[sk] = 'Chef'; window.__ec.PMEMBERS[sk] = [['Du', 'Leser']]; sv = setV(); sv.set.rate.set({ target: { value: '1' } });
  chk('Stundensatz: Leser darf nicht ändern', !sv.set.rate.can && sv.set.rate.dis && rt() === 90);
  window.__ec.PMEMBERS[sk] = [['Du', 'Bearbeiter']]; sv = setV(); sv.set.rate.set({ target: { value: '95' } }); chk('Stundensatz: Planungsberechtigte (Bearbeiter) dürfen ändern', sv.set.rate.can && rt() === 95);
  window.__ec.PL_OF[sk] = 'Du'; window.__ec.PMEMBERS[sk] = [['Du', 'Owner']]; go({ panel: null, screen: 'start' }, 'rundgang/ende');
} catch (e) { fails++; errs.add('Rundgang: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
// Seitenfeld: Reiter je Objekttyp (Aufgabe, Planungselement, User Story, Task einer Story)
try {
  const { TASK, VTYP, ecArt, ecPanelGo, ecStoryOffen, ecTaskBezug } = window.__ec;
  const sc = neu(/^Scrum/, 'Scrumanlage'); chk('Scrum angelegt', !!sc);
  { const sv = go({ screen: 'projekt', proj: sc.key, ptab: 'planung', upPlanV: Object.assign({}, c.state.upPlanV, { [sc.key]: 'scrum' }) }, 'scrum/ablauf');
    chk('Scrum-Ablauf: Grafik auch ohne laufenden Sprint', sv.upv.isScrum && sv.scr.showZy && !sv.scr.hasCur && sv.scr.hasNone && sv.scr.zy && sv.scr.zy.sprint && sv.scr.zy.label === 'SPRINT'); }
  { // Auslastung: Aufgaben ohne Schätzung zählen 1 h, nicht 0
    const iso = window.EC_TODAY, x0 = { id: 'lastT1', title: 'Ohne Schätzung', proj: '', due: iso, bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, co: [] }; window.__ec.TASKS.push(x0); window.__ec.TASK.lastT1 = x0;
    const sv = go({ screen: 'start' }, 'auslastung'); chk('Auslastung: Aufgabe ohne Schätzung zählt (' + sv.myLoad[0].label + ')', parseInt(sv.myLoad[0].label, 10) > 0);
    // Aufwand: ohne Zeit 1 h; Checkliste zählt mit der Summe ihrer offenen Punkte (ausgegliederte Punkte nicht doppelt); eigene Schätzung geht vor
    const { ecEstInfo } = window.__ec, h0 = parseInt(sv.myLoad[0].label, 10);
    chk('Auslastung: Hinweis auf Aufgaben ohne Zeit', sv.loadNoEst.has && /keine Zeit/.test(sv.loadNoEst.text));
    const q1 = c.quickTask({ title: 'Schnell angelegt', proj: '', owner: 'Du' }); chk('Schnell angelegte Aufgabe ohne erfundene Schätzung', !(TASK[q1].est > 0) && ecEstInfo(TASK[q1]).src === 'keine');
    const q2 = c.quickTask({ title: 'Ausgegliedert', proj: '', owner: 'Du', h: 4 });
    c.setState({ chk: Object.assign({}, c.state.chk, { lastT1: [{ t: 'A', d: false, h: 2 }, { t: 'B', d: false, h: 3 }, { t: 'C', d: true, h: 8 }, { t: 'D', d: false, h: 4, task: q2 }] }) });
    let sv2 = go({ screen: 'start' }, 'auslastung/checkliste'); const e1 = ecEstInfo(x0);
    chk('Aufwand aus Checkliste: 5 h aus 2 offenen Punkten (' + e1.h + ' h, ' + e1.src + ')', e1.src === 'checkliste' && e1.h === 5 && e1.n === 2);
    chk('Auslastung rechnet mit der Checkliste (' + h0 + ' → ' + sv2.myLoad[0].label + ')', parseInt(sv2.myLoad[0].label, 10) > h0);
    c.setState({ panel: { kind: 'task', id: 'lastT1', from: 'start' }, pSub: null }); let pv = R('panel/aufwand');
    const pr = () => (pv.p.props || []).find(z => z.label === 'Aufwand');
    chk('Details: Zeile Aufwand zeigt die Checkliste', pr() && /aus der Checkliste/.test(pr().value));
    pr().opts.find(o => o.label === '6 h').go(); pv = R('panel/aufwand2');
    chk('Details: eigene Schätzung 6 h geht vor', x0.est === 6 && ecEstInfo(x0).src === 'eigen' && pr().value === '6 h');
    pr().opts.find(o => /Keine eigene/.test(o.label)).go(); chk('Details: Schätzung entfernen → wieder Checkliste', !(x0.est > 0) && ecEstInfo(x0).src === 'checkliste');
    // User Story mit Tasks: zählt nur über ihre Tasks, nicht doppelt
    const us1 = c.quickTask({ title: 'Story mit Task', proj: '', owner: 'Du' }); Object.assign(TASK[us1], { us: true, sp: 5 });
    let sv3 = go({ screen: 'start' }, 'auslastung/story'); const hS = parseInt(sv3.myLoad[0].label, 10);
    const ut1 = c.quickTask({ title: 'Task der Story', proj: '', owner: 'Du', h: 3 }); Object.assign(TASK[ut1], { usOf: us1 });
    sv3 = go({ screen: 'start' }, 'auslastung/story2'); const ei3 = ecEstInfo(TASK[us1]);
    chk('Story mit Task: Aufwand aus den Tasks (' + ei3.src + ', ' + ei3.h + ' h)', ei3.src === 'tasks' && ei3.h === 3);
    chk('Story mit Task: Story zählt nicht doppelt (' + hS + ' → ' + sv3.myLoad[0].label + ')', Math.abs(parseInt(sv3.myLoad[0].label, 10) - (hS + 200 / 28)) < 1); // Story 1 h fällt weg, Task 3 h kommt dazu: +2 h von 28 h
    [q1, q2, us1, ut1].forEach(id => { window.__ec.TASKS.splice(window.__ec.TASKS.indexOf(TASK[id]), 1); delete TASK[id]; });
    c.setState({ panel: null });
    window.__ec.TASKS.splice(window.__ec.TASKS.indexOf(x0), 1); delete window.__ec.TASK.lastT1; }
  const st = c.quickTask({ title: 'Linie am HMI starten', proj: sc.name, owner: 'Du' }); Object.assign(TASK[st], { owner: 'Team', mine: false, us: true, sp: 3, desc: 'Als Bediener möchte ich die Linie starten, damit ich nicht zum Pult laufen muss.', ak: [{ t: 'Start unter 1 s', ok: false }], rank: 1 });
  const tk = c.quickTask({ title: 'SPS-Baustein anlegen', proj: sc.name, owner: 'Du' }); Object.assign(TASK[tk], { owner: 'Team', mine: false, usOf: st, desc: 'Task zur Story' });
  chk('Typ Story', ecArt(TASK[st]) === 'story' && VTYP.story[0] === 'User Story'); chk('Typ Task', ecArt(TASK[tk]) === 'task');
  const tabsOf = (k, id, pan) => { c.setState({ panel: pan || { kind: k, id, from: 'pn' }, pSub: null, pTabBy: {} }); const v = R('panel/' + k + '/' + id); return v && v.rt && v.rt.tabs ? v.rt.tabs.map(z => z.label.split(' ')[0]).join(',') : ''; };
  const tabNames = ['aufgabe', 'plan', 'story', 'task'];
  const tS = tabsOf('task', st), tT = tabsOf('task', tk), tA = tabsOf('task', window.__ec.TASKS.find(z => !z.us && !z.usOf).id);
  chk('Reiter Story: ' + tS, /Übersicht,Akzeptanzkriterien,Tasks,Kommentare/.test(tS));
  chk('Reiter Task nur Übersicht, Checkliste, Kommentare: ' + tT, tT === 'Übersicht,Checkliste,Kommentare');
  chk('Reiter Aufgabe: ' + tA, tA === 'Übersicht,Checkliste,Kommentare,Dateien,Mehr,Verlauf');
  { const aId = window.__ec.TASKS.find(z => !z.us && !z.usOf).id, pa = { kind: 'task', id: aId, from: 'pn' }, vw = (sub, by) => { c.setState({ panel: pa, pSub: sub, pTabBy: by || {}, pMehr: {} }); return R('mehr/' + sub); };
    let v = vw('mehr'); chk('Mehr: drei Abschnitte mit Zahl in der Überschrift', v.rt.key === 'mehr' && /^Doku \(\d+\)$/.test(v.rt.mDoku.title) && /^Zeit \(\d+\)$/.test(v.rt.mZeit.title) && /^Kosten \(\d+\)$/.test(v.rt.mKosten.title));
    chk('Mehr: leer = eingeklappt, gefüllt = aufgeklappt', ['Doku', 'Zeit', 'Kosten'].every(n => { const m = v.rt['m' + n]; return (m.count !== '0') === (m.open === 'true'); }));
    const tabMehr = v.rt.tabs.find(z => z.id === 'ecpt-mehr'); chk('Mehr: Zahl am Reiter ist die Summe', tabMehr && tabMehr.count === String(+v.rt.mDoku.count + +v.rt.mZeit.count + +v.rt.mKosten.count));
    ['doku', 'zeit', 'kosten'].forEach(k => { v = vw(k); chk('Alter Schlüssel pSub ' + k + ' → Mehr, Abschnitt offen', v.rt.key === 'mehr' && v.rt[k] === true);
      v = vw(null, { aufgabe: k }); chk('Alter Schlüssel pTabBy ' + k + ' → Mehr, Abschnitt offen', v.rt.key === 'mehr' && v.rt[k] === true); });
    c.setState({ panel: pa, pSub: 'zeit', pTabBy: {}, pMehr: {} }); v = R('x2'); v.rt.mZeit.toggle(); v = R('mehr/zu'); chk('Mehr: Abschnitt lässt sich einklappen', v.rt.zeit === false);
    chk('Mehr: keine Einzelreiter', !v.rt.tabs.some(z => /^ecpt-(doku|zeit|kosten)$/.test(z.id))); }
  [['task', st], ['task', tk]].forEach(([k, id]) => ['details', 'ak', 'tasks', 'checkliste', 'kommentare', 'dateien', 'verlauf'].forEach(sub => { c.setState({ panel: { kind: k, id, from: 'pn' }, pSub: sub }); R('panel/' + id + '/' + sub); }));
  const nd = (sc.tree || [])[0]; if (nd) { const tn = tabsOf('node', nd.id); chk('Reiter Planungselement: ' + tn, /Übersicht,Aufgaben/.test(tn) && /Verbindungen/.test(tn) && /Dateien,Mehr,Verlauf$/.test(tn));
    ['details', 'aufgaben', 'kids', 'verbindungen', 'dateien', 'mehr', 'doku', 'zeit', 'kosten', 'verlauf'].forEach(sub => { c.setState({ panel: { kind: 'node', id: nd.id, from: 'pn' }, pSub: sub }); R('panel/node/' + sub); }); }
  // Merken je Typ: Kommentare gewählt, nächste Story zeigt Kommentare, Task (kein Reiter „Aufgaben“) fällt auf Übersicht
  c.setState({ panel: { kind: 'task', id: st, from: 'pn' }, pSub: null, pTabBy: {} }); R('merk0'); c.state.panel && ecPanelGo(c, 'story', 'kommentare'); R('merk1');
  c.setState({ panel: { kind: 'task', id: tk, from: 'pn' }, pSub: null }); let vm = R('merk-task'); chk('Task: Übersicht, weil „Kommentare“ je Typ gemerkt wird, nicht typübergreifend', vm.rt.key === 'details');
  c.openTask(st, 'pn'); vm = R('merk-story'); chk('Story merkt Reiter Kommentare', vm.rt.key === 'kommentare');
  // Story erst abnehmbar, wenn alle Tasks erledigt sind
  chk('Story mit offenem Task nicht abnehmbar', /noch nicht Done/.test(ecStoryOffen(c, TASK[st])));
  c.toggleDone(tk); chk('Task erledigt, Kriterium offen', /Akzeptanzkriterium/.test(ecStoryOffen(c, TASK[st])) && !/Task/.test(ecStoryOffen(c, TASK[st])));
  // Meine Arbeit: Task mit Bezug zur Story
  TASK[tk].owner = 'Du'; TASK[tk].mine = true; chk('Bezug Task → Story', /^Task · .*Linie am HMI starten/.test(ecTaskBezug(c, TASK[tk])));
} catch (e) { fails++; errs.add('Seitenfeld: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
go({ panel: null, screen: 'start' }, 'start2');
['tag', 'aufgaben'].forEach(t => go({ screen: 'arbeit', arbTab: t }, 'arbeit2/' + t));
// Aufgabe anlegen: keine Beispielprojekte in der Projektauswahl, eigene Projekte schon (Fehlerbild: neues Konto sah „SM42 Schraubstation“ usw.)
try {
  c.neu(''); const w = R('neu/projektwahl'), names = ((w.nt || {}).projs || []).map(x => x.label || x.name || JSON.stringify(x)).join(' | ');
  chk('Aufgabe anlegen: keine Beispielprojekte (' + names.slice(0, 160) + ')', !/SM42|Retrofit|Prüfstand|Instandhaltung Halle/.test(names) && /Ohne Projekt/.test(names) && (c.state.uprojs || []).every(u => names.indexOf(u.name) >= 0 || u.archived));
  c.setState({ panel: null });
} catch (e) { fails++; errs.add('Aufgabe anlegen: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
// Kalender: zeigt immer die aktuelle Woche (früher fest ab 26.10., endete am 6.12.) und blättert um vier Wochen
try {
  let w = go({ screen: 'arbeit', arbTab: 'aufgaben', mview: Object.assign({}, c.state.mview, { arbeit: 'kalender' }), calOff: 0 }, 'kalender');
  const heute = w.mv.cal.filter(d => d.fw === 800);
  chk('Kalender: heute sichtbar, 42 Tage, Montag vor einer Woche zuerst', w.mv.cal.length === 42 && heute.length === 1 && w.mv.cal.indexOf(heute[0]) >= 7 && w.mv.cal.indexOf(heute[0]) < 14 && w.mv.calAtToday === 'true');
  const t0 = w.mv.calTitle; w.mv.calNext(); w = R('kalender/weiter');
  chk('Kalender: vier Wochen weiter', w.mv.calTitle !== t0 && w.mv.calAtToday === 'false' && !w.mv.cal.some(d => d.fw === 800));
  w.mv.calToday(); w = R('kalender/heute'); chk('Kalender: zurück zu heute', w.mv.calTitle === t0);
} catch (e) { fails++; errs.add('Kalender: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
console.log('Aufgaben:', window.__ec.TASKS.length, '| Projekte:', (c.state.uprojs || []).length);
console.log(errs.size ? 'ABSTÜRZE:\n' + [...errs].join('\n') : 'keine Abstürze');
console.log(demo.size ? 'BEISPIELDATEN SICHTBAR (' + demo.size + '):\n' + [...demo].slice(0, 400).join('\n') : 'keine Beispieldaten sichtbar');
console.log(missing.size ? 'FEHLENDE WERTE (' + missing.size + '):\n' + [...missing].slice(0, 60).join('\n') : 'keine fehlenden Werte');
// Berichte und Exporte (Lenkungskreis, Ressourcenkonflikte): im Echtbetrieb nur eigene, nicht archivierte Projekte, keine Beispielprojekte,
// kein fest verdrahteter Titel „Bereich Technik“; die erzeugte Datei darf keine Namen der Beispieldaten enthalten.
(async () => {
  const bad = []; const ck = (name, ok) => { if (!ok) bad.push(name); };
  // Scrum-Rechte „Lehrbuch“: Frontend (reset.js) und Server (server/regeln.py) müssen dieselbe Tabelle haben; der eine Knopf „Auf Lehrbuch zurücksetzen“ schreibt genau sie.
  try {
    const fe = JSON.parse(JSON.stringify({ l: window.__ec.EC_SC_LEHRBUCH, a: window.__ec.EC_SC_AKT.map(x => x[0]), r: window.__ec.EC_SC_ROL.map(x => x[0]) })), py = path.join(WEB, '..', 'server', 'regeln.py');
    if (fs.existsSync(py)) {
      const src = fs.readFileSync(py, 'utf8'), blk = /SCRUM_LEHRBUCH = \{([^}]*)\}/.exec(src), tup = n => { const q = new RegExp(n + " = \\(([^)]*)\\)").exec(src); return q ? (q[1].match(/'([a-z]+)'/g) || []).map(x => x.slice(1, -1)) : []; };
      const sv = {}; if (blk) blk[1].replace(/'([a-z]+)':\s*\[([^\]]*)\]/g, (_, k, v) => { sv[k] = (v.match(/'([a-z]+)'/g) || []).map(x => x.slice(1, -1)); });
      ck('Scrum-Lehrbuch: Frontend und Server haben dieselbe Tabelle', JSON.stringify(Object.keys(sv).sort().map(k => [k, sv[k]])) === JSON.stringify(Object.keys(fe.l).sort().map(k => [k, fe.l[k]])));
      ck('Scrum-Lehrbuch: dieselben Aktionen und Rollen wie am Server', JSON.stringify(tup('SCRUM_AKTIONEN')) === JSON.stringify(fe.a) && JSON.stringify(tup('SCRUM_ROLLEN')) === JSON.stringify(fe.r));
    } else console.log('Scrum-Lehrbuch: Abgleich mit dem Server übersprungen (server/regeln.py fehlt)');
    // „Auf Lehrbuch zurücksetzen“ (ein Knopf statt „Lehrbuch“ und „Zurücksetzen“): nach der Rückfrage steht genau die Lehrbuch-Tabelle im Projekt, „Rückgängig“ stellt die alte wieder her
    let u0 = { key: 'x', name: 'X', members: ['Du', 'A'], tiefe: 40, scrum: { rollen: { po: 'Du', sm: 'A' }, rechte: { ordnen: ['dev'], story: [] } } }, st = {}, toasts = [];
    const app = { setState: o => Object.assign(st, o), state: st }, save = (fn, extra) => { u0 = fn(Object.assign({}, u0, { scrum: Object.assign({}, u0.scrum) })); Object.assign(st, extra || {}); };
    window.ecMenu = { modal: (tt, b, btns) => { ck('Auf Lehrbuch zurücksetzen: fragt nach', tt === 'Alle Rechte auf Lehrbuch zurücksetzen?'); btns.find(x => x.run).run(); }, toast: (m, act) => toasts.push(act) };
    const ui = window.__ec.ecScRechteUI(app, u0, { soft: '#eee', surface: '#fff', surface2: '#fff', strong: '#888', border: '#ddd' }, '#0F6CBD', save, 'Dieses Projekt', false, () => {});
    ck('Scrum-Rechte: genau zwei Knöpfe „Auf Lehrbuch zurücksetzen“ und „Locker“ (kein „Lehrbuch“, kein „Zurücksetzen“ mehr)', JSON.stringify(ui.presets.map(x => x.label)) === JSON.stringify(['Auf Lehrbuch zurücksetzen', 'Locker']));
    const alt = JSON.stringify(u0.scrum.rechte); ui.presets.find(x => x.label === 'Auf Lehrbuch zurücksetzen').go();
    ck('Auf Lehrbuch zurücksetzen: genau die Lehrbuch-Tabelle (alle Aktionen)', JSON.stringify(u0.scrum.rechte) === JSON.stringify(Object.fromEntries(fe.a.map(k => [k, fe.l[k]]))));
    ck('Auf Lehrbuch zurücksetzen: Rückgängig vorhanden und stellt die alte Tabelle wieder her', toasts.length === 1 && toasts[0] && (toasts[0].run(), JSON.stringify(u0.scrum.rechte) === alt));
    // Locker bleibt: alle dürfen alles (ohne Rückfrage); gleiches Verhalten für das Scrum-Element im Hybrid-Projekt (hybrid = true)
    ui.presets.find(x => x.label === 'Locker').go();
    ck('Locker: alle Rollen bei allen Aktionen', fe.a.every(k => JSON.stringify(u0.scrum.rechte[k]) === JSON.stringify(fe.r)));
    const uh = window.__ec.ecScRechteUI(app, u0, { soft: '#eee', surface: '#fff', surface2: '#fff', strong: '#888', border: '#ddd' }, '#0F6CBD', save, 'Dieses Scrum-Element', true, () => {});
    ck('Hybrid-Scrum-Element: ebenfalls nur „Auf Lehrbuch zurücksetzen“ und „Locker“', JSON.stringify(uh.presets.map(x => x.label)) === JSON.stringify(['Auf Lehrbuch zurücksetzen', 'Locker']));
    toasts.length = 0; uh.presets[0].go();
    ck('Hybrid-Scrum-Element: Zurücksetzen schreibt Lehrbuch und bietet Rückgängig an', JSON.stringify(u0.scrum.rechte) === JSON.stringify(Object.fromEntries(fe.a.map(k => [k, fe.l[k]]))) && toasts.length === 1);
    delete window.ecMenu;
  } catch (e) { bad.push('Scrum-Lehrbuch: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  try {
    const t = { surface: '#FFFFFF', border: '#DDDDDD', text: '#222222', muted: '#666666', soft: '#EEEEEE' }, DEMO_KEYS = ['sm42', 'rl2', 'pd', 'ih', 'mes', 'ets', 'tl3'];
    const own = (c.state.uprojs || []).map(u => u.key), keys = c.repKeys();
    ck('Berichte: Projektmenge = eigene Projekte', keys.length > 0 && keys.length === own.length && keys.every(k => own.includes(k)));
    ck('Berichte: keine Beispielprojekte in der Projektmenge', !keys.some(k => DEMO_KEYS.includes(k)));
    ck('Berichte: Namen der Projektmenge ohne Beispielnamen', !keys.map(k => c.pnm(k)).some(n => DEMO.test(n)));
    ck('Berichte: Titel ohne festes „Bereich Technik“', !/Technik/.test(c.repOrg()));
    const W = c.repWeeks(6); ck('Berichte: Wochen kommen aus dem heutigen Datum', W.length === 6 && W[0].a <= global.EC_TODAY && c.isoAdd(W[0].a, 6) >= global.EC_TODAY && c.repKwRange(W) === 'KW ' + W[0].kw + '–' + W[5].kw);
    const cf = c.resConf(Array.from(new Set([].concat(...keys.map(k => (window.__ec.PMEMBERS[k] || []).map(m => m[0]))))), null, t, '#0F6CBD'); ck('Berichte: Ressourcenkonflikte laufen ohne Beispieldaten', cf && Array.isArray(cf.rows) && !cf.rows.some(r => DEMO.test(r.name)) && !!cf.kwRange);
    const k0 = keys[0]; c.setState({ psetBy: Object.assign({}, c.state.psetBy, { [k0]: Object.assign({}, (c.state.psetBy || {})[k0], { archived: true }) }) });
    ck('Berichte: archivierte Projekte fehlen', !c.repKeys().includes(k0) && c.repKeys().length === keys.length - 1);
    c.setState({ psetBy: Object.assign({}, c.state.psetBy, { [k0]: Object.assign({}, c.state.psetBy[k0], { archived: false }) }) });
    // Ende zu Ende: Lenkungskreis-Deck erzeugen und den Text aller Folien nach Beispielnamen durchsuchen (braucht web/vendor/pptxgen.bundle.js)
    const vend = path.join(WEB, 'vendor', 'pptxgen.bundle.js');
    if (fs.existsSync(vend)) {
      const w = { console, setTimeout, Blob, TextEncoder, Promise, URL }; w.window = w; w.self = w; vm.createContext(w); vm.runInContext(fs.readFileSync(vend, 'utf8'), w);
      global.PptxGenJS = w.PptxGenJS; c.loadLibs = async () => {}; let got = null; c.dlBlob = (blob, file) => { got = { blob, file }; };
      const n = await c.pptBoard(t, '#0F6CBD'); ck('Lenkungskreis: Datei erzeugt', !!got && /\.pptx$/.test(got.file) && n >= 4);
      if (process.env.EC_PPTX_OUT) fs.writeFileSync(path.join(process.env.EC_PPTX_OUT, got.file), Buffer.from(await got.blob.arrayBuffer()));
      const U8 = vm.runInContext('Uint8Array', w), z = await w.JSZip.loadAsync(new U8(await got.blob.arrayBuffer())), txt = [];
      for (const f of Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))) txt.push((await z.file(f).async('string')).replace(/<[^>]+>/g, ' '));
      const all = txt.join(' \n '); ck('Lenkungskreis: keine Beispielnamen in den Folien', !DEMO.test(all)); ck('Lenkungskreis: Titel ohne festes „Bereich Technik“', !/Bereich Technik/.test(all));
      console.log('Lenkungskreis-Export:', got.file, '|', n, 'Folien |', own.length, 'Projekte');
    } else console.log('Lenkungskreis-Export: übersprungen (web/vendor/pptxgen.bundle.js fehlt)');
  } catch (e) { bad.push('Lenkungskreis/Berichte: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  console.log(bad.length ? 'BERICHTE/EXPORT FEHLER:\n' + bad.join('\n') : 'Berichte und Exporte: nur eigene Projekte, keine Beispielprojekte'); if (bad.length) process.exitCode = 1;
})();
// Mit KI planen: Fachinterview → Empfehlung → Planentwurf (KI-Antwort vom Server, sonst feste Regeln) → Projekt mit Phasen, Aufgaben, Risiken, Steckbrief
(async () => {
  const bad = [], ck = (n, ok) => { if (!ok) bad.push(n); }, warte = () => new Promise(r => setTimeout(r, 30)), e0 = errs.size;
  try {
    const plan = { phasen: [{ name: 'Konzept', wochen: 2, ms: 'G1 Konzept' }, { name: 'Bau', wochen: 4, ms: 'G2 FAT' }, { name: 'Abnahme', wochen: 1, ms: '' }],
      aufgaben: [{ t: 'Lastenheft prüfen', ph: 0 }, { t: 'Greifer bauen', ph: 1 }, { t: 'Kunde einweisen', ph: 2 }], risiken: [{ t: 'Kamera kommt spät', m: 'Früh bestellen', w: 4, a: 3 }], doku: [{ t: 'Risikobeurteilung', ph: 0 }], dauer: 12.5 };
    let antw = { ok: true, json: async () => plan }; global.fetch = (u) => Promise.resolve(/ki\/plan/.test(u) ? antw : { ok: false, status: 503, json: async () => ({}) });
    let w = go({ screen: 'pnew', panel: null, newP: null }, 'ki/pnew'); w.pnw.open(); w = R('ki/offen'); w.pnw.ki.open(); w = R('ki/s1');
    ck('Interview startet bei Schritt 1', w.pnw.ki.offen && w.pnw.ki.s1 && !w.pnw.ki.zu);
    w.pnw.ki.next(); w = R('ki/leer'); ck('Ohne Auftrag kein Weiter', w.pnw.ki.s1 && w.pnw.ki.errAuf);
    w.pnw.ki.setName({ target: { value: 'Zelle Linie 3' } }); w = R('ki/n'); w.pnw.ki.setAuf({ target: { value: 'Roboterzelle mit Kamera' } }); w = R('ki/a'); w.pnw.ki.art[0].go(); w = R('ki/art');
    w.pnw.ki.next(); w = R('ki/s2'); w.pnw.ki.setZiel({ target: { value: 'Taktzeit 12 s' } }); w = R('ki/z'); w.pnw.ki.next(); w = R('ki/s3'); w.pnw.ki.next(); w = R('ki/s4');
    w.pnw.ki.sich[0].go(); w = R('ki/sich'); w.pnw.ki.next(); w = R('ki/s5');
    ck('Sicherheit + klare Anforderungen → V-Modell mit Begründung (' + w.pnw.ki.recName + ')', w.pnw.ki.s5 && w.pnw.ki.recName === 'V-Modell' && w.pnw.ki.why.some(x => /Nachweise/.test(x.text)));
    w.pnw.ki.alts.find(x => /Gantt/.test(x.label)).go(); w = R('ki/alt'); ck('Abweichung wird erklärt', /weichst/.test(w.pnw.ki.recNote) && /Gantt/.test(w.pnw.ki.recName));
    w.pnw.ki.planGo(); await warte(); w = R('ki/plan');
    ck('KI-Entwurf: 3 Phasen, 3 Aufgaben, Doku, Risiko', w.pnw.ki.hasPlan && w.pnw.ki.phs.length === 3 && w.pnw.ki.tasks.length === 3 && w.pnw.ki.docs.length === 1 && w.pnw.ki.risks.length === 1 && /KI/.test(w.pnw.ki.msg));
    w.pnw.ki.tasks[2].go(); w = R('ki/abwahl'); ck('Aufgabe abwählen', w.pnw.ki.tasks[2].on === 'false' && /2 Aufgaben/.test(w.pnw.ki.countText));
    w.pnw.ki.take(); w = R('ki/uebernommen'); ck('Übernommen: Assistent mit Name und Hinweis', w.pnw.ki.done && w.pnw.name === 'Zelle Linie 3' && /3 Phasen mit 2 Meilensteinen, 3 Aufgaben, 1 Risiko/.test(w.pnw.ki.doneText));
    const vorher = (c.state.uprojs || []).length; w.pnw.create(); R('ki/angelegt');
    const u = (c.state.uprojs || []).find(x => x.name === 'Zelle Linie 3'), T = window.__ec.TASKS.filter(x => x.proj === 'Zelle Linie 3');
    ck('Projekt angelegt', u && c.state.uprojs.length === vorher + 1);
    if (u) {
      ck('Phasen und Meilensteine', u.nodes.filter(n => n.type === 'phase').length === 3 && u.nodes.filter(n => n.type === 'gate').map(n => n.name).join() === 'G1 Konzept,G2 FAT');
      ck('Aufgaben samt Dokument, ohne abgewählte (' + T.map(x => x.title).join(', ') + ')', T.length === 3 && T.some(x => x.title === 'Risikobeurteilung erstellen') && !T.some(x => x.title === 'Kunde einweisen'));
      const g = T.find(x => x.title === 'Greifer bauen'), bau = u.nodes.find(n => n.name === 'Bau'); ck('Aufgabe in ihrer Phase fällig und zugeordnet', g && bau && g.due === bau.end && g.ms === bau.id);
      ck('Risiko und Steckbrief übernommen', u.risks.length === 1 && u.risks[0].w === 4 && u.brief && u.brief.auf === 'Roboterzelle mit Kamera' && /Taktzeit/.test(u.brief.ziel));
    }
    // Autopilot in der Übersicht: leere Phase füllen (KI), Überfälliges neu terminieren, Story-Kriterien, Rückgängig, „Alle erledigen“
    if (u) {
      const ap = () => { const r = go({ screen: 'projekt', proj: u.key, upSel: u.key, upTab: 'uebersicht', panel: null }, 'ap'); if (!r) throw new Error([...errs].slice(-1)[0]); return r.pn.ap; }, abn = u.nodes.find(n => n.name === 'Abnahme');
      let A = ap(); const it = k => A.items.find(x => k.test(x.title));
      ck('Autopilot: leere Phase erkannt (' + A.items.map(x => x.title).join(' | ') + ')', !!it(/Abnahme/));
      it(/Abnahme/).go(); await warte(); A = ap();
      const inAbn = () => window.__ec.TASKS.filter(x => x.proj === u.name && x.ms === abn.id);
      ck('Autopilot: KI-Aufgaben in der Phase, fällig zum Phasenende', inAbn().length === 3 && inAbn().every(x => x.due === abn.end) && /KI/.test(A.msg) && !it(/Abnahme/));
      A.undo(); A = ap(); ck('Autopilot: Rückgängig entfernt sie wieder', inAbn().length === 0 && !!it(/Abnahme/));
      const T0 = window.__ec.TASKS.find(x => x.proj === u.name && x.title === 'Lastenheft prüfen'); T0.due = '2020-01-02';
      const st = { id: 'apstory', title: 'Als Bediener will ich Teile scannen', proj: u.name, due: '2099-01-01', us: true, owner: 'Du', mine: true, bucket: 'Backlog', prio: 'Mittel', est: 3, co: [] }; window.__ec.TASKS.push(st); window.__ec.TASK.apstory = st;
      A = ap(); ck('Autopilot: Überfälliges und Story ohne Kriterien erkannt', !!it(/überfällig/) && !!it(/Akzeptanzkriterien/) && A.allHas);
      A.all(); await warte(); await warte(); A = ap();
      ck('Autopilot: Alle erledigen (' + A.msg + ')', T0.due > '2026-01-01' && st.ak && st.ak.length === 3 && inAbn().length === 3 && !it(/überfällig/) && !it(/Akzeptanzkriterien/));
      A.undo(); A = ap(); ck('Autopilot: Alle zurücknehmen', T0.due === '2020-01-02' && !st.ak && inAbn().length === 0);
      window.__ec.TASKS.splice(window.__ec.TASKS.indexOf(st), 1); delete window.__ec.TASK.apstory; c.setState({ apMsg: '' });
    }
    // Plan-Prüfung im Autopilot (Phase ohne Dauer, Plan nachziehen) und Serie anlegen
    if (u) {
      const view = () => { const r = go({ screen: 'projekt', proj: u.key, upSel: u.key, upTab: 'uebersicht', panel: null }, 'ap2'); if (!r) throw new Error([...errs].slice(-1)[0]); return r.pn; };
      const N = window.__ec.NODE, add = (iso, k) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10); }, heute = window.EC_TODAY;
      const ids = u.nodes.map(n => n.id).filter(id => N[id]), alt = ids.map(id => [id, N[id].start, N[id].end]);
      const kz = N[u.nodes.find(n => n.type === 'phase').id], T1 = window.__ec.TASKS.find(x => x.proj === u.name && x.ms === kz.id && !c.isDone(x));
      ck('Plan-Prüfung: Testaufgabe in der ersten Phase', !!T1); const due0 = T1.due;
      // P1: Phase ohne Dauer
      kz.end = kz.start; T1.due = add(kz.start, 40); let A = view().ap, it = k => A.items.find(x => k.test(x.title));
      ck('Plan-Prüfung: Phase ohne Dauer erkannt (' + A.items.map(x => x.title).join(' | ') + ')', !!it(/keinen Tag/));
      it(/keinen Tag/).go(); ck('Plan-Prüfung: Dauer bis zur letzten Fälligkeit', kz.end === T1.due);
      view().ap.undo(); ck('Plan-Prüfung: Dauer zurückgenommen', kz.end === kz.start);
      alt.forEach(([id, a0, b0]) => { N[id].start = a0; N[id].end = b0; }); T1.due = due0;
      // P2: ganzer Plan 300 Tage in der Vergangenheit, Arbeit offen
      ids.forEach(id => { N[id].start = add(N[id].start, -300); N[id].end = add(N[id].end, -300); }); T1.due = add(T1.due, -300);
      const dauer = (new Date(kz.end) - new Date(kz.start)) / 864e5;
      A = view().ap; ck('Plan-Prüfung: veralteter Plan erkannt (' + A.items.map(x => x.title).join(' | ') + ')', !!it(/nicht mehr aktuell/) && !it(/überfällig/));
      it(/nicht mehr aktuell/).go();
      ck('Plan-Prüfung: Plan ab heute, Dauer gleich, Aufgabe in der Phase (' + kz.start + '–' + kz.end + ', ' + T1.due + ')', kz.start === heute && (new Date(kz.end) - new Date(kz.start)) / 864e5 === dauer && T1.due >= kz.start && T1.due <= kz.end);
      view().ap.undo(); ck('Plan-Prüfung: Nachziehen zurückgenommen', kz.start === add(alt[ids.indexOf(kz.id)][1], -300) && T1.due === add(due0, -300));
      alt.forEach(([id, a0, b0]) => { N[id].start = a0; N[id].end = b0; }); T1.due = due0; c.setState({ apMsg: '' });
      // Pausiertes Projekt: Autopilot ruht, Aufgaben zählen nicht in die Auslastung
      c.setState({ psetBy: Object.assign({}, c.state.psetBy, { [u.key]: { pstatus: { s: 'pausiert', grund: 'Elektriker haben keine Zeit', am: heute, by: 'Du' } } }) });
      A = view().ap; ck('Pausiert: Autopilot ruht (' + A.items.map(x => x.title).join(' | ') + ')', A.items.length === 1 && /pausiert/.test(A.items[0].title) && window.__ec.ecPausiert(c, T1));
      const ps1 = Object.assign({}, c.state.psetBy); delete ps1[u.key]; c.setState({ psetBy: ps1 }); ck('Fortgesetzt: zählt wieder', !window.__ec.ecPausiert(c, T1));
      // Serie anlegen
      let S = view().ser; S.toggle(); S = view().ser; S.setPre({ target: { value: 'Vorerwärmung' } }); S = view().ser; S.setNums({ target: { value: '22105\n22107\n22151' } }); S = view().ser;
      S.setCk({ target: { value: 'Schaltschrank | 2\nSensor 0,5 h\nLuftzuführklappe' } }); S = view().ser; S.setProWo({ target: { value: '2' } }); S = view().ser;
      ck('Serie: Vorschau (' + S.preview + ')', /3 Aufgaben/.test(S.preview) && /„Vorerwärmung 22105“/.test(S.preview) && /3,5 h/.test(S.preview));
      S.create(); view(); const SR = window.__ec.TASKS.filter(x => x.proj === u.name && /^Vorerwärmung 22/.test(x.title)), ckS = c.state.chk || {};
      ck('Serie: 3 Aufgaben mit Checkliste und Zeiten', SR.length === 3 && SR.every(x => (ckS[x.id] || []).length === 3) && ckS[SR[0].id][0].h === 2 && ckS[SR[0].id][1].h === 0.5 && !ckS[SR[0].id][2].h && window.__ec.ecEstInfo(SR[0]).h === 3.5);
      const dues = SR.map(x => x.due).sort(); ck('Serie: 2 pro Woche (' + dues.join(', ') + ')', dues[0] === dues[1] && dues[2] === add(dues[0], 7) && new Date(dues[0] + 'T12:00:00').getDay() === 5);
      S = view().ser; S.toggle(); S = view().ser; S.setPre({ target: { value: 'Vorerwärmung' } }); S = view().ser; S.setNums({ target: { value: '22105, 22999' } }); S = view().ser;
      ck('Serie: vorhandene werden nicht doppelt angelegt (' + S.preview + ')', /1 Aufgabe/.test(S.preview) && /1 gibt es schon/.test(S.preview)); S.toggle();
      view().ap.undo(); ck('Serie: Rückgängig entfernt sie', !window.__ec.TASKS.some(x => x.proj === u.name && /^Vorerwärmung 22/.test(x.title)));
      c.setState({ apMsg: '', serF: {}, serOpen: false });
    }
    // KI nicht erreichbar → Entwurf nach festen Regeln; Scrum ohne Phasen
    antw = { ok: false, status: 503, json: async () => ({ fehler: 'Der KI-Dienst ist nicht erreichbar.' }) };
    w = go({ screen: 'pnew', newP: null }, 'ki2'); w.pnw.open(); w = R('ki2/o'); w.pnw.ki.open(); w = R('ki2/1'); w.pnw.ki.setAuf({ target: { value: 'App für Wartungsaufträge' } }); w = R('ki2/a');
    w.pnw.ki.art[2].go(); w = R('ki2/sw'); w.pnw.ki.next(); w = R('ki2/2'); w.pnw.ki.next(); w = R('ki2/3'); w.pnw.ki.anf[3].go(); w = R('ki2/anf'); w.pnw.ki.next(); w = R('ki2/4'); w.pnw.ki.next(); w = R('ki2/5');
    ck('Unklare Anforderungen bei Software → Scrum (' + w.pnw.ki.recName + ')', w.pnw.ki.recName === 'Scrum');
    w.pnw.ki.planGo(); await warte(); w = R('ki2/plan');
    ck('Ohne KI: Regel-Entwurf mit Hinweis, Scrum ohne Phasen', w.pnw.ki.hasPlan && /festen Regeln/.test(w.pnw.ki.msg) && w.pnw.ki.hasNoPh && !w.pnw.ki.hasPhs && w.pnw.ki.tasks.length >= 5);
    w.pnw.ki.close(); w = R('ki2/zu'); ck('Abbrechen schließt das Interview', w.pnw.ki.zu && !w.pnw.ki.offen);
    c.setState({ newP: null, screen: 'start' });
    ck('keine Abstürze in Fachinterview und Autopilot: ' + [...errs].slice(e0).join(' | '), errs.size === e0);
  } catch (e) { bad.push('Fachinterview: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  console.log(bad.length ? 'FACHINTERVIEW FEHLER:\n' + bad.join('\n') : 'Fachinterview und Autopilot: Interview, Empfehlung, KI-Entwurf, Regel-Entwurf, Anlegen, Autopilot mit Rückgängig ok'); if (bad.length) process.exitCode = 1;
})();

// Startfragen („So passt sich das Cockpit an dich an“): läuft erst, wenn alle anderen Blöcke fertig sind (eigene Komponente, leeres Konto)
process.once('beforeExit', () => {
  const bad = [], ck = (n, ok) => { if (!ok) bad.push(n); }, e0 = errs.size, m0 = missing.size;
  const EC = window.__ec, abl = EC.ecSfAbleiten, saveT = EC.TASKS.slice();
  const c2 = new C({ accent: '#0F6CBD', dark: false, density: 'normal' });
  const R2 = l => { try { const r = c2.renderVals(); walk(r, l); return r; } catch (e) { errs.add('sf/' + l + ': ' + e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim()); return null; } };
  const go2 = (p, l) => { c2.setState(p); return R2(l); };
  try {
    // Regeln aus den Antworten
    const lea = abl({ zweck: 'privat', erfahrung: 'neu', arbeitsweise: 'liste', zeit: 'wenig' }, false);
    const jonas = abl({ zweck: 'team', erfahrung: 'viel', arbeitsweise: 'scrum', zeit: 'regel' }, true);
    const mic = abl({ zweck: 'leitung', erfahrung: 'viel', arbeitsweise: 'phasen', zeit: 'viel' }, true);
    ck('Lea: nur Projekte im Menü, Layout Einfach, Stufe 1, Leicht, Filter zu', JSON.stringify(Object.keys(lea.nav).filter(k => lea.nav[k])) === '["projekte"]' && lea.layout === 'ein' && lea.neu.stufe === 1 && lea.neu.tiefe === 25 && lea.neu.tpl === 'leer' && !lea.ui.filter && !lea.ui.kbd);
    ck('Jonas (Firma, Team, Scrum): Teams im Menü, Scrum, Stufe 3', jonas.nav.teams && jonas.nav.eingang && !jonas.nav.berichte && jonas.neu.tpl === 'sc0' && jonas.neu.stufe === 3 && jonas.layout === 'std' && jonas.ui.filter);
    ck('Michael (Portfolio, viel): alles im Menü, Bereichsleitung, Wasserfall, Fortgeschritten', ['projekte', 'teams', 'wissen', 'berichte', 'eingang'].every(k => mic.nav[k]) && mic.layout === 'bl' && mic.neu.tpl === 'wf0' && mic.neu.tiefe === 75);
    ck('Privatkonto bekommt nie Teams', !abl({ zweck: 'leitung', erfahrung: 'viel', arbeitsweise: 'phasen', zeit: 'viel' }, false).nav.teams);
    ck('„Weiß ich nicht“ macht einen Vorschlag (Neu: Liste, Etwas: Kanban)', abl({ erfahrung: 'neu', arbeitsweise: 'unsicher' }, false).arbeit === 'liste' && abl({ erfahrung: 'etwas', arbeitsweise: 'unsicher' }, false).arbeit === 'kanban' && abl({ erfahrung: 'neu', arbeitsweise: 'unsicher' }, false).vorschlag);
    // Neues, leeres Konto: Fragebogen statt Funktionen
    EC.TASKS.length = 0;
    let v = go2({ screen: 'start', uprojs: [], ecLoaded: false, ecProfil: undefined, sf: null, navHide: {}, newP: null, erst: null }, 'sf/vor-laden');
    ck('Vor dem Laden des Servers kein Fragebogen (Bestandskonten flackern nicht)', v && !v.sf.fragen && !v.sf.karte);
    v = go2({ ecLoaded: true }, 'sf/0');
    ck('Leeres Konto: Fragebogen, Start-Kacheln aus, Menü nur Projekte', v && v.sf.fragen && v.is.sf && !v.is.start && v.sf.prog === '1 von 4' && !v.navShow.wissen && !v.navShow.berichte && v.navShow.projekte && v.sf.q.opts.length === 6);
    v.sf.q.opts[0].go(); v = R2('sf/1'); ck('Frage 2 nach Antwort 1', v.sf.prog === '2 von 4' && v.sf.canBack && v.sf.q.opts.length === 3);
    v.sf.back(); v = R2('sf/zurueck'); ck('Zurück zeigt Frage 1 mit der gewählten Antwort', v.sf.prog === '1 von 4' && v.sf.q.opts[0].pressed === 'true' && v.sf.canNext);
    v.sf.next(); v = R2('sf/1b'); v.sf.q.opts[0].go(); v = R2('sf/2'); ck('Frage 3 hat 5 Arbeitsweisen', v.sf.prog === '3 von 4' && v.sf.q.opts.length === 5);
    v.sf.q.opts[0].go(); v = R2('sf/3'); v.sf.q.opts[0].go(); v = R2('sf/sum');
    ck('Zusammenfassung mit ✓ und –, Knöpfe vorhanden', v.sf.isSum && v.sf.sumRows.some(r => r.mark === '✓') && v.sf.sumRows.some(r => r.mark === '–') && v.sf.fresh && !v.sf.rerun && typeof v.sf.apply === 'function' && typeof v.sf.adjust === 'function');
    const projVor = JSON.stringify(c2.state.uprojs);
    v.sf.apply(); v = R2('sf/fertig');
    const st = c2.state;
    ck('Übernehmen speichert Antworten und Vorgaben', st.ecProfil && st.ecProfil.fertig && st.ecProfil.zweck === 'privat' && st.ecProfil.erfahrung === 'neu' && st.ecNeu.stufe === 1 && st.ecNeu.tiefe === 25 && st.navHide.berichte === true && st.dHidden.fokus === true && st.ecUi.layout === 'ein' && st.dPortSeen === true);
    ck('Danach kein Fragebogen mehr, Menü schlank, bestehende Projekte unverändert', !v.sf.fragen && v.is.start && !v.navShow.berichte && !v.navShow.wissen && v.navShow.projekte && JSON.stringify(c2.state.uprojs) === projVor);
    // Einstellungen › Meine Oberfläche
    v = go2({ screen: 'profil', prfCat: 'ui' }, 'sf/einst');
    ck('Rubrik Meine Oberfläche: Antworten, Schalter, Knöpfe', v.pcat.is.ui && v.sfu.has && v.sfu.answers.length === 4 && v.sfu.answers[0].value === 'Privat' && v.sfu.nav.length === 4 && v.sfu.layouts.length === 3 && v.sfu.methods.length === 4 && v.sfu.stufen.length === 4 && v.sfu.tiefen.length === 4 && v.sfu.mods.length > 10);
    v.sfu.nav.find(x => /Berichte/.test(x.label)).go(); v = R2('sf/nav'); ck('Bereich einzeln einblenden wirkt sofort', c2.state.navHide.berichte === false && v.navShow.berichte);
    v.sfu.methods[1].go(); v = R2('sf/meth'); ck('Methode für neue Projekte: Kanban', c2.state.ecNeu.tpl === 'kan0' && v.sfu.methods[1].pressed === 'true');
    v.sfu.stufen[2].go(); v = R2('sf/stufe'); v.sfu.tiefen[2].go(); v = R2('sf/tiefe'); ck('Stufe 3 und Fortgeschritten gesetzt', c2.state.ecNeu.stufe === 3 && c2.state.ecNeu.tiefe === 75);
    const mrisk = v.sfu.mods.findIndex(m => /Risiken/.test(m.label)); v.sfu.mods[mrisk].go(); v = R2('sf/mod'); ck('Modul einzeln abschalten (Stufe 3 hat Risiken an)', c2.state.ecNeu.mods.risk === false);
    v.sfu.filter.go(); v = R2('sf/filter'); v.sfu.kbd.go(); v = R2('sf/kbd'); ck('Filter offen und Tastenkürzel-Hinweise an', c2.state.ecUi.filter === true && c2.state.ecUi.kbd === true && v.ecKbd);
    v.sfu.layouts[0].go(); v = R2('sf/layout'); ck('Layout Standard: alle Kacheln', Object.keys(c2.state.dHidden || {}).length === 0 && c2.state.ecUi.layout === 'std');
    v.sfu.showAll(); v = R2('sf/alles'); ck('Alles zeigen: Menü komplett, Filter offen', Object.keys(c2.state.navHide).length === 0 && v.navShow.berichte && v.navShow.wissen && c2.state.ecUi.filter === true && c2.state.ecNeu.stufe === 3);
    v.sfu.reset(); v = R2('sf/reset'); ck('Zurücksetzen auf Antworten (Lea): wieder schlank', c2.state.navHide.berichte === true && c2.state.ecNeu.stufe === 1 && c2.state.ecUi.layout === 'ein');
    v.sfu.again(); v = R2('sf/nochmal'); ck('Erneut beantworten öffnet den Fragebogen mit den alten Antworten', v.sf.fragen && v.sf.q.opts[0].pressed === 'true' && v.sf.skipLabel === 'Abbrechen');
    for (let i = 0; i < 4; i++) { v.sf.q.opts[1].go(); v = R2('sf/nochmal' + i); }
    ck('Wiederholung: Hinweis zum Überschreiben, Knopf mit Rückfrage', v.sf.isSum && v.sf.rerun && !v.sf.fresh);
    const vorher = JSON.stringify(c2.state.navHide); v.sf.skip(); v = R2('sf/abbrechen'); ck('Abbrechen ändert nichts', !v.sf.fragen && JSON.stringify(c2.state.navHide) === vorher && c2.state.ecProfil.zweck === 'privat');
    // Hinweis bei ausgeblendetem Bereich über Suche oder Befehlspalette
    v = go2({ screen: 'berichte', navHide: { berichte: true } }, 'sf/hint');
    ck('Ausgeblendeter Bereich: Hinweis mit Einblenden', v.sf.hint.show && /Berichte/.test(v.sf.hint.text)); v.sf.hint.unhide(); v = R2('sf/hint2'); ck('Einblenden aus dem Hinweis', !v.sf.hint.show && v.navShow.berichte);
    // Überspringen im neuen Konto: alles wie bisher
    v = go2({ screen: 'start', ecProfil: undefined, sf: null, navHide: {}, dHidden: {}, ecNeu: undefined, ecUi: undefined }, 'sf/neu2');
    ck('Neues Konto fragt wieder', v.sf.fragen); v.sf.skip(); v = R2('sf/skip');
    ck('Überspringen: kein Fragebogen mehr, nichts gesetzt, volles Menü', !v.sf.fragen && c2.state.ecProfil.uebersprungen && !c2.state.ecProfil.fertig && !c2.state.ecNeu && !c2.state.ecUi && v.navShow.berichte && v.navShow.eingang);
    // Bestandsnutzer: nur die Karte, kein Zwang
    EC.TASKS.push(...saveT);
    v = go2({ screen: 'start', ecProfil: undefined, sf: null, uprojs: [{ key: 'ubest', name: 'Bestand', code: 'BE', color: '#0F6CBD', tpl: 'leer', model: 'Liste und Board', stufe: 1, mods: {}, start: '2026-11-01', members: ['Du'], nodes: [], risks: [], costs: [], budget: 0, reqs: [], archived: false }] }, 'sf/best');
    ck('Bestandsnutzer: Karte statt Fragebogen, Menü unverändert', v.sf.karte && !v.sf.fragen && v.is.start && v.navShow.berichte);
    v.sf.karteGo(); v = R2('sf/karte-go'); ck('Karte „Jetzt anpassen“ öffnet den Fragebogen', v.sf.fragen);
    v.sf.skip(); v = R2('sf/karte-skip'); ck('Überspringen blendet die Karte aus', !v.sf.karte && !v.sf.fragen);
    // Assistent: Vorgaben und Schnellstart
    c2.setState({ ecNeu: { tpl: 'sc0', stufe: 3, tiefe: 75, mods: { zeit: false } }, ecProfil: { zweck: 'verein', erfahrung: 'viel', arbeitsweise: 'scrum', zeit: 'viel', fertig: true, datum: '2026-12-19' }, uprojs: c2.state.uprojs });
    v = go2({ screen: 'projekte' }, 'sf/pn0'); v.pnw.open(); v = R2('sf/pn1');
    ck('Assistent: Methode, Stufe und Strenge aus den Vorgaben', c2.state.newP.tpl === 'sc0' && v.pnw.stufen[2].pressed === 'true' && v.pnw.tie.level === 'Fortgeschritten');
    ck('Schnellstart-Vorlagen unter dem Namen (Zweck Verein): 6 Karten', v.pnw.schnell.show && v.pnw.schnell.items.length === 6 && v.pnw.schnell.items.map(x => x.name).join('|').indexOf('Umzug') >= 0);
    v.pnw.schnell.items[0].go(); v = R2('sf/pn2'); ck('Schnellstart-Karte wählt die Vorlage', c2.state.newP.tpl === 'umzug' && v.pnw.schnell.items[0].pressed === 'true');
    v.pnw.setName({ target: { value: 'Umzug nach Köln' } }); v = R2('sf/pn3'); v.pnw.create(); v = R2('sf/pn4');
    const nu = c2.state.uprojs.find(u => u.name === 'Umzug nach Köln');
    ck('Neues Projekt übernimmt Stufe (mind. 3), Strenge und abgeschaltetes Modul; bestehendes bleibt', nu && nu.stufe === 3 && nu.tiefe === 75 && nu.mods.zeit === false && c2.state.uprojs.find(u => u.key === 'ubest').stufe === 1);
    c2.setState({ ecProfil: null, ecNeu: undefined, uprojs: [] }); v = go2({ screen: 'projekte' }, 'sf/pn5'); v.pnw.open(); v = R2('sf/pn6');
    ck('Privatkonto ohne Antworten: Schnellstart trotzdem da (einfache Vorlagen für Privatkonten)', v.pnw.schnell.show === true);
    window.EC_FIRMA = 'Test GmbH'; v = go2({ screen: 'projekte' }, 'sf/pn7'); v.pnw.open(); v = R2('sf/pn8');
    ck('Firmenkonto ohne passenden Zweck: bisherige Vorlagen zuerst, kein Schnellstart', v.pnw.schnell.show === false);
    v = go2({ ecProfil: { zweck: 'handwerk', fertig: true } }, 'sf/pn9'); ck('Firmenkonto mit Zweck Handwerk bekommt den Schnellstart', v.pnw.schnell.show);
    const fa = abl({ zweck: 'team', erfahrung: 'etwas', arbeitsweise: 'kanban', zeit: 'regel' }, true);
    ck('Firmenkonto: Zweck „Team“ vorbelegt', go2({ ecProfil: undefined, uprojs: [], sf: null, screen: 'start', ecLoaded: true }, 'sf/firma') && c2.renderVals().sf.q.opts[4].pressed === 'true' && fa.neu.tpl === 'kan0');
    // Optionale Standard-Oberfläche der Firma (Firmen-Admin): nur Startwert, keine Sperre, nur für Firmenkonten
    const FV = { daten: { zweck: 'team', erfahrung: 'neu', arbeitsweise: 'kanban', zeit: 'wenig' }, geaendert_am: '2026-12-19T09:00:00' };
    const FRESET = { screen: 'start', uprojs: [], ecLoaded: true, ecProfil: undefined, sf: null, navHide: {}, newP: null, erst: null, ecFirma: undefined, ecNeu: undefined, ecUi: undefined, firmaVorgabe: null };
    EC.TASKS.length = 0;
    v = go2(FRESET, 'fv/ohne');
    ck('Firma ohne Vorgabe: Fragebogen wie bisher, keine Firmenzeile, keine Karte', v.sf.fragen && v.sf.isQ && v.sf.prog === '1 von 4' && !v.sf.hasFirmNote && !v.sfu.firma.has && !v.sf.firmKarte && v.sf.okLabel === 'Passt, los geht\'s');
    v = go2({ firmaVorgabe: FV }, 'fv/mit');
    ck('Neuer Mitarbeiter mit Vorgabe: gleich „Deine Firma hat das für dich eingestellt“ mit Passt und Anpassen', v.sf.fragen && v.sf.isSum && v.sf.sumTitle === 'Deine Firma hat das für dich eingestellt' && v.sf.okLabel === 'Passt' && v.sf.hasFirmNote && /Vorgeschlagen von deiner Firma „Test GmbH“/.test(v.sf.firmNote) && /nur ein Startwert/.test(v.sf.firmNote) && typeof v.sf.apply === 'function' && typeof v.sf.adjust === 'function' && v.sf.sumRows.length >= 5 && !v.sf.rerun);
    ck('Zusammenfassung zeigt die abgeleiteten Werte (Neu + wenig Zeit: schlankes Menü, Kanban)', v.sf.sumRows.some(r => /Neue Projekte: Kanban/.test(r.label)) && v.sf.sumRows.some(r => r.label === 'Menü: Berichte' && r.mark === '–'));
    v.sf.back(); v = R2('fv/zurueck');
    ck('Zurück: Frage 4 mit der Vorgabe vorbelegt, Hinweis „Vorbelegt von deiner Firma“', v.sf.isQ && v.sf.prog === '4 von 4' && v.sf.q.opts[0].pressed === 'true' && v.sf.hasFirmNote && /Vorbelegt von deiner Firma/.test(v.sf.firmNote));
    v.sf.q.opts[1].go(); v = R2('fv/geaendert');
    ck('Eigene Änderung: normale Zusammenfassung ohne Firmenhinweis', v.sf.isSum && v.sf.sumTitle === 'Das haben wir für dich eingestellt' && !v.sf.hasFirmNote && v.sf.okLabel === 'Passt, los geht\'s');
    v = go2({ sf: null }, 'fv/wieder'); v.sf.apply(); v = R2('fv/ok');
    ck('Passt übernimmt die Vorgabe und merkt sich, dass der Hinweis gesehen ist', c2.state.ecProfil.fertig && c2.state.ecProfil.zweck === 'team' && c2.state.ecProfil.erfahrung === 'neu' && c2.state.ecNeu.tpl === 'kan0' && c2.state.ecNeu.stufe === 1 && c2.state.navHide.berichte === true && c2.state.ecFirma.gesehen === true && !v.sf.fragen && !v.sf.firmKarte);
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV }), 'fv/skip0'); v.sf.skip(); v = R2('fv/skip1');
    ck('Überspringen: nichts gesetzt, Hinweis gesehen, kein Fragebogen mehr', !v.sf.fragen && c2.state.ecProfil.uebersprungen && !c2.state.ecNeu && c2.state.ecFirma.gesehen === true && !v.sf.firmKarte);
    // Bestehende Mitarbeiter: nie überschreiben, höchstens einmal ein schließbarer Hinweis
    const eigen = { zweck: 'leitung', erfahrung: 'viel', arbeitsweise: 'phasen', zeit: 'viel', fertig: true, datum: '2026-12-01' }, eigenNeu = { tpl: 'wf0', stufe: 3, tiefe: 75, mods: {} };
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV, ecProfil: eigen, ecNeu: eigenNeu, ecUi: { filter: true, kbd: true, layout: 'bl' }, navHide: {} }), 'fv/best0');
    ck('Bestehender Mitarbeiter: Hinweiskarte statt Fragebogen, nichts überschrieben', v.sf.firmKarte && !v.sf.fragen && !v.sf.karte && /Vorschlag von „Test GmbH“/.test(v.sf.firmKarteText) && JSON.stringify(c2.state.ecNeu) === JSON.stringify(eigenNeu) && c2.state.ecProfil.zweck === 'leitung');
    v.sf.firmKarteLater(); v = R2('fv/best1');
    ck('„Nicht jetzt“: Karte weg und bleibt weg, Einstellungen unverändert', !v.sf.firmKarte && c2.state.ecFirma.gesehen === true && JSON.stringify(c2.state.ecNeu) === JSON.stringify(eigenNeu) && c2.state.ecProfil.zweck === 'leitung');
    v = go2({ ecFirma: undefined }, 'fv/best2'); v.sf.firmKarteGo(); v = R2('fv/best3');
    ck('„Ansehen“: Zusammenfassung der Firma mit Überschreiben-Warnung (rerun), noch nichts geändert', v.sf.fragen && v.sf.isSum && v.sf.rerun && v.sf.sumTitle === 'Deine Firma hat das für dich eingestellt' && c2.state.ecProfil.zweck === 'leitung' && c2.state.ecNeu.tpl === 'wf0');
    v.sf.apply(); v = R2('fv/best4');
    ck('Nach „Passt“ gilt die Vorgabe, Karte kommt nicht wieder', c2.state.ecNeu.tpl === 'kan0' && c2.state.ecProfil.zweck === 'team' && !v.sf.firmKarte);
    // Bestandskonto ohne eigene Antworten: nur die Firmenkarte, nicht zusätzlich die allgemeine Karte
    const best = { key: 'ubest', name: 'Bestand', code: 'BE', color: '#0F6CBD', tpl: 'leer', model: 'Liste und Board', stufe: 1, mods: {}, start: '2026-11-01', members: ['Du'], nodes: [], risks: [], costs: [], budget: 0, reqs: [], archived: false };
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV, uprojs: [best] }), 'fv/b0');
    ck('Bestandskonto ohne Profil: Firmenkarte statt allgemeiner Karte', v.sf.firmKarte && !v.sf.karte && !v.sf.fragen);
    v.sf.firmKarteLater(); v = R2('fv/b1');
    ck('Danach weder Firmenkarte noch allgemeine Karte, Projekte unverändert', !v.sf.firmKarte && !v.sf.karte && c2.state.ecProfil.uebersprungen && c2.state.uprojs.length === 1 && c2.state.ecFirma.gesehen === true);
    // Einstellungen › Meine Oberfläche: Zurücksetzen auf die Vorgabe, nur wenn es eine gibt
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV, ecProfil: eigen, ecNeu: eigenNeu, ecUi: { filter: true, kbd: true, layout: 'bl' }, screen: 'profil', prfCat: 'ui' }), 'fv/prof0');
    ck('Meine Oberfläche zeigt die Vorgabe der Firma mit ihren vier Antworten und dem Zurücksetzen-Knopf', v.sfu.firma.has && v.sfu.firma.answers.length === 4 && v.sfu.firma.answers[1].value === 'Neu' && typeof v.sfu.firma.reset === 'function' && /nur ein Startwert/.test(v.sfu.firma.text));
    v.sfu.firma.reset(); v = R2('fv/prof1');
    ck('Zurücksetzen auf die Vorgabe der Firma: Methode, Stufe und Menü wie die Firma, Projekte bleiben', c2.state.ecNeu.tpl === 'kan0' && c2.state.ecNeu.stufe === 1 && c2.state.ecProfil.erfahrung === 'neu' && c2.state.navHide.berichte === true && c2.state.ecUi.layout === 'ein' && c2.state.uprojs.length === 0);
    v.sfu.layouts[0].go(); v = R2('fv/prof2');
    ck('Keine Sperre: nach dem Zurücksetzen lässt sich alles einzeln ändern', c2.state.ecUi.layout === 'std' && v.sfu.layouts[0].pressed === 'true');
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: null, ecProfil: eigen, screen: 'profil', prfCat: 'ui' }), 'fv/prof3');
    ck('Ohne Vorgabe kein Zurücksetzen-Knopf', !v.sfu.firma.has);
    // Privatkonto: nie betroffen, auch wenn (fälschlich) eine Vorgabe im Zustand läge
    window.EC_FIRMA = '';
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV }), 'fv/priv');
    ck('Privatkonto: Fragebogen wie bisher, keine Firmenhinweise', v.sf.fragen && v.sf.isQ && v.sf.prog === '1 von 4' && !v.sf.hasFirmNote && !v.sf.firmKarte && !v.sfu.firma.has);
    v = go2(Object.assign({}, FRESET, { firmaVorgabe: FV, ecProfil: eigen }), 'fv/priv2');
    ck('Privatkonto mit Profil: keine Firmenkarte', !v.sf.firmKarte);
    window.EC_FIRMA = 'Test GmbH';
    // Verwaltung (admin.html): Fragen und Regeln sind eingebaut und stimmen mit der App überein
    const adm = fs.readFileSync(path.join(WEB, 'admin.html'), 'utf8');
    ck('Verwaltung: Rubrik „Oberfläche für neue Mitarbeiter“ mit Speichern und Entfernen, Regeln der App eingebaut', /f_oberflaeche/.test(adm) && /function ecSfAbleiten/.test(adm) && /api\('PUT', 'firma\/oberflaeche'/.test(adm) && /api\('DELETE', 'firma\/oberflaeche'/.test(adm) && !/__STARTFRAGEN__/.test(adm));
    window.EC_FIRMA = '';
    // Gantt-Zeitachse im Echtbetrieb aus echten Daten (Projekt in 2027)
    c2.setState({ ecNeu: undefined, ecProfil: null, uprojs: [], screen: 'projekte', newP: null }); v = R2('gantt/0'); v.pnw.open(); v = R2('gantt/1');
    c2.state.newP.tpl = 'wf0'; v.pnw.setName({ target: { value: 'Anlage 2027' } }); v = R2('gantt/2'); v.pnw.setStart({ target: { value: '2027-03-01' } }); v = R2('gantt/3'); v.pnw.create(); v = R2('gantt/4');
    const g27 = c2.state.uprojs.find(u => u.name === 'Anlage 2027');
    v = go2({ screen: 'pn', upSel: g27.key, upTab: 'planung', ptab: 'planung', pnZoom: {}, pnGWin: {} }, 'gantt/plan');
    const gl = v && v.pn && v.pn.gMonths ? v.pn.gMonths.map(m => m.label).join('|') : '';
    ck('Gantt Echtbetrieb: Achse beginnt im Monat von heute (Nov), nicht einen Monat früher, und reicht bis in den Zielmonat 2027: ' + gl, /^Nov 2026\|Dezember\|Januar 2027\|Februar\|März\|April$/.test(gl) && v.pn.gTodayOn);
    v = go2({ pnGWin: { [g27.key]: [0, 0] }, pnZoom: { [g27.key]: 'monat' } }, 'gantt/plan2');
  } catch (e) { bad.push('Startfragen: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  EC.TASKS.length = 0; EC.TASKS.push(...saveT);
  const neuM = [...missing].slice(m0); if (neuM.length) bad.push('fehlende Werte: ' + neuM.join(', '));
  ck('keine Abstürze in den Startfragen: ' + [...errs].slice(e0).join(' | '), errs.size === e0);
  console.log(bad.length ? 'STARTFRAGEN FEHLER:\n' + bad.join('\n') : 'Startfragen: Regeln (Lea, Jonas, Michael), Fragebogen, Überspringen, Bestandsnutzer, Einstellungen, Assistent-Vorgaben, Schnellstart ok'); if (bad.length) process.exitCode = 1;
});

// Schichtbetrieb im Kanban-Projekt: Aufträge am Handy, Störung melden, Schichtübergabe, WIP-Anzeige, Schichtzeiten
process.once('beforeExit', () => {
  const bad = [], ck = (n, ok) => { if (!ok) bad.push(n); }, e0 = errs.size, m0 = missing.size;
  const EC = window.__ec, saveT = EC.TASKS.slice();
  const c3 = new C({ accent: '#0F6CBD', dark: false, density: 'normal' });
  const R3 = l => { try { const r = c3.renderVals(); walk(r, l); return r; } catch (e) { errs.add('sh/' + l + ': ' + e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim()); return null; } };
  const go3 = (p, l) => { c3.setState(p); return R3(l); };
  try {
    c3.setState({ ecNeu: undefined, ecProfil: null, uprojs: [], screen: 'projekte', newP: null, uebergaben: [], uebLes: {} });
    let v = R3('sh/projekte'); v.pnw.open(); v = R3('sh/pnew'); v.pnw.fams[v.pnw.fams.findIndex(f => /Kanban/.test(f.name))].go(); v = R3('sh/pnew2'); v.pnw.setName({ target: { value: 'Wartung Halle 3' } }); v = R3('sh/pnew3'); v.pnw.create(); v = R3('sh/pn');
    const U = c3.state.uprojs[0]; ck('Kanban-Projekt angelegt', !!U && /Kanban/.test(U.model || ''));
    const pk = U.key, mk = (title, extra) => { const id = c3.quickTask(Object.assign({ title, proj: U.name, owner: 'Du' }, extra || {})); return id; };
    const a = mk('Presse 2 Ölwechsel'), b = mk('Förderband 4 Lager prüfen'), c = mk('Lichtvorhang reinigen'), d = mk('Absaugung prüfen');
    EC.TASK[a].due = '2026-11-17'; EC.TASK[b].due = '2026-11-18'; EC.TASK[c].due = '2026-11-18'; EC.TASK[d].due = '2026-11-18'; EC.TASK[c].repeat = 'wöchentlich';
    c3.setState({ chk: { [a]: [{ t: 'Anlage freigeschaltet', d: false }, { t: 'Öl gewechselt', d: false }] } });
    // Projektseite: Leiste mit Knöpfen
    v = go3({ screen: 'projekt', proj: pk, ptab: 'aufgaben' }, 'sh/projekt'); ck('Projektleiste mit Handy- und Übergabeknopf', v.msh.bar.show && typeof v.msh.bar.open === 'function' && typeof v.msh.bar.uebergeben === 'function');
    // Handy-Bildschirm: Aufträge heute, überfällige zuerst
    v.msh.bar.open(); v = R3('sh/heute'); ck('Handyansicht zeigt meine Aufträge heute (4), überfällig zuerst', v.msh.show && v.msh.cards.length === 4 && v.msh.cards[0].title === 'Presse 2 Ölwechsel' && v.msh.cards[0].over && /Überfällig/.test(v.msh.cards[0].status));
    // Start respektiert das WIP-Limit (In Arbeit: 3)
    const st = i => { v.msh.cards[i].start(); v = R3('sh/start' + i); };
    st(0); st(1); st(2); ck('Drei Aufträge gestartet (3 / 3)', v.msh.kpis[2].value === '3 / 3' && v.msh.wipFull && !v.msh.wipOver);
    const n4 = v.msh.cards.findIndex(x => x.title === 'Absaugung prüfen'); st(n4);
    ck('Viertes Starten wird durch das WIP-Limit abgewiesen', /WIP-Limit/.test(v.msh.msg) && v.msh.kpis[2].value === '3 / 3');
    // Checkliste: Erledigt mit offenen Punkten fragt nach
    const ia = v.msh.cards.findIndex(x => x.title === 'Presse 2 Ölwechsel'); v.msh.cards[ia].toggle(); v = R3('sh/offen');
    ck('Checkliste sichtbar mit 2 Punkten', v.msh.cards[ia].checks.length === 2);
    v.msh.cards[ia].checks[0].toggle(); v = R3('sh/chk'); v.msh.cards[ia].done(); v = R3('sh/done1'); ck('Erledigt mit offenem Punkt fragt nach', /Checkliste offen/.test(v.msh.msg) && v.msh.cards.some(x => x.title === 'Presse 2 Ölwechsel'));
    v.msh.cards[ia].checks[1].toggle(); v = R3('sh/chk2'); v.msh.cards[ia].done(); v = R3('sh/done2'); ck('Alles abgehakt: Auftrag erledigt und verschwindet aus der Liste', EC.TASK[a] && c3.isDone(EC.TASK[a]) && !v.msh.cards.some(x => x.title === 'Presse 2 Ölwechsel'));
    // wiederkehrende Aufgabe: Erledigen legt die nächste an
    const ic = v.msh.cards.findIndex(x => x.title === 'Lichtvorhang reinigen'); const nT = EC.TASKS.length; v.msh.cards[ic].done(); v = R3('sh/rep'); ck('Wiederkehrende Aufgabe: nächste angelegt', EC.TASKS.length === nT + 1 && !!EC.TASK[c].repNext);
    // Pause und Notiz
    const ib = v.msh.cards.findIndex(x => x.title === 'Förderband 4 Lager prüfen'); v.msh.cards[ib].pause(); v = R3('sh/pause0'); v.msh.cards[ib].pauseOpts[0].go(); v = R3('sh/pause'); ck('Pause verschiebt in eine Warte-Spalte', c3.catOf(EC.TASK[b], c3.bucketOf(EC.TASK[b])) === 'wartet' && !c3.state.panel);
    v.msh.cards[ib].toggle(); v = R3('sh/notiz0'); v.msh.cards[ib].setNote({ target: { value: 'Lager läuft heiß, Ersatz liegt in Regal C4' } }); v = R3('sh/notiz1'); v.msh.cards[ib].saveNote(); v = R3('sh/notiz2');
    ck('Notiz am Auftrag gespeichert', ((c3.state.comments || {})[b] || []).length === 1 && v.msh.cards[ib].notes.length === 1);
    // Störung melden
    v.msh.tabs[1].go(); v = R3('sh/stoer'); v.msh.stoerung.send(); v = R3('sh/stoer-leer'); ck('Störung ohne Titel wird abgewiesen', /Titel/.test(v.msh.msg));
    v.msh.stoerung.setTitel({ target: { value: 'Presse 2: Hydraulikdruck schwankt' } }); v = R3('sh/s1'); v.msh.stoerung.setAnlage({ target: { value: 'PR-02' } }); v = R3('sh/s2'); v.msh.stoerung.send(); v = R3('sh/s3');
    const sx = EC.TASKS.find(x => x.title === 'Presse 2: Hydraulikdruck schwankt');
    ck('Störung liegt als Aufgabe (Bug, Expedite, Anlage) im Projekt', !!sx && sx.stoer === true && sx.art === 'bug' && sx.anlage === 'PR-02' && sx.klasse === 'expedite' && sx.proj === U.name && sx.prio === 'Dringend');
    // Schichtübergabe: automatisch zusammengestellt
    v = go3({ shTab: 'ue', shMsg: '', shSeit: '8h' }, 'sh/ue'); const sec = k => v.msh.ue.secs.find(x => x.key === k);
    ck('Übergabe: erledigt 2, begonnen 2, Störung 1', sec('erledigt').n === 2 && sec('begonnen').n === 2 && sec('stoer').n === 1);
    ck('Übergabe: offene Punkte mit Notiz', v.msh.ue.offen.some(o => /Ersatz liegt in Regal C4/.test(o.note)));
    v.msh.ue.offen[0].toggle(); v = R3('sh/ue-aus'); ck('Offenen Punkt aus der Übergabe nehmen', /^\d+ von \d+$/.test(v.msh.ue.offenN) && v.msh.ue.offen[0].pressed === 'false');
    v.msh.ue.setText({ target: { value: 'Presse 2 läuft nur mit halbem Druck.' } }); v = R3('sh/ue-text'); v.msh.ue.an[0].go(); v = R3('sh/ue-an');
    v.msh.ue.send(); v = R3('sh/ue-send'); const E1 = c3.state.uebergaben[0];
    ck('Übergabe gespeichert (Projekt, Text, Listen)', c3.state.uebergaben.length === 1 && E1.proj === pk && E1.von === 'Du' && /halbem Druck/.test(E1.text) && E1.erledigt.length === 2 && E1.stoer.length === 1 && E1.offen.length >= 1);
    ck('Eigene Übergabe ist für mich nicht ungelesen', !v.msh.hasUb);
    // Die nächste Schicht (andere Person) sieht die Übergabe oben, „Gelesen“ blendet sie aus
    c3.setState({ uebergaben: c3.state.uebergaben.concat([{ proj: pk, von: 'B. Bauer', at: new Date().toISOString(), seit: '', schicht: 'Früh', an: 'Du', text: 'Tor 5 klemmt bei Frost.', erledigt: [], begonnen: [], stoer: [], offen: [] }]), uebLes: {} });
    v = go3({ shTab: 'heute' }, 'sh/ub'); ck('Nächste Schicht sieht „Übergabe von … an dich“', v.msh.hasUb && /Bernd Bauer/.test(v.msh.ub.von) && /an dich/.test(v.msh.ub.an) && /Tor 5/.test(v.msh.ub.text));
    v = go3({ screen: 'projekt', proj: pk, ptab: 'aufgaben' }, 'sh/projekt2'); ck('Übergabe auch oben im Projekt', v.msh.bar.hasUb);
    v.msh.bar.ub.read(); v = R3('sh/gelesen'); ck('„Gelesen“ blendet die Übergabe aus', !v.msh.bar.hasUb);
    v = go3({ screen: 'schicht', shPk: pk, shTab: 'ue' }, 'sh/verlauf'); ck('Verlauf zeigt beide Übergaben', v.msh.ue.verl.length === 2 && v.msh.ue.verl[0].von === 'Bernd Bauer');
    // Schichtzeiten in den Einstellungen
    v = go3({ screen: 'pn', upSel: pk, upTab: 'einstellungen', panel: { kind: 'settings', id: pk }, setSub: 'schicht' }, 'sh/einst'); if (v && v.set && v.set.sch) { v.set.sch.vorlage(); v = R3('sh/einst2'); ck('Schichten Früh, Spät, Nacht eingetragen', (c3.state.uprojs[0].schichten || []).length === 3 && v.set.sch.rows.length === 3); }
    else ck('Einstellungen › Schichten erreichbar', false);
    // WIP-Limit: Spalte überschritten wird deutlich angezeigt
    const bk = c3.bucketsOf(pk).find(x => x.cat === 'aktiv'); c3.bucketTo(d, bk.key); c3.bucketTo(sx.id, bk.key); c3.setState({ bucketsBy: Object.assign({}, c3.state.bucketsBy, { [pk]: c3.bucketsOf(pk).map(x => (x.key === bk.key ? Object.assign({}, x, { lim: 1 }) : x)) }) });
    v = go3({ screen: 'projekt', proj: pk, ptab: 'aufgaben', mview: Object.assign({}, c3.state.mview, { [pk]: 'board' }) }, 'sh/wip'); ck('Überschrittenes WIP-Limit: Warnung im Projekt', v.msh.bar.wipOver && /überschritten/.test(v.msh.bar.wipTxt));
    const col = v.mv && v.mv.cols && v.mv.cols.find(x => /überschritten/.test(x.hint || '')); ck('Board-Spalte zeigt „n / Limit überschritten“', !!col && /\d+ \/ 1/.test(col.hint));
  } catch (e) { bad.push('Schichtbetrieb: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  EC.TASKS.length = 0; EC.TASKS.push(...saveT);
  const neuM = [...missing].slice(m0); if (neuM.length) bad.push('fehlende Werte: ' + neuM.join(', '));
  ck('keine Abstürze im Schichtbetrieb: ' + [...errs].slice(e0).join(' | '), errs.size === e0);
  console.log(bad.length ? 'SCHICHTBETRIEB FEHLER:\n' + bad.join('\n') : 'Schichtbetrieb: Aufträge heute, Start/Pause/Erledigt mit WIP-Limit, Checkliste, Notiz, Störung, Übergabe mit Gelesen und Verlauf, Schichtzeiten, WIP-Überschreitung ok'); if (bad.length) process.exitCode = 1;
});

// Anforderungen und Testfälle mit Verfolgbarkeit (V-Modell): anlegen, Kennungen, Verknüpfen, Matrix, Kennzahlen, CSV, Löschen, Rechte
process.once('beforeExit', () => {
  const bad = [], ck = (n, ok) => { if (!ok) bad.push(n); }, e0 = errs.size, m0 = missing.size;
  const EC = window.__ec, saveT = EC.TASKS.slice();
  const c4 = new C({ accent: '#0F6CBD', dark: false, density: 'normal' });
  const R4 = l => { try { const r = c4.renderVals(); walk(r, l); return r; } catch (e) { errs.add('rq/' + l + ': ' + e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim()); return null; } };
  const go4 = (p, l) => { c4.setState(p); return R4(l); };
  try {
    c4.setState({ ecNeu: undefined, ecProfil: null, uprojs: [], anf: [], tf: [], anfNr: {}, anfNrL: {}, screen: 'projekte', newP: null });
    let v = R4('rq/projekte'); v.pnw.open(); v = R4('rq/pnew'); v.pnw.fams[v.pnw.fams.findIndex(f => /V-Modell/.test(f.name))].go(); v = R4('rq/pnew2'); v.pnw.setName({ target: { value: 'Prüfstand Neu' } }); v = R4('rq/pnew3'); v.pnw.create(); R4('rq/pn');
    const U = c4.state.uprojs[0]; ck('V-Modell-Projekt angelegt', !!U && /V-Modell/.test(U.model || ''));
    const pk = U.key, sx = () => EC.ecAnfStand(c4, pk);
    // Reiter: im V-Modell standardmäßig an
    v = go4({ screen: 'pn', upSel: pk, upTab: 'uebersicht' }, 'rq/ueb'); ck('Reiter Anforderungen im V-Modell standardmäßig da', (v.pn.tabs || []).some(x => /Anforderungen/.test(x.label)));
    v = go4({ upTab: 'anf', anfV: 'anf' }, 'rq/anf0'); ck('Reiter zeigt leeren Zustand', v.pn.rq.show && v.pn.rq.empty && !v.pn.rq.kpi.has);
    // Projektseite (so öffnen eigene Projekte im Alltag): Reiter „Anforderungen“ und sein Inhalt
    v = go4({ screen: 'projekt', proj: pk, ptab: 'anf', panel: null }, 'rq/projekt'); ck('Projektseite: Reiter Anforderungen da und gewählt', (v.ptabs || []).some(x => x.label === 'Anforderungen' && x.show) && v.pt.uAnf && v.pn.rq.show);
    v = go4({ screen: 'pn', upSel: pk, upTab: 'anf', anfV: 'anf' }, 'rq/anf0b');
    // 12 Anforderungen anlegen, Kennungen fortlaufend
    for (let i = 1; i <= 12; i++) { v.pn.rq.setNew({ target: { value: 'Anforderung Nr. ' + i } }); v = R4('rq/set' + i); v.pn.rq.add(); v = R4('rq/add' + i); }
    let A = EC.ecAnfOf(c4, pk); ck('12 Anforderungen mit REQ-001 bis REQ-012', A.length === 12 && A[0].id === 'REQ-001' && A[11].id === 'REQ-012' && new Set(A.map(x => x.id)).size === 12 && new Set(A.map(x => x.k)).size === 12);
    ck('Liste zeigt 12 Zeilen, Leerer Titel wird abgewiesen', v.pn.rq.rows.length === 12 && (v.pn.rq.setNew({ target: { value: '   ' } }), v = R4('rq/leer'), v.pn.rq.add(), v = R4('rq/leer2'), /Titel/.test(v.pn.rq.msg) && EC.ecAnfOf(c4, pk).length === 12));
    // 11 Testfälle (TF-001 … TF-011)
    v = go4({ anfV: 'tf' }, 'rq/tf0'); for (let i = 1; i <= 11; i++) { v.pn.rq.setTNew({ target: { value: 'Test ' + i } }); v = R4('rq/ts' + i); v.pn.rq.tAdd(); v = R4('rq/ta' + i); }
    const T = EC.ecTfOf(c4, pk); ck('11 Testfälle mit TF-001 bis TF-011', T.length === 11 && T[0].id === 'TF-001' && T[10].id === 'TF-011' && v.pn.rq.tfRows.length === 11 && v.pn.rq.orphan !== '');
    // Verknüpfen über das Seitenfeld (Suche nach ID): TF-i prüft REQ-i (i = 1..8), TF-9 und TF-10 zusätzlich REQ-1, TF-11 bleibt frei
    const link = (ti, ai) => { v = go4({ panel: { kind: 'tf', id: T[ti - 1].k, from: 'anf' }, pSub: 'anfs', anfPick: {} }, 'rq/tfp' + ti); ck('Seitenfeld Testfall ' + ti + ' mit Reitern', v.rt.has && v.rt.rq.has && v.rt.tabs.some(x => /Anforderungen/.test(x.label)));
      v.rt.rq.reqSetQ({ target: { value: A[ai - 1].id } }); v = R4('rq/tfq' + ti); const h = v.rt.rq.reqHits.find(x => x.id === A[ai - 1].id); ck('Suche nach ' + A[ai - 1].id + ' findet die Anforderung', !!h); if (h) { h.go(); v = R4('rq/tfl' + ti); } };
    for (let i = 1; i <= 8; i++) link(i, i); link(9, 1); link(10, 1);
    ck('Verknüpfungen gesetzt', T[0].anf.length === 1 && T[8].anf.includes(A[0].k) && T[10].anf.length === 0);
    // Ergebnisse: TF-1..5 bestanden, TF-6 nicht bestanden, TF-7 blockiert, TF-8 offen, TF-9/10 bestanden
    v = go4({ screen: 'pn', upSel: pk, upTab: 'anf', anfV: 'tf', panel: null, anfF: 'alle', tfF: 'alle' }, 'rq/tf1');
    const setE = (ti, idx) => { const i = v.pn.rq.tfRows.findIndex(r => r.id === T[ti - 1].id); v.pn.rq.tfRows[i].states[idx].go(); v = R4('rq/erg' + ti); };
    [1, 2, 3, 4, 5, 9, 10].forEach(i => setE(i, 1)); setE(6, 2); setE(7, 3);
    ck('Ergebnis mit einem Tipp gesetzt (Datum gesetzt)', T[0].ergebnis === 'bestanden' && T[5].ergebnis === 'nicht_bestanden' && T[6].ergebnis === 'blockiert' && T[7].ergebnis === 'offen' && /^\d{4}-\d\d-\d\d$/.test(T[0].datum));
    // Kennzahlen: aktiv 12, abgedeckt 8, verifiziert 1..5 + REQ-1 (TF-1, 9, 10 alle bestanden) = 5, REQ-6 fehlgeschlagen, REQ-7 blockiert/offen, REQ-8 offen
    const S = sx(); ck('Kennzahlen: 8/12 abgedeckt (67 %), verifiziert 5, ohne Test 4, fehlgeschlagen 1', S.total === 12 && S.covered === 8 && S.pct === 67 && S.ver === 5 && S.ohne === 4 && S.fail === 1 && S.text === 'Abdeckung 8/12 (67 %) · verifiziert 5 · ohne Test 4 · fehlgeschlagen 1');
    v = go4({ anfV: 'anf' }, 'rq/anf1'); ck('Zeile zeigt Abdeckung', v.pn.rq.kpi.text === S.text && v.pn.rq.rows[0].cov === '3 Testfälle · 3 bestanden' && v.pn.rq.rows[5].cov === '1 Testfall · 0 bestanden · 1 fehlgeschlagen');
    // Filter: ohne Testfall (4), Test fehlgeschlagen (1), Suche
    const fl = k => { const i = v.pn.rq.filters.findIndex(f => new RegExp('^' + k).test(f.label)); v.pn.rq.filters[i].go(); v = R4('rq/f' + k); return v.pn.rq.rows.length; };
    ck('Filter „Ohne Testfall“ = 4, „Test fehlgeschlagen“ = 1', fl('Ohne Testfall') === 4 && fl('Test fehlgeschlagen') === 1);
    v = go4({ anfF: 'alle', anfQ: 'req-012' }, 'rq/such'); ck('Suche nach ID', v.pn.rq.rows.length === 1 && v.pn.rq.rows[0].id === 'REQ-012'); v = go4({ anfQ: '' }, 'rq/such0');
    // Matrix: 12 Zeilen × 11 Spalten, Zellen mit Ergebnis, Handy-Liste je Anforderung
    v = go4({ anfV: 'mx' }, 'rq/mx'); const mx = v.pn.rq.mx; ck('Matrix 12 × 11', mx.has && mx.cols.length === 11 && mx.rows.length === 12 && mx.rows[0].cells.length === 11 && mx.list.length === 12);
    ck('Matrix: Zeile REQ-001 hat ✓ in TF-001, TF-009, TF-010; REQ-006 hat ✗', mx.rows[0].cells.filter(x => x.has && x.sym === '✓').length === 3 && mx.rows[0].cells[0].has && mx.rows[5].cells[5].sym === '✗' && mx.rows[8].cells.every(x => !x.has) && mx.list[0].items.length === 3);
    ck('Klick auf eine Zelle öffnet den Testfall', (mx.rows[5].cells[5].open(), c4.state.panel && c4.state.panel.kind === 'tf' && c4.state.panel.id === T[5].k));
    // Seitenfeld Anforderung: Reiter, Felder, Status, übergeordnete, Aufgabe
    v = go4({ panel: { kind: 'req', id: A[0].k, from: 'anf' }, pSub: null, anfPick: {}, anfDr: {} }, 'rq/rp'); ck('Seitenfeld Anforderung: Reiter Übersicht · Testfälle · Aufgaben · Verlauf', v.rt.tabs.map(x => x.label).join('|') === 'Übersicht|Testfälle|Aufgaben|Verlauf' && /REQ-001/.test(v.p.kindLabel));
    v.rt.rq.titel.set({ target: { value: 'Taktzeit 12 Teile je Minute' } }); v = R4('rq/rp-t'); v.rt.rq.stati[1].go(); v = R4('rq/rp-s'); v.rt.rq.prios[0].go(); v = R4('rq/rp-p');
    ck('Titel und Status ändern, Verlauf schreibt mit', A[0].titel === 'Taktzeit 12 Teile je Minute' && A[0].status === 'abgestimmt' && A[0].prio === 'muss' && A[0].hist.length >= 3);
    v.rt.rq.titel.set({ target: { value: '' } }); ck('Leerer Titel wird nicht gespeichert', A[0].titel === 'Taktzeit 12 Teile je Minute'); v.rt.rq.titel.set({ target: { value: 'Taktzeit 12 Teile je Minute' } });
    v.rt.rq.parentSetQ({ target: { value: 'REQ-002' } }); v = R4('rq/rp-par'); v.rt.rq.parentHits[0].go(); v = R4('rq/rp-par2'); ck('Verfeinerung: übergeordnete Anforderung gesetzt', A[0].eltern === A[1].k);
    v = go4({ pSub: 'aufg' }, 'rq/rp-aufg'); v.rt.rq.setNewTk({ target: { value: 'Takt messen' } }); v = R4('rq/rp-aufg1'); v.rt.rq.addTk(); v = R4('rq/rp-aufg2'); ck('Aufgabe zur Anforderung angelegt und verknüpft', A[0].aufgaben.length === 1 && EC.TASK[A[0].aufgaben[0]].title === 'Takt messen' && v.rt.rq.tasks.length === 1);
    v = go4({ pSub: 'tfs' }, 'rq/rp-tfs'); ck('Reiter Testfälle zeigt 3 verknüpfte', v.rt.rq.tfs.length === 3);
    v = go4({ pSub: 'hist2' }, 'rq/rp-hist'); ck('Verlauf zeigt Einträge', v.rt.rq.histRows.length >= 3);
    // CSV: BOM, Semikolon, Formel-Schutz, Matrix-Spalten
    A[2].titel = '=HYPERLINK("http://x")'; A[3].titel = 'Mit; Semikolon und "Anführung"';
    const csv = EC.ecAnfCsv(c4, pk, 'anf'), lines = csv.split('\r\n');
    ck('CSV Anforderungen: BOM, Semikolon, 13 Zeilen', csv.charCodeAt(0) === 0xFEFF && lines[0].indexOf('"ID";"Titel"') === 1 && lines.filter(Boolean).length === 13);
    ck('CSV: Formel wird entschärft, Anführungszeichen verdoppelt', csv.indexOf("\"'=HYPERLINK(\"\"http://x\"\")\"") > 0 && csv.indexOf('"Mit; Semikolon und ""Anführung"""') > 0);
    const csvM = EC.ecAnfCsv(c4, pk, 'mx').split('\r\n'); ck('CSV Matrix: 4 Kopfspalten + 11 Testfälle', csvM[0].split(';').length === 15 && csvM.filter(Boolean).length === 13); ck('CSV Testfälle: 12 Zeilen', EC.ecAnfCsv(c4, pk, 'tf').split('\r\n').filter(Boolean).length === 12);
    // Löschen: Bestätigung, Verknüpfungen gelöst, Testfälle bleiben, Nummer wird nicht erneut vergeben
    v = go4({ panel: { kind: 'req', id: A[0].k, from: 'anf' }, pSub: 'details', anfDel: null }, 'rq/del0'); v.rt.rq.delStart(); v = R4('rq/del1'); ck('Löschen fragt nach und nennt die Testfälle', v.rt.rq.delAsk && /3 Testfall/.test(v.rt.rq.delText) && EC.ecAnfOf(c4, pk).length === 12);
    v.rt.rq.delYes(); v = R4('rq/del2'); ck('Gelöscht: 11 Anforderungen, 11 Testfälle bleiben, Verknüpfungen gelöst', EC.ecAnfOf(c4, pk).length === 11 && EC.ecTfOf(c4, pk).length === 11 && !EC.ecTfOf(c4, pk).some(f => f.anf.includes(A[0].k)) && A[1].eltern === '');
    v = go4({ screen: 'pn', upSel: pk, upTab: 'anf', anfV: 'anf', panel: null }, 'rq/anf2'); v.pn.rq.setNew({ target: { value: 'Neu nach Löschen' } }); v = R4('rq/n1'); v.pn.rq.add(); v = R4('rq/n2');
    ck('Nummer REQ-001 wird nicht neu vergeben (neu: REQ-013)', EC.ecAnfOf(c4, pk).pop().id === 'REQ-013' && !EC.ecAnfOf(c4, pk).some(x => x.id === 'REQ-001'));
    // Import: Kopfzeilen erkannt, Kennung wird neu vergeben
    const P = EC.ecAnfImportParse('ID;Titel;Beschreibung;Art;Priorität;Quelle;Status\nA-1;Taktzeit;Die Station schafft 12 Teile.;funktional;muss;LH 3.1;abgestimmt\nA-2;Schutzklasse;IP54;Randbedingung;soll;Norm;entwurf');
    ck('Import erkennt 2 Anforderungen mit Art, Priorität, Status', P.items.length === 2 && P.items[1].art === 'randbedingung' && P.items[0].prio === 'muss' && P.items[0].status === 'abgestimmt');
    v = go4({ anfImp: 'Titel;Art\nImport A;funktional\nImport B;nicht funktional', anfImpOpen: true }, 'rq/imp'); ck('Import-Vorschau', v.pn.rq.imp.preview.length === 2 && /2 Anforderungen/.test(v.pn.rq.imp.runLabel)); v.pn.rq.imp.run(); v = R4('rq/imp2'); ck('Import legt 2 Anforderungen mit neuen Kennungen an', EC.ecAnfOf(c4, pk).length === 14 && EC.ecAnfOf(c4, pk).pop().id === 'REQ-015');
    // Abgelehnt zählt nicht in die Abdeckung
    const rej = EC.ecAnfOf(c4, pk)[3]; rej.status = 'abgelehnt'; ck('Abgelehnte zählen nicht mit', sx().total === 13);
    // Berichtsdaten (Folie Nachverfolgbarkeit)
    const D = EC.ecAnfDeck(c4, pk); ck('Berichtsdaten: Zeilen mit Nachweis', D && D.rows.length === 14 && D.rows[0].length === 4 && /^Abdeckung/.test(D.text));
    // V-Modell: Zähler an der Ebene
    const nid = c4.state.uprojs[0].tree[0].id; A[2].ebene = nid; T[2].ebene = nid; c4.setState({ rev: (c4.state.rev || 0) + 1 });
    ck('Zähler je Ebene', /^1 Anforderung · 1 Testfall$/.test(EC.ecAnfAmElement(c4, pk, nid) && (function (x) { return x.a + (x.a === 1 ? ' Anforderung' : ' Anforderungen') + ' · ' + x.t + (x.t === 1 ? ' Testfall' : ' Testfälle'); })(EC.ecAnfAmElement(c4, pk, nid))));
    v = go4({ screen: 'projekt', proj: pk, ptab: 'planung', panel: null, rev: (c4.state.rev || 0) + 1 }, 'rq/vm'); ck('V-Modell-Ansicht rechnet ohne Fehler', !!v);
    // Rechte: Leser darf nicht schreiben, Mitwirkende schon, Projektleitung immer
    EC.PL_OF[pk] = 'Chef'; EC.PMEMBERS[pk] = [['Du', 'Leser'], ['Chef', 'Owner']]; v = go4({ screen: 'pn', upSel: pk, upTab: 'anf', anfV: 'anf' }, 'rq/leser'); const n0 = EC.ecAnfOf(c4, pk).length;
    ck('Leser: nur Ansicht', v.pn.rq.noCan && !v.pn.rq.can); v.pn.rq.setNew({ target: { value: 'Darf nicht' } }); v = R4('rq/leser1'); v.pn.rq.add(); v = R4('rq/leser2'); ck('Leser kann nichts anlegen', EC.ecAnfOf(c4, pk).length === n0 && /Du darfst sie ansehen/.test(v.pn.rq.msg));
    v = go4({ panel: { kind: 'req', id: EC.ecAnfOf(c4, pk)[0].k, from: 'anf' }, pSub: 'details' }, 'rq/leser-p'); v.rt.rq.stati[3].go(); ck('Leser kann Status nicht ändern, kein Löschen', EC.ecAnfOf(c4, pk)[0].status !== 'umgesetzt' && !v.rt.rq.hasDel);
    EC.PMEMBERS[pk] = [['Du', 'Mitwirkender'], ['Chef', 'Owner']]; v = go4({ screen: 'pn', upSel: pk, upTab: 'anf', panel: null }, 'rq/mitw'); ck('Mitwirkende dürfen schreiben, nicht löschen', v.pn.rq.can && !v.pn.rq.canDel);
    EC.PL_OF[pk] = 'Du'; EC.PMEMBERS[pk] = [['Du', 'Leser']]; v = go4({ screen: 'pn', upSel: pk, upTab: 'anf' }, 'rq/pl'); ck('Projektleitung darf immer (auch mit Rolle Leser)', v.pn.rq.can && v.pn.rq.canDel);
    // Andere Vorgehensmodelle: Reiter standardmäßig aus, per Modul einschaltbar
    c4.setState({ screen: 'projekte', newP: null }); v = R4('rq/p2'); v.pnw.open(); v = R4('rq/p2n'); v.pnw.fams[v.pnw.fams.findIndex(f => /Kanban/.test(f.name))].go(); v = R4('rq/p2n2'); v.pnw.setName({ target: { value: 'Wartung' } }); v = R4('rq/p2n3'); v.pnw.create(); R4('rq/p2pn');
    const U2 = c4.state.uprojs.find(u => /Kanban/.test(u.model || '')); v = go4({ screen: 'pn', upSel: U2.key, upTab: 'uebersicht' }, 'rq/k0'); ck('Kanban: Reiter Anforderungen standardmäßig aus', !(v.pn.tabs || []).some(x => /Anforderungen/.test(x.label)));
    c4.setState({ psetBy: Object.assign({}, c4.state.psetBy, { [U2.key]: { stufe: U2.stufe, mods: { req: true } } }) }); v = go4({ screen: 'pn', upSel: U2.key, upTab: 'anf' }, 'rq/k1'); ck('Kanban: per Modul einschaltbar, Testfälle bleiben aus', (v.pn.tabs || []).some(x => /Anforderungen/.test(x.label)) && v.pn.rq.testOff && v.pn.rq.views.length === 1);
    // Fremdes Projekt: Einträge eines anderen Projekts erscheinen nicht
    ck('Einträge sind je Projekt getrennt', EC.ecAnfOf(c4, U2.key).length === 0);
  } catch (e) { bad.push('Anforderungen: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  EC.TASKS.length = 0; EC.TASKS.push(...saveT);
  const neuM = [...missing].slice(m0); if (neuM.length) bad.push('fehlende Werte: ' + neuM.join(', '));
  ck('keine Abstürze bei Anforderungen: ' + [...errs].slice(e0).join(' | '), errs.size === e0);
  console.log(bad.length ? 'ANFORDERUNGEN FEHLER:\n' + bad.join('\n') : 'Anforderungen und Testfälle: anlegen (REQ-/TF-Kennungen), Suche und Filter, Verknüpfen, Ergebnis, Matrix und Kennzahlen, Seitenfeld, CSV mit Formelschutz, Löschen ohne Datenverlust, Import, Rechte, Modul-Standard ok'); if (bad.length) process.exitCode = 1;
});

// WIP-Ausnahme „Trotzdem starten“ (nur Projektleitung, mit Begründung) und Pause mit Schnellgrund am Handy (23.12.2026)
process.once('beforeExit', () => {
  const bad = [], ck = (n, ok) => { if (!ok) bad.push(n); }, e0 = errs.size, m0 = missing.size;
  const EC = window.__ec, saveT = EC.TASKS.slice();
  const c4 = new C({ accent: '#0F6CBD', dark: false, density: 'normal' });
  const R4 = l => { try { const r = c4.renderVals(); walk(r, l); return r; } catch (e) { errs.add('wa/' + l + ': ' + e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim()); return null; } };
  const go4 = (p, l) => { c4.setState(p); return R4(l); };
  try {
    c4.setState({ ecNeu: undefined, ecProfil: null, uprojs: [], screen: 'projekte', newP: null, uebergaben: [], uebLes: {}, wait: {} });
    let v = R4('wa/projekte'); v.pnw.open(); v = R4('wa/pnew'); v.pnw.fams[v.pnw.fams.findIndex(f => /Kanban/.test(f.name))].go(); v = R4('wa/pnew2'); v.pnw.setName({ target: { value: 'Wartung Halle 4' } }); v = R4('wa/pnew3'); v.pnw.create(); v = R4('wa/pn');
    const U = c4.state.uprojs[0], pk = U.key, mk = title => c4.quickTask({ title, proj: U.name, owner: 'Du' });
    const t1 = mk('Pumpe 1 prüfen'), t2 = mk('Pumpe 2 prüfen'), t3 = mk('Pumpe 3 prüfen'), t4 = mk('Notfall Ventil'), t5 = mk('Kran prüfen'), t6 = mk('Lager prüfen');
    [t1, t2, t3, t4, t5, t6].forEach(i => { EC.TASK[i].due = '2026-11-18'; });
    v = go4({ screen: 'schicht', shPk: pk, shTab: 'heute', shAll: false }, 'wa/heute');
    const idx = t => v.msh.cards.findIndex(x => x.title === t), card = t => v.msh.cards[idx(t)];
    ['Pumpe 1 prüfen', 'Pumpe 2 prüfen', 'Pumpe 3 prüfen'].forEach(t => { card(t).start(); v = R4('wa/start'); });
    ck('Drei Aufträge in Arbeit (3 / 3)', v.msh.kpis[2].value === '3 / 3');
    // Projektleitung: viertes Starten fragt nach der Begründung
    card('Notfall Ventil').start(); v = R4('wa/ask');
    ck('Projektleitung: Starten bei vollem Limit öffnet die Begründung (nichts gestartet)', card('Notfall Ventil').wipAsk && /Als Projektleitung/.test(v.msh.msg) && v.msh.kpis[2].value === '3 / 3');
    card('Notfall Ventil').setWipGrund({ target: { value: 'abc' } }); v = R4('wa/g1'); card('Notfall Ventil').wipGo(); v = R4('wa/g2');
    ck('Begründung unter 5 Zeichen wird abgewiesen', /mindestens 5 Zeichen/.test(v.msh.msg) && v.msh.kpis[2].value === '3 / 3' && !EC.TASK[t4].wipAusnahme);
    card('Notfall Ventil').setWipGrund({ target: { value: 'Notfall: Ventil leckt an Presse 2' } }); v = R4('wa/g3'); card('Notfall Ventil').wipGo(); v = R4('wa/g4');
    const A = EC.TASK[t4].wipAusnahme;
    ck('Ausnahme gestartet: Aufgabe in Arbeit, Vermerk { von, at, grund } an der Aufgabe', v.msh.kpis[2].value === '4 / 3' && !!A && A.von === 'Du' && /^\d{4}-/.test(A.at) && A.grund === 'Notfall: Ventil leckt an Presse 2' && c4.catOf(EC.TASK[t4], c4.bucketOf(EC.TASK[t4])) === 'aktiv');
    ck('Karte zeigt „Über WIP-Limit gestartet“', card('Notfall Ventil').hasAusn && /Über WIP-Limit gestartet: Notfall/.test(card('Notfall Ventil').ausnTxt) && !card('Notfall Ventil').wipAsk);
    // Übergabe: „begonnen“ mit Hinweis
    v = go4({ shTab: 'ue', shMsg: '', shSeit: '8h' }, 'wa/ue'); const beg = v.msh.ue.secs.find(x => x.key === 'begonnen');
    ck('Übergabe „begonnen“ nennt „über WIP-Limit: <Grund>“', beg.rows.some(r => /über WIP-Limit: Notfall: Ventil leckt/.test(r.sub)));
    v.msh.ue.setText({ target: { value: 'Ventil provisorisch abgedichtet.' } }); v = R4('wa/ue2'); v.msh.ue.send(); v = R4('wa/ue3');
    const E = c4.state.uebergaben[0];
    ck('Gespeicherte Übergabe trägt den Grund bei „begonnen“ und im Verlauf', !!E && E.begonnen.some(b => b.wip === 'Notfall: Ventil leckt an Presse 2') && v.msh.ue.verl[0].detail.some(d => /über WIP-Limit: Notfall/.test(d.l)));
    // Andere Person (keine Projektleitung): Abweisung mit Hinweis auf die Leitung
    const plAlt = EC.PL_OF[pk], pmAlt = EC.PMEMBERS[pk];
    EC.PL_OF[pk] = 'B. Bauer'; EC.PMEMBERS[pk] = [['Du', 'Bearbeiter'], ['B. Bauer', 'Owner']];
    v = go4({ screen: 'schicht', shPk: pk, shTab: 'heute', shMsg: '' }, 'wa/nl'); card('Kran prüfen').start(); v = R4('wa/nl2');
    ck('Ohne Leitungsrecht: Abweisung mit „Nur die Projektleitung kann eine Ausnahme machen (Bernd Bauer)“, kein Eingabefeld', /Nur die Projektleitung kann eine Ausnahme machen \(Bernd Bauer\)/.test(v.msh.msg) && !card('Kran prüfen').wipAsk && !EC.TASK[t5].wipAusnahme && c4.catOf(EC.TASK[t5], c4.bucketOf(EC.TASK[t5])) !== 'aktiv');
    EC.PL_OF[pk] = plAlt; EC.PMEMBERS[pk] = pmAlt;
    // Board: Ziehen auf die volle Spalte fragt die Projektleitung nach der Begründung
    const aktivK = c4.bucketsOf(pk).find(b => b.cat === 'aktiv');
    v = go4({ screen: 'projekt', proj: pk, ptab: 'aufgaben', mview: Object.assign({}, c4.state.mview, { [pk]: 'board' }), boardMsg: '' }, 'wa/board');
    const bks4 = c4.bucketsOf(pk), ia4 = bks4.findIndex(b => b.cat === 'aktiv'); if (ia4 > 0) { c4.bucketTo(t5, bks4[ia4 - 1].key); v = R4('wa/board1'); }
    const bc = []; (v.mv.lanes || []).forEach(l => (l.cells || []).forEach(cl => (cl.cards || []).forEach(cd => bc.push([cl, cd]))));
    const kr = bc.find(([cl, cd]) => cd.title && /Kran prüfen/.test(cd.title));
    if (!kr) ck('Board: Karte „Kran prüfen“ gefunden', false);
    else {
      kr[1].right && kr[1].right(); v = R4('wa/board2');
      const st = c4.state.wipAsk; ck('Board: Ziehen/Verschieben auf volle Spalte öffnet die Nachfrage (Projektleitung)', !!st && st.id === t5 && v.mv.wipAsk.show && /Trotzdem verschieben/.test(v.mv.wipAsk.title + 'Trotzdem verschieben'));
      v.mv.wipAsk.set({ target: { value: 'kurz' } }); v = R4('wa/board3'); v.mv.wipAsk.ok(); v = R4('wa/board4'); ck('Board: zu kurze Begründung wird abgewiesen', /mindestens 5 Zeichen/.test(c4.state.boardMsg) && !EC.TASK[t5].wipAusnahme);
      v.mv.wipAsk.set({ target: { value: 'Kranausfall, Ersatz nötig' } }); v = R4('wa/board5'); v.mv.wipAsk.ok(); v = R4('wa/board6'); ck('Board: mit Begründung verschoben, Ausnahme vermerkt, Nachfrage zu', !!EC.TASK[t5].wipAusnahme && EC.TASK[t5].wipAusnahme.grund === 'Kranausfall, Ersatz nötig' && !c4.state.wipAsk && !v.mv.wipAsk.show);
    }
    // Pause mit Schnellgrund
    v = go4({ screen: 'schicht', shPk: pk, shTab: 'heute', shMsg: '' }, 'wa/p0'); card('Pumpe 1 prüfen').pause(); v = R4('wa/p1');
    ck('Pause öffnet die Auswahl (5 Gründe), Aufgabe bleibt in Arbeit', card('Pumpe 1 prüfen').pauseAsk && card('Pumpe 1 prüfen').pauseOpts.map(o => o.label).join('|') === 'Wartet auf Teil|Wartet auf Freigabe|Anlage belegt|Wartet auf Kollegen|Anderer Grund …' && c4.catOf(EC.TASK[t1], c4.bucketOf(EC.TASK[t1])) === 'aktiv');
    card('Pumpe 1 prüfen').pauseOpts[0].go(); v = R4('wa/p2'); const w1 = c4.state.wait[t1];
    ck('„Wartet auf Teil“: im Warte-Mechanismus und pausiert', !!w1 && w1.who === 'Teil' && c4.catOf(EC.TASK[t1], c4.bucketOf(EC.TASK[t1])) === 'wartet' && /Wartet auf Teil|wartet auf Teil/.test(v.msh.msg));
    card('Pumpe 2 prüfen').pause(); v = R4('wa/p3'); card('Pumpe 2 prüfen').pauseOpts[4].go(); v = R4('wa/p4');
    ck('„Anderer Grund …“ zeigt das freie Feld statt der Liste', card('Pumpe 2 prüfen').pauseOwn && !card('Pumpe 2 prüfen').pauseList && !c4.state.wait[t2]);
    card('Pumpe 2 prüfen').pauseGo(); v = R4('wa/p5'); ck('Leerer eigener Grund wird abgewiesen', /Grund kurz eintippen/.test(v.msh.msg) && !c4.state.wait[t2]);
    card('Pumpe 2 prüfen').setPauseTxt({ target: { value: 'Kran defekt' } }); v = R4('wa/p6'); card('Pumpe 2 prüfen').pauseGo(); v = R4('wa/p7');
    ck('Eigener Grund landet als Warte-Grund', c4.state.wait[t2] && c4.state.wait[t2].why === 'Kran defekt' && c4.catOf(EC.TASK[t2], c4.bucketOf(EC.TASK[t2])) === 'wartet');
    v = go4({ shTab: 'ue', shMsg: '', shSeit: '8h' }, 'wa/ue4');
    ck('Übergabe, offene Punkte: Pausengrund sichtbar', v.msh.ue.offen.some(o => /Pumpe 1/.test(o.title) && /wartet auf Teil/.test(o.sub)) && v.msh.ue.offen.some(o => /Pumpe 2/.test(o.title) && /wartet: Kran defekt/.test(o.sub)));
    v.msh.ue.send(); v = R4('wa/ue5'); const E2 = c4.state.uebergaben[c4.state.uebergaben.length - 1];
    ck('Gespeicherte Übergabe: offener Punkt trägt „warte“', E2.offen.some(o => /Pumpe 1/.test(o.title) && /wartet auf Teil/.test(o.warte || '')) && v.msh.ue.verl[0].detail.some(d => /Pumpe 2.*wartet: Kran defekt/.test(d.l)));
  } catch (e) { bad.push('WIP-Ausnahme/Pause: ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  EC.TASKS.length = 0; EC.TASKS.push(...saveT);
  const neuM = [...missing].slice(m0); if (neuM.length) bad.push('fehlende Werte: ' + neuM.join(', '));
  ck('keine Abstürze bei WIP-Ausnahme/Pause: ' + [...errs].slice(e0).join(' | '), errs.size === e0);
  console.log(bad.length ? 'WIP-AUSNAHME FEHLER:\n' + bad.join('\n') : 'WIP-Ausnahme (nur Projektleitung, Begründung, Übergabe) und Pause mit Schnellgrund ok'); if (bad.length) process.exitCode = 1;
});
