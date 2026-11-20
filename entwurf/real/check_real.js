// Prüft die gebaute echte App (web/app.js + web/index.html) ohne Browser:
// jeder Bildschirm wird mit leeren Daten berechnet; Abstürze und fehlende Werte im Template werden gemeldet.
// Aufruf (ohne Node): ELECTRON_RUN_AS_NODE=1 Code.exe entwurf/real/check_real.js web
const fs = require('fs'), vm = require('vm'), path = require('path');
const WEB = process.argv[2] || 'web';
global.window = global; global.EC_REAL = true; global.EC_TODAY = '2026-11-18'; global.addEventListener = () => {};
const users = [{ id: 'u1', name: 'Anna Admin', kuerzel: 'A. Admin', email: 'a@x.de', rolle: 'admin' }, { id: 'u2', name: 'Bernd Bauer', kuerzel: 'B. Bauer', email: 'b@x.de', rolle: 'nutzer' }];
window.EC_USERS = users.map(u => Object.assign({ ich: u.id === 'u1' }, u));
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
if (x) { try { c.openTask(x.id, 'pn'); R('aufgabe'); ['details', 'dateien', 'zeit', 'kosten', 'verlauf'].forEach(p => go({ pSub: p }, 'aufgabe/' + p)); } catch (e) { fails++; errs.add('Aufgabe: ' + e.message); } }
go({ panel: null, screen: 'start' }, 'start2');
['tag', 'aufgaben'].forEach(t => go({ screen: 'arbeit', arbTab: t }, 'arbeit2/' + t));
console.log('Aufgaben:', window.__ec.TASKS.length, '| Projekte:', (c.state.uprojs || []).length);
console.log(errs.size ? 'ABSTÜRZE:\n' + [...errs].join('\n') : 'keine Abstürze');
console.log(demo.size ? 'BEISPIELDATEN SICHTBAR (' + demo.size + '):\n' + [...demo].slice(0, 400).join('\n') : 'keine Beispieldaten sichtbar');
console.log(missing.size ? 'FEHLENDE WERTE (' + missing.size + '):\n' + [...missing].slice(0, 60).join('\n') : 'keine fehlenden Werte');
