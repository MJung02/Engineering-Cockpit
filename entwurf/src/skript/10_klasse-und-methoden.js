
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { screen: 'start', ptab: 'uebersicht', panel: null, filter: 'alle', ampel: 'alle', expanded: { p2: true }, highlight: null, done: {}, sx: 1, sy: 0,
      lang: 'de', editDash: false, team: 'automatisierung', claimed: {}, inSel: 'i1', inFilter: 'alle', read: {}, result: {}, raci: RACI_INIT.map(r => r.slice()), akv: 'tabelle',
      kb: (() => { const o = {}; KB.forEach(k => { o[k.id] = k.col; }); return o; })(), lane: 'keine', kbMsg: '',
      proj: 'sm42', sview: 'zyklus', order: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'],
      sst: { s1: 'Done', s2: 'Review', s3: 'In Arbeit', s4: 'To Do' },
      acs: { s1: [true, true, true], s2: [true, true, false], s3: [true, false, false], s4: [false, false, false], s5: [false, false], s6: [false, false], s7: [false, false], s8: [], s9: [false, false] },
      plan5: [], boardMsg: '', accept: {}, goal: null, mood: null,
      rview: 'portfolio', rFilter: 'alle', pfAmp: 'alle', pfSort: '', pfGrp: 'keine', rMsg: '', rAuto: false, porder: ['sm42', 'rl2', 'pd', 'ih', 'mes', 'ets'],
      wcat: 'alle', wtag: null, wHelp: {}, wMsg: '',
      nt: { who: 'ich', person: 'M. Yilmaz', proj: 'Ohne Projekt', h: 4, due: TODAY_ISO, co: [], rep: 'nie', kind: 'aufgabe', title: '', ctx: null, parent: null, date: ecDatumOder('2026-11-27', 14), dur: 14, owner: 'Du', check: 'Konstruktionsfreigabe' },
      arbTab: 'aufgaben', panelW: 420, panelMax: false, descEdit: null, themeMode: 'system', accentOv: null, densOv: null, profMsg: '', prof: { title: 'Projektingenieur Automatisierung', site: 'Werk 1', phone: '+49 2722 62-0', pic: '#5B2D90', photo: false, levels: { 'TIA Portal': 3, 'Safety': 3, 'KUKA': 1, 'Profinet': 2, 'WinCC': 2, 'Projektmanagement': 3 }, extra: [], certs: [['Safety-Schulung (TÜV)', '2027-01-05']], hours: 35, days: [true, true, true, true, true], share: 80, start: '07:00', deputy: 'S. Keller' }, notif: { mail: true, push: true, teams: false, digest: true, wochen: false, quiet: true, mention: true }, cal: { outlook: true, block: true, ical: false, fokusFree: true }, kiPref: { outlook: true, drafts: true, replies: true, mails: true, termine: true, status: true, wissen: true, team: true }, drState: {}, drSlot: {}, drMsg: '', drVar: {}, q: '', drIdx: 0, kmState: {}, kmIdx: 0, kmMsg: '', tpH: 'woche', tpKi: false, tdKi: false, tpW: 0, tpZoom: 'w1', teamAdd: {}, tdPlan: {}, tdSel: null, recurAdd: {}, pSub: 'details', akte: {}, akMsg: '', akTyp: 'Notiz', akH: 1, akD: 'heute', akWho: 'Du', akSup: 'Würth', akSupQ: '', supAdd: [], akView: null, akKind: 'Material', akAmt: '', akBeleg: false, nodeCo: { m42: ['T. Brandt'], m23: ['T. Brandt', 'L. Wagner'] }, invAdd: {}, coOv: { t12: ['L. Wagner'], t5: ['S. Keller'], t10: ['Du'], t3: ['S. Keller'] }, kiSkip: {},
      txt: {}, cmpOpen: null, cmpErr: null, reqTxt: {}, gateRes: {}, wait: { t2: { who: 'Lieferant', why: 'Angebot Servoantriebe, angefragt am 04.11.', until: '18.11.', since: '04.11.' }, t12: { who: 'L. Wagner', why: 'Überarbeiteter Pneumatikplan, Ventilinsel neu dimensionieren', until: '16.11.', since: '10.11.' } }, waitAsk: null, waitEdit: null, waitDraft: {}, comments: {}, pMsg: '',
      tplan: {}, tpSel: null, planOv: {}, dueTol: {}, dueWhy: {}, calMove: false, calPick: null, calMsg: '', dueReq: { t12: { from: '2026-11-12', to: '2026-11-19', why: 'Der überarbeitete Pneumatikplan kommt erst am 17.11. vom Konstrukteur.', by: 'S. Keller', pl: 'Du', st: 'offen', rule: '7 Tage später, ohne Freigabe gehen 3' } }, tpMsg: '', meetDay: {}, weekMsg: '', daySel: TODAY_ISO, daySel2: null, dayMsg: '', dayPlan: { TODAY_ISO: [{ id: 't2', start: 7, h: 0.5 }, { id: 't3', start: 8.5, h: 1 }] }, ovBy: {}, ovEdit: false, kiSum: {}, kiUse: { mail: true, status: true, risiko: true, ll: true, sum: true }, sent: [], reqObj: {}, reqAns: {},
      aStep: 1, aClar: 1, aTech: 2, aTeams: { auto: true }, aEff: 1, aStartI: 1, aSent: false, aAnswered: false, aMsg: '',
      ztOpen: false, tl3: false, zt: { pl: 'M. Yilmaz', model: 'Scrum', vorlage: 'Scrum Standard', rank: 4 },
      adview: 'org', orgSel: 'auto', orgOf: Object.assign({}, ORG_INIT), orgMove: null, orgHist: [], adMsg: '',
      rem: { team: 1, extern: 2, zeit: 2, antrag: 5, gate: 2, anteil: 2 }, planF: 80, vtBy: 'S. Keller', vtSet: false,
      focus: { qual: 2, umwelt: 1, audit: 1, kosten: 3, prod: 2, ress: 1, entl: 1, arb: 1 }, aThemeSel: ['prod', 'entl'],
      mview: { arbeit: 'liste', sm42: 'board', sm42p: 'gantt', pd: 'liste', pdp: 'vmodel', rl2: 'board', rl2p: 'scrum', ih: 'kanban', ihp: 'gantt' }, bk: {}, fSort: [],
      blane: {}, verBy: {}, anf: [], tf: [], anfNr: {}, anfNrL: {}, verMode: null, vbOpen: {}, calP: {}, ownerOv: {}, dragOver: null, mvMsg: '', raciBy: {}, rev: 0,
      dOrder: ['aufgaben', 'fokus', 'eingang', 'projekte', 'last', 'woche'], dSize: {}, dHidden: {}, dashMsg: '', dH: {}, dExtra: [], dOpt: {}, dOptOpen: null, dNote: '', ibl: {}, iblOpen: false, detMode: 'popup', upAddK: 'phase', upDur: 28, upRole: {}, upAkv: {}, upRaci: {}, impRaw: '', impMap: {}, impOff: {}, impProj: 'SM42 Schraubstation', impMsg: '', impDone: false, impLast: null, blOn: true, blBy: {}, blMsg: '', crBy: {}, crNew: null, crMsg: '', chatMode: 'auto', chat: null, chatOpen: false, chatIn: '', kiToneBy: {}, kiNoteBy: {}, hist: {}, lnk: null, lnkOpen: false, lnkQ: '', lnkType: 'blockiert durch', delAsk: null, trash: [], trashOpen: false, trMsg: '', ko: null, koMsg: '', koErr: '', koEf: '', koUsR: '', koUsZ: '', koUsN: '', koOut: '', koRisk: '', nkKind: 'ms', nkName: '', nkWho: null, nkStartBy: {}, nkEndBy: {}, mvg: {}, svBy: {}, ntText: '', ntDue: '', ntWho: null, mvf: {}, mvfOpen: {}, lblNames: {}, propOpen: null, lbl: {}, lblEdit: false, chk: {}, chkNew: '', pplOpen: null, pplQ: '', newP: null, uprojs: [], upSel: null, upTab: 'uebersicht', upView: 'board', upGate: {}, psetBy: {}, userTpl: [], qa: null, qaText: '', qaDue: '', pnMsg: '', absAdd: [], absKind: 'Urlaub', absFrom: ecDatumOder('2026-12-21', 7), absTo: ecDatumOder('2026-12-23', 9), absMsg: '', absLast: null, absDone: {}, ntfOpen: false, ntfRead: {}, ntfF: 'alle', mtSel: 'mt2', mtNotes: {}, mtProt: {}, mtMsg: '',
      setSub: null, bucketsBy: {}, rightsBy: {}, rolesExtra: {}, rulesBy: {}, rb: { trig: 0, obj: 1, act: 0, to: 0 }, setMsg: '', asRole: 'Leser',
      moScreen: 'list', moSel: 'k7', moChecks: {}, moTimer: false, moBooked: 0, moPhoto: 0, moArt: 0, moDring: 0, moMsg: '', moMsgOk: true };
  }

  vStatus(v) { return this.nodeStatus(NODE[v.id]); }
  // Alle Hinweiszeilen („…Msg“) leeren: Beim Wechsel in ein anderes Projekt oder einen anderen Reiter soll keine Meldung aus dem vorigen Projekt stehen bleiben
  clearMsgs(extra) { const o = {}; Object.keys(this.state).forEach(k => { if (/Msg$/.test(k) && this.state[k]) o[k] = ''; }); return Object.assign(o, extra || {}); }
  openProject(key) { const st = PSTACEY[key] || [1, 0]; this.setState(this.clearMsgs({ verMode: false, boardMsg: '', screen: 'projekt', proj: key, ptab: 'uebersicht', panel: null, highlight: null, sx: st[0], sy: st[1] })); }
  kbColsOf() { return this.state.kbCols || KB_COLS; }
  kbSetCols(list, msg) { this.setState({ kbCols: list, kbMsg: msg || '', kbOk: true }); }
  kbNew(col, o) { const C = this.kbColsOf(), def = C.find(c => c[0] === col), inCol = Object.values(this.state.kb).filter(c => c === col).length;
    if (def && def[2] && inCol >= def[2]) return this.setState({ kbMsg: 'WIP-Limit „' + def[1] + '“ erreicht (' + inCol + ' von ' + def[2] + '). Neue Aufträge erst in „' + C[0][1] + '“ anlegen oder einen abschließen.', kbOk: false });
    const id = 'kn' + Date.now().toString(36), k = { id, type: o.type, title: o.title, anlage: o.anlage || '–', cls: o.exp ? 'Expedite' : 'Standard', owner: o.owner, col, age: 0 };
    KB.push(k); const x = { id: 'ik' + id, title: o.title, proj: 'Instandhaltung Halle 2', due: o.exp ? TODAY_ISO : '2026-11-20', bucket: 'Backlog', prio: o.exp ? 'Hoch' : 'Niedrig', owner: o.owner, mine: o.owner === 'Du', ms: null, kb: id, est: IH_EST[o.type] || 2, desc: o.type + ' an ' + (o.anlage || 'Anlage offen') + '. Serviceklasse: ' + k.cls + '.' };
    TASKS.push(x); TASK[x.id] = x;
    this.setState({ kb: Object.assign({}, this.state.kb, { [id]: col }), kbAdd: null, kbMsg: o.type + ' „' + o.title + '“ in „' + (def ? def[1] : col) + '“ angelegt' + (o.owner !== 'Du' ? ', zugewiesen an ' + o.owner : '') + '. Klick auf den Titel öffnet die Details.', kbOk: true, rev: (this.state.rev || 0) + 1 }); }
  moveKb(id, dir) {
    const order = this.kbColsOf().map(c => c[0]);
    const cur = this.state.kb[id], next = this.kbColsOf()[order.indexOf(cur) + dir];
    if (!next) return;
    const limit = next[2];
    const inCol = Object.values(this.state.kb).filter(c => c === next[0]).length;
    if (limit && inCol >= limit) {
      this.setState({ kbMsg: 'WIP-Limit „' + next[1] + '“ erreicht (' + inCol + ' von ' + limit + '). Erst einen Auftrag abschließen, dann neuen beginnen.', kbOk: false });
      return;
    }
    const kb = Object.assign({}, this.state.kb); kb[id] = next[0]; this.setState({ kb, kbMsg: '', kbOk: true });
  }
  moveStory(id, dir) {
    const cols = SB_COLS.map(c => c[0]);
    const cur = this.state.sst[id], idx = cols.indexOf(cur), next = cols[idx + dir];
    if (!next) return;
    if (next === 'Done' && !this.state.acs[id].every(Boolean)) {
      const open = this.state.acs[id].filter(x => !x).length;
      this.setState({ boardMsg: STORIES[id].key + ' kann nicht nach Done: ' + open + ' von ' + this.state.acs[id].length + ' Akzeptanzkriterien offen. Im Story-Panel abhaken.' });
      return;
    }
    const sst = Object.assign({}, this.state.sst); sst[id] = next; this.setState({ sst, boardMsg: '' });
  }

  theme() {
    const tm = (this.state && this.state.themeMode) || 'system';
    const dark = tm === 'dunkel' ? true : (tm === 'hell' ? false : !!this.props.dark);
    const accent = (this.state && this.state.accentOv) || (this.props.accent ?? '#0F6CBD');
    const t = dark
      ? { bg: '#1B1B1B', surface: '#262626', surface2: '#2E2E2E', border: '#3B3B3B', strong: '#8A8A8A', text: '#FFFFFF', muted: '#B3B3B3', track: '#3B3B3B', soft: accent + '33', hl: accent + '2E' }
      : { bg: '#F4F5F7', surface: '#FFFFFF', surface2: '#F7F7F8', border: '#E1E1E3', strong: '#8A8886', text: '#242424', muted: '#5E5E5E', track: '#E6E6E8', soft: accent + '1A', hl: accent + '14' };
    return { t, accent, accentText: dark ? '#9CC9F5' : accent, critC: dark ? '#D6B4F7' : '#6B2D8F' };  // critC: Kritischer Pfad im Gantt (violett, gestrichelt; nie rot, damit er nicht mit „überfällig“ verwechselt wird)
  }

  isDone(task) { if (!task) return false; if (task.story) return this.state.sst[task.story] === 'Done'; if (task.kb) return this.state.kb[task.kb] === 'erledigt'; const d = this.state.done[task.id]; return d === undefined ? task.bucket === 'Erledigt' : d; }
  bucketOf(task) { if (!task) return 'Backlog'; if (task.story) return task.ms ? SST_BUCKET[this.state.sst[task.story]] : 'Backlog'; if (task.kb) return KB_BUCKET[this.state.kb[task.kb]] || 'Backlog'; if (this.isDone(task)) { const o2 = this.state.bk[task.id]; return o2 && this.catOf(task, o2) === 'fertig' ? o2 : this.doneKey(task); } const o = this.state.bk[task.id]; if (o && this.bucketsOf(this.pkOf(task)).some(b => b.key === o)) return o; return task.bucket === 'Erledigt' ? 'Fokus' : task.bucket; }
  toggleFocus(id) {
    const x = TASK[id]; if (this.isDone(x)) return;
    if (x.story) return x.ms ? this.storyTo(x.story, this.bucketOf(x) === 'Fokus' ? 'To Do' : 'In Arbeit') : this.setState({ boardMsg: STORIES[x.story].key + ' liegt im Product Backlog.' });
    if (x.kb) return this.kbTo(x.kb, this.bucketOf(x) === 'Fokus' ? 'geplant' : 'arbeit');
    const bk = Object.assign({}, this.state.bk), inF = this.bucketOf(x) === 'Fokus';
    bk[id] = inF ? (x.bucket !== 'Fokus' && x.bucket !== 'Erledigt' ? x.bucket : 'Backlog') : 'Fokus';
    this.setState({ bk });
  }
  moveBucket(id, dir) {
    const B = this.bucketsOf(this.pkOf(TASK[id])).map(b => b.key), i = B.indexOf(this.bucketOf(TASK[id])) + dir;
    if (i >= 0 && i < B.length) this.bucketTo(id, B[i]);
  }
  bucketTo(id, b) {
    const x = TASK[id];
    if (x.story) return this.storyTo(x.story, { Backlog: 'To Do', Fokus: 'In Arbeit', 'Warten auf': 'Review', Erledigt: 'Done' }[b]);
    if (x.kb) return this.kbTo(x.kb, { Backlog: 'geplant', Fokus: 'arbeit', 'Warten auf': 'teile', Erledigt: 'erledigt' }[b]);
    const bk = Object.assign({}, this.state.bk), done = Object.assign({}, this.state.done), oldB = this.bucketName(x, this.bucketOf(x));
    done[id] = this.catOf(x, b) === 'fertig'; bk[id] = b; if (typeof ecKbTrack === 'function') ecKbTrack(this, x, b); if (done[id] && !x.doneAt) x.doneAt = TODAY_ISO_EC(); if (!done[id]) x.doneAt = null;
    this.setState({ bk, done }); this.logH('t:' + id, 'Bucket', oldB, this.bucketName(x, b)); if (typeof ecShStamp === 'function') ecShStamp(this, x, this.catOf(x, b));
    const bl = this.catOf(x, b) === 'aktiv' ? this.blockersOf(id) : []; if (bl.length) this.setState({ boardMsg: '⛔ „' + x.title + '“ ist blockiert durch ' + bl.map(o => '„' + TASK[o].title + '“').join(', ') + '. Trotzdem verschoben.', pMsg: '⛔ Blockiert durch ' + bl.map(o => this.kenn(TASK[o])).join(', ') + '.' });
    if (this.catOf(x, b) === 'wartet' && !(this.state.wait || {})[id]) { const sc = this.state.screen; this.setState({ waitAsk: id, pMsg: '', panel: { kind: 'task', id, from: sc === 'projekt' ? 'aufgaben' : sc } }); }
  }
  storyTo(sid, col) {
    if (!(sid in this.state.sst)) return this.setState({ boardMsg: STORIES[sid].key + ' liegt im Product Backlog. Über die Sprint-Planung in den Sprint holen.' });
    if (this.state.sst[sid] === col) return;
    if (col === 'Done' && !this.state.acs[sid].every(Boolean)) {
      const open = this.state.acs[sid].filter(x => !x).length;
      return this.setState({ boardMsg: STORIES[sid].key + ' kann nicht nach Done: ' + open + ' von ' + this.state.acs[sid].length + ' Akzeptanzkriterien offen. Im Story-Panel abhaken.' });
    }
    const sst = Object.assign({}, this.state.sst); sst[sid] = col; this.setState({ sst, boardMsg: '' });
  }
  kbTo(kid, col) {
    if (this.state.kb[kid] === col) return;
    const def = this.kbColsOf().find(c => c[0] === col), lim = def && def[2], inCol = Object.values(this.state.kb).filter(c => c === col).length;
    if (lim && inCol >= lim) return this.setState({ kbMsg: 'WIP-Limit „' + def[1] + '“ erreicht (' + inCol + ' von ' + lim + '). Erst einen Auftrag abschließen, dann neuen beginnen.', kbOk: false });
    const kb = Object.assign({}, this.state.kb); kb[kid] = col; this.setState({ kb, kbMsg: '', kbOk: true });
  }
  ganttStart(id, mode) { return e => { this._gd = { id, mode, x0: e.clientX }; try { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ältere Browser */ } if (e.stopPropagation) e.stopPropagation(); }; }
  ganttOver() { return e => { if (this._gd && e && e.preventDefault) e.preventDefault(); }; }
  ganttDrop(span) {
    return e => {
      if (e && e.preventDefault) e.preventDefault();
      const g = this._gd; this._gd = null; if (!g) return;
      const w = e.currentTarget && e.currentTarget.getBoundingClientRect ? e.currentTarget.getBoundingClientRect().width : 0;
      if (w) this.shiftNode(g.id, g.mode, Math.round((e.clientX - g.x0) / w * span));
    };
  }
  drawDeps() { try { const deps = this.depsOf(); document.querySelectorAll('[data-gantt]').forEach(c => { const old = c.querySelector(':scope > svg.ec-deps'); if (old) old.remove(); const cr = c.getBoundingClientRect(); if (!cr.width) return;
      const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'ec-deps'); svg.setAttribute('width', c.scrollWidth); svg.setAttribute('height', c.scrollHeight); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;overflow:visible;z-index:2';
      svg.innerHTML = '<defs><marker id="ecArr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#0F6CBD"/></marker><marker id="ecArrR" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#C50F1F"/></marker></defs>'; let n = 0;
      const vis = id => { let x = id; while (x) { const el = c.querySelector('[data-nid="' + x + '"]'); if (el && el.offsetParent) return el; x = PARENT[x]; } return null; }, seenP = new Set();
      Object.keys(deps).forEach(sid => (deps[sid] || []).forEach(pid => { const a = vis(pid), b = c.querySelector('[data-nid="' + sid + '"]'); if (!a || !b || !b.offsetParent || a === b || b.contains(a) || a.contains(b)) return; const key = (a.getAttribute('data-nid') || '') + '>' + sid; if (seenP.has(key)) return; seenP.add(key);
        const ty = this.depTy(sid, pid), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), x1 = (ty.t[0] === 'A' ? ra.left : ra.right) - cr.left, y1 = ra.top + ra.height / 2 - cr.top, x2 = rb.left - cr.left - 2, y2 = rb.top + rb.height / 2 - cr.top, crit = /197, 15, 31/.test(a.style.boxShadow || '') && /197, 15, 31/.test(b.style.boxShadow || '');
        const tp = rb.top - cr.top, bt = rb.bottom - cr.top, xa = ty.t[1] === 'E' ? rb.right - cr.left - 8 : (ty.t[0] === 'A' ? rb.left - cr.left + 8 : Math.max(x1 + 8, rb.left - cr.left + 8)), ye = y2 >= y1 ? tp - 1 : bt + 1, d = 'M' + x1 + ',' + y1 + ' H' + xa + ' V' + ye;
        const pth = document.createElementNS(ns, 'path'); pth.setAttribute('d', d); pth.setAttribute('fill', 'none'); const sel0 = window.__ecDepSel === sid + '>' + pid; pth.setAttribute('stroke', crit ? '#C50F1F' : '#0F6CBD'); pth.setAttribute('stroke-width', sel0 ? '4' : (crit ? '2' : '1.5')); pth.setAttribute('marker-end', crit ? 'url(#ecArrR)' : 'url(#ecArr)'); if (sel0) pth.setAttribute('stroke-dasharray', '1 0'); svg.appendChild(pth);
        const hit = document.createElementNS(ns, 'path'); hit.setAttribute('d', d); hit.setAttribute('fill', 'none'); hit.setAttribute('stroke', 'transparent'); hit.setAttribute('stroke-width', '16'); hit.setAttribute('class', 'ec-dephit'); hit.setAttribute('data-dep', sid + '>' + pid); hit.style.pointerEvents = 'stroke'; hit.style.cursor = 'pointer';
        const tt = document.createElementNS(ns, 'title'); tt.textContent = 'Abhängigkeit „' + NODE[pid].name + '“ → „' + NODE[sid].name + '“ · anklicken zum Entfernen'; hit.appendChild(tt); hit.addEventListener('click', ev => { ev.stopPropagation(); if (typeof window.ecDepClick === 'function') window.ecDepClick(sid, pid, ev.clientX, ev.clientY); }); svg.appendChild(hit); n++; }));
      if (n) c.appendChild(svg); }); } catch (e) { /* Zeichnen optional */ } }
  tabSplit(list) { const MORE = ['zeiten', 'kapazitaet', 'status', 'opl', 'aenderungen', 'abschluss', 'verlauf', 'anf'], s = this.state, pin = ((s.pTabPin || {})[s.proj]) || {}, main = list.filter(x => !MORE.includes(x.k) || x.sel === 'true' || pin[x.k]), more = list.filter(x => MORE.includes(x.k) && x.sel !== 'true' && !pin[x.k]);
    // aus „Mehr“ gewählt: bleibt als Reiter stehen (je Projekt und Person), ausblenden über „Meine Reiter“
    return { main, more: more.map(x => Object.assign({}, x, { go: e => { this.setState({ tabMore: false, pTabPin: Object.assign({}, this.state.pTabPin, { [s.proj]: Object.assign({}, pin, { [x.k]: true }) }) }); x.go(e); } })), hasMore: more.length > 0, moreDisp: s.tabMore ? 'flex' : 'none', moreToggle: () => this.setState({ tabMore: !s.tabMore }), moreLabel: 'Mehr (' + more.length + ') ' + (s.tabMore ? '▴' : '▾') }; }
  projPk(id) { let r = id; while (PARENT[r]) r = PARENT[r]; return Object.keys(PTREE_OF).find(k => (PTREE_OF[k] || []).some(x => x.id === r)) || null; }
  // ---------- Berichte und Exporte: gemeinsame Projektmenge ----------
  // Dieselbe Menge wie Portfolio und Projektübersicht: im Echtbetrieb nur die eigenen, sichtbaren und nicht archivierten Projekte (keine Beispielprojekte).
  repKeys() { const s = this.state;
    if (typeof EC_REAL !== 'undefined' && EC_REAL) return ecPorder(this);
    return Object.keys(PNAME_OF).concat((s.uprojs || []).map(u => u.key)).filter((k, i, a) => a.indexOf(k) === i && !(((s.psetBy || {})[k]) || {}).archived); }
  // Firma bzw. Team der Person für Titel in Berichten; ohne Angabe leer
  repOrg() { if (typeof EC_REAL !== 'undefined' && EC_REAL) { const me = (typeof window !== 'undefined' && window.ecMe) || {}; return String((typeof window !== 'undefined' && window.EC_FIRMA) || me.team || '').trim(); } return 'Bereich Technik'; }
  repName(k) { const N = typeof window !== 'undefined' && window.ecNames ? window.ecNames : null; if (!k) return ''; if (k === 'Du') return (N && N.Du) || this.repWho() || 'Du'; return (N && N[k]) || k; }
  repWho() { const me = typeof window !== 'undefined' ? window.ecMe : null; return me ? String(me.name || me.kuerzel || '').trim() : ''; }
  // n Wochen ab dem Montag der aktuellen Woche (Vorlage mit festen Beispieldaten: ab KW 47)
  repWeeks(n) { let m; if (typeof EC_REAL !== 'undefined' && EC_REAL) { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); } else m = '2026-11-16';
    return Array.from({ length: n }, (x, i) => { const a = this.isoAdd(m, i * 7); return { a, e: this.isoAdd(a, 6), kw: ecIsoKw(D(a)) }; }); }
  repKwRange(W) { return W.length ? (W[0].kw === W[W.length - 1].kw ? 'KW ' + W[0].kw : 'KW ' + W[0].kw + '–' + W[W.length - 1].kw) : ''; }
  // ---------- PowerPoint: gemeinsames Design für Lenkungskreis, Projektstatus und Gate-Review ----------
  // Raster: 13,33 x 7,5 Zoll, Rand 0,5; Inhalt von y 1,6 bis 6,8; Fußzeile bei 7,0. Schrift: Titel 26, Unterzeile 14, Text ab 12, Tabellen ab 11.
  pptKit(D0) { const T = this._pptTpl || {}, col = T.colors || {}, hex = v => (/^[0-9A-Fa-f]{6}$/.test(v || '') ? v.toUpperCase() : null);
    const A1 = hex(col.accent1) || '0F6CBD', DK = hex(col.dk2) || hex(col.dk1) || '242424', fH = (T.fonts || {}).major || 'Segoe UI', fB = (T.fonts || {}).minor || 'Segoe UI', TX = '242424', MUT = '595959', LINE = 'D9DEE3', ZEB = 'F4F6F8', CARD = 'F7F8FA';
    const lum = c => { const v = [0, 2, 4].map(i => { const x = parseInt(c.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ON = 1.05 / (lum(A1) + 0.05) >= (lum(A1) + 0.05) / 0.064 ? 'FFFFFF' : '1F1F1F', AC = { 'grün': '107C10', gelb: 'B07B00', rot: 'C50F1F' };
    const p = new window.PptxGenJS(); p.layout = 'LAYOUT_WIDE'; p.author = 'Engineering Cockpit'; if (D0.title) p.title = D0.title; const WIDE = T.logo ? 10.6 : 12.33;
    p.defineSlideMaster({ title: 'EC', background: { color: 'FFFFFF' }, objects: [{ rect: { x: 0, y: 0, w: 13.33, h: 0.08, fill: { color: A1 } } }].concat(T.logo ? [{ image: { data: T.logo, x: 11.33, y: 0.3, w: 1.5, h: 0.55, sizing: { type: 'contain', w: 1.5, h: 0.55 } } }] : [])
      .concat([{ line: { x: 0.5, y: 6.95, w: 12.33, h: 0, line: { color: LINE, width: 0.75 } } }, { text: { text: D0.foot || '', options: { x: 0.5, y: 7.0, w: 8.3, h: 0.3, fontSize: 10, color: MUT, fontFace: fB, valign: 'middle', margin: 0 } } }]) });
    p.defineSlideMaster({ title: 'ECT', background: { color: A1 }, objects: T.logo ? [{ rect: { x: 10.93, y: 0.4, w: 1.9, h: 0.8, fill: { color: 'FFFFFF' } } }, { image: { data: T.logo, x: 11.03, y: 0.45, w: 1.7, h: 0.7, sizing: { type: 'contain', w: 1.7, h: 0.7 } } }] : [] });
    const K = { p, A1, DK, fH, fB, ON, AC, TX, MUT, LINE, ZEB, CARD, WIDE, list: [] };
    K.S = isTitle => { const sl = p.addSlide({ masterName: isTitle ? 'ECT' : 'EC' }); K.list.push({ sl, foot: !isTitle }); return sl; };
    K.cut = (s0, n) => { const s1 = String(s0 == null ? '' : s0).replace(/\s+/g, ' ').trim(); if (s1.length <= n) return s1; let t0 = s1.slice(0, Math.max(1, n - 1)); const i = t0.lastIndexOf(' '); if (i > n * 0.6) t0 = t0.slice(0, i); return t0.replace(/[\s·(,;:+\-–]+$/, '') + '…'; };
    K.cpl = (w, fs, bold) => Math.max(6, Math.floor(w * 72 / (fs * (bold ? 0.56 : 0.5))));
    // Überschrift (26 pt) mit optionaler Unterzeile (14 pt)
    K.head = (sl, t0, sub) => { sl.addText(K.cut(t0, K.cpl(WIDE, 26, true) - 1), { x: 0.5, y: 0.35, w: WIDE, h: 0.6, fontSize: 26, bold: true, color: DK, fontFace: fH, valign: 'middle', margin: 0, fit: 'shrink' });
      if (sub) sl.addText(K.cut(sub, K.cpl(WIDE, 14) - 1), { x: 0.5, y: 0.98, w: WIDE, h: 0.35, fontSize: 14, color: MUT, fontFace: fB, valign: 'middle', margin: 0 }); };
    // Tabellenkopf in Akzentfarbe, Zeilen abwechselnd getönt
    K.TB = (rows, hdr) => [hdr.map(h => ({ text: h, options: { bold: true, color: ON, fill: { color: A1 }, fontSize: 12 } }))].concat(rows.map((r, i) => r.map(c => { const bg = i % 2 ? ZEB : 'FFFFFF'; return c && typeof c === 'object' && !Array.isArray(c) ? { text: c.text, options: Object.assign({ fill: { color: bg } }, c.options) } : { text: c, options: { fill: { color: bg } } }; })));
    K.tOpt = o => Object.assign({ x: 0.5, y: 1.6, w: 12.33, fontSize: 12, fontFace: fB, color: TX, border: { type: 'solid', pt: 0.5, color: LINE }, valign: 'middle' }, o || {});
    // Liste auf die Fläche begrenzen: lange Einträge kürzen, überzählige durch „… und n weitere“ ersetzen
    K.fit = (lines, w, h, fs) => { const cpl = K.cpl(w - 0.35, fs), lh = fs * 1.25 / 72, gap = 5 / 72, L = lines.map(x => K.cut(x, cpl * 2 - 2)), out = []; let used = 0;
      for (let i = 0; i < L.length; i++) { const need = Math.ceil(L[i].length / cpl) * lh + gap; if (used + need > h - 0.1) { while (out.length && used + lh + gap > h - 0.1) { out.pop(); used -= lh + gap; i--; } out.push('… und ' + (L.length - i) + ' weitere'); break; } used += need; out.push(L[i]); } return out; };
    K.bul = (sl, lines, o) => { o = Object.assign({ fontSize: 14 }, o); const L = (lines && lines.length ? lines : ['–']).map(String), use = o.h ? K.fit(L, o.w || 12.33, o.h, o.fontSize) : L;
      sl.addText(use.map(l => ({ text: l, options: { bullet: { indent: 14 }, breakLine: true, paraSpaceAfter: 5 } })), Object.assign({ fontFace: fB, color: TX, valign: 'top', margin: [2, 4, 2, 4] }, o)); };
    K.dot = (sl, x, y, d, c) => sl.addShape(p.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: c } });
    K.bar = (sl, x, y, w, h, pct, c) => { sl.addShape(p.ShapeType.roundRect, { x, y, w, h, fill: { color: 'E3E7EB' }, rectRadius: 0.05 }); const f = Math.max(0, Math.min(100, +pct || 0)); if (f > 0) sl.addShape(p.ShapeType.roundRect, { x, y, w: Math.max(0.1, w * f / 100), h, fill: { color: c || A1 }, rectRadius: 0.05 }); };
    // Karte: ruhige Fläche mit feinem Rand, Überschrift, Aufzählung
    K.card = (sl, x, y, w, h, head, lines, o) => { o = o || {}; sl.addShape(p.ShapeType.roundRect, { x, y, w, h, fill: { color: o.fill || CARD }, line: { color: o.line || LINE, width: o.lw || 0.75 }, rectRadius: 0.05 });
      sl.addText(head, { x: x + 0.2, y: y + 0.12, w: w - 0.4, h: 0.38, fontSize: 14, bold: true, color: DK, fontFace: fH, valign: 'middle', margin: 0 });
      if (lines) K.bul(sl, lines, { x: x + 0.15, y: y + 0.55, w: w - 0.3, h: h - 0.65, fontSize: o.fontSize || 12 }); };
    // Tabelle mit Seitenumbruch: lange Listen verteilen sich auf Folgefolien (Titel mit „(1/2)“)
    K.tableSlides = (title, hdr, rows, o) => { o = Object.assign({ rowH: 0.45, fontSize: 12, lines: 1, sub: '' }, o); const cw = o.colW, per = Math.max(1, Math.floor(5.2 / o.rowH) - 1), pages = Math.max(1, Math.ceil(rows.length / per));
      const cutCell = (c, i) => { const n = Math.max(6, K.cpl(cw[i] - 0.2, o.fontSize) * o.lines - 1); if (typeof c === 'string') return K.cut(c, n); if (c && typeof c === 'object' && typeof c.text === 'string') return Object.assign({}, c, { text: K.cut(c.text, n) }); return c; };
      for (let pg = 0; pg < pages; pg++) { const sl = K.S(); K.head(sl, title + (pages > 1 ? ' (' + (pg + 1) + '/' + pages + ')' : ''), o.sub);
        const part = rows.slice(pg * per, (pg + 1) * per).map(r => r.map(cutCell));
        sl.addTable(K.TB(part, hdr), K.tOpt({ colW: cw, rowH: o.rowH, fontSize: o.fontSize })); } };
    // Titelfolie in Akzentfarbe mit Datum und Ersteller
    K.title = (t1, t2, t3) => { const sl = K.S(true), by = D0.noBy ? '' : [D0.by !== undefined ? D0.by : this.repWho() ? 'Erstellt von ' + this.repWho() : '', 'Stand ' + TODAY_DE, 'Intern'].filter(Boolean).join(' · ');
      sl.addText(K.cut(t1, 90), { x: 0.8, y: 1.9, w: 11.7, h: 1.6, fontSize: 36, bold: true, color: ON, fontFace: fH, valign: 'bottom', margin: 0, fit: 'shrink' });
      sl.addShape(p.ShapeType.rect, { x: 0.8, y: 3.7, w: 1.4, h: 0.06, fill: { color: ON } });
      sl.addText(K.cut(t2, 110), { x: 0.8, y: 3.95, w: 11.7, h: 0.55, fontSize: 18, color: ON, fontFace: fB, valign: 'middle', margin: 0 });
      if (t3) sl.addText(K.cut(t3, 130), { x: 0.8, y: 4.55, w: 11.7, h: 0.45, fontSize: 14, color: ON, fontFace: fB, valign: 'middle', margin: 0 });
      if (by) sl.addText(by, { x: 0.8, y: 6.5, w: 11.7, h: 0.4, fontSize: 12, color: ON, fontFace: fB, valign: 'middle', margin: 0 }); };
    // Projektfolie: Kopf mit Name, Ampel, Projektleitung, Phase und Fortschritt; drei Karten; Meilenstein-Zeitleiste
    K.proj = d => { const sl = K.S(), c = AC[d.amp] || '808080', clean = tx => String(tx || '').split('\n').map(x => x.replace(/^[•\-]\s*/, '').trim()).filter(Boolean);
      K.head(sl, d.name, d.sub); K.dot(sl, 0.5, 1.62, 0.26, c);
      sl.addText('Gesamtstatus: ' + d.amp, { x: 0.85, y: 1.5, w: 3.1, h: 0.5, fontSize: 14, bold: true, color: TX, fontFace: fB, valign: 'middle', margin: 0 });
      sl.addText('Phase: ' + K.cut(d.phase || '–', 30), { x: 4.0, y: 1.5, w: 3.7, h: 0.5, fontSize: 14, color: TX, fontFace: fB, valign: 'middle', margin: 0 });
      const pc = Math.max(0, Math.min(100, +d.pct || 0)); sl.addText('Fortschritt ' + pc + ' %', { x: 7.8, y: 1.5, w: 1.95, h: 0.5, fontSize: 12, color: TX, fontFace: fB, valign: 'middle', margin: 0 }); K.bar(sl, 9.85, 1.67, 2.98, 0.16, pc, A1);
      (d.lights || []).slice(0, 3).forEach((l, i) => { const x = 0.5 + i * 4.19; sl.addShape(p.ShapeType.roundRect, { x, y: 2.15, w: 3.95, h: 0.85, fill: { color: CARD }, line: { color: LINE, width: 0.75 }, rectRadius: 0.05 }); K.dot(sl, x + 0.2, 2.45, 0.24, String(l.c || '808080').replace('#', ''));
        sl.addText([{ text: l.l + '\n', options: { fontSize: 11, color: MUT } }, { text: K.cut(l.v, K.cpl(3.2, 13, true) * 2 - 12), options: { fontSize: 13, bold: true, color: TX } }], { x: x + 0.55, y: 2.18, w: 3.3, h: 0.79, fontFace: fB, valign: 'middle', margin: 0 }); });
      const nm = (d.ms || []).filter(m => m.st !== 'erledigt').slice(0, 5), cardH = (nm.length ? 2.45 : 3.65) - (d.ver ? 0.3 : 0);
      [['Erreicht', d.erreicht], ['Nächste Schritte', d.naechst], ['Entscheidungsbedarf', d.entsch]].forEach(([h, tx], i) => K.card(sl, 0.5 + i * 4.19, 3.15, 3.95, cardH, h, clean(tx), { fontSize: 13 }));
      if (d.ver) sl.addText(d.ver.text, { x: 0.5, y: 3.15 + cardH + 0.03, w: 12.33, h: 0.28, fontSize: 12, color: MUT, fontFace: fB, valign: 'middle', margin: 0 });
      if (nm.length) { sl.addText('Nächste Meilensteine', { x: 0.5, y: 5.68, w: 4, h: 0.28, fontSize: 12, bold: true, color: DK, fontFace: fH, valign: 'middle', margin: 0 }); sl.addShape(p.ShapeType.line, { x: 0.5, y: 6.1, w: 12.33, h: 0, line: { color: LINE, width: 1.5 } });
        const w1 = 12.33 / nm.length; nm.forEach((m, i) => { const cx = 0.5 + (i + 0.5) * w1, mc = m.col && m.col !== '242424' ? m.col : A1; sl.addShape(p.ShapeType.diamond, { x: cx - 0.1, y: 6.0, w: 0.2, h: 0.2, fill: { color: mc } });
          sl.addText([{ text: m.date + '\n', options: { bold: true, color: TX } }, { text: K.cut(String(m.name).replace(/^[◆■]\s*/, ''), K.cpl(w1 - 0.1, 11) * 2 - 3), options: { color: MUT } }], { x: cx - w1 / 2 + 0.05, y: 6.22, w: w1 - 0.1, h: 0.68, fontSize: 11, fontFace: fB, align: 'center', valign: 'top', margin: 0 }); }); } };
    // Abschluss: „Intern · Folie x / y“ auf jede Inhaltsfolie, dann schreiben und laden
    K.finish = async file => { const n = K.list.length; K.list.forEach((e, i) => { if (e.foot) e.sl.addText('Intern · Folie ' + (i + 1) + ' / ' + n, { x: 8.83, y: 7.0, w: 4, h: 0.3, fontSize: 10, color: MUT, fontFace: fB, align: 'right', valign: 'middle', margin: 0 }); });
      const out = await p.write({ outputType: 'blob' }); this.dlBlob(out, file); return n; };
    return K; }
  async pptGate(id, t, accent) { await this.loadLibs(); const n = NODE[id], pk = this.projPk(id); if (!n || !pk) return; const M = this.modX(pk, '', t, accent, () => true), D0 = M.ppt.deckData(), ph = NODE[PARENT[id]], name = this.pnm(pk);
    const K = this.pptKit({ foot: name + ' · Gate-Review „' + n.name + '“ · Stand ' + TODAY_DE, title: 'Gate-Review ' + n.name }), dd = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
    const before = D0.tasks.filter(x => { const m = /(\d\d)\.(\d\d)\.(\d{4})/.exec(x.due); return m && (m[3] + '-' + m[2] + '-' + m[1]) <= n.end; }), late = before.filter(x => x.late), hiR = D0.risks.filter(r => r.sc >= 12), opLate = D0.opl.filter(o => o.late);
    const rec = late.length || opLate.length || hiR.length ? 'Mit Auflage bestehen' : 'Bestanden', RD = 'C50F1F'; let sl;
    K.title('Gate-Review: ' + n.name, name + (ph ? ' · Phase ' + ph.name : '') + ' · Termin ' + dd(n.end), 'Entscheidung durch: ' + (n.owner || 'Projektleitung') + ' · Unterlage erzeugt am ' + TODAY_DE);
    K.tableSlides('Gate-Checkliste', ['Kriterium', 'Erfüllt', 'Nachweis / Bemerkung'], (n.checks && n.checks.length ? n.checks : ['Checkliste vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet']).map(c0 => [c0, '☐ ja   ☐ nein', '']), { colW: [6.3, 2.2, 3.83], rowH: 0.5, sub: 'Gate ' + n.name + ' · Termin ' + dd(n.end) });
    sl = K.S(); K.head(sl, 'Stand bis zum Gate', name); K.card(sl, 0.5, 1.6, 5.6, 3.3, 'Auf einen Blick', [(ph ? 'Phase „' + ph.name + '“: ' + dd(ph.start) + ' – ' + dd(ph.end) : 'Ohne Phase'), before.length + ' Aufgaben bis zum Gate offen, davon ' + late.length + ' überfällig', D0.opl.length + ' offene Punkte (' + opLate.length + ' überfällig)', hiR.length + ' hoch bewertete Risiken', 'Status gesamt: ' + D0.amp].concat(D0.ver ? [D0.ver.text] : []), { fontSize: 14 });
    if (before.length) sl.addTable(K.TB(before.slice(0, 10).map(x => [K.cut(x.title, 42), K.cut(x.who, 14), { text: x.due, options: { color: x.late ? RD : K.TX, bold: !!x.late } }]), ['Offen bis zum Gate', 'Wer', 'Fällig']), K.tOpt({ x: 6.4, w: 6.43, fontSize: 11, colW: [3.7, 1.5, 1.23], rowH: 0.4 })); else sl.addText('Bis zum Gate ist nichts offen.', { x: 6.4, y: 1.6, w: 6.43, h: 0.5, fontSize: 14, color: K.MUT, fontFace: K.fB, margin: 0 });
    if (before.length > 10) sl.addText('… und ' + (before.length - 10) + ' weitere offene Aufgaben', { x: 6.4, y: 6.15, w: 6.43, h: 0.35, fontSize: 12, color: K.MUT, fontFace: K.fB, margin: 0 });
    if (D0.opl.length) K.tableSlides('Offene Punkte', ['ID', 'Offener Punkt', 'Wer', 'Bis'], D0.opl.map(o => [o.id, o.t, o.who, { text: o.due, options: { color: o.late ? RD : K.TX, bold: !!o.late } }]), { colW: [1.0, 7.4, 2.3, 1.63], rowH: 0.5, lines: 2, sub: D0.opl.length + ' offen, davon ' + opLate.length + ' überfällig' });
    if (D0.risks.length) K.tableSlides('Risiken', ['W×A', 'Risiko', 'Maßnahme'], D0.risks.map(r => [{ text: String(r.sc), options: { bold: true, color: 'FFFFFF', fill: { color: r.c }, align: 'center' } }, r.t, r.m]), { colW: [0.9, 5.4, 6.03], rowH: 0.5, lines: 2, sub: hiR.length + ' hoch bewertet (Wert ab 12)' });
    if (!D0.opl.length && !D0.risks.length) { sl = K.S(); K.head(sl, 'Offene Punkte und Risiken'); K.bul(sl, ['Keine offenen Punkte und keine Risiken erfasst.'], { x: 0.5, y: 1.6, w: 12.33, h: 1 }); }
    sl = K.S(); K.head(sl, 'Entscheidungsvorlage', 'Empfehlung der Projektleitung: ' + rec);
    [['Bestanden', 'Alle Kriterien erfüllt, nächste Phase startet.', '107C10'], ['Mit Auflage bestehen', 'Start der nächsten Phase, offene Punkte mit Frist und Verantwortlichem.', 'B07B00'], ['Nicht bestanden', 'Nacharbeit, neuer Gate-Termin.', 'C50F1F']].forEach(([h, d0, c0], i) => { const x = 0.5 + i * 4.19, on = h === rec;
      sl.addShape(K.p.ShapeType.roundRect, { x, y: 1.6, w: 3.95, h: 2.1, fill: { color: on ? 'FFFFFF' : K.CARD }, line: { color: on ? c0 : K.LINE, width: on ? 2.25 : 0.75 }, rectRadius: 0.05 }); K.dot(sl, x + 0.2, 1.8, 0.26, c0);
      sl.addText(h, { x: x + 0.6, y: 1.72, w: 3.2, h: 0.5, fontSize: 18, bold: true, color: K.DK, fontFace: K.fH, valign: 'middle', margin: 0 }); sl.addText(d0, { x: x + 0.2, y: 2.35, w: 3.55, h: 1.2, fontSize: 14, color: K.TX, fontFace: K.fB, valign: 'top', margin: 0 }); });
    sl.addText('Begründung', { x: 0.5, y: 4.0, w: 12.33, h: 0.4, fontSize: 16, bold: true, color: K.DK, fontFace: K.fH, valign: 'middle', margin: 0 });
    K.bul(sl, (late.length ? [late.length + ' überfällige Aufgaben bis zum Gate'] : []).concat(opLate.length ? [opLate.length + ' überfällige offene Punkte'] : []).concat(hiR.map(r => 'Hohes Risiko: ' + r.t)).concat(!late.length && !opLate.length && !hiR.length ? ['Keine Auffälligkeiten'] : []), { x: 0.5, y: 4.45, w: 12.33, h: 2.3 });
    sl = K.S(); K.head(sl, 'Gate-Protokoll', 'Wird im Termin ausgefüllt'); const lab = tx => ({ text: tx, options: { bold: true, fill: { color: K.ZEB } } });
    sl.addTable([[lab('Datum'), ''], [lab('Teilnehmer'), ''], [lab('Entscheidung'), '☐ Bestanden   ☐ Mit Auflage   ☐ Nicht bestanden'], [lab('Auflagen (was, wer, bis wann)'), ''], [lab('Unterschrift'), '']], K.tOpt({ colW: [3.5, 8.83], rowH: [0.6, 0.8, 0.6, 1.8, 0.8], fontSize: 14 }));
    sl.addText('Nach dem Termin: Entscheidung im Cockpit am Gate eintragen (Bestanden / Mit Auflage / Nicht bestanden). Auflagen werden offene Punkte.', { x: 0.5, y: 6.3, w: 12.33, h: 0.5, fontSize: 12, color: K.MUT, fontFace: K.fB, margin: 0 });
    return K.finish((PCODE[name] || name).replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_Gate_' + n.name.replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 30) + '.pptx'); }
  async pptBoard(t, accent) { await this.loadLibs(); const pks = this.repKeys(), org = this.repOrg(), titel = 'Lenkungskreis' + (org ? ' ' + org : '');
    const L = pks.map(pk => { const M = this.modX(pk, '', t, accent, () => true); return M.ppt ? M.ppt.deckData() : null; }).filter(Boolean), K = this.pptKit({ foot: titel + ' · Stand ' + TODAY_DE, title: titel }), AC = K.AC, RD = 'C50F1F';
    K.title(titel, L.length + (L.length === 1 ? ' Projekt' : ' Projekte') + ' · Stand ' + TODAY_DE, 'Erzeugt aus dem Engineering Cockpit');
    const W = this.repWeeks(6), kwR = this.repKwRange(W); let sl = K.S(); K.head(sl, 'Agenda');
    [['Portfolio auf einen Blick', 'Ampeln, Termine, Kosten und Risiken aller Projekte'], ['Projekte im Detail', 'Erreicht, nächste Schritte, Entscheidungsbedarf und Meilensteine'], ['Ressourcenkonflikte', 'Überlastete Personen in ' + kwR], ['Entscheidungsbedarf', 'Was der Lenkungskreis heute klären muss']].forEach(([h, d0], i) => { const y = 1.7 + i * 1.2;
      sl.addShape(K.p.ShapeType.ellipse, { x: 0.5, y, w: 0.7, h: 0.7, fill: { color: K.A1 } }); sl.addText(String(i + 1), { x: 0.5, y, w: 0.7, h: 0.7, fontSize: 20, bold: true, color: K.ON, align: 'center', valign: 'middle', fontFace: K.fH, margin: 0 });
      sl.addText(h, { x: 1.5, y: y - 0.03, w: 11.3, h: 0.45, fontSize: 20, bold: true, color: K.DK, fontFace: K.fH, valign: 'middle', margin: 0 }); sl.addText(d0, { x: 1.5, y: y + 0.4, w: 11.3, h: 0.35, fontSize: 14, color: K.MUT, fontFace: K.fB, valign: 'middle', margin: 0 }); });
    if (L.length) K.tableSlides('Portfolio auf einen Blick', ['Projekt', 'Gesamt', 'Termine', 'Kosten', 'Risiken', 'Offen / überfällig'], L.map(d => [{ text: d.name, options: { bold: true } }, { text: [{ text: '● ', options: { color: AC[d.amp] || '808080', fontSize: 14 } }, { text: d.amp, options: { color: K.TX } }] }].concat(d.lights.map(l => ({ text: [{ text: '● ', options: { color: String(l.c).replace('#', ''), fontSize: 14 } }, { text: K.cut(String(l.v).split(' · ')[0], K.cpl(2.4, 12) * 2 - 4), options: { color: K.TX } }] }))).concat([String(d.openCount) + ' / ' + String(d.lateCount)])), { colW: [2.6, 1.1, 2.4, 2.7, 2.2, 1.33], rowH: 0.6, lines: 2, sub: L.length + (L.length === 1 ? ' Projekt' : ' Projekte') + ' · Stand ' + TODAY_DE });
    else { sl = K.S(); K.head(sl, 'Portfolio auf einen Blick'); K.bul(sl, ['Es gibt noch keine Projekte, die hier erscheinen.'], { x: 0.5, y: 1.6, w: 12.33, h: 1 }); }
    L.forEach(d => K.proj(d));
    const all = Array.from(new Set([].concat(...pks.map(k => (PMEMBERS[k] || []).map(m => m[0]))))), cf = this.resConf(all, null, t, accent);
    if (cf.rows.length) K.tableSlides('Ressourcenkonflikte (' + kwR + ')', ['Person', 'Woche', 'Auslastung', 'Zusammensetzung'], cf.rows.map(r => [this.repName(r.name), r.kw, { text: r.load, options: { bold: true, color: String(r.col).replace('#', '') } }, r.parts.map(x => x.label).join(' · ')]), { colW: [2.4, 2.2, 1.5, 6.23], rowH: 0.5, lines: 2, fontSize: 12, sub: cf.count });
    else { sl = K.S(); K.head(sl, 'Ressourcenkonflikte (' + kwR + ')'); K.bul(sl, ['Keine Konflikte in den nächsten 6 Wochen.'], { x: 0.5, y: 1.6, w: 12.33, h: 1 }); }
    const dec = [].concat(...L.map(d => String(d.entsch || '').split('\n').map(x => x.replace(/^[•\-]\s*/, '').trim()).filter(x => x && x !== 'keiner').map(x => [d.name, x])));
    if (dec.length) K.tableSlides('Entscheidungsbedarf für den Lenkungskreis', ['Projekt', 'Entscheidung'], dec.map(r => [{ text: r[0], options: { bold: true } }, r[1]]), { colW: [3.6, 8.73], rowH: 0.5, lines: 2, sub: dec.length + (dec.length === 1 ? ' Punkt' : ' Punkte') });
    else { sl = K.S(); K.head(sl, 'Entscheidungsbedarf für den Lenkungskreis'); K.bul(sl, ['Aktuell ist keine Entscheidung offen.'], { x: 0.5, y: 1.6, w: 12.33, h: 1 }); }
    return K.finish(titel.replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_' + TODAY_ISO + '.pptx'); }
  depsOf() { if (!this._depDef) this._depDef = {}; const D0 = this._depDef;
    Object.keys(PTREE_OF).forEach(pk => { if (D0[pk]) return; D0[pk] = this.depDefault(PTREE_OF[pk]); });
    const all = Object.assign({}, DEP_SEED); Object.keys(D0).forEach(pk => Object.assign(all, D0[pk])); return Object.assign(all, this.state.deps || {}); }
  depDefault(tree) { const d = {}, isPt = x => x.type === 'gate', leaves = n => (n.children && n.children.length ? n.children.reduce((a, c) => a.concat(leaves(c)), []) : [n]);
    const pick = c => c.slice().sort((a, b) => (a.end !== b.end ? (a.end < b.end ? 1 : -1) : (isPt(b) ? 1 : 0) - (isPt(a) ? 1 : 0)))[0];
    const link = (L0, top) => { const L = (L0 || []).slice().sort((a, b) => (a.start < b.start ? -1 : (a.start > b.start ? 1 : 0))), gates = [];
      L.forEach((n, i) => { const prev = L.slice(0, i);
        if (top || n.type === 'phase') { const pr = pick(prev.reduce((a, x) => a.concat(x.type === 'phase' ? leaves(x) : [x]), []).filter(x => this.depNeed(x) <= n.start)); if (pr) d[n.id] = [pr.id]; }
        else if (isPt(n)) gates.push(n);
        else { const pr = pick(prev.filter(x => this.depNeed(x) <= n.start)); if (pr) d[n.id] = [pr.id]; }
        if (n.children) link(n.children, false); });
      gates.forEach(g => { const succ = new Set(); L.forEach(x => (d[x.id] || []).forEach(p => succ.add(p))); const pr = L.filter(x => x !== g && x.start <= g.start && this.depNeed(x) <= g.end && !succ.has(x.id) && !(d[x.id] || []).includes(g.id)); if (pr.length) d[g.id] = pr.map(x => x.id); }); };
    link(tree, true); return d; }
  autoDep(id) { const n = NODE[id]; if (!n) return ''; const sib = PARENT[id] ? (NODE[PARENT[id]].children || []) : (PTREE_OF[this.projPk(id)] || []), pr = sib.filter(x => x.id !== id && this.depNeed(x) <= n.start).sort((a, b) => (a.end < b.end ? 1 : -1))[0];
    if (!pr) return ''; this.setState({ deps: Object.assign({}, this.depsOf(), { [id]: [pr.id] }) }); return ' Beginnt nach „' + pr.name + '“ (Abhängigkeit automatisch gesetzt, im Detail mit ✕ lösbar).'; }
  projNodes(id) { let r = id; while (PARENT[r]) r = PARENT[r]; const pk = Object.keys(PTREE_OF).find(k => (PTREE_OF[k] || []).some(x => x.id === r)); const out = []; const w = l => (l || []).forEach(x => { out.push(x); w(x.children); }); w(PTREE_OF[pk]); return out; }
  depNeed(p) { return p.type === 'gate' ? p.end : this.isoAdd(p.end, 1); }
  // Art der Abhängigkeit (state.depT[Nachfolger][Vorgänger] = { t: 'EA'|'AA'|'EE'|'AE', lag: Tage }), ohne Eintrag: Ende → Anfang, kein Puffer
  depTy(sid, pid) { const v = ((this.state.depT || {})[sid] || {})[pid] || {}; return { t: ['EA', 'AA', 'EE', 'AE'].includes(v.t) ? v.t : 'EA', lag: Number.isFinite(+v.lag) ? Math.max(-365, Math.min(365, Math.round(+v.lag))) : 0 }; }
  // > 0: so viele Tage muss der Nachfolger später liegen; 0: liegt genau auf Kante (treibt ihn); < 0: Luft
  depGap(p, n, ty) { ty = ty || { t: 'EA', lag: 0 }; const from = ty.t[0] === 'A' ? p.start : (ty.t === 'EA' ? this.depNeed(p) : p.end), to = ty.t[1] === 'A' ? n.start : n.end;
    return this.dayDiff(this.isoAdd(from, ty.lag), to); }
  depTyTxt(ty) { const L = { EA: '', AA: 'gleichzeitiger Beginn', EE: 'gemeinsames Ende', AE: 'Ende nach Beginn' }[ty.t]; const g = ty.lag ? (ty.lag > 0 ? '+' : '−') + Math.abs(ty.lag) + (Math.abs(ty.lag) === 1 ? ' Tag' : ' Tage') : ''; return [L, g].filter(Boolean).join(', '); }
  // Abhängigkeit „Ende → Anfang“ ziehen oder anklicken: eine Prüfung und eine Ausführung für Knopf „Verknüpfen“, Verbinderpunkt und Rechtsklick-Menü
  isAncNode(a, b) { let r = PARENT[b]; while (r) { if (r === a) return true; r = PARENT[r]; } return false; }
  linkCheck(fromId, toId, deps) { const F = NODE[fromId], N = NODE[toId]; if (!F || !N) return { ok: false, msg: 'Dieses Element gibt es nicht mehr.' }; deps = deps || this.depsOf();
    if (F.id === N.id) return { ok: false, same: true, msg: 'Das ist derselbe Eintrag. Zieh die Linie auf einen anderen Balken oder Meilenstein.' };
    if ((deps[N.id] || []).includes(F.id)) return { ok: false, msg: '„' + N.name + '“ hängt schon von „' + F.name + '“ ab.' };
    if (this.isAncNode(F.id, N.id) || this.isAncNode(N.id, F.id)) return { ok: false, msg: 'Geht nicht: „' + (this.isAncNode(F.id, N.id) ? N.name : F.name) + '“ liegt innerhalb von „' + (this.isAncNode(F.id, N.id) ? F.name : N.name) + '“. Abhängigkeiten verbinden nur Elemente, die nicht ineinander liegen.' };
    if (this.dependsOn(F.id, N.id, deps)) return { ok: false, msg: 'Geht nicht: „' + F.name + '“ hängt schon (auch indirekt) von „' + N.name + '“ ab. Das ergäbe einen Kreis.' };
    return { ok: true }; }
  linkDo(fromId, toId) { const F = NODE[fromId], N = NODE[toId], deps = this.depsOf(); this.planSnap(N.id); const nd = Object.assign({}, deps, { [N.id]: (deps[N.id] || []).concat([F.id]) }); this.setState({ deps: nd });
    const note = this.pushNote(F.id, nd), msg = '🔗 „' + N.name + '“ beginnt jetzt nach „' + F.name + '“ (Ende → Anfang).' + note; this.setState({ rev: (this.state.rev || 0) + 1 }); return msg; }
  unlinkDo(succId, predId) { const deps = this.depsOf(), S = NODE[succId], P = NODE[predId]; if (!S || !P) return ''; this.planSnap(succId); const nd = Object.assign({}, deps, { [succId]: (deps[succId] || []).filter(x => x !== predId) });
    const dt = Object.assign({}, this.state.depT || {}); if (dt[succId]) { dt[succId] = Object.assign({}, dt[succId]); delete dt[succId][predId]; } this.setState({ deps: nd, depT: dt, rev: (this.state.rev || 0) + 1 }); return '„' + S.name + '“ hängt nicht mehr von „' + P.name + '“ ab.'; }
  // ---------- Verifikationslinien im V-Modell ----------
  // Eine Linie verbindet eine Prüfung (Meilenstein rechts im V) mit der Spezifikation (Meilenstein links), die sie prüft.
  // Je Projekt eine Liste in state.verBy[pk]: { pruefung, gegen, status: offen|bestanden|nicht_bestanden, datum, notiz }. Getrennt von den Abhängigkeiten (state.deps).
  // Ohne gespeicherte Liste gilt die Voreinstellung: jede Testebene prüft ihre Gegenebene (offen). Die erste Änderung speichert die ganze Liste.
  vLevels(pk) { const own = typeof EC_REAL !== 'undefined' && EC_REAL && typeof ecIsOwnV === 'function' && ecIsOwnV(this, pk); if (own) return ecVNodes(this, pk).map(v => ({ id: v.id, side: v.side, pair: v.pair }));
    return pk === 'pd' ? VN.map(v => ({ id: v.id, side: v.side, pair: v.pair })) : []; }
  verLevelOf(pk, id) { const L = this.vLevels(pk); for (let x = id; x; x = PARENT[x]) { const l = L.find(z => z.id === x); if (l) return l; } return null; }
  verCan(pk) { return !!(this.canPlan(pk || '') || PL_OF[pk] === 'Du'); }
  verList(pk) { const st = (this.state.verBy || {})[pk]; if (Array.isArray(st)) return st.filter(e => NODE[e.pruefung] && NODE[e.gegen]);
    return this.vLevels(pk).filter(l => l.side === 'R' && l.pair && NODE[l.id] && NODE[l.pair]).map(l => ({ pruefung: l.id, gegen: l.pair, status: 'offen', datum: '', notiz: '', auto: true })); }
  // Aufgaben eines Meilensteins samt aller Untermeilensteine
  verTasks(id) { const ids = new Set(), tk = new Set(), w = n => { ids.add(n.id); (n.tasks || []).forEach(t => tk.add(t)); (n.children || []).forEach(w); }; if (NODE[id]) w(NODE[id]); return TASKS.filter(x => TASK[x.id] && (tk.has(x.id) || ids.has(x.ms))); }
  verBlock(pr, ge) { for (const id of [pr, ge]) { const open = this.verTasks(id).filter(x => !this.isDone(x)); if (open.length) return { id, name: NODE[id].name, open: open.length }; } return null; }
  verPut(pk, list) { this.setState({ verBy: Object.assign({}, this.state.verBy, { [pk]: list.map(e => { const c = Object.assign({}, e); delete c.auto; return c; }) }), rev: (this.state.rev || 0) + 1 }); }
  verCheck(aId, bId) { const A = NODE[aId], B = NODE[bId]; if (!A || !B) return { ok: false, msg: 'Dieses Element gibt es nicht mehr.' };
    if (aId === bId) return { ok: false, same: true, msg: 'Das ist derselbe Eintrag. Zieh die Linie auf einen Meilenstein auf der anderen Seite des V.' };
    const pk = this.projPk(aId); if (!pk || pk !== this.projPk(bId)) return { ok: false, msg: 'Verifikation verbindet nur Meilensteine desselben Projekts.' };
    if (this.isAncNode(aId, bId) || this.isAncNode(bId, aId)) return { ok: false, msg: 'Geht nicht: „' + (this.isAncNode(aId, bId) ? B.name : A.name) + '“ liegt innerhalb von „' + (this.isAncNode(aId, bId) ? A.name : B.name) + '“. Verifikation verbindet nur Elemente, die nicht ineinander liegen.' };
    const la = this.verLevelOf(pk, aId), lb = this.verLevelOf(pk, bId); if (!la || !lb) return { ok: false, msg: 'Verifikation gibt es nur zwischen Meilensteinen im V.' };
    if (la.side === 'B' || lb.side === 'B') return { ok: false, msg: 'Die Umsetzung liegt unten im V und wird nicht verifiziert. Wähle einen Meilenstein links (Spezifikation) oder rechts (Prüfung).' };
    if (la.side === lb.side) return { ok: false, msg: 'Beide liegen auf der ' + (la.side === 'L' ? 'linken' : 'rechten') + ' Seite des V. Eine Verifikationslinie geht von einer Prüfung (rechts) zur Spezifikation (links), die sie prüft.' };
    const pr = la.side === 'R' ? A : B, ge = la.side === 'R' ? B : A; if (this.verList(pk).some(e => e.pruefung === pr.id && e.gegen === ge.id)) return { ok: false, msg: '„' + pr.name + '“ prüft „' + ge.name + '“ schon. Eine zweite Linie wäre doppelt.' };
    return { ok: true, pk, pruefung: pr.id, gegen: ge.id, msg: 'Loslassen: „' + pr.name + '“ prüft „' + ge.name + '“ (Verifikation).' }; }
  verAdd(pk, pr, ge) { if (!this.verCan(pk)) return { ok: false, msg: 'Das dürfen die Projektleitung und Bearbeiter.' }; const prev = this.state.verBy;
    this.verPut(pk, this.verList(pk).concat([{ pruefung: pr, gegen: ge, status: 'offen', datum: '', notiz: '' }])); this.logH('n:' + pr, 'Verifikation', '–', 'prüft „' + NODE[ge].name + '“');
    return { ok: true, msg: '✓ „' + NODE[pr].name + '“ prüft jetzt „' + NODE[ge].name + '“ (Verifikation offen).', undo: () => this.setState({ verBy: prev, rev: (this.state.rev || 0) + 1 }) }; }
  verRemove(pk, pr, ge) { if (!this.verCan(pk)) return { ok: false, msg: 'Das dürfen die Projektleitung und Bearbeiter.' }; const prev = this.state.verBy;
    this.verPut(pk, this.verList(pk).filter(e => !(e.pruefung === pr && e.gegen === ge))); this.logH('n:' + pr, 'Verifikation', 'prüft „' + NODE[ge].name + '“', '–');
    return { ok: true, msg: 'Verifikation „' + NODE[pr].name + '“ → „' + NODE[ge].name + '“ entfernt.', undo: () => this.setState({ verBy: prev, rev: (this.state.rev || 0) + 1 }) }; }
  // status oder notiz ändern. „bestanden“ geht nicht, solange an einem der beiden Meilensteine Aufgaben offen sind; die Projektleitung darf mit force trotzdem.
  verSet(pk, pr, ge, patch, force) { if (!this.verCan(pk)) return { ok: false, msg: 'Das dürfen die Projektleitung und Bearbeiter.' };
    const cur = this.verList(pk), e = cur.find(z => z.pruefung === pr && z.gegen === ge); if (!e) return { ok: false, msg: 'Diese Verbindung gibt es nicht mehr.' };
    if (patch.status === 'bestanden' && e.status !== 'bestanden') { const b = this.verBlock(pr, ge); if (b && !force) return { ok: false, blocked: true, pl: PL_OF[pk] === 'Du', block: b, msg: 'Erst die Aufgaben von „' + b.name + '“ erledigen (' + b.open + ' offen).' }; if (b) this.logH('n:' + pr, 'Verifikation trotz offener Aufgaben', '–', 'Projektleitung hat „' + NODE[ge].name + '“ bestanden gesetzt'); }
    const prev = this.state.verBy, chg = patch.status && patch.status !== e.status, LB = { offen: 'offen', bestanden: 'bestanden', nicht_bestanden: 'nicht bestanden' };
    this.verPut(pk, cur.map(z => (z === e ? Object.assign({}, z, patch, chg ? { datum: patch.status === 'offen' ? '' : TODAY_ISO } : {}) : z)));
    if (chg) this.logH('n:' + pr, 'Verifikation gegen „' + NODE[ge].name + '“', LB[e.status], LB[patch.status]); else if (patch.notiz !== undefined) this.logH('n:' + pr, 'Verifikation Notiz', e.notiz || '–', patch.notiz || '–');
    return { ok: true, msg: chg ? 'Verifikation „' + NODE[pr].name + '“ → „' + NODE[ge].name + '“: ' + LB[patch.status] + '.' : 'Notiz gespeichert.', undo: () => this.setState({ verBy: prev, rev: (this.state.rev || 0) + 1 }) }; }
  // Für das Detail-Panel (Reiter „Verbindungen“): alle Verifikationsverbindungen eines Elements
  verOf(nodeId, deep) { const pk = this.projPk(nodeId); if (!pk || !NODE[nodeId]) return []; const ids = new Set([nodeId]); if (deep) { const w = n => (n.children || []).forEach(k => { ids.add(k.id); w(k); }); w(NODE[nodeId]); }
    const SY = { offen: '○', bestanden: '✓', nicht_bestanden: '✕' }, LB = { offen: 'offen', bestanden: 'bestanden', nicht_bestanden: 'nicht bestanden' }, can = this.verCan(pk), V = typeof window !== 'undefined' ? window.ecVer : null;
    return this.verList(pk).filter(e => ids.has(e.pruefung) || ids.has(e.gegen)).map(e => { const mine = ids.has(e.pruefung), other = NODE[mine ? e.gegen : e.pruefung], me = NODE[mine ? e.pruefung : e.gegen];
      return { pk, pruefung: e.pruefung, gegen: e.gegen, status: e.status, statusLabel: LB[e.status] || e.status, symbol: SY[e.status] || '○', datum: e.datum ? e.datum.slice(8, 10) + '.' + e.datum.slice(5, 7) + '.' + e.datum.slice(0, 4) : '', notiz: e.notiz || '',
        role: mine ? 'prueft' : 'geprueft', roleLabel: mine ? 'prüft' : 'wird geprüft von', otherId: other.id, otherName: other.name, text: (mine ? me.name + ' prüft ' + other.name : other.name + ' prüft ' + me.name), canEdit: can,
        open: () => this.openNode(other.id, this.state.screen === 'pn' ? 'pn' : 'planung'),
        setStatus: st => V && V.setStatus(pk, e.pruefung, e.gegen, st), setNote: () => V && V.note(pk, e.pruefung, e.gegen), remove: () => V && V.remove(pk, e.pruefung, e.gegen), menu: (ev) => V && V.menuAt(pk, e.pruefung, e.gegen, ev) }; }); }
  // „Verifikation: x von y bestanden“ für Berichte; null, wenn es keine Verbindungen gibt
  verSummary(pk) { const L = this.verList(pk); if (!L.length) return null; const ok = L.filter(e => e.status === 'bestanden').length, bad = L.filter(e => e.status === 'nicht_bestanden').length;
    return { total: L.length, ok, failed: bad, open: L.length - ok - bad, text: 'Verifikation: ' + ok + ' von ' + L.length + ' bestanden' + (bad ? ', ' + bad + ' nicht bestanden' : '') }; }
  dependsOn(a, b, deps, seen) { seen = seen || {}; if (seen[a]) return false; seen[a] = true; return (deps[a] || []).some(x => x === b || this.dependsOn(x, b, deps, seen)); }
  pushSucc(id, deps, seen) { deps = deps || this.depsOf(); seen = seen || {}; const p = NODE[id]; if (!p) return []; const moved = [];
    Object.keys(deps).forEach(sid => { if (!(deps[sid] || []).includes(id) || seen[sid]) return; const sN = NODE[sid]; if (!sN) return; const d = this.depGap(p, sN, this.depTy(sid, id)); if (d <= 0) return;
      const oS = sN.end; seen[sid] = true; this.moveNodeBy(sN, d); this.logH('n:' + sid, 'Termin (Vorgänger „' + p.name + '“ verschoben)', fmt(D(oS)), fmt(D(sN.end))); const B = this.nodeBounds(sid); let w = '';
      if (B.hi && sN.end > B.hi) { this.fitInto(sN, NODE[PARENT[sid]]); w = ' – Konflikt: passt nicht mehr in „' + B.pn + '“, Phase verlängern oder Abhängigkeit prüfen'; }
      moved.push('„' + sN.name + '“ +' + d + (d === 1 ? ' Tag' : ' Tage') + w); this.pushSucc(sid, deps, seen).forEach(x => moved.push(x)); });
    return moved; }
  pushNote(id, deps) { const m = this.pushSucc(id, deps); return m.length ? ' Nachfolger mitverschoben: ' + m.join(', ') + '.' : ''; }
  critSet(nodes, deps) { const ids = new Set(nodes.map(n => n.id)), inDep = new Set(); Object.keys(deps).forEach(sid => { if (!ids.has(sid)) return; (deps[sid] || []).forEach(pid => { if (ids.has(pid)) { inDep.add(sid); inDep.add(pid); } }); });
    const crit = new Set(); if (!inDep.size) return crit; const cand = nodes.filter(n => inDep.has(n.id)), end = cand.reduce((a, n) => (n.end > a ? n.end : a), '0000'), st = cand.filter(n => n.end === end);
    while (st.length) { const n = st.pop(); if (crit.has(n.id)) continue; crit.add(n.id); (deps[n.id] || []).forEach(pid => { const p = NODE[pid]; if (p && ids.has(pid) && this.depGap(p, n, this.depTy(n.id, pid)) >= 0) st.push(p); }); }
    return crit; }
  planCodes() { const M = {}, cnt = {}, kindOf = n => (n.type === 'phase' ? 'P' : (n.type === 'gate' && !n.msPoint ? 'QG' : 'M'));
    const walk = (list, path) => { const c = { P: 0, M: 0, QG: 0 }; (list || []).forEach(n => { const k = kindOf(n); c[k]++; const p = (path ? path + '.' : '') + c[k]; M[n.id] = k + p; cnt[n.id] = 0; walk(n.children, p);
      (n.tasks || []).forEach(tid => { if (!M['t:' + tid]) M['t:' + tid] = (k === 'QG' ? 'TG' : 'T') + p + '.' + (++cnt[n.id]); }); }); };
    Object.keys(PTREE_OF).forEach(pk => walk(PTREE_OF[pk], ''));
    TASKS.forEach(x => { if (x.ms && M[x.ms] && !M['t:' + x.id]) { cnt[x.ms] = (cnt[x.ms] || 0) + 1; M['t:' + x.id] = (/^QG/.test(M[x.ms]) ? 'TG' : 'T') + M[x.ms].replace(/^[A-Z]+/, '') + '.' + cnt[x.ms]; } });
    return M; }
  erStartPatch(invite) { const s = this.state, keys = ['quick', 'heute', 'ueber', 'woche', 'kal', 'proj', 'ms', 'notiz', 'tipps'], hide = {}; keys.forEach(k => { hide[k] = true; });
    return { erst: { stage: 'login', tasks: [], projects: [], tiles: [], note: '', baseU: (s.uprojs || []).map(u => u.key), invite: invite || null, pend: {} }, erVia: null, erF: {}, erMsg: '', panel: null, wnOpen: false, fbOpen: false, navOpen: false, invOpen: false, lay: Object.assign({}, s.lay, { erstart: { hide } }), layOpen: null }; }
  invEncode(o) { if ((typeof EC_REAL !== 'undefined' && EC_REAL) && window.ecSync) window.ecSync.invite(o); try { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; } }
  // ---------- Rückmeldungen (Feedback): auf dem Server sammeln, Ähnliche zeigen, Stimmen, Stand zurückmelden ----------
  fbApi(method, path, body) {
    if (!(typeof EC_REAL !== 'undefined' && EC_REAL)) return Promise.resolve(this.fbLokal(method, path, body)); // Entwurf ohne Server: lokal nachgestellt
    return fetch('api/v1/' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(r => r.json().catch(() => ({})).then(j => { if (!r.ok) { const e = new Error(j.fehler || ('Fehler ' + r.status)); e.status = r.status; throw e; } return j; }));
  }
  fbLokal(method, path, body) {
    let L = []; try { L = JSON.parse(localStorage.getItem('ecFbLokal') || '[]'); } catch (e) { L = []; }
    const save = () => { try { localStorage.setItem('ecFbLokal', JSON.stringify(L)); } catch (e) { /* Speicher nicht verfügbar */ } };
    const w = t => new Set((t || '').toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').split(' ').filter(x => x.length >= 3).map(x => x.slice(0, 6)));
    if (method === 'POST' && path === 'feedback') {
      const id = L.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      L.push({ id, art: body.art, titel: String(body.titel || body.was || '').slice(0, 120), was: body.was || '', status: 'neu', stimmen: 1, antwort: '', erstellt: new Date().toISOString() }); save(); return { ok: true, id };
    }
    if (method === 'GET' && path.indexOf('feedback/aehnlich') === 0) {
      const q = w(decodeURIComponent(path.split('q=')[1] || ''));
      return L.filter(x => ['neu', 'geprueft', 'geplant'].includes(x.status)).map(x => { const t = w(x.titel + ' ' + x.was); let n = 0; q.forEach(k => { if (t.has(k)) n++; }); return { x, sc: q.size ? n / Math.min(q.size, t.size || 1) : 0 }; })
        .filter(o => o.sc >= 0.4).sort((a, b) => b.sc - a.sc).slice(0, 5).map(o => ({ id: o.x.id, titel: o.x.titel, art: o.x.art, stimmen: o.x.stimmen, status: o.x.status, eigene: true, gestimmt: true }));
    }
    if (method === 'GET' && path === 'feedback/meine') return L.slice().reverse();
    if (method === 'POST' && /^feedback\/\d+\/stimme$/.test(path)) return { ok: true, neu: false, stimmen: (L.find(x => String(x.id) === path.split('/')[1]) || { stimmen: 1 }).stimmen };
    return {};
  }
  fbSuche() {
    clearTimeout(this._fbT);
    this._fbT = setTimeout(() => {
      const f = this.state.fbF || {}, q = [f.was, f.pas, f.erw].filter(Boolean).join(' ').trim(), my = (this._fbQ = (this._fbQ || 0) + 1);
      if (q.length < 8) { if ((this.state.fbSim || []).length) this.setState({ fbSim: [] }); return; }
      this.fbApi('GET', 'feedback/aehnlich?q=' + encodeURIComponent(q.slice(0, 300))).then(l => { if (my === this._fbQ && Array.isArray(l)) this.setState({ fbSim: l }); }).catch(() => { /* Vorschläge sind nur eine Hilfe */ });
    }, 500);
  }
  fbStimme(id) {
    this.fbApi('POST', 'feedback/' + id + '/stimme').then(r => this.setState({ fbSim: (this.state.fbSim || []).map(x => (x.id === id ? Object.assign({}, x, { gestimmt: true, stimmen: r.stimmen }) : x)), fbMsg: 'Danke, deine Stimme zählt. Du musst nichts weiter schreiben.' }))
      .catch(e => this.setState({ fbMsg: 'Das hat nicht geklappt: ' + e.message }));
  }
  fbLade() {
    this.setState({ fbMineLoading: true });
    this.fbApi('GET', 'feedback/meine').then(l => this.setState({ fbMine: Array.isArray(l) ? l : [], fbMineLoading: false })).catch(() => this.setState({ fbMine: this.state.fbMine || [], fbMineLoading: false }));
  }
  fbSenden(c) {
    const s = this.state, f = s.fbF || {};
    if (s.fbBusy) return;
    if (!c.ok) return this.setState({ fbMsg: 'Bitte kurz beschreiben, was du gemacht hast oder was passiert ist.' });
    const erste = [f.was, f.pas, f.erw].map(x => (x || '').trim()).find(Boolean).split('\n')[0];
    this.setState({ fbBusy: true, fbMsg: '' });
    this.fbApi('POST', 'feedback', { art: f.k || 'fehler', titel: erste.slice(0, 100), was: (f.was || '').trim(), erwartet: (f.erw || '').trim(), passiert: (f.pas || '').trim(), ort: c.ort, geraet: c.geraet, version: c.version })
      .then(() => { this.setState({ fbBusy: false, fbF: { k: f.k }, fbSim: [], fbMsg: 'Danke! Deine Rückmeldung ist angekommen. Den Stand siehst du unter Meine Rückmeldungen.' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? '' : ' (Entwurf ohne Server: nur in diesem Browser gespeichert.)'), fbN: (this.state.fbN || 0) + 1 }); this.fbLade(); })
      .catch(e => this.setState({ fbBusy: false, fbMsg: (e.status === 429 ? e.message : 'Das Senden hat nicht geklappt (' + e.message + '). Dein Text bleibt erhalten. Du kannst ihn auch als Mail öffnen oder kopieren.') }));
  }
  invDecode(tok) { try { let b = String(tok).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return JSON.parse(decodeURIComponent(escape(atob(b)))); } catch (e) { return null; } }
  invBase() { try { return location.origin + location.pathname.replace(/index\.html$/, ''); } catch (e) { return 'https://engineering-cockpit.onrender.com/'; } }
  invCheck(iv) { if (!iv) return 'Dieser Einladungslink ist ungültig.'; const own = (this.state.invites || []).find(x => x.code === iv.c), by = iv.by || 'der Person, die dich eingeladen hat';
    if (own && own.st === 'widerrufen') return 'Diese Einladung wurde zurückgezogen. Bitte ' + by + ' um eine neue Einladung.';
    if (iv.exp && iv.exp < TODAY_ISO) return 'Diese Einladung ist abgelaufen (seit ' + iv.exp.slice(8, 10) + '.' + iv.exp.slice(5, 7) + '.). Bitte ' + by + ' um einen neuen Link.';
    if (own && own.max && own.uses >= own.max) return 'Diese Einladung wurde schon benutzt. Bitte ' + by + ' um einen neuen Link.'; return ''; }
  // ---------- Einladen: Rollen, Server-Zugriff und offene Einladungen (ein Dialog für Projekt, Team und Firma) ----------
  invReal() { return (typeof EC_REAL !== 'undefined' && EC_REAL) && !(typeof window !== 'undefined' && window.EC_VORSCHAU) && !!(typeof window !== 'undefined' && window.ecSync); }
  invRole(r) { const x = String(r || '').toLowerCase(); return /^(owner|projektleitung)/.test(x) ? 'Owner' : (/^gast/.test(x) ? 'Gast' : (/^mitwirkend/.test(x) ? 'Mitwirkender' : (/^leser/.test(x) ? 'Leser' : 'Bearbeiter'))); }
  invRoleName(k) { return ({ Owner: 'Projektleitung', Gast: 'Gast (extern)' })[k] || k; }
  invRoleHint(scope, r) {
    const P = { Owner: 'Projektleitung: darf alles im Projekt, auch Einstellungen, Mitglieder und Einladungen.', Bearbeiter: 'Bearbeiter: darf Aufgaben, Planung und Dateien bearbeiten und weitere Personen einladen.', Mitwirkender: 'Mitwirkender: darf eigene Aufgaben bearbeiten und kommentieren.', Leser: 'Leser: darf nur lesen.', Gast: 'Gast (extern): sieht nur, was für ihn freigegeben ist, zum Beispiel für Kunden und Lieferanten.' };
    const T = { Mitglied: 'Mitglied: arbeitet im Team mit.', Teamleitung: 'Teamleitung: verteilt Aufgaben und plant das Team.' }, F = { Mitarbeiter: 'Mitarbeiter: arbeitet in der Firma mit.', Admin: 'Admin: verwaltet Firma, Personen und Einstellungen.' };
    return (scope === 'projekt' ? P : (scope === 'team' ? T : F))[r] || ''; }
  invMailOk(a) { return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]{2,}$/.test(a); }
  invAdressen(txt) { const out = []; String(txt || '').split(/[,;\s]+/).map(x => x.trim().replace(/^<|>$/g, '').toLowerCase()).filter(Boolean).forEach(x => { if (!out.includes(x)) out.push(x); }); return out; }
  invDatum(iso) { const t = String(iso || ''); return t.length >= 10 ? t.slice(8, 10) + '.' + t.slice(5, 7) + '.' : ''; }
  // Dialog „Einladen“ öffnen. patch: s (projekt/team/firma), k (Ziel), r (Rolle), tab (kollegen/mail/link), pick (Ziel wählbar)
  invDialog(patch) { this.setState({ invOpen: true, invF: Object.assign({ s: 'projekt', k: '', r: '', days: 7, max: 1, d: '', ap: false, tab: 'mail', pick: true }, patch || {}), invLink: '', invMsg: '', invRes: null, invEm: '', invNote: '', invOpt: false, invBusy: false, mbrQ: '', mbrWho: null }); }
  invApi(method, pfad, body) { return window.ecSync.req(method, pfad, body); }
  // Offene Einladungen eines Projekts vom Server holen (nur Projektleitung und Bearbeiter dürfen sie sehen)
  invLoad(pk) { if (!this.invReal() || !pk) return Promise.resolve(); this._invLoading = this._invLoading || {}; this._invLoading[pk] = true;
    return this.invApi('GET', 'einladungen?projekt=' + encodeURIComponent(pk)).then(l => this.setState({ invSrv: Object.assign({}, this.state.invSrv, { [pk]: l }) }), () => this.setState({ invSrv: Object.assign({}, this.state.invSrv, { [pk]: [] }) })); }
  invLoadAll() { if (!this.invReal()) return Promise.resolve(); this._invLoading = this._invLoading || {}; this._invLoading['*'] = true;
    return this.invApi('GET', 'einladungen').then(l => this.setState({ invSrvAll: l }), () => this.setState({ invSrvAll: [] })); }
  invCopy(l, msgKey, extra) { let ok2 = false; try { navigator.clipboard.writeText(l); ok2 = true; } catch (e) { ok2 = false; } if (typeof window !== 'undefined') window.__ecLastCopy = l; this.setState(Object.assign({ [msgKey || 'invMsg']: ok2 ? '📋 Link kopiert.' : 'Kopieren nicht erlaubt: Link markieren und kopieren: ' + l }, extra || {})); }
  // Eine offene Einladung erneut senden (neuer Code, alter wird widerrufen) oder zurückziehen – echt am Server, im Entwurf lokal
  invResend(e, pk) { const done = (msg, extra) => { this.setState(Object.assign({ invBusy: false, invMsg: msg, mbrMsg: msg, mbrMsgPk: pk || null }, extra || {})); if (pk) this.invLoad(pk); else this.invLoadAll(); };
    if (this.invReal()) return this.invApi('POST', 'einladungen/' + encodeURIComponent(e.code) + '/erneut', {}).then(r => { const link = this.invBase() + r.pfad; done(r.email ? (r.gesendet ? 'Einladung noch einmal an ' + r.email + ' geschickt. Der alte Link gilt nicht mehr.' : 'Neuer Link für ' + r.email + ' erstellt. Es wurde keine Mail verschickt (kein E-Mail-Versand eingerichtet): Link kopieren und selbst senden.') : 'Neuer Link erstellt. Der alte Link gilt nicht mehr.', { invLink: link, mbrLink: { pk, link, role: e.rolle || '', exp: String(r.ablauf || '').slice(0, 10) } }); this.invCopy(link); }, er => this.setState({ invMsg: er.message, mbrMsg: er.message, mbrMsgPk: pk || null }));
    const x = (this.state.invites || []).find(y => y.code === e.code); if (!x) return; const code = Math.random().toString(36).slice(2, 8), exp = this.isoAdd(TODAY_ISO, 7), by = (typeof window !== 'undefined' && window.ecMe && window.ecMe.name) || (this.state.erst && this.state.erst.name) || 'Manuel Jung';
    const link = this.invBase() + '#einladung=' + this.invEncode({ v: 1, c: code, s: x.s, k: x.k, n: x.n, r: x.r, by, exp, d: x.d || '', ap: false, em: x.email || '' });
    this.setState({ invites: [Object.assign({}, x, { code, exp, uses: 0, link, st: 'aktiv', joined: [] })].concat((this.state.invites || []).map(y => (y.code === x.code ? Object.assign({}, y, { st: 'widerrufen' }) : y))), invLink: link, invMsg: 'Neue Einladung erstellt, die alte gilt nicht mehr. (Entwurf: es wird keine Mail verschickt.)', mbrMsg: 'Neue Einladung erstellt, die alte gilt nicht mehr. (Entwurf: es wird keine Mail verschickt.)', mbrMsgPk: pk || null }); }
  invRevoke(e, pk) { if (this.invReal()) return this.invApi('DELETE', 'einladungen/' + encodeURIComponent(e.code)).then(() => { this.setState({ invMsg: 'Einladung zurückgezogen. Der Link funktioniert nicht mehr.', mbrMsg: 'Einladung zurückgezogen. Der Link funktioniert nicht mehr.', mbrMsgPk: pk || null }); if (pk) this.invLoad(pk); else this.invLoadAll(); }, er => this.setState({ invMsg: er.message, mbrMsg: er.message, mbrMsgPk: pk || null }));
    this.setState({ invites: (this.state.invites || []).map(y => (y.code === e.code ? Object.assign({}, y, { st: 'widerrufen' }) : y)), invMsg: 'Einladung zurückgezogen. Der Link funktioniert nicht mehr.', mbrMsg: 'Einladung zurückgezogen. Der Link funktioniert nicht mehr.', mbrMsgPk: pk || null }); }
  // Offene Einladungen als Zeilen (Projekt-Mitgliederliste und Verwaltung): Server im echten Betrieb, sonst die lokalen
  invRows(pk) { const real = this.invReal(), s = this.state, F = x => this.invDatum(x);
    if (real) { const src = pk ? (s.invSrv || {})[pk] : s.invSrvAll; return (src || []).filter(x => !x.widerrufen && (pk || !x.projekt || true)).map(x => { const art = x.art || (x.email ? 'mail' : 'link'), max = x.max !== undefined ? x.max : x.max_nutzung, used = x.genutzt || 0, ab = x.ablauf, rolle = x.rolle || x.projekt_rolle;
      return { code: x.code, art, email: x.email || '', rolle: rolle ? (x.projekt || pk ? this.invRoleName(this.invRole(rolle)) : rolle) : '', max, used, erstellt: String(x.erstellt || '').slice(0, 10), ablauf: String(ab || '').slice(0, 10), von: x.von || '', darf: x.darf !== false, ziel: x.ziel_name || '' }; }); }
    return (s.invites || []).filter(x => (!pk || (x.s === 'projekt' && x.k === pk)) && x.st !== 'widerrufen' && x.exp >= TODAY_ISO && !(x.max && x.uses >= x.max)).map(x => ({ code: x.code, art: x.email ? 'mail' : 'link', email: x.email || '', rolle: x.s === 'projekt' ? this.invRoleName(this.invRole(x.r)) : x.r, max: x.max, used: x.uses || 0, erstellt: x.created || TODAY_ISO, ablauf: x.exp, von: '', darf: true, ziel: x.n })); }
  invRowTxt(r) { const F = x => this.invDatum(x), nutz = r.max ? r.used + ' von ' + r.max + ' genutzt' : r.used + ' genutzt (unbegrenzt)';
    return (r.art === 'mail' ? '✉ ' + r.email : '🔗 Link, ' + nutz) + ' – ' + (r.rolle ? r.rolle + ', ' : '') + 'eingeladen am ' + F(r.erstellt) + ', läuft ab am ' + F(r.ablauf); }
  invOpenLink(link) { const m = /#einladung=([A-Za-z0-9_-]+)/.exec(String(link || '')); const iv = m ? this.invDecode(m[1]) : null; this.setState(this.erStartPatch(iv || { bad: true })); }
  invJoin(iv, email) { const s = this.state, U = s.uprojs || [], dom = (String(email).split('@')[1] || '').toLowerCase(), rk = iv.s === 'projekt' ? this.invRole(iv.r) : iv.r, rl = iv.s === 'projekt' ? this.invRoleName(rk) : iv.r;
    if (iv.em && String(email).trim().toLowerCase() !== String(iv.em).toLowerCase()) return { err: 'Diese Einladung gilt nur für die Adresse ' + String(iv.em).replace(/^(.).*@/, '$1***@') + '. Bitte mit dieser Adresse anmelden oder ' + (iv.by || 'die einladende Person') + ' um eine Einladung an deine Adresse bitten.' };
    if (iv.d && dom !== String(iv.d).replace(/^@/, '').toLowerCase()) return { err: 'Diese Einladung gilt nur für Adressen @' + String(iv.d).replace(/^@/, '') + '. Bitte mit dieser Adresse anmelden.' };
    const invs = (s.invites || []).map(x => (x.code === iv.c ? Object.assign({}, x, { uses: (x.uses || 0) + 1, joined: (x.joined || []).concat([email]) }) : x));
    const out = { invites: invs, msg: '', patch: {} };
    if (iv.s === 'projekt') { let u = U.find(x => x.key === iv.k);
      if (u) { PMEMBERS[u.key] = (PMEMBERS[u.key] || []).filter(m => m[0] !== email).concat([[email, rk]]); out.msg = 'Du bist dem Projekt „' + u.name + '“ als ' + rl + ' beigetreten.'; out.patch = { screen: 'pn', upSel: u.key, upTab: 'uebersicht' }; out.join = { key: u.key }; }
      else { const key = 'inv' + iv.c, words = iv.n.split(/\s+/), code = (words.length > 1 ? words[0][0] + words[1][0] : iv.n.slice(0, 2)).toUpperCase();
        u = { key, name: iv.n, code, color: '#0E7A6E', tpl: 'leer', model: 'Geteiltes Projekt', stufe: 1, mods: {}, start: TODAY_ISO, members: ['Du'], nodes: [], risks: [], costs: [], budget: 0, reqs: [], archived: false, invited: { by: iv.by, role: rl } };
        PK_OF[iv.n] = key; PMEMBERS[key] = [[iv.by, 'Owner'], ['Du', rk]];
        out.patch = { uprojs: U.concat([u]), screen: 'pn', upSel: key, upTab: 'uebersicht' }; out.join = { key };
        out.msg = 'Du bist „' + iv.n + '“ als ' + rl + ' beigetreten. Im Entwurf ohne Server kommen die Inhalte von ' + iv.by + ' nicht mit; im echten Tool siehst du hier sofort Aufgaben, Plan und Dateien.'; } }
    else if (iv.s === 'team') { out.msg = 'Du bist dem Team „' + iv.n + '“ als ' + iv.r + ' beigetreten. Teamplanung und Team-Eingang erscheinen, sobald das echte Tool speichert.'; out.join = { team: iv.n }; }
    else { out.msg = 'Du bist der Firma „' + iv.n + '“ als ' + iv.r + ' beigetreten. Organigramm und Freigabewege gelten ab jetzt.'; out.join = { firma: iv.n }; }
    if (iv.ap) out.msg += ' Der Beitritt wartet noch auf die Freigabe durch einen Admin (simuliert).';
    return out; }
  briefOf(pk) { const U = (this.state.uprojs || []).find(u => u.key === pk); return Object.assign({}, PBRIEF[pk] || {}, (U && U.brief) || {}, ((this.state.briefBy || {})[pk]) || {}); }
  themesOf(pk) { const ov = (this.state.pthemeOv || {})[pk]; if (ov) return ov; if (PTHEME[pk]) return PTHEME[pk]; const U = (this.state.uprojs || []).find(u => u.key === pk); return (U && U.themes) || []; }
  codeOf(id) { return (this._pc || (this._pc = this.planCodes()))[id] || ''; }
  depLabel(n, deps) { const pr = ((deps || this.depsOf())[n.id] || []).filter(id => NODE[id]).map(id => { const x = this.depTyTxt(this.depTy(n.id, id)); return (this.codeOf(id) ? this.codeOf(id) + ' ' : '') + NODE[id].name + (x ? ' (' + x + ')' : ''); }); return { code: this.codeOf(n.id), hasDep: pr.length > 0, depTxt: pr.length ? 'nach ' + pr.join(', ') : '' }; }
  nodeBounds(id) { const n = NODE[id], p = NODE[PARENT[id]], k = (n && n.children) || [], prs = (this.depsOf()[id] || []).filter(x => NODE[x]), nd = prs.map(x => [this.depNeed(NODE[x]), NODE[x].name]).sort((a, b) => (a[0] < b[0] ? 1 : -1))[0] || [null, ''];
    return { need: nd[0], needN: nd[1], lo: p ? p.start : null, hi: p ? p.end : null, pn: p ? p.name : '', cs: k.length ? k.reduce((a, c) => (c.start < a ? c.start : a), '9999') : null, ce: k.length ? k.reduce((a, c) => (c.end > a ? c.end : a), '0000') : null }; }
  dayDiff(a, b) { return Math.round((D(a) - D(b)) / 86400000); }
  isoAdd(iso, d) { const x = D(iso); x.setDate(x.getDate() + d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  moveNodeBy(m, d) { m.start = this.isoAdd(m.start, d); m.end = this.isoAdd(m.end, d); if (VNODE[m.id]) { VNODE[m.id].start = m.start; VNODE[m.id].end = m.end; } (m.children || []).forEach(c => this.moveNodeBy(c, d)); }
  fitInto(n, p) { if (!n || !p) return ''; let d = 0; if (n.start < p.start) d = this.dayDiff(p.start, n.start); else if (n.end > p.end) d = -this.dayDiff(n.end, p.end);
    if (d) this.moveNodeBy(n, d); let c = false; if (n.start < p.start) { n.start = p.start; c = true; } if (n.end > p.end) { n.end = p.end; c = true; }
    if (VNODE[n.id]) { VNODE[n.id].start = n.start; VNODE[n.id].end = n.end; } if (c) (n.children || []).forEach(k => this.fitInto(k, n));
    return d || c ? ' In den Zeitraum von „' + p.name + '“ (' + fmt(D(p.start)) + ' – ' + fmt(D(p.end)) + ') gelegt.' : ''; }
  shiftNode(id, mode, days) {
    const n = NODE[id]; if (!n || !days) return; this.planSnap(id); const o0 = [n.start, n.end]; const point = n.type === 'gate'; if (point && mode !== 'move') return;
    const B = this.nodeBounds(id), add = (a, d) => this.isoAdd(a, d), lim = x => ' Grenze: „' + B.pn + '“ ' + x + '.'; let note = '', d = days;
    if (mode === 'move') {
      if (B.lo && add(n.start, d) < B.lo) { d = this.dayDiff(B.lo, n.start); note = lim('beginnt am ' + fmt(D(B.lo))); }
      if (B.hi && add(n.end, d) > B.hi) { d = this.dayDiff(B.hi, n.end); note = lim('endet am ' + fmt(D(B.hi))); }
      if (B.lo && add(n.start, d) < B.lo) d = this.dayDiff(B.lo, n.start);
      if (B.need && add(n.start, d) < B.need) { d = this.dayDiff(B.need, n.start); note = ' Früher geht nicht: „' + n.name + '“ beginnt nach „' + B.needN + '“ (Abhängigkeit, im Detail mit ✕ lösbar).'; }
      if (d) this.moveNodeBy(n, d);
    } else if (mode === 'end') { let ne = add(n.end, d); if (ne < n.start) ne = n.start; if (B.hi && ne > B.hi) { ne = B.hi; note = lim('endet am ' + fmt(D(B.hi))); } if (B.ce && ne < B.ce) { ne = B.ce; note = ' Kürzer geht nicht: Darin liegt etwas bis ' + fmt(D(B.ce)) + '.'; } d = this.dayDiff(ne, n.end); n.end = ne; if (VNODE[id]) VNODE[id].end = n.end; }
    else { let ns = add(n.start, d); if (ns > n.end) ns = n.end; if (B.lo && ns < B.lo) { ns = B.lo; note = lim('beginnt am ' + fmt(D(B.lo))); } if (B.need && ns < B.need) { ns = B.need; note = ' Früher geht nicht: beginnt nach „' + B.needN + '“ (Abhängigkeit, im Detail mit ✕ lösbar).'; } if (B.cs && ns > B.cs) { ns = B.cs; note = ' Kürzer geht nicht: Darin beginnt etwas am ' + fmt(D(B.cs)) + '.'; } d = this.dayDiff(ns, n.start); n.start = ns; if (VNODE[id]) VNODE[id].start = n.start; }
    if (!d) { this.planSnapDrop(id); const m0 = '„' + n.name + '“ bleibt, wo es ist.' + note; return this.setState({ mvMsg: m0, pnMsg: m0 }); }
    this.logH('n:' + id, n.type === 'gate' ? 'Termin' : (mode === 'start' ? 'Start' : 'Ende'), fmt(D(mode === 'start' ? o0[0] : o0[1])), fmt(D(mode === 'start' ? n.start : n.end)));
    days = d;
    const txt = mode === 'end' ? (days > 0 ? 'Ende ' + days + ' Tage später, länger' : 'Ende ' + (-days) + ' Tage früher, kürzer') : mode === 'start' ? (days > 0 ? 'Start ' + days + ' Tage später, kürzer' : 'Start ' + (-days) + ' Tage früher, länger') : (days > 0 ? days + ' Tage später' : (-days) + ' Tage früher');
    const pushT = this.pushNote(id) + (n.children || []).map(c => this.pushNote(c.id)).join('');
    const msgS = '„' + n.name + '“ liegt jetzt ' + (point ? 'auf dem ' + fmt(D(n.end)) : 'von ' + fmt(D(n.start)) + ' bis ' + fmt(D(n.end))) + ' (' + txt + ').' + note + pushT + ' Die Baseline bleibt zum Vergleich erhalten.';
    this.setState({ rev: (this.state.rev || 0) + 1, mvMsg: msgS, pnMsg: msgS });
  }
  moveToDay(id, iso, label) {
    if (typeof id !== 'string' || id.indexOf('wk:') !== 0) return;
    const [, kind, ref] = id.match(/^wk:(\w):(.*)$/) || [];
    if (kind === 't') { const x = TASK[ref]; if (!x) return; return this.dueRule(x, null).proj ? this.setPlan(ref, iso) : this.changeDue(ref, iso); }
    if (kind === 'm') return this.setState({ meetDay: Object.assign({}, this.state.meetDay, { [ref]: iso }), weekMsg: '„' + ref + '“ auf ' + label + ' verschoben. Die Teilnehmer bekommen einen neuen Terminvorschlag.' });
    if (kind === 'n') { const n = NODE[ref]; if (!n) return; const days = Math.round((D(iso) - D(n.end)) / 86400000); if (days) this.shiftNode(ref, 'move', days); this.setState({ weekMsg: '„' + n.name + '“ auf ' + label + ' verschoben. Im Gantt und für alle Beteiligten sofort sichtbar.' }); }
  }
  planSnapOf(id) { const snap = { d: {}, deps: JSON.stringify(this.state.deps || {}), depT: JSON.stringify(this.state.depT || {}) }; this.projNodes(id).forEach(n => { snap.d[n.id] = [n.start, n.end]; }); return snap; }
  planSnap(id) { const pk = this.projPk(id); if (!pk) return; const U = this._undo || (this._undo = {}), R = this._redo || (this._redo = {}); (U[pk] = U[pk] || []).push(this.planSnapOf(id)); if (U[pk].length > 50) U[pk].shift(); R[pk] = []; }
  planSnapDrop(id) { const pk = this.projPk(id), U = this._undo || {}; if (pk && U[pk] && U[pk].length) U[pk].pop(); }
  planCan(pk) { return { undo: !!((this._undo || {})[pk] || []).length, redo: !!((this._redo || {})[pk] || []).length, nU: ((this._undo || {})[pk] || []).length, nR: ((this._redo || {})[pk] || []).length }; }
  planStep(pk, back) { const U = this._undo || (this._undo = {}), R = this._redo || (this._redo = {}), from = back ? U : R, to = back ? R : U, st = from[pk] || [];
    if (!st.length) return this.setState({ pnMsg: back ? 'Nichts zum Rückgängigmachen.' : 'Nichts zum Wiederholen.' });
    const snap = st.pop(), cur = { d: {}, deps: JSON.stringify(this.state.deps || {}), depT: JSON.stringify(this.state.depT || {}) }; let n0 = 0;
    Object.keys(snap.d).forEach(id => { const n = NODE[id]; if (!n) return; cur.d[id] = [n.start, n.end]; if (n.start !== snap.d[id][0] || n.end !== snap.d[id][1]) n0++; n.start = snap.d[id][0]; n.end = snap.d[id][1]; if (VNODE[id]) { VNODE[id].start = n.start; VNODE[id].end = n.end; } });
    (to[pk] = to[pk] || []).push(cur);
    this.setState({ deps: JSON.parse(snap.deps), depT: JSON.parse(snap.depT || '{}'), rev: (this.state.rev || 0) + 1, pnMsg: (back ? '↶ Rückgängig: ' : '↷ Wiederholt: ') + (n0 ? n0 + (n0 === 1 ? ' Termin' : ' Termine') + ' zurückgesetzt' : 'Abhängigkeiten wiederhergestellt') + '.' + (st.length ? ' Noch ' + st.length + ' Schritt' + (st.length === 1 ? '' : 'e') + (back ? ' zurück möglich.' : ' vorwärts möglich.') : '') }); }
  setNodeDate(id, which, iso) {
    const n = NODE[id]; if (!n || !/^\d{4}-\d\d-\d\d$/.test(iso || '')) return; this.planSnap(id); const B = this.nodeBounds(id); let note = '', v = iso;
    if (B.lo && v < B.lo) { v = B.lo; note = ' Das Datum lag vor „' + B.pn + '“, darum ' + fmt(D(v)) + '.'; }
    if (B.hi && v > B.hi) { v = B.hi; note = ' Das Datum lag nach „' + B.pn + '“, darum ' + fmt(D(v)) + '.'; }
    if (B.need && v < B.need && (n.type === 'gate' || which === 'start')) { v = B.need; note = ' Früher geht nicht: „' + n.name + '“ beginnt nach „' + B.needN + '“ (Abhängigkeit, im Detail mit ✕ lösbar).'; }
    if (n.type === 'gate') { n.start = v; n.end = v; }
    else if (which === 'start') { if (B.cs && v > B.cs) { v = B.cs; note = ' Später geht nicht: Darin beginnt etwas am ' + fmt(D(B.cs)) + '.'; } n.start = v; if (n.end < v) n.end = v; }
    else { if (B.ce && v < B.ce) { v = B.ce; note = ' Früher geht nicht: Darin endet etwas am ' + fmt(D(B.ce)) + '.'; } n.end = v; if (n.start > v) n.start = v; }
    if (VNODE[id]) { VNODE[id].start = n.start; VNODE[id].end = n.end; }
    this.logH('n:' + id, n.type === 'gate' ? 'Termin' : (which === 'start' ? 'Start' : 'Ende'), '', fmt(D(which === 'start' ? n.start : n.end)));
    const m0 = '„' + n.name + '“ ' + (n.type === 'gate' ? 'ist jetzt am ' + fmt(D(n.end)) + D(n.end).getFullYear() : 'liegt jetzt von ' + fmt(D(n.start)) + ' bis ' + fmt(D(n.end)) + D(n.end).getFullYear()) + ' (von Hand eingetragen).' + note + this.pushNote(id) + ' Die Baseline bleibt zum Vergleich erhalten.';
    this.setState({ rev: (this.state.rev || 0) + 1, mvMsg: m0, pnMsg: m0 });
  }
  tabSeen(pk, role, k) { if (k === 'uebersicht' || k === 'aufgaben' || k === 'team' || role === 'Owner') return true; const rv = ((this.state.pTabRole || {})[pk] || {})[role]; if (rv && rv[k] !== undefined) return rv[k];
    return role === 'Bearbeiter' ? true : ({ Mitwirkender: ['dokumente', 'anf'], Leser: ['anf'], Gast: [] }[role] || []).includes(k); }
  risksOf(pk) { const s = this.state; if ((s.riskBy || {})[pk]) return s.riskBy[pk]; const U = (s.uprojs || []).find(u => u.key === pk);
    return U ? (U.risks || []).map((r, i) => ({ id: 'r' + i, t: r.t, w: r.w, a: r.a, m: r.m || '', o: r.o || 'Du', st: 'offen' })) : (RISK_SEED[pk] || []).map((r, i) => ({ id: 'r' + i, t: r[0], w: r[1], a: r[2], m: r[3], o: r[4], st: 'offen' })); }
  kstOf(pk) { const s = this.state, ps = (s.psetBy || {})[pk] || {}, U = (s.uprojs || []).find(u => u.key === pk); return ps.kst !== undefined ? ps.kst : ((U && U.kst) || KST0[pk] || ''); }
  iaOf(pk) { const s = this.state, ps = (s.psetBy || {})[pk] || {}, U = (s.uprojs || []).find(u => u.key === pk); return ps.ia !== undefined ? ps.ia : ((U && U.ia) || IA0[pk] || ''); }
  resConf(people, focus, t, accent) { const s = this.state, RED = '#C50F1F', AMB = '#B07B00', est = ecEstH, hF = v => (Math.round(v * 10) / 10).toLocaleString('de-DE') + ' h';
    const REAL = typeof EC_REAL !== 'undefined' && EC_REAL, RK = this.repKeys(), W = this.repWeeks(6);
    const AB = [], abBy = Object.assign({}, ABW_SEED, s.abwBy || {}); Object.keys(abBy).forEach(k => (Array.isArray(abBy[k]) ? abBy[k] : []).forEach(x => { if (x && typeof x === 'object') AB.push(x); }));
    const ord = (s.porder || []).concat(RK), rank = pk => { const i = ord.indexOf(pk); return i < 0 ? 99 : i; };
    const PC = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8A3707', '#107C10'], pcol = pk => PC[Math.max(0, RK.indexOf(pk)) % PC.length];
    const weekOf = (n, w) => { const tw = TASKS.filter(x => !this.isDone(x) && !x.zs && this.ownerOf(x) === n && x.due && x.due >= w.a && x.due <= w.e); let off = 0;
      for (let d = 0; d < 5; d++) { const day = this.isoAdd(w.a, d); if (AB.some(x => x.n === n && day >= x.von && day <= x.bis)) off++; }
      const cap = 32 * (5 - off) / 5, base = REAL ? 0 : Math.round(32 * Math.max(0, (LOAD47[n] || 60) - 40) / 100 * (5 - off) / 5 * 10) / 10, byP = {};
      tw.forEach(x => { const k = PK_OF[x.proj] || 'ohne'; byP[k] = (byP[k] || 0) + est(x); }); return { tw, off, cap, base, byP, hrs: base + Object.values(byP).reduce((a, v) => a + v, 0) }; };
    const rows = [];
    people.filter(n => n && n !== 'Kunde').forEach(n => W.forEach(w => { const r = weekOf(n, w); if (!r.tw.length || (r.cap > 0 && r.hrs <= r.cap)) return;
      const pks = Object.keys(r.byP), cand = r.tw.filter(x => !focus || PK_OF[x.proj] === focus).sort((a, b) => (rank(PK_OF[b.proj]) - rank(PK_OF[a.proj])) || (est(b) - est(a))), over = r.hrs - r.cap, x = cand.find(c => est(c) >= over) || cand.slice().sort((a, b) => est(b) - est(a))[0], partly = !!x && r.cap > 0 && est(x) < over;
      let give = null; if (x) { const pk = PK_OF[x.proj]; (PMEMBERS[pk] || []).map(m => m[0]).filter(m => m !== n && !/Kunde/.test(m)).forEach(m => { const q = weekOf(m, w), l = q.cap ? (q.hrs + est(x)) / q.cap : 9; if (l <= 0.9 && (!give || l < give.l)) give = { m, l }; }); }
      const pct = r.cap ? Math.round(r.hrs / r.cap * 100) : 0;
      rows.push({ wk: w.kw, name: n, kw: 'KW ' + w.kw + ' (' + w.a.slice(8, 10) + '.' + w.a.slice(5, 7) + '.)', why: r.off ? ' · ' + r.off + (r.off === 1 ? ' Tag' : ' Tage') + ' abwesend' : '', load: r.cap ? pct + ' %' : 'abwesend', col: pct > 120 || !r.cap ? RED : AMB,
        parts: pks.map(k => ({ label: (k === 'ohne' ? 'ohne Projekt' : (PCODE[this.pnm(k)] || this.pnm(k))) + ' ' + hF(r.byP[k]), bg: k === focus ? accent : pcol(k) })).concat(r.base ? [{ label: 'Linie/Grundlast ' + hF(r.base), bg: '#8A8886' }] : []),
        tip: (r.cap ? hF(r.hrs) + ' verplant bei ' + hF(r.cap) + ' planbarer Zeit.' : 'Abwesend, aber Aufgaben fällig.') + (x ? ' Vorschlag: „' + x.title + '“ (' + this.pnm(PK_OF[x.proj]) + ', Priorität ' + (rank(PK_OF[x.proj]) + 1) + ', ' + hF(est(x)) + ') ' + (give ? 'an ' + give.m + ' geben oder ' : '') + 'eine Woche später.' + (partly ? ' Das allein reicht nicht ganz: Es fehlen danach noch ' + hF(over - est(x)) + '.' : '') : ' Der Konflikt entsteht in anderen Projekten; dort ausgleichen oder mit der Bereichsleitung priorisieren.'),
        canMv: !!x, mvLabel: x ? '„' + (x.title.length > 26 ? x.title.slice(0, 24) + '…' : x.title) + '“ +1 Woche' : '', canGive: !!(x && give), giveLabel: give ? 'an ' + give.m + ' geben' : '',
        mv: () => { if (!x) return; const o = x.due; x.due = this.isoAdd(x.due, 7); this.logH('t:' + x.id, 'Fällig', fmt(D(o)), fmt(D(x.due))); this.setState({ rev: (this.state.rev || 0) + 1, rcMsg: '„' + x.title + '“ ist jetzt am ' + fmt(D(x.due)) + ' fällig. ' + n + ' wird in KW ' + w.kw + ' entlastet.' }); },
        give: () => { if (!x || !give) return; this.logH('t:' + x.id, 'Verantwortlich', n, give.m); this.setState({ ownerOv: Object.assign({}, this.state.ownerOv, { [x.id]: give.m }), rev: (this.state.rev || 0) + 1, rcMsg: '„' + x.title + '“ liegt jetzt bei ' + give.m + '. ' + give.m + ' bekommt eine Benachrichtigung.' }); } }); }));
    rows.sort((a, b) => a.wk - b.wk);
    return { rows, kwRange: this.repKwRange(W), empty: !rows.length, count: rows.length ? rows.length + (rows.length === 1 ? ' Konflikt' : ' Konflikte') : 'keine Konflikte', msg: s.rcMsg || '', hasMsg: !!s.rcMsg,
      hint: 'Je Person und Woche: Grundlast aus der Linie, Aufgaben aller Projekte nach Fälligkeit und Schätzung, Abwesenheiten. Planbar sind 32 h pro Woche (80 % der Sollzeit). Vorschläge betreffen zuerst das Projekt mit der niedrigsten Priorität (Berichte › Portfolio).' }; }
  dlCsv(file, head, rows) { try { if (typeof document === 'undefined') return false; this.dlXlsx(file.replace(/\.csv$/i, '.xlsx'), head, rows).catch(() => this.dlCsvPlain(file, head, rows)); return true; } catch (e) { return this.dlCsvPlain(file, head, rows); } }
  dlCsvPlain(file, head, rows) { try { const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', csv = '﻿' + [head].concat(rows).map(r => r.map(q).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = file; document.body.appendChild(a); a.click(); a.remove(); return true; } catch (e) { return false; } }
  // echte Excel-Datei (.xlsx): fette, fixierte Kopfzeile mit Filter, Datum und Zahlen als Werte, Spaltenbreiten
  xlsxBlob(file, head, rows) {
    const lib = window.JSZip ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/jszip.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    return lib.then(() => { const esc = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const colN = i => { let n = '', k = i + 1; while (k) { const m = (k - 1) % 26; n = String.fromCharCode(65 + m) + n; k = Math.floor((k - 1) / 26); } return n; };
      const serial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
      const cell = (v, r, c, hd) => { const ref = colN(c) + (r + 1); if (v == null || v === '') return '';
        if (hd) return '<c r="' + ref + '" t="inlineStr" s="2"><is><t>' + esc(v) + '</t></is></c>';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
        const t0 = String(v), tt = t0.trim(), dm = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(tt), im = /^(\d{4})-(\d\d)-(\d\d)$/.exec(tt);
        if (dm) return '<c r="' + ref + '" s="1"><v>' + serial(+dm[3], +dm[2], +dm[1]) + '</v></c>';
        if (im) return '<c r="' + ref + '" s="1"><v>' + serial(+im[1], +im[2], +im[3]) + '</v></c>';
        if (/^-?\d+(,\d+)?$/.test(tt) && tt.length < 12 && !/^-?0\d/.test(tt)) return '<c r="' + ref + '"><v>' + tt.replace(',', '.') + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(t0) + '</t></is></c>'; };
      const all = [head].concat(rows), nc = Math.max(1, head.length), last = colN(nc - 1) + Math.max(1, all.length);
      const wid = head.map((h, i) => Math.min(60, Math.max(8, ...all.map(r => String(r[i] == null ? '' : r[i]).length)) + 2));
      const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + wid.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>'
        + all.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => cell(v, ri, ci, ri === 0)).join('') + '</row>').join('') + '</sheetData><autoFilter ref="A1:' + last + '"/></worksheet>';
      const name = ((file.replace(/\.xlsx$/i, '').split('_')[1] || 'Liste').replace(/[\\\/?*\[\]:']/g, '').slice(0, 31)) || 'Liste';
      const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', z = new window.JSZip();
      z.file('[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
      z.file('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
      z.file('xl/workbook.xml', H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + esc(name) + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + esc(name) + '\'!$A$1:$' + colN(nc - 1) + '$' + Math.max(1, all.length) + '</definedName></definedNames></workbook>');
      z.file('xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
      z.file('xl/styles.xml', H + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F2"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
      z.file('xl/worksheets/sheet1.xml', sheet);
      return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); }); }
  dlXlsx(file, head, rows) { return this.xlsxBlob(file, head, rows).then(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); a.remove(); }); }
  loadLibs() { if (this._libP) return this._libP; const add = src => new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = () => rej(new Error('Bibliothek fehlt: ' + src)); document.head.appendChild(sc); });
    this._libP = (window.JSZip ? Promise.resolve() : add('vendor/jszip.min.js')).then(() => (window.PptxGenJS ? null : add('vendor/pptxgen.bundle.js'))); this._libP.catch(() => { this._libP = null; }); return this._libP; }
  docxEsc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  docxStyles() { const B = (sz, c, x) => '<w:rPr><w:b/><w:color w:val="' + c + '"/><w:sz w:val="' + sz + '"/></w:rPr>', bd = k => '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="BDBDBD"/>';
    return [['ECTitel', '<w:style w:type="paragraph" w:customStyle="1" w:styleId="ECTitel"><w:name w:val="EC Titel"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:after="60"/><w:outlineLvl w:val="0"/></w:pPr>' + B(40, '0F6CBD') + '</w:style>'],
      ['ECUntertitel', '<w:style w:type="paragraph" w:customStyle="1" w:styleId="ECUntertitel"><w:name w:val="EC Untertitel"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:color w:val="616161"/><w:sz w:val="22"/></w:rPr></w:style>'],
      ['ECUeberschrift1', '<w:style w:type="paragraph" w:customStyle="1" w:styleId="ECUeberschrift1"><w:name w:val="EC Überschrift 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="0F6CBD"/></w:pBdr><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr>' + B(26, '0F6CBD') + '</w:style>'],
      ['ECListe', '<w:style w:type="paragraph" w:customStyle="1" w:styleId="ECListe"><w:name w:val="EC Liste"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/><w:ind w:left="284" w:hanging="200"/></w:pPr></w:style>'],
      ['ECTabelle', '<w:style w:type="table" w:customStyle="1" w:styleId="ECTabelle"><w:name w:val="EC Tabelle"/><w:tblPr><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(bd).join('') + '</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>']]; }
  docxBody(B) { const E = v => this.docxEsc(v), run = (t0, o) => '<w:r>' + (o ? '<w:rPr>' + (o.b ? '<w:b/>' : '') + (o.c ? '<w:color w:val="' + o.c + '"/>' : '') + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + E(t0) + '</w:t></w:r>';
    const para = (t0, st, o) => '<w:p>' + (st ? '<w:pPr><w:pStyle w:val="' + st + '"/></w:pPr>' : '') + String(t0 == null ? '' : t0).split('\n').map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + run(l, o)).join('') + '</w:p>';
    const cell = (t0, w, head) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8EEF6"/>' : '') + '</w:tcPr>' + String(t0 == null ? '' : t0).split('\n').map(l => '<w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>' + run(l, head ? { b: true } : null) + '</w:p>').join('') + '</w:tc>';
    const tbl = (head, rows, ws) => { const n = (head || rows[0] || ['']).length, W = ws || Array(n).fill(Math.floor(9638 / n));
      return '<w:tbl><w:tblPr><w:tblStyle w:val="ECTabelle"/><w:tblW w:w="5000" w:type="pct"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>' + W.map(w => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>'
        + (head ? '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + head.map((h, i) => cell(h, W[i], true)).join('') + '</w:tr>' : '') + rows.map(r => '<w:tr>' + r.map((c, i) => cell(c, W[i], !head && i === 0)).join('') + '</w:tr>').join('') + '</w:tbl><w:p/>'; };
    return B.map(b => { const k = b[0];
      if (k === 't') return para(b[1], 'ECTitel'); if (k === 'st') return para(b[1], 'ECUntertitel'); if (k === 'h') return para(b[1], 'ECUeberschrift1');
      if (k === 'p') return para(b[1], null, b[2]); if (k === 'b') return (b[1] && b[1].length ? b[1] : ['–']).map(x => para('• ' + x, 'ECListe')).join('');
      if (k === 'kv') return tbl(null, b[1], [2800, 6838]); if (k === 'tbl') return tbl(b[1], b[2].length ? b[2] : [b[1].map((x, i) => (i ? '' : 'keine'))], b[3]);
      if (k === 'sig') return tbl(null, [b[1].map(() => '\n\n'), b[1].map(x => 'Datum, Unterschrift\n' + x)]);
      return ''; }).join(''); }
  async docxMake(B, file) { await this.loadLibs(); const z0 = new window.JSZip(), z = { file: (p, c) => z0.file(p, c, { createFolders: false }), generateAsync: o => z0.generateAsync(o) }, W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    z.file('[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + CT + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + CT + 'styles+xml"/><Override PartName="/word/footer1.xml" ContentType="' + CT + 'footer+xml"/></Types>');
    z.file('_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    z.file('word/styles.xml', X + '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/><w:sz w:val="20"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' + this.docxStyles().map(x => x[1]).join('') + '</w:styles>');
    const gr = '<w:rPr><w:color w:val="808080"/><w:sz w:val="16"/></w:rPr>';
    z.file('word/footer1.xml', X + '<w:ftr ' + W + '><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r>' + gr + '<w:t xml:space="preserve">Engineering Cockpit · Entwurf · Seite </w:t></w:r><w:fldSimple w:instr="PAGE"><w:r>' + gr + '<w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>');
    z.file('word/document.xml', X + '<w:document ' + W + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + this.docxBody(B) + '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>');
    const blob = await z.generateAsync({ type: 'blob', mimeType: CT + 'document' }); this.dlBlob(blob, file); return blob; }
  docxParas() { return /<w:p(?:\s[^>]*?)?(?<!\/)>[\s\S]*?<\/w:p>/g; }
  docxText(x) { return (x.match(this.docxParas()) || []).map(p => Array.from(p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)).map(m => m[1]).join('')).join('\n'); }
  async docxLoad(kind, buf, name) { await this.loadLibs(); const zip = await window.JSZip.loadAsync(buf); if (!zip.file('word/document.xml')) throw new Error('Das ist keine Word-Datei (word/document.xml fehlt).');
    const tokens = new Set(); for (const f of Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))) { const x = await zip.file(f).async('string'); (this.docxText(x).match(/\{\{\s*[^{}]+?\s*\}\}/g) || []).forEach(t0 => tokens.add(t0.replace(/[{}]/g, '').trim())); }
    this._docTpl = Object.assign({}, this._docTpl, { [kind]: { buf, name } }); const T = Array.from(tokens);
    this.setState({ wordTpl: Object.assign({}, this.state.wordTpl, { [kind]: { name, tokens: T } }), wordBusy: false, wordMsg: 'Word-Vorlage „' + name + '“ geladen: ' + (T.length ? T.length + ' Platzhalter' + (T.some(k => /^inhalt$/i.test(k)) ? ', mit Platzhalter für den ganzen Bericht' : '') + '.' : 'keine Platzhalter gefunden. Tipp: ' + '{' + '{Inhalt}' + '}' + ' in eine leere Zeile schreiben, dort setzt das Cockpit den ganzen Bericht ein.') }); return T; }
  async docxFill(kind, vals, B, file) { const T = (this._docTpl || {})[kind]; if (!T) throw new Error('Keine Word-Vorlage'); await this.loadLibs(); const zip = await window.JSZip.loadAsync(T.buf);
    const norm = k => String(k).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, ''), V = {}; Object.keys(vals).forEach(k => { V[norm(k)] = vals[k]; });
    const E = v => this.docxEsc(v), TR = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g, setT = (p, text) => { let i = 0; return p.replace(/(<w:t)(?:\s[^>]*)?(>)([\s\S]*?)(<\/w:t>)/g, (m, a, b, c, d) => (i++ === 0 ? a + ' xml:space="preserve">' + text + d : a + '>' + d)); };
    let n = 0, body = false; const miss = new Set();
    for (const f of Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))) { let x = await zip.file(f).async('string');
      x = x.replace(this.docxParas(), p => { const ts = Array.from(p.matchAll(TR)); if (!ts.length) return p; const full = ts.map(m => m[1]).join(''); if (full.indexOf('{{') < 0) return p;
        const only = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/.exec(full);
        if (only && norm(only[1]) === 'inhalt' && f === 'word/document.xml') { n++; body = true; return this.docxBody(B); }
        if (only) { const v = V[norm(only[1])]; if (v === undefined) { miss.add(only[1]); return p; } n++; return String(v).split('\n').map(line => setT(p, E(line))).join(''); }
        return setT(p, full.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m0, k) => { const v = V[norm(k)]; if (v === undefined) { miss.add(k); return m0; } n++; return E(String(v).replace(/\n/g, ' · ')); })); });
      zip.file(f, x); }
    if (body && zip.file('word/styles.xml')) { let st = await zip.file('word/styles.xml').async('string'); const add = this.docxStyles().filter(([id]) => st.indexOf('w:styleId="' + id + '"') < 0).map(x => x[1]).join(''); if (add) zip.file('word/styles.xml', st.replace('</w:styles>', add + '</w:styles>')); }
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }); this.dlBlob(blob, file); return { n, body, miss: Array.from(miss) }; }
  async wordGo(kind, R, msgKey) { const key = msgKey || 'wordMsg', set = m0 => this.setState({ [key]: m0, wordBusy: false }); if (!R) return; if (R.err) return set(R.err); const T = (this._docTpl || {})[kind];
    try { if (T) { const r0 = await this.docxFill(kind, R.vals, R.B, R.file); set('„' + R.file + '“ aus deiner Vorlage „' + T.name + '“ erzeugt: ' + r0.n + ' Platzhalter ausgefüllt' + (r0.miss.length ? '; unbekannt: ' + r0.miss.join(', ') : '') + '.'); }
      else { await this.docxMake(R.B, R.file); set('Word-Datei „' + R.file + '“ heruntergeladen (Cockpit-Layout, A4). Eigene Vorlage: ⤓ Export › Word-Bericht.'); } }
    catch (e) { set('Fehler: ' + (e && e.message ? e.message : e)); } }
  mtgDoc(m, prot) { const P = prot || { dec: [], info: [], acts: [] }, d = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4), L = a => (a.length ? a.join('\n') : '–');
    const acts = P.acts.filter(a => a.text), base = [['Besprechung', m.title], ['Termin', d(m.day) + ', ' + m.time + ' Uhr'], ['Projekt', m.proj], ['Teilnehmer', m.who.join(', ')], ['Protokoll', 'Du']];
    const B = [['t', 'Besprechungsprotokoll'], ['st', m.title + ' · ' + d(m.day)], ['kv', base], ['h', 'Tagesordnung'], ['b', m.agenda], ['h', 'Beschlüsse'], ['b', P.dec], ['h', 'Maßnahmen'],
      ['tbl', ['Nr.', 'Maßnahme', 'Wer', 'Bis', 'Stand'], acts.map((a, i) => [String(i + 1), a.text, a.who === 'Du' ? 'ich' : a.who, d(a.due), a.task ? 'Aufgabe angelegt' : 'offen']), [700, 4638, 1700, 1300, 1300]], ['h', 'Informationen'], ['b', P.info]];
    const vals = { Titel: 'Besprechungsprotokoll', Besprechung: m.title, Termin: d(m.day) + ', ' + m.time + ' Uhr', Datum: d(m.day), Projekt: m.proj, Teilnehmer: m.who.join(', '), Tagesordnung: L(m.agenda), Beschluesse: L(P.dec), Massnahmen: L(acts.map(a => a.text + ' (' + a.who + ', bis ' + d(a.due) + ')')), Informationen: L(P.info), Projektleitung: 'Du' };
    return { B, vals, file: 'Protokoll_' + m.title.replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 40) + '_' + m.day + '.docx' }; }
  dlBlob(blob, file) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); a.remove(); window.__ecLastFile = { blob, file }; }
  async pptLoad(buf, name) { await this.loadLibs(); const zip = await window.JSZip.loadAsync(buf), files = Object.keys(zip.files); const colors = {}; let fonts = {}, logo = null;
    const th = files.find(f => /^ppt\/theme\/theme\d+\.xml$/.test(f));
    if (th) { const x = await zip.file(th).async('string'); ['accent1', 'accent2', 'accent3', 'dk1', 'dk2', 'lt1'].forEach(k => { const m = new RegExp('<a:' + k + '>[\\s\\S]*?(?:srgbClr val="([0-9A-Fa-f]{6})"|lastClr="([0-9A-Fa-f]{6})")').exec(x); if (m) colors[k] = (m[1] || m[2]).toUpperCase(); });
      const mj = /<a:majorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(x), mn = /<a:minorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(x); fonts = { major: mj ? mj[1] : '', minor: mn ? mn[1] : '' }; }
    for (const rf of files.filter(f => /^ppt\/(slideMasters|slideLayouts)\/_rels\/[^/]+\.rels$/.test(f)).sort()) { if (logo) break; const r = await zip.file(rf).async('string'), m = /Target="\.\.\/media\/([^"]+\.(png|jpe?g))"/i.exec(r); if (m && zip.file('ppt/media/' + m[1])) { const b = await zip.file('ppt/media/' + m[1]).async('base64'); logo = 'data:image/' + (/png/i.test(m[2]) ? 'png' : 'jpeg') + ';base64,' + b; } }
    const slides = files.filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)), tokens = new Set();
    for (const f of slides) { const x = await zip.file(f).async('string'), txt = x.replace(/<\/a:t>[\s\S]*?<a:t(?: [^>]*)?>/g, '').replace(/<[^>]+>/g, ' '); (txt.match(/\{\{\s*[^{}]+?\s*\}\}/g) || []).forEach(t0 => tokens.add(t0.replace(/[{}]/g, '').trim())); }
    this._pptTpl = { buf, name, colors, fonts, logo };
    this.setState({ pptTpl: { name, colors, fonts, hasLogo: !!logo, tokens: Array.from(tokens), slides: slides.length }, pptMsg: 'Vorlage „' + name + '“ geladen: ' + slides.length + ' Folien, ' + Object.keys(colors).length + ' Farben, Schrift ' + (fonts.major || 'Standard') + (logo ? ', Logo' : ', kein Logo gefunden') + (tokens.size ? ', ' + tokens.size + ' Platzhalter.' : ', keine Platzhalter.') }); }
  async pptFill(vals, file) { const T = this._pptTpl; if (!T) throw new Error('Keine Vorlage'); await this.loadLibs(); const zip = await window.JSZip.loadAsync(T.buf);
    const norm = k => String(k).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, ''), V = {}; Object.keys(vals).forEach(k => { V[norm(k)] = vals[k]; });
    const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), setT = (p, text) => { let i = 0; return p.replace(/(<a:t(?: [^>]*)?>)([\s\S]*?)(<\/a:t>)/g, (m, a, b, c) => a + (i++ === 0 ? text : '') + c); };
    let n = 0; const miss = new Set();
    for (const f of Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))) { let x = await zip.file(f).async('string');
      x = x.replace(/<a:p>[\s\S]*?<\/a:p>|<a:p [^>]*>[\s\S]*?<\/a:p>/g, p => { const ts = Array.from(p.matchAll(/<a:t(?: [^>]*)?>([\s\S]*?)<\/a:t>/g)); if (!ts.length) return p; const full = ts.map(m => m[1]).join(''); if (full.indexOf('{{') < 0) return p;
        const only = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/.exec(full);
        if (only) { const v = V[norm(only[1])]; if (v === undefined) { miss.add(only[1]); return p; } n++; return String(v).split('\n').map(line => setT(p, esc(line))).join(''); }
        return setT(p, full.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m0, k) => { const v = V[norm(k)]; if (v === undefined) { miss.add(k); return m0; } n++; return esc(String(v).replace(/\n/g, ' · ')); })); });
      zip.file(f, x); }
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }); this.dlBlob(blob, file); return { n, miss: Array.from(miss) }; }
  async pptMake(D0, file, tokensOnly) { await this.loadLibs(); const K = this.pptKit({ foot: D0.name + ' · Stand ' + D0.date, title: D0.name, noBy: !!tokensOnly }), p = K.p, A1 = K.A1, fB = K.fB, fH = K.fH, DK = K.DK;
    if (tokensOnly) { let sl; K.title('{{Projekt}}', '{{Modell}} · Projektleitung {{Projektleitung}} · {{Zeitraum}}', 'Stand {{Datum}}');
      sl = K.S(); K.head(sl, 'Status: {{Ampel}}', 'Projekt {{Projekt}}');
      [['Termine', '{{Termine}}'], ['Kosten', '{{Kosten}}'], ['Risiken', '{{Risiken}}']].forEach(([h, tk], i) => { const x = 0.5 + i * 4.19; sl.addShape(p.ShapeType.roundRect, { x, y: 1.6, w: 3.95, h: 0.9, fill: { color: K.CARD }, line: { color: K.LINE, width: 0.75 }, rectRadius: 0.05 }); sl.addText(h, { x: x + 0.2, y: 1.65, w: 3.55, h: 0.3, fontSize: 11, color: K.MUT, fontFace: fB, valign: 'middle', margin: 0 }); sl.addText(tk, { x: x + 0.2, y: 1.95, w: 3.55, h: 0.5, fontSize: 14, bold: true, color: K.TX, fontFace: fB, valign: 'middle', margin: 0 }); });
      [['Erreicht', '{{Erreicht}}'], ['Nächste Schritte', '{{NaechsteSchritte}}'], ['Entscheidungsbedarf', '{{Entscheidungsbedarf}}']].forEach(([h, tk], i) => { const x = 0.5 + i * 4.19; sl.addShape(p.ShapeType.roundRect, { x, y: 2.75, w: 3.95, h: 4.0, fill: { color: K.CARD }, line: { color: K.LINE, width: 0.75 }, rectRadius: 0.05 }); sl.addText(h, { x: x + 0.2, y: 2.87, w: 3.55, h: 0.38, fontSize: 14, bold: true, color: DK, fontFace: fH, valign: 'middle', margin: 0 }); sl.addText(tk, { x: x + 0.2, y: 3.35, w: 3.55, h: 3.25, fontSize: 12, color: K.TX, fontFace: fB, valign: 'top', margin: 0, fit: 'shrink' }); });
      [['Meilensteine', '{{Meilensteine}}'], ['Offene Aufgaben', '{{OffeneAufgaben}}'], ['Überfällige Aufgaben', '{{Ueberfaellig}}'], ['Team und Zuständigkeiten', '{{Team}}'], ['Kosten', 'Budget {{Budget}} · Ist {{Ist}} · Nachträge {{Nachtraege}}\nKostenstelle {{Kostenstelle}} · Innenauftrag {{Innenauftrag}}'], ['Plan gegen Ist', '{{PlanIst}}'], ['Risiken', '{{Risikoliste}}'], ['Offene Punkte', '{{OffenePunkte}}'], ['Entscheidungen', '{{Entscheidungen}}'], ['Änderungen seit letzter Woche', '{{Aenderungen}}']].forEach(([h, tk]) => { const s2 = K.S(); K.head(s2, h, 'Projekt {{Projekt}}'); s2.addText(tk, { x: 0.5, y: 1.6, w: 12.33, h: 5.2, fontSize: 14, color: K.TX, valign: 'top', fontFace: fB, margin: 0, fit: 'shrink' }); });
      sl = K.S(); K.head(sl, 'Hinweise zur Vorlage', 'Diese Folie vor dem Hochladen löschen');
      K.bul(sl, ['Platzhalter stehen in doppelten geschweiften Klammern, zum Beispiel Projekt oder OffeneAufgaben. Beim Erzeugen ersetzt das Cockpit sie durch die echten Werte.', 'Steht ein Listen-Platzhalter allein in einer Zeile, wird er zu mehreren Zeilen. Im Fließtext werden die Einträge mit · getrennt.', 'Farben, Schriften und Logo in PowerPoint anpassen, die Platzhalter stehen lassen und die Datei im Cockpit als Vorlage hochladen.', 'Die vollständige Liste aller Platzhalter zeigt das Cockpit im Bereich Präsentation des Projekts.', 'Nicht benötigte Folien kannst du löschen, weitere Folien mit den gleichen Platzhaltern kannst du ergänzen.'], { x: 0.5, y: 1.6, w: 12.33, h: 5.2, fontSize: 16 });
      return K.finish(file); }
    const sel = D0.sel, tOpt = o => K.tOpt(o), bul = (sl, lines, o) => K.bul(sl, lines, o);
    if (sel.titel) K.title(D0.name, D0.sub, 'Projektstatus · Stand ' + D0.date);
    if (sel.chg && D0.chg && D0.chg.length) { const sl = K.S(); K.head(sl, 'Was hat sich seit letzter Woche geändert?', D0.name); bul(sl, D0.chg, { x: 0.5, y: 1.6, w: 12.33, h: 5.2, fontSize: 16 }); }
    if (sel.status) K.proj(D0);
    if (sel.gantt && D0.nodes.length) { const lo = D0.nodes.reduce((a, x) => (x.a < a ? x.a : a), '9999'), hi = D0.nodes.reduce((a, x) => (x.b > a ? x.b : a), '0000'), span = Math.max(1, this.dayDiff(hi, lo) + 1), X0 = 4.4, W = 8.23, xs = d => X0 + this.dayDiff(d, lo) / span * W, PER = 13, pages = Math.ceil(D0.nodes.length / PER);
      for (let pg = 0; pg < pages; pg++) { const sl = K.S(); K.head(sl, 'Termine' + (pages > 1 ? ' (' + (pg + 1) + '/' + pages + ')' : ''), D0.model || D0.name);
        let m = lo.slice(0, 8) + '01'; while (m <= hi) { const x = Math.max(X0, xs(m)); sl.addShape(p.ShapeType.line, { x, y: 1.9, w: 0, h: 4.6, line: { color: 'E0E4E8', width: 0.75 } }); sl.addText(['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'][+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4), { x: x + 0.02, y: 1.6, w: 0.9, h: 0.28, fontSize: 11, color: K.MUT, fontFace: fB, margin: 0 }); m = this.isoAdd(m, 32).slice(0, 8) + '01'; }
        if (D0.today >= lo && D0.today <= hi) sl.addShape(p.ShapeType.line, { x: xs(D0.today), y: 1.9, w: 0, h: 4.6, line: { color: 'C50F1F', width: 1.25, dashType: 'dash' } });
        D0.nodes.slice(pg * PER, (pg + 1) * PER).forEach((x, i) => { const y = 2.0 + i * 0.34, c = x.st === 'erledigt' ? '107C10' : (x.st === 'ueberfaellig' ? 'C50F1F' : (x.phase ? A1 : '5B8FD0')), w0 = 3.9 - x.lvl * 0.2;
          sl.addText(K.cut(x.name, K.cpl(w0, 11, !!x.phase) - 1), { x: 0.5 + x.lvl * 0.2, y, w: w0, h: 0.3, fontSize: 11, bold: !!x.phase, fontFace: fB, color: K.TX, valign: 'middle', margin: 0 });
          if (x.pt) sl.addShape(x.gate ? p.ShapeType.rect : p.ShapeType.diamond, { x: xs(x.b) - 0.1, y: y + 0.05, w: 0.2, h: 0.2, fill: { color: c } }); else sl.addShape(p.ShapeType.roundRect, { x: xs(x.a), y: y + (x.phase ? 0.05 : 0.08), w: Math.max(0.06, xs(this.isoAdd(x.b, 1)) - xs(x.a)), h: x.phase ? 0.2 : 0.14, fill: { color: c }, rectRadius: 0.03 }); });
        sl.addText('◆ Meilenstein  ■ Quality Gate  · rot = überfällig, grün = erledigt, gestrichelt = heute', { x: 0.5, y: 6.6, w: 12.33, h: 0.28, fontSize: 11, color: K.MUT, fontFace: fB, margin: 0, valign: 'middle' }); } }
    if (sel.ms && D0.ms.length) K.tableSlides('Meilensteine und Quality Gates', ['Meilenstein / Gate', 'Termin', 'Status'], D0.ms.map(r => [r.name, r.date, { text: r.st, options: { color: r.col, bold: r.col !== '242424' } }]), { colW: [8.1, 2.1, 2.13], sub: D0.name });
    if (sel.tasks) { if (D0.tasks.length) K.tableSlides('Offene Aufgaben (' + D0.openCount + ', davon ' + D0.lateCount + ' überfällig)', ['Aufgabe', 'Verantwortlich', 'Fällig'], D0.tasks.map(r => [r.title, r.who, { text: r.due, options: { color: r.late ? 'C50F1F' : '242424', bold: r.late } }]), { colW: [8.1, 2.5, 1.73], sub: D0.name }); else { const sl = K.S(); K.head(sl, 'Offene Aufgaben', D0.name); bul(sl, ['Keine offenen Aufgaben.'], { x: 0.5, y: 1.6, w: 12.33, h: 1 }); } }
    if (sel.team && D0.team.length) K.tableSlides('Team und Zuständigkeiten', ['Person', 'Rolle', 'Projektanteil', 'Offene Aufgaben'], D0.team.map(r => [this.repName(r.name), r.role, r.pct, String(r.open)]), { colW: [4.3, 3.3, 2.4, 2.33], sub: D0.name });
    if (sel.kosten && D0.budget) { const sl = K.S(); K.head(sl, 'Kosten', D0.name); const BV = [['Budget', D0.budget, 'B8C2CC'], ['Ist', D0.cost, D0.cost > D0.budget ? 'C50F1F' : A1], ['Nachträge (genehmigt)', D0.nach, '8E99A4']], mx = Math.max(1, ...BV.map(b => b[1])) * 1.12, base = 6.1, hh = 4.1;
      sl.addShape(p.ShapeType.line, { x: 0.5, y: base, w: 7.5, h: 0, line: { color: K.LINE, width: 1.25 } });
      BV.forEach(([lb, v, c], i) => { const bh = Math.max(0.04, v / mx * hh), x = 0.9 + i * 2.4; sl.addShape(p.ShapeType.rect, { x, y: base - bh, w: 1.6, h: bh, fill: { color: c } });
        sl.addText(D0.fE(v), { x: x - 0.4, y: base - bh - 0.4, w: 2.4, h: 0.36, fontSize: 14, bold: true, color: K.TX, fontFace: fB, align: 'center', valign: 'middle', margin: 0 }); sl.addText(lb, { x: x - 0.4, y: base + 0.08, w: 2.4, h: 0.36, fontSize: 12, color: K.MUT, fontFace: fB, align: 'center', valign: 'middle', margin: 0 }); });
      K.card(sl, 8.4, 1.6, 4.43, 3.2, 'Kennzahlen', ['Budget: ' + D0.fE(D0.budget), 'Ist: ' + D0.fE(D0.cost) + ' (' + Math.round(D0.cost / D0.budget * 100) + ' %)', 'Genehmigte Nachträge: ' + D0.fE(D0.nach), 'Kostenstelle ' + D0.kst + (D0.ia ? ' · Innenauftrag ' + D0.ia : '')], { fontSize: 14 }); }
    if (sel.risk && D0.risks.length) K.tableSlides('Risiken', ['W×A', 'Risiko', 'Maßnahme', 'Verantwortlich'], D0.risks.map(r => [{ text: String(r.sc), options: { bold: true, color: 'FFFFFF', fill: { color: r.c }, align: 'center' } }, r.t, r.m, r.o]), { colW: [0.9, 4.6, 4.9, 1.93], rowH: 0.5, lines: 2, sub: D0.name });
    if (sel.opl && D0.opl.length) K.tableSlides('Offene Punkte', ['ID', 'Offener Punkt', 'Wer', 'Bis'], D0.opl.map(r => [r.id, r.t, r.who, { text: r.due, options: { color: r.late ? 'C50F1F' : '242424', bold: r.late } }]), { colW: [1.0, 7.4, 2.3, 1.63], rowH: 0.5, lines: 2, sub: D0.name });
    if (sel.trace && D0.trace) K.tableSlides('Nachverfolgbarkeit', ['ID', 'Anforderung', 'Testfälle', 'Nachweis'], D0.trace.rows.slice(0, 120).map(r => [r[0], r[1], r[2], { text: r[3], options: { color: r[3] === 'bestanden' ? '107C10' : (r[3] === 'fehlgeschlagen' ? 'C50F1F' : '242424'), bold: r[3] === 'fehlgeschlagen' } }]), { colW: [1.3, 6.2, 2.7, 2.13], rowH: 0.5, lines: 2, sub: D0.name + ' · ' + D0.trace.text });
    if (sel.opl && D0.dec.length) K.tableSlides('Entscheidungen', ['ID', 'Entscheidung', 'Am'], D0.dec.slice(-30).reverse().map(r => [r.id, r.t, r.d]), { colW: [1.0, 9.2, 2.13], rowH: 0.5, lines: 2, sub: D0.name });
    if (sel.next) { const sl = K.S(); K.head(sl, 'Nächste Schritte', D0.name); bul(sl, D0.nextLines, { x: 0.5, y: 1.6, w: 12.33, h: 5.2, fontSize: 18 }); }
    return K.finish(file); }
  llUI(ctx, exclude, opt) { const s = this.state, stop = new Set(['und', 'der', 'die', 'das', 'mit', 'für', 'von', 'eine', 'einen', 'oder', 'nicht', 'wird', 'werden', 'auch', 'nach', 'über', 'beim', 'dann', 'noch', 'schon', 'weil', 'wenn', 'zwei', 'vier', 'neue', 'neuer', 'projekt', 'phase', 'aufgabe']);
    const toks = str => (String(str || '').toLowerCase().match(/[a-zäöüß0-9]{4,}/g) || []).filter(w => !stop.has(w)), stem = w => w.slice(0, 6), C = new Set(toks(ctx).map(stem));
    const L = WISSEN.filter(w => w.cat === 'Lessons Learned' && w.okey !== exclude && !(opt.dis || {})[w.id]).map(w => { const ws = Array.from(new Set(toks(w.title + ' ' + w.tags.join(' ') + ' ' + w.f.map(x => x[1]).join(' ')).map(stem))), hit = ws.filter(x => C.has(x)), tagHit = w.tags.filter(tg => C.has(stem(tg.toLowerCase())));
      return { w, hit, tagHit, score: hit.length + tagHit.length * 2 + (w.help || 0) * 0.05 }; }).filter(x => x.hit.length >= 2 || x.tagHit.length >= 1).sort((a, b) => b.score - a.score);
    const shown = opt.all ? L : L.slice(0, 3);
    return { items: shown.map(({ w, tagHit, hit }) => { const rec = (w.f.find(x => x[0] === 'Empfehlung') || w.f[w.f.length - 1] || ['', ''])[1], taken = !!(opt.taken || {})[w.id], helped = !!(s.wHelp || {})[w.id];
        return { id: w.id, kind: w.kind === 'gut' ? 'Lief gut' : 'Verbessern', bg: w.kind === 'gut' ? '#107C10' : '#A33F06', title: w.title, rec, meta: 'aus ' + w.origin + ' · ' + w.date + ' · passt zu: ' + (tagHit.length ? tagHit.join(', ') : hit.slice(0, 3).join(', ')) + ' · ' + ((w.help || 0) + (helped ? 1 : 0)) + '× hilfreich',
          takeLabel: taken ? opt.takenLbl : opt.takeLbl, takeBg: taken ? '#107C10' : 'transparent', takeFg: taken ? '#FFFFFF' : 'inherit', take: () => opt.onTake(w, rec, taken),
          helpLabel: helped ? '👍 Hilfreich' : '👍', helpPressed: helped ? 'true' : 'false', help: () => this.setState({ wHelp: Object.assign({}, s.wHelp, { [w.id]: !helped }) }),
          dis: () => opt.onDis(w), details: () => this.setState({ panel: { kind: 'wissen', id: w.id, from: s.screen } }) }; }),
      empty: !L.length, count: L.length, more: L.length > 3 && !opt.all, moreLabel: 'Alle ' + L.length + ' passenden anzeigen' }; }
  modX(pk, tab, t, accent, on) { const s = this.state, U = (s.uprojs || []).find(u => u.key === pk), name = this.pnm(pk), RED = '#C50F1F', GRN = '#107C10', AMB = '#B07B00';
    if (!pk || !name) return { is: {}, msg: '', hasMsg: false };
    const tasks = TASKS.filter(x => x.proj === name), open = tasks.filter(x => !this.isDone(x)), mem = (PMEMBERS[pk] || []).filter(m => m[0] !== 'Kunde' && !m[4]).map(m => m[0]);
    const pad = v => String(v).padStart(2, '0'), now = () => { const d = new Date(); return '' + TODAY_DM + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    const save = (patch, msg, log) => { const p = Object.assign({}, patch, { mxMsg: msg || '' }); if (log) p.audBy = Object.assign({}, this.state.audBy, { [pk]: (((this.state.audBy || {})[pk]) || []).concat([[now(), 'Du'].concat(log)]) }); this.setState(p); };
    const chip = (sel, label, go) => ({ label, pressed: sel ? 'true' : 'false', ring: sel ? accent : t.border, bg: sel ? t.soft : t.surface, go });
    const fE = v => Math.round(v).toLocaleString('de-DE') + ' €', hF = v => (Math.round(v * 100) / 100).toLocaleString('de-DE') + ' h', fd = iso => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' : '–');
    const F = s.mxF || {}, setF = k => e => this.setState({ mxF: Object.assign({}, this.state.mxF, { [k]: e && e.target ? e.target.value : '' }) }), setFv = (k, v) => this.setState({ mxF: Object.assign({}, this.state.mxF, { [k]: v }) });
    const sponsor = PL_OF[pk] === 'Du' || !PL_OF[pk] ? 'die Bereichsleitung' : PL_OF[pk];
    const est = ecEstH, ini2 = n => n.split(/[ .]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    // Risiken
    const R = this.risksOf(pk), sc = r => r.w * r.a, rc = v => (v >= 12 ? RED : (v >= 6 ? AMB : GRN));
    const setR = (l, msg, log) => save({ riskBy: Object.assign({}, this.state.riskBy, { [pk]: l }) }, msg, log);
    const risk = { items: R.slice().sort((a, b) => ((a.st === 'geschlossen') - (b.st === 'geschlossen')) || (sc(b) - sc(a))).map(r => ({ title: r.t, score: String(sc(r)), bg: r.st === 'geschlossen' ? '#8A8886' : rc(sc(r)), strike: r.st === 'geschlossen' ? 'line-through' : 'none',
        sub: 'Wahrscheinlichkeit ' + r.w + ' × Auswirkung ' + r.a + ' · verantwortlich ' + r.o + ' · ' + r.st, m: r.m ? 'Maßnahme: ' + r.m : 'Noch keine Maßnahme', mCol: r.m ? t.text : RED,
        stLabel: r.st === 'geschlossen' ? 'Wieder öffnen' : (r.st === 'offen' ? '▶ In Bearbeitung' : '✓ Schließen'),
        step: () => { const nx = r.st === 'geschlossen' ? 'offen' : (r.st === 'offen' ? 'in Bearbeitung' : 'geschlossen'); setR(R.map(x => (x.id === r.id ? Object.assign({}, x, { st: nx }) : x)), 'Risiko „' + r.t + '“: ' + nx + '.', ['Risiko „' + r.t + '“', 'Status', r.st, nx]); },
        del: () => setR(R.filter(x => x.id !== r.id), 'Risiko gelöscht.', ['Risiko „' + r.t + '“', 'gelöscht', 'W' + r.w + '×A' + r.a, '']) })),
      empty: !R.length, count: R.filter(r => r.st !== 'geschlossen').length + ' offen · ' + R.filter(r => r.st !== 'geschlossen' && sc(r) >= 12).length + ' hoch', grid: [],
      text: F.rt || '', setText: setF('rt'), m: F.rm || '', setM: setF('rm'),
      ws: [1, 2, 3, 4, 5].map(v => chip((F.rw || 3) === v, String(v), () => setFv('rw', v))), as: [1, 2, 3, 4, 5].map(v => chip((F.ra || 3) === v, String(v), () => setFv('ra', v))),
      owners: mem.slice(0, 8).map(n => chip((F.ro || 'Du') === n, n, () => setFv('ro', n))),
      add: () => { const F2 = this.state.mxF || {}, tt = (F2.rt || '').trim(); if (!tt) return this.setState({ mxMsg: 'Erst beschreiben, was schiefgehen kann.' });
        const r = { id: 'r' + Date.now(), t: tt, w: F2.rw || 3, a: F2.ra || 3, m: (F2.rm || '').trim(), o: F2.ro || 'Du', st: 'offen' };
        save({ riskBy: Object.assign({}, this.state.riskBy, { [pk]: R.concat([r]) }), mxF: Object.assign({}, F2, { rt: '', rm: '' }) }, 'Risiko erfasst, Bewertung ' + (r.w * r.a) + (r.w * r.a >= 12 ? ' (hoch). Bitte eine Maßnahme festlegen.' : '.'), ['Risiko „' + r.t + '“', 'angelegt', '', 'W' + r.w + '×A' + r.a]); },
      kiGo: () => { const up = (this.state.uprojs || []).find(x => x.key === pk); ecKiRisk(this, pk, 'Projekt: ' + (PNAME_OF[pk] || (up && up.name) || pk) + (up ? '\nVorgehen: ' + ecModelLabel(up) + (up.desc ? '\nBeschreibung: ' + up.desc : '') + ((up.nodes || []).length ? '\nPhasen und Meilensteine: ' + up.nodes.map(n => n && (n.name || n.t)).filter(Boolean).slice(0, 15).join(', ') : '') : ''), R.map(r => r.t)); },
      kiBusy: s.kiBusy === 'risk:' + pk, kiErr: (s.rkErr || {})[pk] || '', hasKiErr: !!(s.rkErr || {})[pk] && s.kiBusy !== 'risk:' + pk, hasSug: ((s.rkSug || {})[pk] || []).length > 0,
      sug: ((s.rkSug || {})[pk] || []).map((r, i) => { const v = r.w * r.a, drop = () => this.setState({ rkSug: Object.assign({}, this.state.rkSug, { [pk]: ((this.state.rkSug || {})[pk] || []).filter((z, k) => k !== i) }) });
        return { title: r.t, sub: (r.m ? 'Maßnahme: ' + r.m + ' · ' : '') + 'Wahrscheinlichkeit ' + r.w + ' × Auswirkung ' + r.a, score: String(v), bg: rc(v), drop,
          take: () => { const R2 = this.risksOf(pk), nr = { id: 'r' + Date.now(), t: r.t, w: r.w, a: r.a, m: r.m || '', o: 'Du', st: 'offen' }; save({ riskBy: Object.assign({}, this.state.riskBy, { [pk]: R2.concat([nr]) }) }, 'Risiko übernommen, Bewertung ' + v + '.', ['Risiko „' + r.t + '“', 'angelegt (KI-Vorschlag)', '', 'W' + r.w + '×A' + r.a]); drop(); } }; }) };
    for (let a = 5; a >= 1; a--) for (let w = 1; w <= 5; w++) { const n = R.filter(r => r.st !== 'geschlossen' && r.w === w && r.a === a).length; risk.grid.push({ n: n ? String(n) : '', bg: rc(w * a), op: n ? '1' : '0.22', aria: 'Wahrscheinlichkeit ' + w + ', Auswirkung ' + a + ': ' + n + ' Risiken' }); }
    // Zeiten
    const tk = x => 't:' + x.id, timesOf = x => (((AKTE_SEED[tk(x)] || {}).times) || []).concat((((s.akte || {})[tk(x)] || {}).times) || []);
    const TL = []; tasks.forEach(x => timesOf(x).forEach(r => TL.push({ x, d: r[0], who: r[1], h: r[2], note: r[3] || '' })));
    const hSum = TL.reduce((a, r) => a + r.h, 0), byP = {}; TL.forEach(r => { byP[r.who] = (byP[r.who] || 0) + r.h; }); const mxP = Math.max(1, ...Object.values(byP).concat([0]));
    const selT = tasks.find(x => x.id === F.zt) || open[0], wz = ((s.wzBy || {})[pk]) || '';
    const zeit = { sum: hF(hSum), count: TL.length + (TL.length === 1 ? ' Buchung' : ' Buchungen'), people: Object.keys(byP).sort((a, b) => byP[b] - byP[a]).map(n => ({ name: n, h: hF(byP[n]), w: Math.round(byP[n] / mxP * 100) + '%' })),
      rows: TL.slice().reverse().slice(0, 15).map(r => ({ d: r.d, who: r.who, task: r.x.title, h: hF(r.h), note: r.note, sub: r.who + (r.note ? ' · ' + r.note : ''), open: () => this.openTask(r.x.id, U ? 'pn' : 'projekt') })), empty: !TL.length,
      tasks: open.slice(0, 8).map(x => chip(!!selT && selT.id === x.id, x.title.length > 34 ? x.title.slice(0, 32) + '…' : x.title, () => setFv('zt', x.id))), noTasks: !open.length,
      hs: [0.5, 1, 2, 4, 8].map(v => chip((F.zh || 1) === v, v.toLocaleString('de-DE') + ' h', () => setFv('zh', v))), note: F.zn || '', setNote: setF('zn'),
      book: () => { const F2 = this.state.mxF || {}, x = tasks.find(y => y.id === F2.zt) || open[0]; if (!x) return this.setState({ mxMsg: 'Keine offene Aufgabe zum Buchen.' });
        const h = F2.zh || 1, k = tk(x), cur = Object.assign({ doku: [], files: [], times: [], inv: [] }, (this.state.akte || {})[k] || {}); cur.times = cur.times.concat([[TODAY_DM, 'Du', h, (F2.zn || '').trim()]]);
        save({ akte: Object.assign({}, this.state.akte, { [k]: cur }), mxF: Object.assign({}, F2, { zn: '' }) }, hF(h) + ' auf „' + x.title + '“ gebucht. Steht auch an der Aufgabe unter Zeiten.', ['Zeit „' + x.title + '“', 'gebucht', '', hF(h)]); },
      wz: wz ? 'Wochenzettel ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + ': ' + wz : 'Wochenzettel ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + ': noch nicht eingereicht', wzLabel: wz ? 'Zurückziehen' : 'Wochenzettel einreichen',
      wzGo: () => save({ wzBy: Object.assign({}, this.state.wzBy, { [pk]: wz ? '' : 'eingereicht, wartet auf Freigabe durch ' + sponsor }) }, wz ? 'Wochenzettel zurückgezogen.' : 'Wochenzettel eingereicht. Die Freigabe landet im Posteingang von ' + sponsor + '.', ['Wochenzettel ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '', 'Status', wz ? 'eingereicht' : 'offen', wz ? 'zurückgezogen' : 'eingereicht']) };
    // Kapazität
    const PCT = n => { const m = (PMEMBERS[pk] || []).find(x => x[0] === n), p = m && m[3] ? parseInt(m[3], 10) : NaN; return isNaN(p) ? 20 : p; };
    const RR = mem.map(n => { const my = open.filter(x => this.ownerOf(x) === n), hrs = my.filter(x => !x.due || x.due <= this.isoAdd(TODAY_ISO, 28)).reduce((a, x) => a + est(x), 0), cap = 40 * PCT(n) / 100 * 4, load = cap ? Math.round(hrs / cap * 100) : 0; return { n, my, hrs, cap, load, tot: LOAD47[n] || 70 }; });
    const ov = RR.filter(r => r.load > 100 && r.my.length).sort((a, b) => b.load - a.load)[0], lo = RR.slice().sort((a, b) => a.load - b.load)[0], big = ov ? ov.my.slice().sort((a, b) => est(b) - est(a))[0] : null;
    const res = { rows: RR.map(r => ({ name: r.n, ini: ecFotoOf(r.n) ? '' : ini2(r.n), av: ecAv(r.n, accent), pct: PCT(r.n) + ' % im Projekt', hrs: hF(r.hrs) + ' geplant von ' + hF(r.cap) + ' verfügbar', w: Math.min(100, r.load) + '%', col: r.load > 100 ? RED : (r.load > 85 ? AMB : GRN), load: r.load + ' %',
        tot: 'über alle Projekte ' + r.tot + ' %', totCol: r.tot > 95 ? RED : t.muted, n: r.my.length + ' offene Aufgaben' })),
      empty: !RR.length, hasOver: !!ov, ok: !ov, overText: ov ? ov.n + ' ist in den nächsten 4 Wochen mit ' + ov.load + ' % überplant.' + (big && lo && lo.n !== ov.n ? ' Vorschlag: „' + big.title + '“ (' + hF(est(big)) + ') an ' + lo.n + ' (' + lo.load + ' %) geben.' : '') : 'Niemand ist in den nächsten 4 Wochen überplant.',
      canBal: !!(ov && big && lo && lo.n !== ov.n), balance: () => { if (!(ov && big && lo)) return; save({ ownerOv: Object.assign({}, this.state.ownerOv, { [big.id]: lo.n }) }, '„' + big.title + '“ liegt jetzt bei ' + lo.n + '. ' + lo.n + ' bekommt eine Benachrichtigung.', ['Aufgabe „' + big.title + '“', 'Verantwortlich', ov.n, lo.n]); },
      hint: 'Grundlage: Projektanteil (Team › ✎) × 40 h pro Woche, Schätzungen der offenen Aufgaben mit Fälligkeit bis 11.12. Die Gesamtauslastung kommt aus allen Projekten und Linienaufgaben.' };
    // Change Requests
    const C = ((s.crBy || {})[pk]) || CRX_SEED[pk] || [], setC = (l, msg, log, extra) => save(Object.assign({ crBy: Object.assign({}, this.state.crBy, { [pk]: l }) }, extra || {}), msg, log);
    const setSt = (c, st) => setC(C.map(x => (x.id === c.id ? Object.assign({}, x, { st }) : x)), c.id + ' ' + st + '.' + (st === 'genehmigt' && c.cost ? ' ' + fE(c.cost) + ' stehen jetzt als Nachtrag unter Finanzen.' : '') + (st === 'genehmigt' && c.days ? ' Plan um ' + c.days + ' Tage anpassen: Reiter Planung.' : ''), [c.id + ' „' + c.t + '“', 'Status', c.st, st]);
    const cr = { items: C.slice().reverse().map(c => ({ id: c.id, title: c.t, sub: c.art + ' · ' + (c.cost ? '+' + fE(c.cost) : 'ohne Mehrkosten') + (c.days ? ' · +' + c.days + ' Tage' : '') + ' · von ' + c.by + ', ' + c.d, why: c.why, hasWhy: !!c.why,
        st: c.st, stBg: c.st === 'genehmigt' ? GRN : (c.st === 'abgelehnt' ? RED : AMB), pending: c.st === 'eingereicht', ok: () => setSt(c, 'genehmigt'), no: () => setSt(c, 'abgelehnt') })),
      empty: !C.length, count: C.filter(c => c.st === 'eingereicht').length + ' offen · ' + C.filter(c => c.st === 'genehmigt').length + ' genehmigt', who: 'Freigabe durch ' + sponsor + ' (Owner oder Auftraggeber).',
      t: F.ct || '', setT: setF('ct'), why: F.cw || '', setWhy: setF('cw'), cost: F.cc || '', setCost: setF('cc'), days: F.cd || '', setDays: setF('cd'),
      arts: ['Umfang', 'Termin', 'Kosten', 'Qualität'].map(k => chip((F.ca || 'Umfang') === k, k, () => setFv('ca', k))), open: !!s.crNew, toggle: () => this.setState({ crNew: !s.crNew }), btn: s.crNew ? 'Abbrechen' : '+ Change Request',
      add: () => { const F2 = this.state.mxF || {}; if (!(F2.ct || '').trim()) return this.setState({ mxMsg: 'Kurz beschreiben, was sich ändern soll.' });
        const c = { id: 'CR-' + pad(C.length + 1), t: F2.ct.trim(), art: F2.ca || 'Umfang', cost: parseFloat(String(F2.cc || '0').replace(/\./g, '').replace(',', '.')) || 0, days: parseInt(F2.cd || '0', 10) || 0, why: (F2.cw || '').trim(), st: 'eingereicht', by: 'Du', d: TODAY_DM };
        setC(C.concat([c]), c.id + ' eingereicht. Die Freigabe liegt jetzt bei ' + sponsor + '.', [c.id + ' „' + c.t + '“', 'eingereicht', '', c.art], { mxF: Object.assign({}, F2, { ct: '', cw: '', cc: '', cd: '' }), crNew: false }); },
      sm42: pk === 'sm42', openOld: () => this.setState({ panel: { kind: 'crs', id: 'crs', from: 'planung' } }) };
    // Statusbericht
    const SB = Object.assign({ amp: null, erreicht: null, naechst: null, entsch: null, sent: [] }, ((s.sbBy || {})[pk]) || {}), setSB = p => this.setState({ sbBy: Object.assign({}, this.state.sbBy, { [pk]: Object.assign({}, SB, p) }) });
    const FB = pk === 'sm42' ? [['', 480000], ['', 212400]] : (typeof PFIN !== 'undefined' && PFIN[pk] ? PFIN[pk].B : null);
    const budget = U ? (U.budget || 0) : (FB ? FB[0][1] : 0), cost = U ? (U.costs || []).reduce((a, c) => a + c[1], 0) : (FB ? FB[1][1] : 0);
    const ovd = open.filter(x => x.due && x.due < TODAY_ISO).length, hiR = R.filter(r => r.st !== 'geschlossen' && sc(r) >= 12).length, AC = { 'grün': GRN, gelb: AMB, rot: RED };
    const autoA = ovd > 2 || hiR > 1 || (budget && cost > budget) ? 'rot' : (ovd || hiR ? 'gelb' : 'grün'), amp = SB.amp || autoA;
    const dDone = tasks.filter(x => this.isDone(x)).slice(-4).map(x => '• ' + x.title).join('\n') || '• noch nichts abgeschlossen';
    const dNext = open.slice().sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 3).map(x => '• ' + x.title + ' (bis ' + fd(x.due) + ')').join('\n') || '• –';
    const dEnt = C.filter(c => c.st === 'eingereicht').map(c => '• ' + c.id + ' „' + c.t + '“ freigeben').concat(R.filter(r => r.st !== 'geschlossen' && sc(r) >= 12 && !r.m).map(r => '• Maßnahme für Risiko „' + r.t + '“ festlegen')).join('\n') || '• keiner';
    const status = { lights: [['Termine', ovd ? ovd + ' Aufgaben überfällig' : 'im Plan', ovd > 2 ? RED : (ovd ? AMB : GRN)], ['Kosten', budget ? Math.round(cost / budget * 100) + ' % vom Budget verbraucht' : 'kein Budget hinterlegt', budget && cost > budget ? RED : (budget ? GRN : t.strong)], ['Risiken', hiR ? hiR + ' hoch bewertet' : 'keine hohen Risiken', hiR > 1 ? RED : (hiR ? AMB : GRN)]].map(([l, v, c]) => ({ l, v, c })),
      amps: ['grün', 'gelb', 'rot'].map(a => ({ label: a, pressed: amp === a ? 'true' : 'false', ring: amp === a ? AC[a] : t.border, bg: amp === a ? AC[a] : t.surface, fg: amp === a ? '#FFFFFF' : t.text, go: () => setSB({ amp: a }) })),
      ampNote: SB.amp ? 'Gesamtampel von dir gesetzt (Vorschlag aus den Daten: ' + autoA + ').' : 'Gesamtampel automatisch aus Terminen, Kosten und Risiken: ' + autoA + '. Du kannst sie überschreiben.', ampCol: AC[amp],
      erreicht: SB.erreicht !== null ? SB.erreicht : dDone, naechst: SB.naechst !== null ? SB.naechst : dNext, entsch: SB.entsch !== null ? SB.entsch : dEnt,
      setE: e => setSB({ erreicht: e && e.target ? e.target.value : '' }), setN: e => setSB({ naechst: e && e.target ? e.target.value : '' }), setD: e => setSB({ entsch: e && e.target ? e.target.value : '' }),
      reset: () => setSB({ amp: null, erreicht: null, naechst: null, entsch: null }), to: 'Geht an ' + sponsor + ' und erscheint im Portfolio unter Berichte › Statusbericht.',
      send: () => save({ sbBy: Object.assign({}, this.state.sbBy, { [pk]: Object.assign({}, SB, { sent: SB.sent.concat([{ d: '' + TODAY_DE + '', amp }]) }) }) }, 'Statusbericht (Ampel ' + amp + ') an ' + sponsor + ' gesendet.', ['Statusbericht', 'gesendet', '', 'Ampel ' + amp]),
      pdf: () => this.setState({ mxMsg: 'Der Bericht würde jetzt als PDF erzeugt, mit Logo, Ampeln und den drei Textfeldern.' }),
      hist: SB.sent.slice().reverse().map(x => ({ text: x.d + ' · Ampel ' + x.amp + ' · von dir gesendet', c: AC[x.amp] })), noHist: !SB.sent.length };
    // Audit
    const flatN = []; const walk = l => (l || []).forEach(n => { flatN.push(n); walk(n.children); }); walk(PTREE_OF[pk]);
    const AU = [], H = s.hist || {}; tasks.forEach(x => (H['t:' + x.id] || HIST_SEED['t:' + x.id] || []).forEach(h => AU.push({ when: h[0], who: h[1], obj: 'Aufgabe „' + x.title + '“', typ: 'Aufgaben', field: h[2], a: h[3], b: h[4] })));
    flatN.forEach(n => (H['n:' + n.id] || HIST_SEED['n:' + n.id] || []).forEach(h => AU.push({ when: h[0], who: h[1], obj: (n.kindLabel || 'Phase') + ' „' + n.name + '“', typ: 'Planung', field: h[2], a: h[3], b: h[4] })));
    (((s.audBy || {})[pk]) || []).forEach(h => AU.push({ when: h[0], who: h[1], obj: h[2], typ: /^Risiko/.test(h[2]) ? 'Risiken' : /^(OP|E)-/.test(h[2]) ? 'Offene Punkte' : (/^CR-/.test(h[2]) ? 'Change Requests' : (/^Zeit|^Wochenzettel/.test(h[2]) ? 'Zeiten' : 'Sonstiges')), field: h[3], a: h[4], b: h[5] }));
    const wk = w => { const m = /(\d\d)\.(\d\d)\.\s*(\d\d:\d\d)?/.exec(w || '') || []; return (m[2] || '00') + (m[1] || '00') + (m[3] || '00:00'); };
    AU.sort((a, b) => (wk(a.when) < wk(b.when) ? 1 : -1)); const af = s.audF || 'Alle', typs = ['Alle'].concat(['Aufgaben', 'Planung', 'Risiken', 'Offene Punkte', 'Change Requests', 'Zeiten', 'Sonstiges'].filter(x => AU.some(r => r.typ === x)));
    const AUf = AU.filter(r => af === 'Alle' || r.typ === af);
    const audit = { rows: AUf.slice(0, 50).map(r => ({ when: r.when, who: r.who, ini: ecFotoOf(r.who) ? '' : ini2(r.who), av: ecAv(r.who, '#5C5C5C'), obj: r.obj, field: r.field, a: r.a || '–', b: r.b || '–' })), empty: !AUf.length, count: AU.length + ' Einträge, unveränderbar gespeichert',
      filters: typs.map(x => chip(af === x, x, () => this.setState({ audF: x }))),
      csv: () => { const ok2 = this.dlCsv('Verlauf_' + name.replace(/\W+/g, '_') + '.csv', ['Zeitpunkt', 'Person', 'Objekt', 'Feld', 'Alt', 'Neu'], AU.map(r => [r.when, r.who, r.obj, r.field, r.a, r.b])); this.setState({ mxMsg: ok2 ? 'Verlauf als Excel-Datei heruntergeladen (' + AU.length + ' Einträge).' : 'Download im Browser nicht möglich.' }); } };
    // Finanzen: Kostenstelle, Innenauftrag, Nachträge
    const kst = this.kstOf(pk), ia = this.iaOf(pk), apC = C.filter(c => c.st === 'genehmigt' && c.cost);
    const fin = { kst: kst || 'nicht hinterlegt', ia: ia || 'nicht hinterlegt', kstCol: kst ? t.text : t.muted, iaCol: ia ? t.text : t.muted, edit: () => this.setState({ panel: { kind: 'settings', id: 'settings', from: U ? 'pn' : 'projekt' }, setSub: 'stamm', setMsg: '' }),
      nach: apC.map(c => ({ text: c.id + ' ' + c.t, amt: '+' + fE(c.cost) })), hasNach: apC.length > 0, nachSum: 'Nachträge gesamt +' + fE(apC.reduce((a, c) => a + c.cost, 0)) };
    // Team: Abwesenheiten, Kontakte
    const AB = ((s.abwBy || {})[pk]) || ABW_SEED[pk] || [], setAB = (l, msg, log) => save({ abwBy: Object.assign({}, this.state.abwBy, { [pk]: l }) }, msg, log);
    const KT = ((s.ktBy || {})[pk]) || KT_SEED[pk] || [], setKT = (l, msg, log, extra) => save(Object.assign({ ktBy: Object.assign({}, this.state.ktBy, { [pk]: l }) }, extra || {}), msg, log);
    const EC = { hoch: RED, mittel: AMB, niedrig: GRN };
    const team = { abw: AB.map((a, i) => { const hit = open.filter(x => this.ownerOf(x) === a.n && x.due >= a.von && x.due <= a.bis); return { name: a.n, ini: ecFotoOf(a.n) ? '' : ini2(a.n), av: ecAv(a.n, accent), text: a.art + ' · ' + fd(a.von) + (a.bis !== a.von ? ' – ' + fd(a.bis) : ''), warn: hit.length ? '⚠ ' + hit.length + ' Aufgabe' + (hit.length > 1 ? 'n' : '') + ' fällig in dieser Zeit: ' + hit.map(x => x.title).join(', ') : '', hasWarn: hit.length > 0,
        del: () => setAB(AB.filter((x, k) => k !== i), 'Abwesenheit gelöscht.', ['Abwesenheit ' + a.n, 'gelöscht', a.art, '']) }; }), abwEmpty: !AB.length,
      abwWho: mem.slice(0, 8).map(n => chip((F.an || mem[0]) === n, n, () => setFv('an', n))), abwArt: ['Urlaub', 'Krank', 'Schulung', 'Dienstreise'].map(k => chip((F.aa || 'Urlaub') === k, k, () => setFv('aa', k))),
      abwVon: F.av || '2026-11-23', abwBis: F.ab || '2026-11-27', setVon: setF('av'), setBis: setF('ab'),
      abwAdd: () => { const F2 = this.state.mxF || {}, a = { n: F2.an || mem[0], von: F2.av || ecDatumOder('2026-11-23', 0), bis: F2.ab || F2.av || ecDatumOder('2026-11-27', 4), art: F2.aa || 'Urlaub' }; if (!a.n) return; if (a.bis < a.von) a.bis = a.von; setAB(AB.concat([a]), a.art + ' für ' + a.n + ' eingetragen.', ['Abwesenheit ' + a.n, a.art, '', fd(a.von) + '–' + fd(a.bis)]); },
      kt: KT.map((k, i) => ({ name: k.n, f: k.f, e: 'Einfluss ' + k.e, eCol: EC[k.e] || t.strong, c: k.c ? 'Thema: ' + k.c : '', hasC: !!k.c, del: () => setKT(KT.filter((x, j) => j !== i), 'Kontakt entfernt.', ['Kontakt ' + k.n, 'entfernt', '', '']) })), ktEmpty: !KT.length,
      ktN: F.kn || '', setKtN: setF('kn'), ktF: F.kf || '', setKtF: setF('kf'), ktC: F.kc || '', setKtC: setF('kc'), ktE: ['hoch', 'mittel', 'niedrig'].map(k => chip((F.ke || 'mittel') === k, k, () => setFv('ke', k))),
      ktAdd: () => { const F2 = this.state.mxF || {}; if (!(F2.kn || '').trim()) return this.setState({ mxMsg: 'Name des Kontakts fehlt.' }); const k = { n: F2.kn.trim(), f: (F2.kf || '').trim(), e: F2.ke || 'mittel', c: (F2.kc || '').trim() };
        setKT(KT.concat([k]), 'Kontakt „' + k.n + '“ hinzugefügt.', ['Kontakt ' + k.n, 'hinzugefügt', '', k.f], { mxF: Object.assign({}, F2, { kn: '', kf: '', kc: '' }) }); } };
    // Offene Punkte und Entscheidungen
    const OP = ((s.oplBy || {})[pk]) || OPL_SEED[pk] || [], DC = ((s.decBy || {})[pk]) || DEC_SEED[pk] || [], of = s.oplF || 'offen';
    const setOP = (l, msg, log, extra) => save(Object.assign({ oplBy: Object.assign({}, this.state.oplBy, { [pk]: l }) }, extra || {}), msg, log);
    const OPv = OP.filter(o => of === 'alle' || (of === 'offen' ? o.st === 'offen' : o.st === 'offen' && o.due < TODAY_ISO));
    const opl = { items: OPv.map(o => { const late = o.st === 'offen' && o.due < TODAY_ISO; return { id: o.id, title: o.t, done: o.st === 'erledigt', strike: o.st === 'erledigt' ? 'line-through' : 'none', sub: o.who + ' · bis ' + fd(o.due) + (o.src ? ' · aus ' + o.src : ''), col: late ? RED : t.muted, late, lateTxt: late ? 'überfällig' : '',
        mark: o.st === 'erledigt' ? '✓' : '', ring: o.st === 'erledigt' ? GRN : t.strong, bg: o.st === 'erledigt' ? GRN : t.surface, aria: (o.st === 'erledigt' ? 'Wieder öffnen: ' : 'Erledigt: ') + o.t,
        toggle: () => setOP(OP.map(x => (x.id === o.id ? Object.assign({}, x, { st: x.st === 'erledigt' ? 'offen' : 'erledigt' }) : x)), o.id + (o.st === 'erledigt' ? ' wieder offen.' : ' erledigt.'), [o.id + ' „' + o.t + '“', 'Status', o.st, o.st === 'erledigt' ? 'offen' : 'erledigt']),
        canTask: o.st === 'offen' && !o.task, hasTask: !!o.task,
        task: () => { const id = 'opk' + (s.rev || 0) + '_' + TASKS.length, x = { id, title: o.t, proj: name, due: o.due, bucket: 'Backlog', prio: 'Mittel', owner: o.who, mine: o.who === 'Du', ms: null, desc: 'Aus offenem Punkt ' + o.id + (o.src ? ' (' + o.src + ')' : ''), est: 2, co: [] }; TASKS.push(x); TASK[id] = x;
          setOP(OP.map(z => (z.id === o.id ? Object.assign({}, z, { task: id }) : z)), o.id + ' ist jetzt eine Aufgabe für ' + o.who + '.', [o.id + ' „' + o.t + '“', 'Aufgabe angelegt', '', o.who], { rev: (this.state.rev || 0) + 1 }); },
        openTask: () => (o.task ? this.openTask(o.task, U ? 'pn' : 'projekt') : null) }; }),
      empty: !OPv.length, count: OP.filter(o => o.st === 'offen').length + ' offen · ' + OP.filter(o => o.st === 'offen' && o.due < TODAY_ISO).length + ' überfällig',
      filters: [['offen', 'Offen'], ['ueber', 'Überfällig'], ['alle', 'Alle']].map(([k, l]) => chip(of === k, l, () => this.setState({ oplF: k }))),
      t: F.ot || '', setT: setF('ot'), due: F.od || '2026-11-27', setDue: setF('od'), whos: mem.slice(0, 8).map(n => chip((F.ow || 'Du') === n, n, () => setFv('ow', n))),
      add: () => { const F2 = this.state.mxF || {}; if (!(F2.ot || '').trim()) return this.setState({ mxMsg: 'Kurz beschreiben, was offen ist.' }); const o = { id: 'OP-' + pad(OP.length + 1), t: F2.ot.trim(), who: F2.ow || 'Du', due: F2.od || '2026-11-27', st: 'offen', src: 'von Hand' };
        setOP(OP.concat([o]), o.id + ' angelegt, ' + o.who + ' bis ' + fd(o.due) + '.', [o.id + ' „' + o.t + '“', 'angelegt', '', o.who], { mxF: Object.assign({}, F2, { ot: '' }) }); },
      decs: DC.slice().reverse().map(d => ({ id: d.id, title: d.t, why: d.why, hasWhy: !!d.why, sub: d.d + ' · ' + d.by + (d.src ? ' · ' + d.src : '') })), decEmpty: !DC.length, decCount: DC.length + (DC.length === 1 ? ' Entscheidung' : ' Entscheidungen'),
      dt: F.dt || '', setDt: setF('dt'), dw: F.dw || '', setDw: setF('dw'),
      decAdd: () => { const F2 = this.state.mxF || {}; if (!(F2.dt || '').trim()) return this.setState({ mxMsg: 'Was wurde entschieden?' }); const d = { id: 'E-' + pad(DC.length + 1), t: F2.dt.trim(), why: (F2.dw || '').trim(), by: 'Du', d: TODAY_DM, src: 'von Hand' };
        save({ decBy: Object.assign({}, this.state.decBy, { [pk]: DC.concat([d]) }), mxF: Object.assign({}, F2, { dt: '', dw: '' }) }, d.id + ' im Entscheidungslog. Es lässt sich nicht mehr ändern, nur durch eine neue Entscheidung ersetzen.', [d.id + ' „' + d.t + '“', 'entschieden', '', 'Du']); } };
    // Projektabschluss
    const CL = Object.assign({ abn: null, ll: [], closed: '' }, ((s.clBy || {})[pk]) || {}), setCL = (p, msg, log, extra) => save(Object.assign({ clBy: Object.assign({}, this.state.clBy, { [pk]: Object.assign({}, CL, p) }) }, extra || {}), msg, log);
    const archived = !!(((s.psetBy || {})[pk]) || {}).archived;
    const ABR = [['ok', 'ohne Mängel abgenommen'], ['rest', 'mit Restpunkten abgenommen'], ['nein', 'nicht abgenommen']];
    const openT = open.length, openOP = OP.filter(o => o.st === 'offen').length, openCR = C.filter(c => c.st === 'eingereicht').length, openRk = R.filter(r => r.st !== 'geschlossen').length;
    const llG = CL.ll.filter(l => l.k === 'gut').length, llV = CL.ll.filter(l => l.k === 'verbessern').length, llOk = llG > 0 && llV > 0, abnOk = !!CL.abn && CL.abn.res !== 'nein';
    const nodesP = []; const wP = l => (l || []).forEach(x => { nodesP.push(x); wP(x.children); }); wP(PTREE_OF[pk]); const endPlan = nodesP.reduce((a, n) => (n.end > a ? n.end : a), '0000');
    const blM = ((Object.assign({}, typeof BL_SEED !== 'undefined' ? BL_SEED : {}, s.blBy || {}))[pk] || {}).map || {}, endBase = Object.values(blM).reduce((a, v) => (v && v[1] > a ? v[1] : a), '0000');
    const pvi = (() => { const TD = TODAY_ISO, lv = nodesP.filter(n => n.type !== 'gate' && !(n.children || []).length && n.start && n.end); if (!lv.length) return { has: false, none: true, sum: '–', notYet: 'Plan gegen Ist: Sobald Phasen oder Meilensteine mit Terminen geplant sind, vergleicht das Cockpit hier Plan und Ist.' };
      const dur = n => Math.max(1, this.dayDiff(n.end, n.start) + 1), fAt = (n, iso) => Math.max(0, Math.min(1, (this.dayDiff(iso, n.start) + 1) / dur(n)));
      let sD = 0, sP = 0, sE = 0; lv.forEach(n => { const d = dur(n), f = fAt(n, TD), st = this.nodeStatus(n), ts = (n.tasks || []).map(id => TASK[id]).filter(Boolean), tE = ts.reduce((a, x) => a + est(x), 0);
        const e = st === 'erledigt' ? 1 : (ts.length && tE ? ts.filter(x => this.isDone(x)).reduce((a, x) => a + est(x), 0) / tE : (st === 'ueberfaellig' ? 0.5 : f)); sD += d; sP += d * f; sE += d * Math.min(1, e); });
      const pP = sP / sD, pE = sE / sD, st0 = lv.reduce((a, n) => (n.start < a ? n.start : a), '9999'), en0 = nodesP.reduce((a, n) => (n.end > a ? n.end : a), '0000'), D0 = Math.max(1, this.dayDiff(en0, st0));
      const pc = v => Math.round(v * 100) + ' %', f2 = v => (Math.round(v * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 }), dE = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
      if (pP <= 0) return { has: false, none: true, sum: 'Projekt hat noch nicht begonnen (Start ' + dE(st0) + ').', notYet: 'Plan gegen Ist: Das Projekt beginnt am ' + dE(st0) + '. Ab dann vergleicht das Cockpit hier täglich Plan und Ist.' };
      const spi = pE / pP, fc = this.isoAdd(st0, Math.round(D0 / Math.max(spi, 0.3))), dd = this.dayDiff(fc, en0), ev = budget * pE, cpi = budget && cost ? ev / cost : 0, eac = cpi ? budget / cpi : 0, dc = eac - budget;
      const cS = spi < 0.9 ? RED : (spi < 0.97 ? AMB : GRN), cC = !budget ? t.strong : (cpi && cpi < 0.9 ? RED : (cpi && cpi < 0.97 ? AMB : GRN));
      const span = Math.max(D0, this.dayDiff(fc, st0)), X = iso => Math.round(30 + 360 * Math.max(0, Math.min(1, this.dayDiff(iso, st0) / span))), Y = v => Math.round(112 - 100 * Math.max(0, Math.min(1.1, v)));
      const pts = []; for (let i = 0; i <= 40; i++) { const iso = this.isoAdd(st0, Math.round(span * i / 40)); pts.push(X(iso) + ',' + Y(lv.reduce((a, n) => a + dur(n) * fAt(n, iso), 0) / sD)); }
      const xT = X(TD), endTxt = 'Prognose Ende ' + dE(fc) + (dd > 0 ? ' · ' + dd + ' Tage nach Plan (' + dE(en0) + ')' : (dd < 0 ? ' · ' + (-dd) + ' Tage vor Plan' : ' · wie geplant'));
      const costTxt = budget ? (cost ? 'Prognose Gesamtkosten ' + fE(eac) + ' · ' + (dc > 0 ? fE(dc) + ' über' : fE(-dc) + ' unter') + ' Budget ' + fE(budget) : 'Noch keine Kosten gebucht') : 'Kein Budget hinterlegt, Kostenprognose nicht möglich';
      return { has: true, none: false, plan: pc(pP), earned: pc(pE), spent: budget ? pc(cost / budget) : '–',
        bars: [['Geplant bis heute', pP, t.strong, pc(pP) + ' der Arbeit'], ['Erreicht', pE, cS, pc(pE) + ' der Arbeit'], ['Kosten verbraucht', budget ? cost / budget : 0, cC, budget ? pc(cost / budget) + ' vom Budget (' + fE(cost) + ')' : 'kein Budget']].map(([l, v, c, txt]) => ({ l, w: Math.round(Math.min(1, v) * 100) + '%', c, txt })),
        spi: f2(spi), cpi: cpi ? f2(cpi) : '–', cS, cC, endTxt, costTxt, endDev: dd, eac, fcEnd: dE(fc), costDev: dc, hasCost: !!(budget && cost),
        spiTxt: spi >= 0.97 ? 'Termine im Plan' : 'Rückstand: ' + Math.round((1 - spi) * 100) + ' % weniger geschafft als geplant', cpiTxt: !cpi ? '–' : (cpi >= 0.97 ? 'Kosten im Plan' : 'je Euro nur ' + f2(cpi) + ' € Gegenwert'),
        curve: 'M' + pts.join(' L'), xT: String(xT), yE: String(Y(pE)), yC: String(Y(budget ? cost / budget : 0)), hasC: !!budget, fcLine: 'M' + xT + ',' + Y(pE) + ' L' + X(fc) + ',' + Y(1), xFc: String(Math.max(X(fc), 120)), lblS: dE(st0).slice(0, 6), lblFc: dE(fc).slice(0, 6),
        sum: 'Geplant ' + pc(pP) + ', erreicht ' + pc(pE) + (budget ? ', Kosten ' + pc(cost / budget) + ' vom Budget' : '') + '. ' + endTxt + '. ' + costTxt + '.',
        rows: [['Geplant bis heute', pc(pP) + ' der Arbeit'], ['Erreicht', pc(pE) + ' der Arbeit'], ['Kosten', budget ? fE(cost) + ' von ' + fE(budget) + ' (' + pc(cost / budget) + ')' : fE(cost)], ['Termintreue (SPI)', f2(spi)], ['Kostentreue (CPI)', cpi ? f2(cpi) : '–'], ['Prognose Ende', dE(fc) + (dd ? ' (' + (dd > 0 ? '+' : '') + dd + ' Tage)' : '')], ['Prognose Gesamtkosten', eac ? fE(eac) : '–']],
        how: 'So rechnet das Cockpit: Jede Phase und jeder Meilenstein zählt nach seiner Dauer. „Geplant“ ist der Anteil, der laut Gantt bis heute fertig sein sollte. „Erreicht“ kommt aus den erledigten Aufgaben (nach Schätzung gewichtet); Elemente ohne Aufgaben zählen planmäßig, überfällige zur Hälfte. Termintreue = Erreicht ÷ Geplant; die Prognose verlängert die Laufzeit im selben Tempo. Kostentreue = Gegenwert der erreichten Arbeit ÷ gebuchte Kosten (Earned Value).' }; })();
    if (pvi.has) { const sev = (c0, c1) => [GRN, AMB, RED].indexOf(c1) > [GRN, AMB, RED].indexOf(c0) ? c1 : c0, L0 = status.lights[0], L1 = status.lights[1];
      if (L0) { L0.v += ' · Prognose Ende ' + pvi.fcEnd + (pvi.endDev ? ' (' + (pvi.endDev > 0 ? '+' : '') + pvi.endDev + ' Tage)' : ' (im Plan)'); L0.c = sev(L0.c, pvi.endDev > 14 ? RED : (pvi.endDev > 3 ? AMB : GRN)); }
      if (L1 && pvi.hasCost) { L1.v += ' · Prognose ' + fE(pvi.eac) + ' (' + (pvi.costDev > 0 ? '+' + fE(pvi.costDev) + ' über' : fE(-pvi.costDev) + ' unter') + ' Budget)'; L1.c = sev(L1.c, pvi.costDev > budget * 0.05 ? RED : (pvi.costDev > 0 ? AMB : GRN)); } }
    const chk = (okk, label, sub, act, actLabel) => ({ label, sub, mark: okk ? '✓' : '!', col: okk ? GRN : AMB, act: act || (() => {}), hasAct: !!act && !okk, actLabel: actLabel || '' });
    const close = {
      archived, notArchived: !archived, closedTxt: archived ? 'Abgeschlossen und archiviert am ' + (CL.closed || '' + TODAY_DE + '') + '. Das Projekt ist nur noch lesbar.' : '',
      abnDone: !!CL.abn, abnTxt: CL.abn ? 'Abnahme am ' + fd(CL.abn.d) + ' durch ' + CL.abn.who + ': ' + (ABR.find(x => x[0] === CL.abn.res) || ['', ''])[1] + (CL.abn.rest ? ' · Restpunkte als offene Punkte angelegt' : '') : '',
      abnD: F.cd2 || TODAY_ISO, setAbnD: setF('cd2'), abnWho: F.cw2 !== undefined ? F.cw2 : (PL_OF[pk] && PL_OF[pk] !== 'Du' ? PL_OF[pk] : 'Kunde'), setAbnWho: setF('cw2'), abnRest: F.cr2 || '', setAbnRest: setF('cr2'),
      abnRes: ABR.map(([k, l]) => chip((F.cs2 || 'ok') === k, l, () => setFv('cs2', k))),
      abnSave: () => { const F2 = this.state.mxF || {}, res = F2.cs2 || 'ok', rest = (F2.cr2 || '').split('\n').map(x => x.trim()).filter(Boolean);
        const nOP = rest.map((t0, i) => ({ id: 'OP-' + pad(OP.length + i + 1), t: 'Restpunkt: ' + t0, who: 'Du', due: this.isoAdd(F2.cd2 || TODAY_ISO, 14), st: 'offen', src: 'Abnahme ' + fd(F2.cd2 || TODAY_ISO) }));
        setCL({ abn: { d: F2.cd2 || TODAY_ISO, who: (F2.cw2 !== undefined ? F2.cw2 : 'Kunde') || 'Kunde', res, rest: rest.length } }, 'Abnahmeprotokoll gespeichert' + (rest.length ? ', ' + rest.length + ' Restpunkte als offene Punkte angelegt' : '') + '. Es liegt unter Dokumente.', ['Abnahme', (ABR.find(x => x[0] === res) || ['', ''])[1], '', fd(F2.cd2 || TODAY_ISO)], rest.length ? { oplBy: Object.assign({}, this.state.oplBy, { [pk]: OP.concat(nOP) }) } : null); },
      checks: [chk(abnOk, 'Abnahme', CL.abn ? (CL.abn.res === 'nein' ? 'nicht abgenommen: erst Mängel beheben' : 'erfasst') : 'Abnahmeprotokoll fehlt (Schritt 1)'),
        chk(!openT, 'Offene Aufgaben', openT ? openT + ' noch offen' : 'alle erledigt', () => { open.forEach(x => { if (!this.isDone(x)) this.toggleDone(x.id); }); this.setState({ mxMsg: openT + ' Restaufgaben geschlossen. Der Verlauf hält fest, dass sie beim Abschluss geschlossen wurden.' }); }, 'Restaufgaben schließen'),
        chk(!openOP, 'Offene Punkte', openOP ? openOP + ' noch offen' : 'keine', () => this.setState({ ptab: 'opl', upTab: 'opl' }), 'Zu den offenen Punkten'),
        chk(!openCR, 'Change Requests', openCR ? openCR + ' ohne Entscheidung' : 'alle entschieden', () => this.setState({ ptab: 'aenderungen', upTab: 'aenderungen' }), 'Entscheiden'),
        chk(!openRk, 'Risiken', openRk ? openRk + ' nicht geschlossen' : 'alle geschlossen', () => setR(R.map(r => Object.assign({}, r, { st: 'geschlossen' })), openRk + ' Risiken geschlossen (Projektende).', ['Risiken', 'geschlossen', String(openRk), '0']), 'Alle schließen'),
        chk(llOk, 'Lessons Learned', llOk ? llG + ' lief gut, ' + llV + ' verbessern' : 'Pflicht: mindestens eine „lief gut“ und eine „verbessern“ (Schritt 3)')],
      ll: CL.ll.map(l => ({ kind: l.k === 'gut' ? 'Lief gut' : 'Verbessern', bg: l.k === 'gut' ? GRN : '#A33F06', title: l.t, rec: l.rec, hasRec: !!l.rec })), llEmpty: !CL.ll.length,
      llKinds: [['gut', 'Lief gut'], ['verbessern', 'Verbessern']].map(([k, l]) => chip((F.lk || 'gut') === k, l, () => setFv('lk', k))),
      llT: F.lt || '', setLlT: setF('lt'), llR: F.lr || '', setLlR: setF('lr'),
      llAdd: () => { const F2 = this.state.mxF || {}; if (!(F2.lt || '').trim()) return this.setState({ mxMsg: 'Was lief gut oder was sollte besser werden?' }); const k = F2.lk || 'gut', l = { k, t: F2.lt.trim(), rec: (F2.lr || '').trim() };
        WISSEN.push({ id: 'wl' + pk + (CL.ll.length + 1) + '_' + WISSEN.length, cat: 'Lessons Learned', kind: k, title: l.t, origin: name, okey: pk, date: '' + TODAY_DE + '', author: 'Du', help: 0, tags: ['Projektabschluss'], f: [['Beobachtung', l.t], ['Empfehlung', l.rec || '–']] });
        setCL({ ll: CL.ll.concat([l]) }, 'Lesson Learned gespeichert und unter Wissen für alle Projekte auffindbar.', ['Lesson Learned', k === 'gut' ? 'lief gut' : 'verbessern', '', l.t], { mxF: Object.assign({}, F2, { lt: '', lr: '' }) }); },
      rep: [['Termin', 'geplantes Ende ' + (endBase !== '0000' ? fd(endBase) + ' (Baseline), ' : '') + 'aktuell ' + fd(endPlan), endBase !== '0000' && endPlan > endBase ? '+' + this.dayDiff(endPlan, endBase) + ' Tage' : 'im Plan', endBase !== '0000' && endPlan > endBase ? RED : GRN],
        ['Kosten', budget ? fE(cost) + ' von ' + fE(budget) : 'kein Budget hinterlegt', budget ? Math.round(cost / budget * 100) + ' %' : '–', budget && cost > budget ? RED : GRN],
        ['Aufgaben', (tasks.length - openT) + ' von ' + tasks.length + ' erledigt', openT ? openT + ' offen' : 'vollständig', openT ? AMB : GRN],
        ['Änderungen', C.filter(c => c.st === 'genehmigt').length + ' genehmigte Change Requests', fE(C.filter(c => c.st === 'genehmigt').reduce((a, c) => a + (c.cost || 0), 0)) + ' Nachträge', t.strong],
        ['Entscheidungen', DC.length + ' im Entscheidungslog', '', t.strong]].map(([l, v, d, c]) => ({ l, v, d, c })),
      pdf: () => this.setState({ mxMsg: 'Abschlussbericht würde als PDF erzeugt: Plan gegen Ist, Abnahme, Lessons Learned, Entscheidungen. Ablage unter Dokumente.' }),
      canClose: abnOk && llOk && !archived, cantClose: !(abnOk && llOk) && !archived, missing: [!abnOk ? 'Abnahme' : '', !llOk ? 'Lessons Learned' : ''].filter(Boolean).join(' und '),
      warnOpen: openT + openOP + openCR > 0 ? 'Hinweis: Es ist noch etwas offen (' + [openT ? openT + ' Aufgaben' : '', openOP ? openOP + ' offene Punkte' : '', openCR ? openCR + ' Change Requests' : ''].filter(Boolean).join(', ') + '). Es wird mit archiviert und bleibt nachvollziehbar.' : '', hasWarnOpen: openT + openOP + openCR > 0,
      doClose: () => { if (!(abnOk && llOk)) return; save({ psetBy: Object.assign({}, this.state.psetBy, { [pk]: Object.assign({}, (this.state.psetBy || {})[pk] || {}, { archived: true }) }), clBy: Object.assign({}, this.state.clBy, { [pk]: Object.assign({}, CL, { closed: '' + TODAY_DE + '' }) }) }, 'Projekt abgeschlossen und archiviert. Abschlussbericht und Lessons Learned sind abgelegt; das Projekt ist nur noch lesbar.', ['Projekt', 'Status', 'laufend', 'abgeschlossen']); },
      reopen: () => save({ psetBy: Object.assign({}, this.state.psetBy, { [pk]: Object.assign({}, (this.state.psetBy || {})[pk] || {}, { archived: false }) }) }, 'Projekt wieder geöffnet.', ['Projekt', 'Status', 'abgeschlossen', 'laufend']) };
    const soonN = nodesP.filter(n => n.end >= TODAY_ISO && n.start <= '2027-01-12'), llCtx = name + ' ' + (U ? U.model : '') + ' ' + soonN.map(n => n.name).join(' ') + ' ' + open.map(x => x.title).join(' ');
    const llDis = ((s.llDis || {})[pk]) || {}, llTk = ((s.llTaken || {})[pk]) || {};
    const llh = Object.assign(this.llUI(llCtx, pk, { dis: llDis, taken: llTk, all: !!s.llAll, takeLbl: '+ Als Aufgabe übernehmen', takenLbl: '✓ Aufgabe angelegt',
      onTake: (w, rec, taken) => { if (taken) return; const id = 'llk' + (s.rev || 0) + '_' + TASKS.length, x = { id, title: rec.length > 90 ? w.title : rec, proj: name, due: this.isoAdd(TODAY_ISO, 14), bucket: 'Backlog', prio: 'Mittel', owner: 'Du', mine: true, ms: null, desc: 'Aus Lessons Learned „' + w.title + '“ (' + w.origin + '): ' + rec, est: 2, co: [] }; TASKS.push(x); TASK[id] = x;
        save({ rev: (this.state.rev || 0) + 1, llTaken: Object.assign({}, this.state.llTaken, { [pk]: Object.assign({}, llTk, { [w.id]: id }) }) }, 'Aufgabe „' + x.title + '“ angelegt, fällig ' + fd(x.due) + '.', ['Lesson Learned „' + w.title + '“', 'übernommen', '', 'Aufgabe']); },
      onDis: w => this.setState({ llDis: Object.assign({}, this.state.llDis, { [pk]: Object.assign({}, llDis, { [w.id]: true }) }), mxMsg: 'Hinweis ausgeblendet. Er erscheint in diesem Projekt nicht mehr.' }) }),
      { collapsible: true, showItems: !!s.llOpenP, toggle: () => this.setState({ llOpenP: !s.llOpenP }), toggleLabel: s.llOpenP ? 'Ausblenden ▴' : 'Anzeigen ▾', sub: (s.llOpenP ? 'passend zu den nächsten 60 Tagen: ' : 'Hinweise passend zu ') + (soonN.slice(0, 3).map(n => n.name).join(', ') || name), moreGo: () => this.setState({ llAll: true }), hasDis: Object.keys(llDis).length > 0, disLabel: Object.keys(llDis).length + ' ausgeblendet · wieder zeigen', disReset: () => this.setState({ llDis: Object.assign({}, this.state.llDis, { [pk]: {} }) }) });
    const dDE = iso => (iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : ''), fileN = k => (PCODE[name] || name).replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_' + k + '_' + TODAY_ISO + '.csv';
    const depsX = this.depsOf(), lvl = n => { let d = 0, p = PARENT[n.id]; while (p) { d++; p = PARENT[p]; } return d; };
    const exp = { open: !!s.expOpen, openA: s.expOpen ? 'true' : 'false', toggle: () => this.setState({ expOpen: !s.expOpen }),
      tasks: () => { const ok2 = this.dlCsv(fileN('Aufgaben'), ['Titel', 'Verantwortlich', 'Fällig', 'Status', 'Bucket', 'Priorität', 'Schätzung h'], tasks.map(x => [x.title, this.ownerOf(x), dDE(x.due), this.isDone(x) ? 'erledigt' : (x.due < TODAY_ISO ? 'überfällig' : 'offen'), this.bucketOf(x), x.prio || '', est(x)]));
        this.setState({ expOpen: false, mxMsg: ok2 ? tasks.length + ' Aufgaben als Excel-Datei heruntergeladen.' : 'Download im Browser nicht möglich.' }); },
      dates: () => { const ok2 = this.dlCsv(fileN('Termine'), ['Ebene', 'Art', 'Name', 'Beginn', 'Ende', 'Status', 'Vorgänger'], nodesP.map(n => [lvl(n), n.type === 'phase' ? 'Phase' : (n.type === 'gate' ? (n.msPoint ? 'Meilenstein' : 'Quality Gate') : (n.kindLabel || 'Meilenstein')), '  '.repeat(lvl(n)) + n.name, n.type === 'gate' ? '' : dDE(n.start), dDE(n.end), this.nodeStatus(n), (depsX[n.id] || []).filter(id => NODE[id]).map(id => NODE[id].name).join(', ')]));
        this.setState({ expOpen: false, mxMsg: ok2 ? nodesP.length + ' Termine (Phasen, Meilensteine, Gates) als Excel-Datei heruntergeladen.' : 'Download im Browser nicht möglich.' }); },
      opl: () => { const ok2 = this.dlCsv(fileN('OffenePunkte'), ['ID', 'Art', 'Text', 'Wer', 'Bis / am', 'Status', 'Herkunft'], OP.map(o => [o.id, 'Offener Punkt', o.t, o.who, dDE(o.due), o.st, o.src || '']).concat(DC.map(d => [d.id, 'Entscheidung', d.t + (d.why ? ' (Warum: ' + d.why + ')' : ''), d.by, d.d, 'entschieden', d.src || ''])));
        this.setState({ expOpen: false, mxMsg: ok2 ? (OP.length + DC.length) + ' offene Punkte und Entscheidungen als Excel-Datei heruntergeladen.' : 'Download im Browser nicht möglich.' }); },
      pdf: () => { this.setState({ expOpen: false, ptab: 'planung', upTab: 'planung', mview: Object.assign({}, s.mview, { [pk + 'p']: 'gantt' }), mxMsg: '' }); setTimeout(() => { try { window.print(); } catch (e) { /* ohne Druck */ } }, 400); } };
    const dMM = iso => iso.slice(5, 7) + iso.slice(8, 10), wkDays = Array.from({ length: 8 }, (x0, i) => dMM(this.isoAdd(TODAY_ISO, -i))), AUw = AU.filter(r => wkDays.includes(wk(r.when).slice(0, 4))), catOf = r => (/Ende|Start|Fällig|Termin/.test(r.field) ? 'Termine verschoben' : (/^Risiko/.test(r.obj) && /angelegt/.test(r.field) ? 'Neue Risiken' : (/erledigt|bestanden|genehmigt|abgeschlossen|geschlossen/.test(String(r.b)) ? 'Erledigt und entschieden' : (/^E-/.test(r.obj) || /entschieden/.test(r.field) ? 'Entscheidungen' : 'Weitere Änderungen'))));
    const chgG = {}; AUw.forEach(r => { const k = catOf(r); (chgG[k] = chgG[k] || []).push(r.obj.replace(/^(Aufgabe|Phase|Meilenstein|Quality Gate|Arbeitspaket) /, '') + (r.a && r.a !== '–' ? ' ' + r.a + ' → ' + (r.b || '') : (r.b && r.b !== '–' ? ': ' + r.b : ''))); });
    const chgOrder = ['Termine verschoben', 'Neue Risiken', 'Erledigt und entschieden', 'Entscheidungen', 'Weitere Änderungen'].filter(k => chgG[k]), chgLines = chgOrder.map(k => k + ' (' + chgG[k].length + '): ' + chgG[k].slice(0, 3).join(' · ') + (chgG[k].length > 3 ? ' …' : ''));
    const SA = Object.assign({ on: false, ch: 'mail', att: true }, ((s.sbAuto || {})[pk]) || {}), setSA = p0 => this.setState({ sbAuto: Object.assign({}, this.state.sbAuto, { [pk]: Object.assign({}, SA, p0) }) });
    status.chg = { lines: chgOrder.map(k => ({ k, n: String(chgG[k].length), items: chgG[k].slice(0, 4).join(' · ') + (chgG[k].length > 4 ? ' …' : '') })), empty: !AUw.length, sum: AUw.length + ' Änderungen vom ' + fd(this.isoAdd(TODAY_ISO, -7)) + ' bis ' + TODAY_DM + ', automatisch aus dem Verlauf zusammengefasst' };
    status.auto = { on: SA.on ? 'true' : 'false', onLabel: SA.on ? '✓ Jeden Freitag 14:00 automatisch' : 'Automatisch versenden: aus', onBg: SA.on ? '#107C10' : t.surface, onFg: SA.on ? '#FFFFFF' : t.text, toggle: () => { setSA({ on: !SA.on }); this.setState({ mxMsg: !SA.on ? 'Ab jetzt jeden Freitag 14:00: Statusbericht' + (SA.att ? ' mit Präsentation' : '') + ' an ' + sponsor + (SA.ch === 'teams' ? ' im Teams-Kanal des Projekts.' : ' per E-Mail.') + ' Nächster Versand: Fr 20.11. 14:00.' : 'Automatischer Versand ausgeschaltet.' }); },
      chans: [['mail', 'E-Mail'], ['teams', 'Teams-Kanal']].map(([k, l]) => chip(SA.ch === k, l, () => setSA({ ch: k }))), att: chip(SA.att, (SA.att ? '✓ ' : '+ ') + 'Präsentation anhängen', () => setSA({ att: !SA.att })), next: SA.on ? 'Nächster Versand: Freitag 20.11.2026, 14:00 · Am Freitag 10:00 bekommst du eine Erinnerung zum Prüfen.' : '' };
    const PS0 = [['titel', 'Titel'], ['status', 'Status und Ampel'], ['gantt', 'Termine (Gantt)'], ['ms', 'Meilensteine'], ['tasks', 'Offene Aufgaben'], ['team', 'Team und Zuständigkeiten'], ['kosten', 'Kosten'], ['risk', 'Risiken'], ['opl', 'Offene Punkte und Entscheidungen'], ['next', 'Nächste Schritte'], ['chg', 'Änderungen seit letzter Woche'], ['trace', 'Anforderungen und Nachverfolgbarkeit']];
    const pSel = Object.assign({}, ...PS0.map(([k]) => ({ [k]: true })), s.pptSel || {}), TPm = s.pptTpl || null, MDL = U ? ecModelLabel(U) : (({ sm42: 'Gantt (Wasserfall)', rl2: 'Scrum', pd: 'V-Modell', ih: 'Kanban' })[pk] || '');
    const deck = () => { const roleOf = n => ((PMEMBERS[pk] || []).find(m => m[0] === n) || [])[1] || '', pctOf = n => ((PMEMBERS[pk] || []).find(m => m[0] === n) || [])[3] || '–';
      const ms = nodesP.filter(n => n.type === 'gate').sort((a, b) => (a.end < b.end ? -1 : 1)), lateT = open.filter(x => x.due < TODAY_ISO), stc2 = st => (st === 'erledigt' ? '107C10' : (st === 'ueberfaellig' ? 'C50F1F' : '242424'));
      const stTxt = st => ({ erledigt: 'erledigt', ueberfaellig: 'überfällig', plan: 'im Plan' })[st] || st;
      const phs = nodesP.filter(n => n.type === 'phase'), phNow = phs.find(n => n.start <= TODAY_ISO && n.end >= TODAY_ISO) || phs.find(n => n.start > TODAY_ISO) || phs[phs.length - 1];
      return { name, date: '' + TODAY_DE + '', today: TODAY_ISO, model: MDL, phase: phNow ? phNow.name : '', pct: tasks.length ? Math.round((tasks.length - open.length) / tasks.length * 100) : 0, sub: [MDL, 'Projektleitung ' + this.repName(PL_OF[pk] || 'Du'), nodesP.length ? fd(nodesP.reduce((a, n) => (n.start < a ? n.start : a), '9999')) + ' – ' + fd(nodesP.reduce((a, n) => (n.end > a ? n.end : a), '0000')) : ''].filter(Boolean).join(' · '),
        amp, lights: status.lights.map(l => ({ l: l.l, v: l.v, c: /^#[0-9A-Fa-f]{6}$/.test(l.c) ? l.c.slice(1) : '808080' })), erreicht: status.erreicht, naechst: status.naechst, entsch: status.entsch, sel: pSel,
        nodes: nodesP.map(n => ({ name: n.name, a: n.type === 'gate' ? n.end : n.start, b: n.end, pt: n.type === 'gate', gate: n.type === 'gate' && !n.msPoint, phase: n.type === 'phase', lvl: lvl(n), st: this.nodeStatus(n) })),
        ms: ms.map(n => ({ name: (n.msPoint ? '◆ ' : '■ ') + n.name, date: dDE(n.end), st: stTxt(this.nodeStatus(n)), col: stc2(this.nodeStatus(n)) })),
        tasks: open.slice().sort((a, b) => (a.due < b.due ? -1 : 1)).map(x => ({ title: x.title, who: this.ownerOf(x), due: dDE(x.due), late: x.due < TODAY_ISO })), openCount: open.length, lateCount: lateT.length,
        team: mem.map(n => ({ name: n, role: roleOf(n), pct: pctOf(n), open: open.filter(x => this.ownerOf(x) === n).length })),
        budget, cost, nach: C.filter(c => c.st === 'genehmigt').reduce((a, c) => a + (c.cost || 0), 0), fE, kst: this.kstOf(pk) || '–', ia: this.iaOf(pk),
        risks: R.filter(r => r.st !== 'geschlossen').sort((a, b) => sc(b) - sc(a)).map(r => ({ sc: sc(r), c: rc(sc(r)).replace('#', ''), t: r.t, m: r.m || '–', o: r.o })),
        opl: OP.filter(o => o.st === 'offen').map(o => ({ id: o.id, t: o.t, who: o.who, due: dDE(o.due), late: o.due < TODAY_ISO })), dec: DC.map(d => ({ id: d.id, t: d.t, d: d.d })),
        ver: this.verSummary(pk), trace: ecAnfDeck(this, pk), chg: chgLines, nextLines: open.slice().sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5).map(x => x.title + ' (' + this.ownerOf(x) + ', bis ' + fd(x.due) + ')').concat(ms.filter(n => n.end >= TODAY_ISO).slice(0, 2).map(n => (n.msPoint ? 'Meilenstein ' : 'Gate ') + n.name + ' am ' + fd(n.end))) }; };
    const tokVals = () => { const d0 = deck(), L = a => a.join('\n') || '–', clean = v => String(v).replace(/^• /gm, ''); return { Projekt: name, Projektleitung: PL_OF[pk] || 'Du', Zeitraum: d0.sub.split(' · ').pop(), Modell: MDL, Datum: d0.date, Ampel: amp, Termine: status.lights[0].v, Kosten: status.lights[1].v, Risiken: status.lights[2].v,
      Erreicht: clean(status.erreicht), NaechsteSchritte: clean(status.naechst), Entscheidungsbedarf: clean(status.entsch), Meilensteine: L(d0.ms.map(m0 => m0.name.slice(2) + ' – ' + m0.date + ' – ' + m0.st)),
      OffeneAufgaben: L(d0.tasks.slice(0, 12).map(x => x.title + ' (' + x.who + ', ' + x.due + ')')), Ueberfaellig: L(d0.tasks.filter(x => x.late).map(x => x.title + ' (' + x.who + ', ' + x.due + ')')), Team: L(d0.team.map(x => x.name + ' – ' + x.role + (x.open ? ', ' + x.open + ' offen' : ''))),
      Budget: budget ? fE(budget) : '–', Ist: fE(cost), Nachtraege: fE(d0.nach), Kostenstelle: d0.kst, Innenauftrag: d0.ia || '–', Risikoliste: L(d0.risks.map(r => r.t + ' (' + r.sc + ')')), OffenePunkte: L(d0.opl.map(o => o.id + ' ' + o.t + ' (' + o.who + ', ' + o.due + ')')), Entscheidungen: L(d0.dec.map(x => x.id + ' ' + x.t + ' (' + x.d + ')')), Aenderungen: L(d0.chg || []), PlanIst: pvi.sum }; };
    const pFile = k => (PCODE[name] || name).replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_' + k + '_' + TODAY_ISO + '.pptx', busy = m0 => this.setState({ pptBusy: true, pptMsg: m0 }), fail = e => this.setState({ pptBusy: false, pptMsg: 'Fehler: ' + (e && e.message ? e.message : e) });
    const TOKS = ['Projekt', 'Projektleitung', 'Zeitraum', 'Modell', 'Datum', 'Ampel', 'Termine', 'Kosten', 'Risiken', 'Erreicht', 'NaechsteSchritte', 'Entscheidungsbedarf', 'Meilensteine', 'OffeneAufgaben', 'Ueberfaellig', 'Team', 'Budget', 'Ist', 'Nachtraege', 'Kostenstelle', 'Innenauftrag', 'Risikoliste', 'OffenePunkte', 'Entscheidungen', 'PlanIst'], br = k => '{' + '{' + k + '}' + '}';
    const ppt = { open: !!s.pptOpen, toggle: () => this.setState({ pptOpen: !s.pptOpen, expOpen: false, pptMsg: '' }), busy: !!s.pptBusy, msg: s.pptMsg || '', hasMsg: !!s.pptMsg,
      intro: 'Aus Status, Planung, Aufgaben, Team, Kosten, Risiken und offenen Punkten des Projekts. Mit deiner Vorlage übernimmt das Cockpit Farben, Schriften und Logo; Platzhalter wie ' + br('Projekt') + ' oder ' + br('OffeneAufgaben') + ' füllt es direkt in deinen eigenen Folien aus.',
      hasTpl: !!TPm, noTpl: !TPm, tplName: TPm ? TPm.name : '', tplInfo: TPm ? TPm.slides + ' Folien · Schrift ' + (TPm.fonts.major || 'Standard') + (TPm.hasLogo ? ' · Logo übernommen' : ' · kein Logo') : '',
      hasTok: !!TPm && TPm.tokens.length > 0, tokTxt: TPm ? (TPm.tokens.length ? 'Platzhalter in der Vorlage: ' + TPm.tokens.map(br).join(', ') : 'Keine Platzhalter gefunden. Das Cockpit erzeugt einen eigenen Foliensatz im Design der Vorlage.') : '',
      colors: TPm ? Object.values(TPm.colors).slice(0, 6).map(c => ({ c: '#' + c })) : [],
      upload: e => { const f0 = e && e.target && e.target.files ? e.target.files[0] : null; if (!f0) return; if (!/\.pptx$/i.test(f0.name)) return this.setState({ pptMsg: 'Bitte eine .pptx-Datei wählen (PowerPoint ab 2007).' }); busy('Vorlage wird gelesen …'); f0.arrayBuffer().then(b => this.pptLoad(b, f0.name)).then(() => this.setState({ pptBusy: false })).catch(fail); },
      drop: () => { this._pptTpl = null; this.setState({ pptTpl: null, pptMsg: 'Vorlage entfernt. Es gilt wieder das Cockpit-Design.' }); },
      slides: PS0.map(([k, l]) => chip(!!pSel[k], (pSel[k] ? '✓ ' : '+ ') + l, () => this.setState({ pptSel: Object.assign({}, pSel, { [k]: !pSel[k] }) }))),
      make: () => { busy('Präsentation wird erzeugt …'); this.pptMake(deck(), pFile('Status')).then(n0 => this.setState({ pptBusy: false, pptMsg: 'Präsentation mit ' + n0 + ' Folien heruntergeladen' + (TPm ? ', im Design von „' + TPm.name + '“.' : ', im Cockpit-Design.') })).catch(fail); },
      fill: () => { busy('Vorlage wird ausgefüllt …'); this.pptFill(tokVals(), pFile('aus_Vorlage')).then(r0 => this.setState({ pptBusy: false, pptMsg: r0.n + ' Platzhalter ausgefüllt' + (r0.miss.length ? '; unbekannt: ' + r0.miss.map(br).join(', ') : '') + '. Datei heruntergeladen.' })).catch(fail); },
      deckData: () => deck(),
      sample: () => { busy('Mustervorlage wird erzeugt …'); this.pptMake(deck(), 'Mustervorlage_mit_Platzhaltern.pptx', true).then(() => this.setState({ pptBusy: false, pptMsg: 'Mustervorlage heruntergeladen. In PowerPoint ins Firmendesign übernehmen, Platzhalter stehen lassen und als Vorlage hochladen.' })).catch(fail); },
      tokenList: TOKS.map(br).join('  '), tokHint: 'Steht ein Listen-Platzhalter wie ' + br('OffeneAufgaben') + ' allein in einer Zeile, wird er zu mehreren Zeilen; im Fließtext werden Einträge mit · getrennt.' };
    const WK = [['status', 'Statusbericht'], ['abn', 'Abnahmeprotokoll'], ['close', 'Abschlussbericht'], ['mtg', 'Besprechungsprotokoll']], wdK = s.wordKind || 'status', WT = (s.wordTpl || {})[wdK] || null, wkN = (WK.find(x => x[0] === wdK) || WK[0])[1];
    const wBase = { Projekt: name, Projektleitung: PL_OF[pk] || 'Du', Datum: '' + TODAY_DE + '', Modell: MDL || '–', Kostenstelle: this.kstOf(pk) || '–', Innenauftrag: this.iaOf(pk) || '–' };
    const TOKW = { status: ['Ampel', 'Termine', 'Kosten', 'Risiken', 'PlanIst', 'Erreicht', 'NaechsteSchritte', 'Entscheidungsbedarf', 'Meilensteine', 'OffeneAufgaben', 'Risikoliste', 'OffenePunkte', 'Aenderungen'], abn: ['Abnahmedatum', 'AbgenommenDurch', 'Ergebnis', 'Restpunkte', 'Gegenstand'], close: ['Termin', 'Kostenergebnis', 'Aufgabenstand', 'PlanIst', 'Abnahme', 'LessonsGut', 'LessonsVerbessern', 'Entscheidungen'], mtg: ['Besprechung', 'Termin', 'Teilnehmer', 'Tagesordnung', 'Beschluesse', 'Massnahmen', 'Informationen'] };
    const wFile = k => (PCODE[name] || name).replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_' + k + '_' + TODAY_ISO + '.docx', kvB = () => [['Projekt', name], ['Projektleitung', wBase.Projektleitung], ['Vorgehen', wBase.Modell], ['Kostenstelle', wBase.Kostenstelle], ['Innenauftrag', wBase.Innenauftrag]];
    const bl = v => String(v || '').split('\n').map(x => x.replace(/^\s*[•\-*]\s*/, '').trim()).filter(Boolean), Lw = a => (a.length ? a.join('\n') : '–');
    const wRep = k => { const d0 = deck(), tv = tokVals();
      if (k === 'status') return { file: wFile('Statusbericht'), vals: Object.assign({}, wBase, tv, { Titel: 'Statusbericht' }),
        B: [['t', 'Statusbericht'], ['st', name + ' · Stand ' + TODAY_DE + ''], ['kv', kvB().concat([['Gesamtampel', amp]])], ['h', 'Ampeln'], ['tbl', ['Bereich', 'Stand'], status.lights.map(l => [l.l, l.v]), [2800, 6838]],
          ['h', 'Plan gegen Ist'], pvi.has ? ['tbl', ['Kennzahl', 'Wert'], pvi.rows, [3600, 6038]] : ['p', pvi.sum], ['h', 'Erreicht seit dem letzten Bericht'], ['b', bl(status.erreicht)], ['h', 'Nächste Schritte'], ['b', bl(status.naechst)], ['h', 'Entscheidungsbedarf beim Auftraggeber'], ['b', bl(status.entsch)],
          ['h', 'Meilensteine und Gates'], ['tbl', ['Meilenstein', 'Termin', 'Status'], d0.ms.map(m0 => [m0.name, m0.date, m0.st]), [5438, 2100, 2100]], ['h', 'Offene Aufgaben'], ['tbl', ['Aufgabe', 'Wer', 'Fällig'], d0.tasks.slice(0, 20).map(x => [x.title + (x.late ? ' (überfällig)' : ''), x.who, x.due]), [5838, 2100, 1700]],
          ['h', 'Risiken'], ['tbl', ['Risiko', 'Bewertung', 'Maßnahme'], d0.risks.map(r => [r.t, String(r.sc), r.m]), [4300, 1300, 4038]], ['h', 'Offene Punkte'], ['tbl', ['Nr.', 'Punkt', 'Wer', 'Bis'], d0.opl.map(o => [o.id, o.t, o.who, o.due]), [900, 5338, 1900, 1500]], ['h', 'Änderungen seit letzter Woche'], ['b', d0.chg || []]] };
      if (k === 'abn') { const A = CL.abn || { d: F.cd2 || TODAY_ISO, who: (F.cw2 !== undefined ? F.cw2 : 'Kunde') || 'Kunde', res: F.cs2 || 'ok' }, resL = (ABR.find(x => x[0] === A.res) || ABR[0])[1], RP = OP.filter(o => /^Abnahme/.test(o.src || ''));
        const RP2 = RP.length ? RP.map(o => [o.id, o.t.replace(/^Restpunkt: /, ''), o.who, dDE(o.due)]) : bl(F.cr2).map((x, i) => [String(i + 1), x, 'Du', dDE(this.isoAdd(A.d, 14))]);
        return { file: wFile('Abnahmeprotokoll'), vals: Object.assign({}, wBase, { Titel: 'Abnahmeprotokoll', Abnahmedatum: dDE(A.d), AbgenommenDurch: A.who, Ergebnis: resL, Restpunkte: Lw(RP2.map(r => r[1] + ' (' + r[2] + ', bis ' + r[3] + ')')), Gegenstand: 'Lieferumfang laut Auftrag und Pflichtenheft „' + name + '“' }),
          B: [['t', 'Abnahmeprotokoll'], ['st', name + (CL.abn ? '' : ' · Entwurf, noch nicht gespeichert')], ['kv', [['Gegenstand', 'Lieferumfang laut Auftrag und Pflichtenheft „' + name + '“'], ['Datum der Abnahme', dDE(A.d)], ['Abgenommen durch', A.who], ['Ergebnis', resL]].concat(kvB())],
            ['h', 'Restpunkte'], ['tbl', ['Nr.', 'Restpunkt', 'Wer', 'Bis'], RP2, [900, 5338, 1900, 1500]], ['h', 'Erklärung'], ['p', A.res === 'nein' ? 'Die Abnahme wurde verweigert. Die festgestellten Mängel sind zu beheben; danach wird ein neuer Abnahmetermin vereinbart.' : 'Der Lieferumfang wurde geprüft und ' + resL + '.' + (RP2.length ? ' Die Restpunkte werden bis zu den genannten Terminen erledigt; sie beeinträchtigen den Betrieb nicht.' : '') + ' Mit der Abnahme beginnt die Gewährleistung.'],
            ['h', 'Unterschriften'], ['sig', ['Auftraggeber: ' + A.who, 'Auftragnehmer: Projektleitung ' + wBase.Projektleitung]]] }; }
      if (k === 'close') { const G = CL.ll.filter(l => l.k === 'gut'), Vb = CL.ll.filter(l => l.k !== 'gut'), rp = l0 => (close.rep.find(r => r.l === l0) || { v: '–', d: '' });
        return { file: wFile('Abschlussbericht'), vals: Object.assign({}, wBase, { Titel: 'Abschlussbericht', Termin: rp('Termin').v + ' · ' + rp('Termin').d, Kostenergebnis: rp('Kosten').v + ' · ' + rp('Kosten').d, Aufgabenstand: rp('Aufgaben').v, PlanIst: pvi.sum, Abnahme: close.abnTxt || 'noch nicht erfasst', LessonsGut: Lw(G.map(l => l.t)), LessonsVerbessern: Lw(Vb.map(l => l.t + (l.rec ? ' → ' + l.rec : ''))), Entscheidungen: Lw(DC.map(x => x.id + ' ' + x.t + ' (' + x.d + ')')) }),
          B: [['t', 'Abschlussbericht'], ['st', name + ' · ' + (archived ? 'abgeschlossen am ' + (CL.closed || '' + TODAY_DE + '') : 'Entwurf, Stand ' + TODAY_DE + '')], ['kv', kvB()], ['h', 'Plan gegen Ist'], ['tbl', ['Bereich', 'Ergebnis', 'Abweichung'], close.rep.map(r => [r.l, r.v, r.d]), [2000, 5138, 2500]],
            ['h', 'Abnahme'], ['p', close.abnTxt || 'Noch keine Abnahme erfasst.'], ['h', 'Lessons Learned: Das lief gut'], ['b', G.map(l => l.t + (l.rec ? ' (' + l.rec + ')' : ''))], ['h', 'Lessons Learned: Das machen wir künftig besser'], ['tbl', ['Beobachtung', 'Empfehlung'], Vb.map(l => [l.t, l.rec || '–']), [4819, 4819]],
            ['h', 'Entscheidungen'], ['tbl', ['Nr.', 'Entscheidung', 'Datum'], DC.map(x => [x.id, x.t, x.d]), [900, 7038, 1700]], ['h', 'Beim Abschluss noch offen'], ['b', [openT ? openT + ' Aufgaben' : '', openOP ? openOP + ' offene Punkte' : '', openCR ? openCR + ' Change Requests' : '', openRk ? openRk + ' Risiken' : ''].filter(Boolean).concat(openT + openOP + openCR + openRk ? [] : ['nichts, alles erledigt'])]] }; }
      return { err: 'Besprechungsprotokolle erzeugst du direkt in der Besprechung: Meine Arbeit › Besprechungen › „📝 Als Word“. Die Vorlage hier gilt dafür.' }; };
    const wBusy = m0 => this.setState({ wordBusy: true, wordMsg: m0 }), wFail = e => this.setState({ wordBusy: false, wordMsg: 'Fehler: ' + (e && e.message ? e.message : e) });
    const wSample = k => { const T0 = TOKW[k], kn = (WK.find(x => x[0] === k) || WK[0])[1];
      return [['t', br('Titel')], ['st', br('Projekt') + ' · ' + br('Datum')], ['kv', Object.keys(wBase).map(x => [x, br(x)])], ['p', 'Diese Mustervorlage zeigt alle Platzhalter für „' + kn + '“. Übernimm Kopf, Fußzeile und Logo deines Firmendesigns, lass die Platzhalter stehen und lade die Datei im Cockpit als Vorlage hoch. Steht ein Listen-Platzhalter allein in einer Zeile, wird er zu mehreren Zeilen.', { c: '616161' }]]
        .concat(...T0.map(x => [['h', x], ['p', br(x)]])).concat([['h', 'Alternative: ganzer Bericht'], ['p', 'Statt einzelner Platzhalter kannst du den Platzhalter „Inhalt“ (in doppelten geschweiften Klammern) allein in eine Zeile schreiben. Dort setzt das Cockpit den kompletten Bericht mit Tabellen ein, in deinem Briefkopf.', { c: '616161' }]]); };
    const word = { open: !!s.wordOpen, toggle: () => this.setState({ wordOpen: !s.wordOpen, expOpen: false, wordMsg: '' }), kinds: WK.map(([k, l]) => chip(wdK === k, l, () => this.setState({ wordKind: k, wordMsg: '' }))), kindName: wkN, isMtg: wdK === 'mtg', notMtg: wdK !== 'mtg',
      intro: 'Berichte als Word-Datei (.docx), direkt aus den Projektdaten. Mit deiner Word-Vorlage behält das Cockpit Briefkopf, Logo, Schriften und Fußzeile; Platzhalter wie ' + br('Projekt') + ' oder ' + br('OffenePunkte') + ' werden ausgefüllt.',
      hasTpl: !!WT, noTpl: !WT, tplName: WT ? WT.name : '', tokTxt: WT ? (WT.tokens.length ? 'Platzhalter in der Vorlage: ' + WT.tokens.map(br).join(', ') : 'Keine Platzhalter gefunden. Schreib ' + br('Inhalt') + ' in eine leere Zeile, dann setzt das Cockpit dort den ganzen Bericht ein.') : '',
      noTplTxt: 'Noch keine Vorlage für „' + wkN + '“. Ohne Vorlage erzeugt das Cockpit ein sauberes A4-Dokument. Eine hochgeladene Vorlage gilt für alle Projekte.',
      upload: e => { const f0 = e && e.target && e.target.files ? e.target.files[0] : null; if (!f0) return; if (!/\.(docx|dotx)$/i.test(f0.name)) return this.setState({ wordMsg: 'Bitte eine Word-Datei wählen (.docx oder .dotx).' }); wBusy('Vorlage wird gelesen …'); f0.arrayBuffer().then(b => this.docxLoad(wdK, b, f0.name)).catch(wFail); },
      drop: () => { this._docTpl = Object.assign({}, this._docTpl, { [wdK]: null }); this.setState({ wordTpl: Object.assign({}, s.wordTpl, { [wdK]: null }), wordMsg: 'Vorlage entfernt. Es gilt wieder das Cockpit-Layout.' }); },
      make: () => { const R0 = wRep(wdK); if (R0.err) return this.setState({ wordMsg: R0.err }); wBusy('Word-Datei wird erzeugt …'); this.wordGo(wdK, R0); },
      sample: () => { wBusy('Mustervorlage wird erzeugt …'); this.docxMake(wSample(wdK), 'Word-Mustervorlage_' + wkN + '.docx').then(() => this.setState({ wordBusy: false, wordMsg: 'Mustervorlage „' + wkN + '“ heruntergeladen. In Word ins Firmendesign übernehmen, Platzhalter stehen lassen und hier hochladen.' })).catch(wFail); },
      busy: !!s.wordBusy, msg: s.wordMsg || '', hasMsg: !!s.wordMsg, makeLabel: 'Word-Datei erzeugen (.docx)' + (WT ? ' aus Vorlage' : ''),
      tokenList: ['Titel', 'Inhalt'].concat(Object.keys(wBase), TOKW[wdK]).map(br).join('  '),
      repData: k => wRep(k),
      go: { status: () => { this.setState({ mxMsg: 'Word-Datei wird erzeugt …' }); this.wordGo('status', wRep('status'), 'mxMsg'); }, abn: () => { this.setState({ mxMsg: 'Word-Datei wird erzeugt …' }); this.wordGo('abn', wRep('abn'), 'mxMsg'); }, close: () => { this.setState({ mxMsg: 'Word-Datei wird erzeugt …' }); this.wordGo('close', wRep('close'), 'mxMsg'); } } };
    const is = { close: tab === 'close', opl: tab === 'opl', risk: tab === 'risk', zeit: tab === 'zeit', res: tab === 'res', status: tab === 'status', cr: tab === 'cr', audit: tab === 'audit' };
    const conf = tab === 'res' ? this.resConf(mem, pk, t, accent) : { rows: [], empty: true };
    return { is, exp, ppt, word, pvi, llh, close, opl, risk, zeit, res, conf, cr, status, audit, fin, team, resOn: !!(on && on('res')), msg: s.mxMsg || '', hasMsg: !!s.mxMsg }; }
  // Eigene Felder: Definitionen je Projekt (cfBy) und Werte je Aufgabe (cf); in der Vorschau mit Beispielen
  cfOf(pk) { const v = (this.state.cfBy || {})[pk]; return Array.isArray(v) ? v : ((typeof EC_REAL !== 'undefined' && EC_REAL) ? [] : (CF_SEED[pk] || [])); }
  cfVals(x) { const v = x && (this.state.cf || {})[x.id]; return v && typeof v === 'object' ? v : ((typeof EC_REAL !== 'undefined' && EC_REAL) || !x ? {} : (CF_WERT_SEED[x.id] || {})); }
  cfFmt(f, v) { if (v === undefined || v === null || v === '') return ''; if (f.typ === 'datum') return ecDatDE(v); if (f.typ === 'ja') return v ? 'Ja' : 'Nein';
    if (f.typ === 'zahl') return (typeof v === 'number' ? v.toLocaleString('de-DE') : String(v)) + (f.einheit ? ' ' + f.einheit : ''); return String(v); }
  // Eigene Felder im Überblick der Aufgabe: Eingaben je Typ (Text, Zahl, Datum, Link) oder Chips (Auswahl, Person, Ja/Nein); erneuter Klick auf einen Chip leert das Feld
  cfPanel(x, editable, t, accent) {
    const pk = this.pkOf(x), defs = this.cfOf(pk), vals = this.cfVals(x), s = this.state;
    const setV = (id, v) => { const cur = Object.assign({}, this.cfVals(x)); if (v === undefined || v === null || v === '') delete cur[id]; else cur[id] = v; this.setState({ cf: Object.assign({}, this.state.cf, { [x.id]: cur }) }); };
    const mem = Array.from(new Set((PMEMBERS[pk] || []).map(m => m[0]).filter(n => n && n !== 'Kunde')));
    const chip = (label, on, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: editable ? go : () => {} });
    return { cfShow: defs.length > 0, cfs: defs.map(f => {
      const v = vals[f.id], dk = x.id + '|' + f.id, dr = (s.cfDr || {})[dk], ty = f.typ;
      const o = { name: f.name, dis: !editable, isText: ty === 'text', isZahl: ty === 'zahl', isDatum: ty === 'datum', isLink: ty === 'link', isChips: ['auswahl', 'person', 'ja'].includes(ty),
        val: ty === 'zahl' ? (dr !== undefined ? dr : (typeof v === 'number' ? String(v).replace('.', ',') : '')) : (v === undefined ? '' : String(v)),
        einheit: f.einheit || '', hasEinheit: ty === 'zahl' && !!f.einheit, bad: false, badTxt: '',
        href: ty === 'link' && /^https?:\/\//i.test(String(v || '')) ? String(v) : '', hasLink: ty === 'link' && /^https?:\/\//i.test(String(v || '')),
        chips: [], chipsLeer: false, leerTxt: '' };
      o.set = e => { const raw = String(e && e.target ? e.target.value : '');
        if (ty === 'zahl') { this.setState({ cfDr: Object.assign({}, this.state.cfDr, { [dk]: raw }) }); const n = raw.trim() === '' ? null : Number(raw.trim().replace(/\./g, '').replace(',', '.')); if (n === null || isFinite(n)) setV(f.id, n); return; }
        setV(f.id, ty === 'datum' ? raw.slice(0, 10) : raw.slice(0, ty === 'link' ? 1000 : 500)); };
      if (ty === 'zahl' && dr !== undefined && dr.trim() !== '' && !isFinite(Number(dr.trim().replace(/\./g, '').replace(',', '.')))) { o.bad = true; o.badTxt = 'Bitte eine Zahl eingeben, z. B. 12,5.'; }
      if (ty === 'auswahl') { o.chips = (f.opts || []).map(w => chip(w, v === w, () => setV(f.id, v === w ? null : w))); if (!o.chips.length) { o.chipsLeer = true; o.leerTxt = 'Noch keine Auswahlwerte (Projekteinstellungen › Eigene Felder).'; } }
      if (ty === 'person') o.chips = mem.concat(v && !mem.includes(v) ? [v] : []).map(n => chip(n, v === n, () => setV(f.id, v === n ? null : n)));
      if (ty === 'ja') o.chips = [chip('Ja', v === true, () => setV(f.id, v === true ? null : true)), chip('Nein', v === false, () => setV(f.id, v === false ? null : false))];
      return o; }) };
  }
  // Projektanteil einer Person: Beispieldaten aus PSHARE, sonst aus der Mitgliederliste („40 %“); ohne Angabe 50 % (gesetzt: false)
  shareOf(pk, p) { const d = (PSHARE[pk] || {})[p]; if (d !== undefined) return { anteil: d, gesetzt: true };
    const m = (PMEMBERS[pk] || []).find(x => x[0] === p), v = m && m[3] ? parseInt(m[3], 10) : NaN; return isNaN(v) || v <= 0 ? { anteil: 0.5, gesetzt: false } : { anteil: Math.min(100, v) / 100, gesetzt: true }; }
  cfKann(pk) { const me = (PMEMBERS[pk] || []).find(m => m[0] === 'Du'); return (PL_OF[pk] || 'Du') === 'Du' || !!(me && me[1] === 'Owner'); }
  labelsOf(pk) { const del = ((this.state.lblDel || {})[pk]) || {}; return LABELS.concat(((this.state.lblX || {})[pk]) || []).filter(l => !del[l[0]]); }
  layOf(key, def) { const L = (this.state.lay || {})[key] || {}; const order = (L.order || []).filter(k => def.includes(k)).concat(def.filter(k => !(L.order || []).includes(k))); return { order, hide: L.hide || {} }; }
  layUI(key, def, names, fixed, t, accent, wDef) { const L = this.layOf(key, def), set = patch => this.setState({ lay: Object.assign({}, this.state.lay, { [key]: Object.assign({}, L, patch) }) });
    const out = { open: this.state.layOpen === key, toggle: () => this.setState({ layOpen: this.state.layOpen === key ? null : key }) };
    out.items = L.order.map((k, i) => { const on = !L.hide[k]; return { label: names[k], pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, mark: fixed.includes(k) ? '' : (on ? '✓ ' : '+ '),
      go: () => (fixed.includes(k) ? null : set({ hide: Object.assign({}, L.hide, { [k]: on }) })), up: () => { if (!i) return; const o = L.order.slice(); [o[i - 1], o[i]] = [o[i], o[i - 1]]; set({ order: o }); }, down: () => { if (i === L.order.length - 1) return; const o = L.order.slice(); [o[i + 1], o[i]] = [o[i], o[i + 1]]; set({ order: o }); } }; });
    const W = Object.assign({}, wDef || {}, (((this.state.lay || {})[key] || {}).w) || {}), dk = k => 'lay|' + key + '|' + k;
    def.forEach(k => { const half = W[k] === 'half', hot = this.state.dragOver === dk(k);
      out[k] = { show: !L.hide[k] || fixed.includes(k), order: String(L.order.indexOf(k) + 1), col: half ? 'span 1' : '1 / -1', flex: half ? '1 1 340px' : '1 1 100%', ol: hot ? '2px dashed ' + accent : 'none', canHide: !fixed.includes(k),
        wLabel: half ? '▭ ganze Breite' : '◧ halbe Breite', wide: () => set({ w: Object.assign({}, W, { [k]: half ? 'full' : 'half' }) }), hide: () => set({ hide: Object.assign({}, L.hide, { [k]: true }) }),
        drag: this.dragStart(dk(k)), dragEnd: this.dragEnd(), over: this.dragOver(dk(k)),
        drop: this.dropOn(dk(k), id => { const p = String(id).split('|'); if (p[0] !== 'lay' || p[1] !== key || p[2] === k) return; const o = L.order.filter(x => x !== p[2]); o.splice(o.indexOf(k), 0, p[2]); set({ order: o }); }) }; });
    out.hint = 'Bereiche am ⠿ ziehen, Breite umschalten oder mit ✕ ausblenden.'; return out; }
  nodeMove(u, fromId, toId) { if (!fromId || fromId === toId) return; const n = NODE[fromId], tg = NODE[toId]; if (!n || !tg) return;
    const listOf = id => (PARENT[id] ? (NODE[PARENT[id]].children = NODE[PARENT[id]].children || []) : u.tree);
    if (n.type === 'phase' && tg.type !== 'phase') return this.setState({ pnMsg: 'Phasen lassen sich nur vor eine andere Phase ziehen.' });
    if (n.children && n.children.includes(tg)) return;
    { const dst = tg.type === 'phase' && n.type !== 'phase' ? tg : (PARENT[toId] ? NODE[PARENT[toId]] : null), why = typeof ecScLeave === 'function' ? ecScLeave(this, fromId, dst) : ''; if (why) return this.setState({ pnMsg: why, akMsg: why }); }
    const src = listOf(fromId), i = src.indexOf(n); if (i < 0) return; src.splice(i, 1);
    let msg, par = null;
    if (tg.type === 'phase' && n.type !== 'phase') { tg.children = tg.children || []; tg.children.push(n); PARENT[fromId] = toId; par = tg; msg = '„' + n.name + '“ liegt jetzt in „' + tg.name + '“.'; }
    else { const dest = listOf(toId), j = dest.indexOf(tg); dest.splice(j < 0 ? dest.length : j, 0, n); PARENT[fromId] = PARENT[toId] || null; par = PARENT[toId] ? NODE[PARENT[toId]] : null; msg = '„' + n.name + '“ steht jetzt vor „' + tg.name + '“' + (par ? ' in „' + par.name + '“' : '') + '.'; }
    if (par) msg += this.fitInto(n, par);
    this.setState({ rev: (this.state.rev || 0) + 1, pnMsg: msg }); }
  nodeOwner(id) { let r = id; while (PARENT[r]) r = PARENT[r]; return (this.state.uprojs || []).find(u => (u.tree || []).some(n => n.id === r)) || null; }
  trashNode(id) { const n = NODE[id]; if (!n) return; const u = this.nodeOwner(id); if (!u) return this.setState({ akMsg: 'Dieses Element gehört zu einem Beispielprojekt und lässt sich hier nicht löschen.' });
    { const why = typeof ecScLeave === 'function' ? ecScLeave(this, id, 'del') : ''; if (why) return this.setState({ akMsg: why, pnMsg: why }); }
    const pid = PARENT[id] || null, list = pid ? (NODE[pid].children = NODE[pid].children || []) : u.tree, i = list.indexOf(n); if (i < 0) return;
    const kids = (n.children || []).slice(); list.splice(i, 1, ...kids); kids.forEach(c => { PARENT[c.id] = pid; });
    const linked = TASKS.filter(x => x.ms === id || (n.tasks || []).includes(x.id)); linked.forEach(x => { if (x.ms === id) delete x.ms; });
    const copy = Object.assign({}, n); delete copy.children; const deps = Object.assign({}, this.state.deps || {}); const myDeps = deps[id] || []; delete deps[id]; Object.keys(deps).forEach(k => { deps[k] = (deps[k] || []).filter(z => z !== id); });
    delete NODE[id]; delete PARENT[id];
    const kind = n.type === 'phase' ? 'Phase' : (n.type === 'gate' ? (n.msPoint ? 'Meilenstein' : 'Quality Gate') : (n.kindLabel || 'Arbeitspaket'));
    this.setState({ deps, trash: (this.state.trash || []).concat([{ id, node: copy, kind, proj: u.key, pname: u.name, par: pid, idx: i, kids: kids.map(c => c.id), tasks: linked.map(x => x.id), preds: myDeps, when: '' + TODAY_DE + '', by: 'Du' }]), panel: null, nDelAsk: null, rev: (this.state.rev || 0) + 1,
      pnMsg: kind + ' „' + n.name + '“ liegt im Papierkorb' + (kids.length ? '; ' + kids.length + (kids.length === 1 ? ' Unterpunkt bleibt' : ' Unterpunkte bleiben') + ' erhalten' : '') + (linked.length ? '; ' + linked.length + (linked.length === 1 ? ' Aufgabe bleibt' : ' Aufgaben bleiben') + ' bestehen' : '') + '. Wiederherstellen unter Papierkorb (oben neben der Glocke).',
      akMsg: '' }); }
  restoreNode(id) { const e = (this.state.trash || []).find(z => z.id === id && z.node); if (!e) return; const u = (this.state.uprojs || []).find(x => x.key === e.proj); if (!u) return this.setState({ trMsg: 'Das Projekt „' + e.pname + '“ gibt es nicht mehr. Erst das Projekt wiederherstellen.' });
    const n = Object.assign({}, e.node), par = e.par && NODE[e.par] ? NODE[e.par] : null, list = par ? (par.children = par.children || []) : (u.tree = u.tree || []);
    const kids = (e.kids || []).map(k => NODE[k]).filter(c => c && list.includes(c)); kids.forEach(c => { list.splice(list.indexOf(c), 1); PARENT[c.id] = id; }); if (kids.length) n.children = kids;
    list.splice(Math.min(e.idx || 0, list.length), 0, n); NODE[id] = n; PARENT[id] = par ? par.id : null;
    (e.tasks || []).forEach(t0 => { const x = TASK[t0]; if (x && !x.ms) x.ms = id; });
    const deps = Object.assign({}, this.state.deps || {}); if ((e.preds || []).length) deps[id] = e.preds.filter(z => NODE[z]);
    this.setState({ deps, trash: (this.state.trash || []).filter(z => z !== e), trMsg: e.kind + ' „' + n.name + '“ ist wiederhergestellt.', rev: (this.state.rev || 0) + 1 }); }
  canPlan(pk) { const r = (PMEMBERS[pk] || []).find(x => x[0] === 'Du'); return !r || r[1] === 'Owner' || r[1] === 'Bearbeiter'; }
  dateEdit(n, can) { const pt = n.type === 'gate', ok = v => /^\d{4}-\d\d-\d\d$/.test(v || '') && +v.slice(0, 4) >= 2020 && +v.slice(0, 4) <= 2100, val = e => (e && e.target ? e.target.value : '');
    return { edit: !!can, ro: !can, roTitle: can ? '' : 'Nur lesen: Termine ändern dürfen Owner und Bearbeiter.', range: !pt, a: n.start, b: n.end, aLabel: 'Beginn ' + n.name, bLabel: (pt ? 'Termin ' : 'Ende ') + n.name, bTitle: pt ? 'Termin ändern' : 'Ende ändern',
      setA: e => { const v = val(e); if (ok(v)) this.setNodeDate(n.id, 'start', v); }, setB: e => { const v = val(e); if (ok(v)) this.setNodeDate(n.id, pt ? 'start' : 'end', v); } }; }
  planOf(x) { if (!x) return null; return ((this.state.planOv || {})[x.id]) || x.due; }
  dueTolOf(pk) { const v = (this.state.dueTol || {})[pk]; return v === undefined ? 3 : v; }
  dueRule(x, iso) { const pk = this.pkOf(x), pn = pk ? this.pnm(pk) : '', proj = !!pn && x.proj === pn;
    if (!proj) return { mode: 'frei', proj: false, hint: 'Eigenes To-do: frei verschiebbar, ohne Freigabe.' };
    const pl = PL_OF[pk] || 'Du', tol = this.dueTolOf(pk), ms = x.ms && NODE[x.ms] ? NODE[x.ms] : null, d = iso ? this.dayDiff(iso, x.due) : 0, late = !!ms && !!iso && iso > ms.end;
    const hint = pl === 'Du' ? 'Du leitest das Projekt: Fälligkeit frei änderbar. Liegt sie danach hinter dem Meilenstein' + (ms ? ' „' + ms.name + '“' : '') + ', warnt das Cockpit. Andere brauchen ab ' + (tol + 1) + ' Tagen deine Freigabe.'
      : 'Projektaufgabe: früher geht immer. Bis ' + tol + ' Tage später ohne Freigabe (' + pl + ' wird informiert); mehr' + (ms ? ' oder nach dem Meilenstein „' + ms.name + '“' : '') + ' braucht die Freigabe von ' + pl + '.';
    if (!iso || d <= 0) return { mode: 'frei', proj: true, pl, hint };
    if (pl === 'Du') return { mode: late ? 'warn' : 'frei', proj: true, pl, hint, why: late ? 'liegt nach dem Meilenstein „' + ms.name + '“ (' + fmt(D(ms.end)) + ')' : '' };
    if (d <= tol && !late) return { mode: 'info', proj: true, pl, hint };
    return { mode: 'antrag', proj: true, pl, hint, why: late ? 'liegt nach dem Meilenstein „' + ms.name + '“ (' + fmt(D(ms.end)) + ')' : d + ' Tage später, ohne Freigabe gehen ' + tol }; }
  changeDue(id, iso, why) { const x = TASK[id]; if (!x || !/^\d{4}-\d\d-\d\d$/.test(iso || '') || iso === x.due) return '';
    const r = this.dueRule(x, iso), s = this.state, F = d0 => fmt(D(d0));
    if (r.mode === 'antrag') { const why2 = String(why !== undefined ? why : ((s.dueWhy || {})[id] || '')).trim(); this.logH('t:' + id, 'Verschiebung beantragt', F(x.due), F(iso));
      const m = 'Verschiebung von „' + x.title + '“ auf ' + F(iso) + ' beantragt (' + r.why + '). ' + r.pl + ' entscheidet, bis dahin gilt ' + F(x.due) + (why2 ? '' : ' Tipp: Grund im Aufgabendetail ergänzen.');
      this.setState({ dueReq: Object.assign({}, s.dueReq, { [id]: { from: x.due, to: iso, why: why2, by: 'Du', pl: r.pl, st: 'offen', rule: r.why } }), pMsg: m, calMsg: m, weekMsg: m }); return 'antrag'; }
    const o = x.due; this.logH('t:' + id, 'Fällig', F(o), F(iso)); x.due = iso; const pl = Object.assign({}, s.planOv); if (pl[id] && pl[id] > iso) delete pl[id];
    const req = Object.assign({}, s.dueReq); if (req[id] && req[id].st === 'offen') delete req[id];
    const m = '„' + x.title + '“ ist jetzt am ' + F(iso) + ' fällig.' + (r.mode === 'info' ? ' ' + r.pl + ' ist informiert (steht im Verlauf).' : '') + (r.mode === 'warn' ? ' Achtung: ' + r.why + '. Meilenstein prüfen.' : '');
    this.setState({ rev: (s.rev || 0) + 1, planOv: pl, dueReq: req, pMsg: m, calMsg: m, weekMsg: m }); return r.mode; }
  setDue(id, iso) { return this.changeDue(id, iso); }
  setPlan(id, iso) { const x = TASK[id]; if (!x || !/^\d{4}-\d\d-\d\d$/.test(iso || '')) return; const pl = Object.assign({}, this.state.planOv); if (iso === x.due) delete pl[id]; else pl[id] = iso;
    const m = '„' + x.title + '“ eingeplant für ' + fmt(D(iso)) + (iso > x.due ? ', das ist nach der Fälligkeit (' + fmt(D(x.due)) + '). Früher einplanen oder Termin verschieben.' : ' Fällig bleibt ' + fmt(D(x.due)));
    this.setState({ planOv: pl, pMsg: m, calMsg: m, weekMsg: m }); }
  decideDue(id, ok) { const s = this.state, r = (s.dueReq || {})[id], x = TASK[id]; if (!r || !x) return; const F = d0 => fmt(D(d0));
    if (ok) { this.logH('t:' + id, 'Fällig (freigegeben von ' + r.pl + ')', F(x.due), F(r.to)); x.due = r.to; } else this.logH('t:' + id, 'Verschiebung abgelehnt von ' + r.pl, F(r.to), F(x.due));
    const m = ok ? (r.pl === 'Du' ? 'Freigegeben' : r.pl + ' hat freigegeben') + ': „' + x.title + '“ ist jetzt am ' + F(r.to) + ' fällig.' + (r.by !== 'Du' ? ' ' + r.by + ' wird benachrichtigt.' : '') : (r.pl === 'Du' ? 'Abgelehnt' : r.pl + ' hat abgelehnt') + ': „' + x.title + '“ bleibt am ' + F(x.due) + ' fällig.' + (r.by !== 'Du' ? ' ' + r.by + ' wird benachrichtigt.' : '');
    this.setState({ rev: (s.rev || 0) + 1, dueReq: Object.assign({}, s.dueReq, { [id]: Object.assign({}, r, { st: ok ? 'genehmigt' : 'abgelehnt' }) }), pMsg: m, calMsg: m }); }
  dueReqDrop(id) { const r = Object.assign({}, this.state.dueReq); delete r[id]; this.setState({ dueReq: r, pMsg: 'Antrag zurückgezogen. Es gilt weiter die bisherige Fälligkeit.' }); }
  coOf(x) { const o = this.state.coOv && this.state.coOv[x.id]; return o || x.co || []; }
  pkOfNode(id) { let r = id; while (PARENT[r]) r = PARENT[r]; return Object.keys(PTREE_OF).find(k => PTREE_OF[k].some(n => n.id === r)) || 'sm42'; }
  pkOf(x) { if (!x) return 'arbeit'; return PK_OF[x.proj] || 'arbeit'; }
  bucketsOf(pk) { return (this.state.bucketsBy && this.state.bucketsBy[pk]) || ((typeof EC_REAL !== 'undefined' && EC_REAL) && ecKanbanDef(this, pk)) || DEF_BUCKETS; }
  lblName(pk, k) { const o = ((this.state.lblNames || {})[pk] || {})[k]; return o || (this.labelsOf(pk).find(l => l[0] === k) || LABELS.find(l => l[0] === k) || ['', k])[1]; }
  kenn(x) { if (!x) return ''; if (!x.kid) { const u = (this.state.uprojs || []).find(u2 => u2.name === x.proj), c = PCODE[x.proj] || (u ? u.code : 'ICH'); KCNT[c] = (KCNT[c] || 100) + 1; x.kid = c + '-' + KCNT[c]; } return x.kid; }
  logH(key, field, a, b) { if (a === b) return; const h = Object.assign({}, this.state.hist), l = (h[key] || HIST_SEED[key] || []).concat([['' + TODAY_DM + ' ' + ['09:12', '09:40', '10:05', '11:18', '13:30', '14:02', '15:25'][(h[key] || []).length % 7], 'Du', field, String(a), String(b)]]); h[key] = l; this.setState({ hist: h }); }
  blockersOf(id) { const L = this.state.lnk || LNK_SEED, out = [], arr = v => (Array.isArray(v) ? v.filter(Array.isArray) : []); arr(L[id]).forEach(([ty, o]) => { if (ty === 'blockiert durch' && TASK[o] && TASKS.includes(TASK[o]) && !this.isDone(TASK[o])) out.push(o); });
    Object.keys(L).forEach(k => arr(L[k]).forEach(([ty, o]) => { if (o === id && ty === 'blockiert' && TASK[k] && TASKS.includes(TASK[k]) && !this.isDone(TASK[k])) out.push(k); })); return out; }
  trashTask(id) { const x = TASK[id], i = TASKS.indexOf(x); if (i < 0) return; TASKS.splice(i, 1); let ms = null; Object.values(NODE).forEach(n => { if (n.tasks && n.tasks.includes(id)) { ms = n.id; n.tasks = n.tasks.filter(z => z !== id); } });
    this.logH('t:' + id, 'Gelöscht', 'aktiv', 'Papierkorb'); this.setState({ trash: (this.state.trash || []).concat([{ id, ms, when: '' + TODAY_DE + '', by: 'Du', t: JSON.parse(JSON.stringify(x)) }]), panel: null, delAsk: null, rev: (this.state.rev || 0) + 1, boardMsg: '„' + x.title + '“ (' + this.kenn(x) + ') liegt im Papierkorb. Wiederherstellen unter Papierkorb (oben neben der Glocke), 30 Tage lang.' }); }
  restoreTask(id) { const e = (this.state.trash || []).find(z => z.id === id), x = TASK[id] || (e && e.t); if (!e || !x) return; TASK[id] = x; TASKS.push(x); if (e.ms && NODE[e.ms]) NODE[e.ms].tasks = (NODE[e.ms].tasks || []).concat([id]);
    this.logH('t:' + id, 'Wiederhergestellt', 'Papierkorb', 'aktiv'); this.setState({ trash: this.state.trash.filter(z => z.id !== id), rev: (this.state.rev || 0) + 1, trMsg: '„' + x.title + '“ ist wieder da, mit Verknüpfungen, Dateien und Verlauf.' }); }
  polishMail(raw, tone, ctx) { ctx = ctx || {}; tone = tone || 'freundlich';
    const ABBR = [[/\bbzgl\.?/gi, 'bezüglich'], [/\basap\b/gi, 'so bald wie möglich'], [/\b(pls|plz)\b/gi, 'bitte'], [/\bthx\b/gi, 'vielen Dank'], [/\bz\.\s?b\.?/gi, 'zum Beispiel'], [/\bggf\.?/gi, 'gegebenenfalls'], [/\bmgl\.?(?=\s|$)/gi, 'möglich'], [/\bwg\.?(?=\s)/gi, 'wegen'], [/\bfyi\b/gi, 'zur Info'], [/\bkw ?(\d+)/gi, 'KW $1'], [/\bmo\b/gi, 'Montag'], [/\bfr\b/gi, 'Freitag'], [/\bu\.\s?a\./gi, 'unter anderem'], [/\bi\.\s?o\./gi, 'in Ordnung'], [/\bdh\.?|d\.\s?h\./gi, 'das heißt'], [/\bev\.?|evtl\.?/gi, 'eventuell'], [/\bbtw\b/gi, 'übrigens']];
    const STOCK = /^(ich hoffe, es geht (dir|ihnen) gut|vielen dank für (deine|ihre) nachricht|ich wende mich mit folgendem anliegen an sie|für rückfragen stehe ich ihnen gern zur verfügung|melde dich gern, wenn etwas unklar ist|kannst du mir bitte kurz folgende punkte beantworten|könnten sie mir bitte folgende punkte beantworten|bitte (gib mir|geben sie mir) bis .* bescheid, damit wir den termin halten|dein name|danke und gruß)[.:]?$/i;
    const lines = String(raw || '').split(/\n+/).map(l => l.trim().replace(/^[•*-]\s*/, '')).filter(Boolean).filter(l => !STOCK.test(l)).filter(l => !/^(hallo|hi|hey|moin|servus|guten (tag|morgen|abend)|sehr geehrte[rn]?|liebe|lieber)\b/i.test(l) && !/^(mfg|vg|lg|gruß|grüße|gruss|viele grüße|beste grüße|freundliche grüße|mit freundlichen grüßen|danke und gruß)\b/i.test(l) && !/^betreff\s*:/i.test(l));
    let body = lines.join(' '); ABBR.forEach(([r, v]) => { body = body.replace(r, v); }); body = body.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
    let sents = body.split(/(?<=[.!?:])\s+|\s*;\s*|\s+-\s+|\s*•\s*/).map(x => x.trim()).filter(x => x.length > 1 && !STOCK.test(x)).map(x => { x = x.charAt(0).toUpperCase() + x.slice(1); if (!/[.!?:]$/.test(x)) x += /^(kannst|könnt|können|hast|habt|ist|sind|wann|wie|wo|was|wer|gibt|wäre|würde|bitte um rückmeldung ob)\b/i.test(x) ? '?' : '.'; return x; });
    if (!sents.length) sents = ['(Hier steht noch kein Inhalt.)'];
    const to = String(ctx.to || '').replace(/\s*\(.*\)$/, '').trim(), last = to.split(/\s+/).pop() || '', isCo = /gmbh|\bag\b|\bkg\b|lieferant|rexroth|festo|würth|siemens|sick|pilz|vertrieb|einkauf|team/i.test(to) && !/^(herr|frau|hr\.|fr\.)/i.test(to);
    const name = to && !isCo ? (/^(herr|frau|hr\.|fr\.)/i.test(to) ? to.replace(/^hr\.?/i, 'Herr').replace(/^fr\.?/i, 'Frau') : last) : '';
    const greet = tone === 'formell' ? (name && /^(herr|frau)/i.test(name) ? 'Sehr geehrte' + (/^frau/i.test(name) ? ' ' : 'r ') + name + ',' : 'Sehr geehrte Damen und Herren,') : (name ? 'Hallo ' + name + ',' : 'Hallo zusammen,');
    const close = tone === 'formell' ? 'Mit freundlichen Grüßen' : (tone === 'knapp' ? 'Danke und Gruß' : 'Viele Grüße');
    let core = sents; if (tone === 'knapp') core = sents.slice(0, 3);
    const qs = core.filter(x => /\?$/.test(x)), st = core.filter(x => !/\?$/.test(x));
    const parts = [], sie = tone === 'formell' || /^(Herr|Frau)\b/.test(name) || isCo;
    if (tone === 'freundlich') parts.push(ctx.reply ? (sie ? 'vielen Dank für Ihre Nachricht.' : 'vielen Dank für deine Nachricht.') : (sie ? 'ich hoffe, es geht Ihnen gut.' : 'ich hoffe, es geht dir gut.'));
    if (tone === 'formell') parts.push(ctx.reply ? 'vielen Dank für Ihre Nachricht.' : 'ich wende mich mit folgendem Anliegen an Sie.');
    if (st.length) parts.push(st.join(' '));
    if (qs.length >= 2) parts.push((sie ? 'Könnten Sie mir bitte folgende Punkte beantworten:' : 'Kannst du mir bitte kurz folgende Punkte beantworten:') + '\n' + qs.map(q => '• ' + q).join('\n'));
    else if (qs.length) parts.push(qs[0]);
    if (tone === 'frist') parts.push(sie ? 'Bitte geben Sie mir bis ' + (ctx.frist || 'Mittwoch, 18.11.') + ' Bescheid, damit wir den Termin halten.' : 'Bitte gib mir bis ' + (ctx.frist || 'Mittwoch, 18.11.') + ' Bescheid, damit wir den Termin halten.');
    if (tone !== 'knapp' && tone !== 'frist') parts.push(sie ? 'Für Rückfragen stehe ich Ihnen gern zur Verfügung.' : 'Melde dich gern, wenn etwas unklar ist.');
    const subject = ctx.subject || (() => { const w = st.concat(qs)[0].replace(/[.!?]$/, '').split(/\s+/).slice(0, 7).join(' '); return w.length > 60 ? w.slice(0, 57) + '…' : w; })();
    const text = greet + '\n\n' + (tone === 'frist' ? (parts[0] ? parts.join('\n\n') : '') : parts.join('\n\n')).replace(/^vielen/, 'vielen').replace(/^ich/, 'ich') + '\n\n' + close + '\n' + (ctx.sig || 'Dein Name');
    return { subject, text: (text.charAt(0).toUpperCase() + text.slice(1)) }; }
  pnm(pk) { return PNAME_OF[pk] || ((this.state.uprojs || []).find(u => u.key === pk) || {}).name || ''; }
  modGroups(ps, toggle, t, accent, own, isV) { const INFO = { tasks: ['Liste, Board, Kalender, Personen, Dateien an jeder Aufgabe', 'Reiter Aufgaben'], plan: ['Phasen, Meilensteine, Quality Gates, Arbeitspakete', 'Reiter Planung'], zeit: ['Zeiten an Aufgaben buchen, Wochenzettel', 'Reiter Zeiten'], docs: ['Dokumente und Fotos am Projekt', 'Aufgabe › Dateien'],
      res: ['Auslastung je Person, Überlastung, Ausgleich', 'Reiter Kapazität'], budget: ['Budget, Kosten, Rechnungen, Nachträge', 'Reiter Finanzen'], risk: ['Risikoregister mit Wahrscheinlichkeit × Auswirkung, Maßnahmen', 'Reiter Risiken'], raci: ['Wer führt aus, verantwortet, wird gefragt, informiert; AKV mit Freigabegrenzen', 'Reiter Team › RACI und AKV'],
      status: ['Statusbericht mit Ampel für Auftraggeber und Portfolio', 'Reiter Statusbericht'], opl: ['Offene-Punkte-Liste und Entscheidungslog, aus Besprechungen übernehmbar', 'Reiter Offene Punkte'], close: ['Abnahme, Restarbeiten, Lessons Learned, Abschlussbericht, Archivieren', 'Reiter Abschluss'], req: ['Anforderungen mit ID, Verfeinerung und Nachweis; im V-Modell standardmäßig an', own ? 'Reiter Anforderungen' : 'Planung › V-Modell'], cr: ['Änderungen an Umfang, Termin, Kosten mit Freigabe', 'Reiter Change Requests'], test: ['Testfälle mit Ergebnis, Verknüpfung zu Anforderungen, Nachverfolgbarkeits-Matrix', own ? 'Reiter Anforderungen' : 'Planung › Verfolgbarkeit'], audit: ['Prüfpfad aller Änderungen im Projekt, Export', 'Reiter Verlauf'] };
    const vOnly = k => false;
    const isOn = k => { if (vOnly(k)) return false; const m = P_MODS.find(x => x[0] === k); return ps.mods && ps.mods[k] !== undefined ? ps.mods[k] : (m ? ecModStd(k, ps.stufe, isV, m[2]) : true); };
    return [[1, 'Immer dabei'], [2, 'Ab Stufe 2 · Projekt'], [3, 'Ab Stufe 3 · Gesteuert'], [4, 'Stufe 4 · Reguliert']].map(([lv, title]) => ({ title, items: P_MODS.filter(m => m[2] === lv).map(([k, label]) => { const on = isOn(k), fixed = k === 'tasks', soon = /kommt/.test(INFO[k][1]);
      const vo = vOnly(k); return { name: label, desc: INFO[k][0], where: vo ? 'nur im V-Modell' : (on ? '→ ' + INFO[k][1] : (lv > ps.stufe ? 'aus (Stufe ' + lv + ')' : 'ausgeschaltet')), whereColor: on ? (soon ? '#A33F06' : accent) : t.muted, checked: on ? 'true' : 'false', track: on ? (fixed ? t.strong : '#107C10') : (vo ? t.surface2 : t.border), justify: on ? 'flex-end' : 'flex-start', cursor: fixed || vo ? 'not-allowed' : 'pointer', go: () => (fixed || vo ? null : toggle(k, on, label)) }; }) })); }
  memberUI(pk, t, accent, akvOn, roleOv) { const s = this.state, U = (s.uprojs || []).find(u => u.key === pk), ini0 = n => n === 'Kunde' ? 'KD' : n.split(/[ .]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    if (!PMEMBERS[pk]) PMEMBERS[pk] = U ? U.members.map(m => [m, m === (PL_OF[pk] || 'Du') ? 'Owner' : 'Bearbeiter']) : [];
    const L = PMEMBERS[pk], R5 = ['Owner', 'Bearbeiter', 'Mitwirkender', 'Leser', 'Gast'], RB = { Owner: '#5B2D90', Bearbeiter: '#0F6CBD', Mitwirkender: '#0E6E7A', Leser: '#5C5C5C', Gast: '#8A3707' };
    const RH = { Owner: 'Darf alles im Projekt, auch Einstellungen, Mitglieder und Einladungen', Bearbeiter: 'Aufgaben, Planung und Dateien bearbeiten, weitere Personen einladen', Mitwirkender: 'Eigene Aufgaben bearbeiten und kommentieren', Leser: 'Nur lesen', Gast: 'Extern, sieht nur Freigegebenes' }, RL = r => this.invRoleName(r);
    const PC = ['–', '10 %', '20 %', '30 %', '50 %', '100 %'], AK = [[0, '–'], [1000, '1.000 €'], [5000, '5.000 €'], [25000, '25.000 €']];
    const TM = Object.values(TEAMS), teamOf = n => { if (n === 'Kunde') return 'extern'; const T = TM.find(T0 => T0.members.some(m => m[0] === n)); if (T) return T.name; for (const k in PMEMBERS) { const r = PMEMBERS[k].find(x => x[0] === n && x[2]); if (r) return r[2]; } return '–'; };
    const akvM = Object.assign({}, (s.mbrAkv || {})[pk] || {}), akvOf = n => (akvM[n] !== undefined ? akvM[n] : ((L.find(x => x[0] === n) || [])[1] === 'Owner' ? 5000 : 0)), owners = L.filter(x => x[1] === 'Owner').length;
    const commit = (list, msg, extra) => { PMEMBERS[pk] = list; const patch = Object.assign({ rev: (this.state.rev || 0) + 1, mbrMsg: msg, mbrMsgPk: pk }, extra || {}); if (U) patch.uprojs = (this.state.uprojs || []).map(u => (u.key === pk ? Object.assign({}, u, { members: list.filter(x => !x[4]).map(x => x[0]) }) : u)); this.setState(patch); };
    const chip = (on, go, label, hint) => ({ label, hint: hint || '', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
    const myRole = (L.find(x => x[0] === 'Du') || [])[1] || (PL_OF[pk] === 'Du' ? 'Owner' : 'Bearbeiter'), inv = false, q = (s.mbrQ || '').trim(), ql = q.toLowerCase(), have = new Set(L.map(x => x[0])), who = s.mbrWho && !have.has(s.mbrWho) ? s.mbrWho : null, role = roleOv || s.mbrRole || 'Bearbeiter', pct = s.mbrPct || '20 %';
    const cands = ((typeof EC_REAL !== 'undefined' && EC_REAL) ? (window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel) : Object.keys(AV)).filter(n => !['System', 'Kunde'].includes(n) && !have.has(n)).map(n => ({ n, isT: false, sub: teamOf(n), color: AV[n], code: ini0(n) }))
      .concat(((typeof EC_REAL !== 'undefined' && EC_REAL) ? [] : TM).filter(T => !have.has('Team ' + T.name)).map(T => ({ n: 'Team ' + T.name, isT: true, sub: 'ganzes Team · ' + T.members.length + ' Personen · Leitung ' + T.lead, color: T.color, code: T.code })))
      .concat(ql ? DIR.filter(d => !have.has(d[0]) && !AV[d[0]]).map(d => ({ n: d[0], isT: false, sub: d[1], color: '#5C5C5C', code: ini0(d[0]) })) : [])
      .filter(c => !ql || c.n.toLowerCase().includes(ql) || c.sub.toLowerCase().includes(ql));
    const add = (name, isT, r, p0, tm) => commit(L.concat([[name, r, tm, p0, isT]]), (isT ? name + ' ist als ' + RL(r) + ' im Projekt. Aufgaben kannst du jetzt an das ganze Team geben; die Teamleitung verteilt sie.' : name + ' ist als ' + RL(r) + ' im Projekt' + (p0 !== '–' ? ' (' + p0 + ')' : '') + '.') + ' Benachrichtigung geht per Mail raus (im Entwurf simuliert).', { mbrInv: null, mbrWho: null, mbrQ: '', invOpen: false });
    const real = this.invReal(), srv = (s.invSrv || {})[pk];
    if (real && srv === undefined && myRole && ['Owner', 'Bearbeiter'].includes(myRole) && !(this._invLoading || {})[pk]) { this._invLoading = this._invLoading || {}; this._invLoading[pk] = true; setTimeout(() => this.invLoad(pk), 0); }
    const pend = this.invRows(pk).map(r => ({ txt: this.invRowTxt(r), canAct: r.darf, resendLabel: r.art === 'mail' ? 'Erneut senden' : 'Neuen Link erzeugen', resend: () => this.invResend(r, pk), revoke: () => this.invRevoke(r, pk) }));
    return { akvOn: !!akvOn, akvCol: akvOn ? '130px' : '0px', count: L.length + (L.length === 1 ? ' Mitglied' : ' Mitglieder'), hasMsg: !!s.mbrMsg && s.mbrMsgPk === pk, msg: s.mbrMsg || '',
      pend, hasPend: pend.length > 0, pendTitle: 'Offene Einladungen (' + pend.length + ')',
      inv: { canInv: ['Owner', 'Bearbeiter'].includes(myRole), noInvTxt: 'Als ' + RL(myRole) + ' darfst du niemanden einladen. Das dürfen die Projektleitung und Bearbeiter.', btn: '+ Einladen', btnBg: t.surface, openA: 'false',
        toggle: () => this.invDialog({ s: 'projekt', k: pk, tab: 'kollegen', pick: false }),
        // Reiter „Kollegen“ im gemeinsamen Dialog: Suche, Projektanteil, sofort Mitglied
        q, setQ: e => this.setState({ mbrQ: e && e.target ? e.target.value : '' }),
        candInfo: ql ? cands.length + ' Treffer' + (cands.length > 9 ? ', die ersten 9. Genauer suchen.' : '') : 'Vorschläge. Die Suche findet alle Kollegen nach Name, Team oder Abteilung.', cands: cands.slice(0, 9).map(c => ({ label: c.n, sub: c.sub, ini: c.code, color: c.color, round: c.isT ? '8px' : '50%', pressed: who === c.n ? 'true' : 'false', ring: who === c.n ? accent : t.border, bg: who === c.n ? t.soft : t.surface, go: () => this.setState({ mbrWho: who === c.n ? null : c.n }) })),
        none: !cands.length, noneTxt: ql ? 'Niemand im Unternehmen gefunden. Externe lädst du per E-Mail oder Link ein (Reiter oben).' : 'Niemand mehr zum Hinzufügen.', pcts: PC.map(p0 => chip(pct === p0, () => this.setState({ mbrPct: p0 }), p0)),
        sendLabel: who ? who + ' als ' + RL(role) + ' hinzufügen' : 'Erst Person oder Team wählen', sendBg: who ? accent : t.strong,
        note: who && /^Team /.test(who) ? 'Das Team erscheint als eine Zeile; Aufgaben gehen dann an „' + who + '“.' : (who ? (t0 => who + ' ist dann insgesamt bei ' + t0 + ' % (100 % = ' + CAP_WEEK_H + ' h/Woche planbar)' + (t0 > 100 ? ' – überbucht, mit Teamleitung klären.' : '.'))(projPctOf(who, pk).sum + pctNum(pct)) : 'Kollegen sind sofort im Projekt; der Projektanteil zählt in Teamplanung und Auslastung.'),
        send: () => { if (!who) return this.setState({ mbrMsg: 'Erst eine Person oder ein Team auswählen.', mbrMsgPk: pk, invMsg: 'Erst eine Person oder ein Team auswählen.' }); const isT = /^Team /.test(who); add(who, isT, role, pct, isT ? who.slice(5) : teamOf(who)); } },
      rows: L.map(x => { const [n, r, tm, p0, isT] = x, key = pk + '|' + n, ed = s.mbrEdit === key, T = isT ? TM.find(T0 => 'Team ' + T0.name === n) : null, lastOwner = r === 'Owner' && owners === 1, ak = akvOf(n);
        const upd = (patch, msg) => commit(L.map(y => (y[0] === n ? [n, patch.r || y[1], y[2] || teamOf(n), patch.p || y[3] || '–', y[4]] : y)), msg);
        const tot = isT ? null : projPctOf(n);
        return { tot: tot && tot.list.length > 1 ? 'gesamt ' + tot.sum + ' %' + (tot.sum > 100 ? ' ⚠' : '') : '', totColor: tot && tot.sum > 100 ? '#C50F1F' : t.muted, name: n, ini: T ? T.code : ini0(n), color: T ? T.color : (AV[n] || '#5C5C5C'), round: isT ? '8px' : '50%', role: RL(r), roleBg: RB[r] || '#5C5C5C', team: tm || teamOf(n), pct: p0 || '–',
          hasSub: n === (PL_OF[pk] || 'Du') || !!isT, sub: isT ? 'ganzes Team' + (T ? ' · Leitung ' + T.lead : '') : 'Projektleitung', rowBg: ed ? t.soft : 'transparent',
          akv: ak ? ak.toLocaleString('de-DE') + ' €' : '–', akvColor: ak ? t.text : t.muted,
          editing: ed, editA: ed ? 'true' : 'false', editLabel: n + ' bearbeiten', edit: () => this.setState({ mbrEdit: ed ? null : key }),
          roles: R5.map(r2 => chip(r === r2, () => (lastOwner && r2 !== 'Owner' ? this.setState({ mbrMsg: 'Ein Projekt braucht immer eine Projektleitung. Übergib die Rolle zuerst an jemand anderen.', mbrMsgPk: pk }) : upd({ r: r2 }, n + ' ist jetzt ' + RL(r2) + '. ' + RH[r2] + '.')), RL(r2), RH[r2])),
          pcts: PC.map(p2 => chip((p0 || '–') === p2, () => upd({ p: p2 }, n + ': Projektanteil ' + p2 + '.'), p2)),
          akvs: AK.map(([v0, l]) => chip(ak === v0, () => this.setState({ mbrAkv: Object.assign({}, s.mbrAkv, { [pk]: Object.assign({}, akvM, { [n]: v0 }) }), mbrMsg: n + (v0 ? ' darf jetzt bis ' + l + ' freigeben.' : ' gibt nichts frei.'), mbrMsgPk: pk }), l)),
          canRemove: !lastOwner && n !== (PL_OF[pk] || 'Du'), remove: () => commit(L.filter(y => y[0] !== n), n + ' ist nicht mehr im Projekt. Offene Aufgaben von ' + n + ' bitte neu verteilen (Aufgaben › Personen).', { mbrEdit: null }) }; }) }; }
  loadV2(txt) { let d; try { d = typeof txt === 'string' ? JSON.parse(txt.replace(/^\uFEFF/, '')) : txt; } catch (er) { return this.setState({ v2Msg: 'Der Inhalt ist kein gültiges JSON. Bitte die Datei cockpit_import.json komplett nehmen.' }); }
    if (!d || d.format !== 'cockpit-v2-import' || !Array.isArray(d.projects)) return this.setState({ v2Msg: 'Das ist keine cockpit_import.json. Die Datei entsteht mit v2_zu_cockpit.py im Ordner v2_export.' });
    const have = new Set((this.state.uprojs || []).map(u => u.key)), ups = d.projects.filter(p => !have.has(p.key));
    const reg = (list, parent, flat) => list.forEach(n => { n.children = n.children || []; n.tasks = n.tasks || []; n.owner = n.owner || 'Du'; NODE[n.id] = n; PARENT[n.id] = parent; flat.push(n); reg(n.children, n.id, flat); });
    ups.forEach(u => { const flat = []; reg(u.tree || [], null, flat); u.nodes = flat; PTREE_OF[u.key] = u.tree; PK_OF[u.name] = u.key; PL_OF[u.key] = 'Du'; PCODE[u.name] = u.code; if (!PMEMBERS[u.key]) PMEMBERS[u.key] = [['Du', 'Owner', 'Automatisierung', '–']]; });
    const bk = Object.assign({}, this.state.bk), done = Object.assign({}, this.state.done); let n = 0;
    (d.tasks || []).forEach(x => { if (TASK[x.id]) return; const y = Object.assign({}, x); delete y.done; TASKS.push(y); TASK[y.id] = y; bk[y.id] = x.bucket; done[y.id] = !!x.done; n++; });
    const all = (this.state.v2Keys || []).concat(ups.map(u => u.key));
    this.setState({ uprojs: (this.state.uprojs || []).concat(ups), bk, done, rev: (this.state.rev || 0) + 1, v2Keys: all, v2Raw: '', v2Paste: false,
      v2Msg: ups.length ? ups.length + (ups.length === 1 ? ' Projekt' : ' Projekte') + ' und ' + n + ' Aufgaben übernommen. Sie stehen unter Projekte, in Meine Aufgaben und im Dashboard.' : 'Diese Projekte sind schon übernommen.' }); }
  mtaUI(o) { const s = this.state, t = o.t, accent = o.accent, K = o.key, open = !!(s.mtaOpenBy || {})[K], hide = (s.mtaHideBy || {})[K] || {}, R = o.reports || [], H = o.hist || {}, bm = o.blMap || {};
    const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), X0 = R.length ? D(R[0]) : add(TODAY, -14), X1 = add(TODAY, 14);
    const all = [], leaf = []; (function w(l) { l.forEach(n => { if (n.type === 'ms' || n.type === 'gate') all.push(n); else if (!(n.children || []).length) leaf.push(n); if (n.children) w(n.children); }); })(o.tree || []);
    const ms = (all.length ? all : leaf).filter(n => D(n.end) >= X0 || !n.done);
    const items0 = ms.map((n, i) => { const base = (bm[n.id] || [n.start, n.end])[1], hist = R.map((r, k) => (H[n.id] || [])[k] || base), pts = [];
      R.forEach((r, k) => { if (!n.done || D(r) <= D(n.end)) pts.push([D(r), D(hist[k])]); });
      if (n.done) pts.push([D(n.end) < X0 ? X0 : D(n.end), D(n.end)]); else pts.push([TODAY, D(n.end)]);
      const dv = dd(D(base), D(n.end)), last = hist.length ? dd(D(hist[hist.length - 1]), D(n.end)) : 0, ups = hist.reduce((a2, v, k) => a2 + (k && dd(D(hist[k - 1]), D(v)) > 0 ? 1 : 0), 0) + (last > 0 ? 1 : 0);
      return { n, i, color: MTA_COLORS[i % MTA_COLORS.length], base, dv, last, ups, pts, hidden: !!hide[n.id] }; });
    const dates = [].concat(...items0.map(x => x.pts.map(p => p[1]))).concat([X0]);
    const Y0 = new Date(Math.min.apply(null, dates).valueOf()), Y0m = new Date(Y0.getFullYear(), Y0.getMonth(), 1), Y1 = add(new Date(Math.max.apply(null, dates).valueOf()), 10);
    const X = d => Math.max(0, Math.min(1000, dd(X0, d) / Math.max(1, dd(X0, X1)) * 1000)), Y = d => Math.max(0, Math.min(1000, 1000 - dd(Y0m, d) / Math.max(1, dd(Y0m, Y1)) * 1000)), r1 = v => Math.round(v * 10) / 10, pc = v => r1(v / 10) + '%';
    const items = items0, vis = items.filter(x => !x.hidden), slip = items.filter(x => !x.n.done && x.dv > 0), worst = slip.slice().sort((a2, b2) => b2.dv - a2.dv)[0], fresh = items.filter(x => !x.n.done && x.last > 0);
    const openNode = id => () => this.setState({ highlight: id, panel: { kind: 'node', id, from: K === 'sm42' ? 'planung' : 'pn' } });
    const months = []; for (let m = Y0m; m <= Y1; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
    const MN = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], setK = (st, v) => this.setState({ [st]: Object.assign({}, s[st], { [K]: v }) });
    const lastR = R.length ? fmt(D(R[R.length - 1])) : '';
    return { open, openA: open ? 'true' : 'false', ring: open ? accent : t.strong, toggle: () => setK('mtaOpenBy', !open), hasData: R.length > 0 && items.length > 0, noData: !(R.length > 0 && items.length > 0),
      noDataText: !R.length ? 'Noch kein Berichtsstand. Speichere eine Baseline (Knopf links); ab dann zeigt die Trendanalyse, wie sich jeder Termin seitdem verschoben hat.' : 'Keine Meilensteine im Zeitraum.',
      reports: R.map(r => fmt(D(r))).join(', ') + (R.length ? ' und ' : '') + 'heute (' + fmt(TODAY) + ')',
      sumHead: slip.length ? slip.length + ' von ' + items.filter(x => !x.n.done).length + ' offenen Terminen rutschen.' : 'Alle Termine halten.',
      sumText: slip.length ? 'Am stärksten: „' + worst.n.name + '“ +' + worst.dv + (worst.dv === 1 ? ' Tag' : ' Tage') + ' gegenüber der Baseline.' + (fresh.length && R.length > 1 ? ' Seit dem letzten Bericht neu verschoben: ' + fresh.map(x => x.n.name + ' (+' + x.last + ' T.)').join(', ') + '. Ursache im Statusbericht festhalten.' : '') : 'Keine Linie steigt. Seit der Baseline' + (o.blDate ? ' vom ' + o.blDate : '') + ' hat sich kein Termin nach hinten verschoben.',
      sumColor: slip.length ? (worst.dv > 5 ? RED : '#CA5010') : GREEN, sumBg: t.surface2,
      gridY: months.map(m => ({ top: pc(Y(m)), label: MN[m.getMonth()] + ' ' + String(m.getFullYear()).slice(2) })),
      gridX: R.map(r => ({ left: pc(X(D(r))), label: fmt(D(r)), color: t.muted, fw: '400' })).concat([{ left: pc(X(TODAY)), label: 'heute', color: o.accentText, fw: '700' }]),
      diag: r1(X(X0)) + ',' + r1(Y(X0)) + ' ' + r1(X(X1)) + ',' + r1(Y(X1)),
      series: vis.map(x => ({ pts: x.pts.map(([a2, b2]) => r1(X(a2)) + ',' + r1(Y(b2))).join(' '), color: x.color, sw: x.n.type === 'gate' ? '3' : '2.5' })),
      dots: [].concat(...vis.map(x => x.pts.map(([a2, b2], k) => ({ left: pc(X(a2)), top: pc(Y(b2)), color: x.color, size: k === x.pts.length - 1 ? '14px' : '10px', radius: x.n.type === 'gate' ? '2px' : '50%', open: openNode(x.n.id),
        tip: x.n.name + ': Stand ' + (x.n.done && k === x.pts.length - 1 ? fmt(D(x.n.end)) + ' erreicht' : (k === x.pts.length - 1 && !x.n.done ? 'heute' : fmt(a2)) + ', geplant ' + fmt(b2)) })))),
      chips: items.map(x => ({ label: x.n.name, color: x.color, pressed: x.hidden ? 'false' : 'true', ring: x.hidden ? t.border : x.color, fg: x.hidden ? t.muted : t.text, go: () => setK('mtaHideBy', Object.assign({}, hide, { [x.n.id]: !x.hidden })) })),
      allLabel: vis.length ? 'Alle ausblenden' : 'Alle einblenden', allGo: () => { const h = {}; if (vis.length) items.forEach(x => { h[x.n.id] = true; }); setK('mtaHideBy', h); },
      rows: items.slice().sort((a2, b2) => (!!a2.n.done - !!b2.n.done) || (b2.dv - a2.dv) || (D(a2.n.end) - D(b2.n.end))).map(x => ({ name: x.n.name, color: x.color, radius: x.n.type === 'gate' ? '2px' : '50%', open: openNode(x.n.id), base: fmt(D(x.base)), now: x.n.done ? fmt(D(x.n.end)) + ' ✓' : fmt(D(x.n.end)),
        dev: x.dv === 0 ? '±0' : (x.dv > 0 ? '+' : '−') + Math.abs(x.dv) + ' T.', devColor: x.dv > 0 ? RED : (x.dv < 0 ? GREEN : t.muted),
        trend: x.n.done ? 'erreicht' : (x.last > 0 ? '↗ rutscht' + (R.length > 1 ? ' weiter (+' + x.last + ' T. seit ' + lastR + ')' : ' (+' + x.last + ' T.)') : (x.ups ? '→ stabil seit letztem Bericht' : (x.dv < 0 ? '↘ früher als geplant' : '→ hält'))),
        trendColor: x.n.done ? GREEN : (x.last > 0 ? RED : t.muted) })) }; }
  applyTeams() { const s = this.state, TB = Object.assign({}, (typeof ecOrgTeams === 'function' ? ecOrgTeams() : {}), s.teamsBy || {});
    const wk = (() => { const m = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      return [0, 1, 2, 3, 4, 5].map(i => { const a = new Date(m); a.setDate(m.getDate() + 7 * i); const b = new Date(a); b.setDate(a.getDate() + 6); return [iso(a), iso(b)]; }); })();
    const loadOf = n => wk.map(([A, B], i) => Math.round(ecWeekH(this, n, A, B, i === 0) / CAP_WEEK_H * 100 + projPctOf(n).sum));
    Object.keys(TB).forEach(k => { const d = TB[k]; if (!d) { delete TEAMS[k]; return; }
      const mem = (d.members || []).filter(m => m && m[0]);
      TEAMS[k] = { name: d.name || 'Team', code: d.code || (d.name || 'T').slice(0, 2).toUpperCase(), color: d.color || '#0F6CBD', lead: d.lead || (mem[0] || ['–'])[0], own: true,
        members: mem.map(([n, r]) => [n, r || 'Mitarbeiter', loadOf(n)]), skills: d.skills || [], levels: Object.fromEntries(mem.map(([n]) => [n, (d.skills || []).map((sk, i) => (((d.levels || {})[n] || [])[i]) || 0)])), inbox: [], certs: d.certs || [] }; });
    const real = typeof EC_REAL !== 'undefined' && EC_REAL;
    if (real && TEAMS.alle) Object.defineProperty(TEAMS, 'alle', { value: TEAMS.alle, enumerable: !Object.keys(TB).some(k => TB[k]), configurable: true, writable: true });
    if (real && TEAMS.alle) TEAMS.alle.members = TEAMS.alle.members.map(m => [m[0], m[1], loadOf(m[0])]);
    const first = Object.keys(TEAMS)[0] || 'alle';
    if (!TEAMS[s.team] && TEAMS[first]) Object.defineProperty(TEAMS, s.team, { value: TEAMS[first], enumerable: false, configurable: true, writable: true }); }
  antragSubmit(extra) { const F = this.state.aForm || {}, titel = (F.titel || '').trim();
    if (!titel) return this.setState({ aStep: 1, aMsg: 'Bitte einen Titel eingeben.' });
    const chef = (typeof window !== 'undefined' && window.EC_CHEF) || '', me = (typeof window !== 'undefined' && window.ecMe) ? window.ecMe.kuerzel : 'Du';
    const id = 'an' + Date.now().toString(36), a = Object.assign({ id, titel, anlass: F.anlass || '', ziel: F.ziel || '', nutzen: F.nutzen || '', von: 'Du', an: chef === me ? 'Du' : (chef || 'Du'), status: 'eingereicht', am: new Date().toISOString() }, extra || {});
    this.setState({ antraege: Object.assign({}, this.state.antraege, { [id]: a }), aForm: {}, aStep: 1, aMsg: '', screen: 'projekte', aSent: false });
    return id; }
  antragDecide(id, label, text) { const a = (this.state.antraege || {})[id]; if (!a) return;
    const set = (patch, msg) => this.setState({ antraege: Object.assign({}, this.state.antraege, { [id]: Object.assign({}, a, patch) }), inMsg: msg });
    if (/^Genehmigen/.test(label)) {
      const key = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), words = a.titel.split(/\s+/).filter(Boolean), code = (words.length > 1 ? words[0][0] + words[1][0] : a.titel.slice(0, 2)).toUpperCase();
      const u = { key, name: a.titel, code, color: '#0E7A6E', tpl: 'leer', model: 'Liste und Board', stufe: 2, mods: {}, start: TODAY_ISO_EC(), members: [a.von].concat(a.von === 'Du' ? [] : ['Du']), nodes: [], risks: [], costs: [], budget: 0, reqs: [], archived: false, desc: [a.anlass, a.ziel ? 'Ziel: ' + a.ziel : '', a.nutzen ? 'Nutzen: ' + a.nutzen : ''].filter(Boolean).join('\n') };
      PL_OF[key] = a.von; PMEMBERS[key] = [[a.von, 'Owner', '', '–']].concat(a.von === 'Du' ? [] : [['Du', 'Leser', '', '–']]);
      if (typeof PBRIEF !== 'undefined') PBRIEF[key] = { auf: a.anlass || '', ziel: a.ziel || '', nutzen: a.nutzen || '' };
      this.setState({ uprojs: (this.state.uprojs || []).concat([u]), rev: (this.state.rev || 0) + 1 });
      return set({ status: 'genehmigt', proj: key, entschieden: new Date().toISOString() }, 'Genehmigt. Projekt „' + a.titel + '“ ist angelegt, Projektleitung ' + (a.von === 'Du' ? 'du' : a.von) + '.');
    }
    if (/^Rückfrage/.test(label)) { const q = text !== undefined ? text : (typeof window !== 'undefined' && window.prompt ? window.prompt('Rückfrage an ' + a.von + ':', '') : ''); if (!q) return; return set({ status: 'rueckfrage', frage: q }, 'Rückfrage an ' + a.von + ' gesendet.'); }
    if (/^Ablehnen/.test(label)) { const g = text !== undefined ? text : (typeof window !== 'undefined' && window.prompt ? window.prompt('Begründung für ' + a.von + ' (optional):', '') : ''); if (g === null) return; return set({ status: 'abgelehnt', grund: g || '', entschieden: new Date().toISOString() }, 'Abgelehnt. ' + a.von + ' ist informiert.'); }
  }
  bkSet(pk, list, msg) { this.setState(Object.assign({ bucketsBy: Object.assign({}, this.state.bucketsBy, { [pk]: list }) }, msg !== undefined ? { boardMsg: msg, pnMsg: '' } : {})); }
  bkAdd(pk) { const bks = this.bucketsOf(pk).slice(), nb = { key: 'b' + Date.now().toString(36) + bks.length, name: 'Neuer Bucket', cat: 'aktiv', color: '#8764B8' }; const fi = bks.findIndex(x => x.cat === 'fertig'); bks.splice(fi < 0 ? bks.length : fi, 0, nb); this.bkSet(pk, bks, 'Bucket „Neuer Bucket“ angelegt. Namen direkt in der Spaltenüberschrift ändern.'); return nb.key; }
  bkRename(pk, key, name) { this.bkSet(pk, this.bucketsOf(pk).map(x => (x.key === key ? Object.assign({}, x, { name }) : x))); }
  bkMove(pk, key, d) { const o = this.bucketsOf(pk).slice(), i = o.findIndex(x => x.key === key), j = i + d; if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; this.bkSet(pk, o, ''); }
  bkDel(pk, key, projName) { const bks = this.bucketsOf(pk), b = bks.find(x => x.key === key); if (!b) return;
    if (b.cat === 'fertig' && bks.filter(x => x.cat === 'fertig').length === 1) return this.setState({ pnMsg: '', boardMsg: '„' + b.name + '“ ist die einzige Erledigt-Spalte und bleibt.' });
    const target = bks.find(x => x.key !== key && x.cat === 'offen') || bks.find(x => x.key !== key), moved = TASKS.filter(x => x.proj === projName && this.bucketOf(x) === key);
    const bk = Object.assign({}, this.state.bk); moved.forEach(x => { bk[x.id] = target.key; });
    this.setState({ bk, bucketsBy: Object.assign({}, this.state.bucketsBy, { [pk]: bks.filter(x => x.key !== key) }), pnMsg: '', boardMsg: '„' + b.name + '“ gelöscht.' + (moved.length ? ' ' + moved.length + ' Aufgaben liegen jetzt in „' + target.name + '“.' : '') }); }
  quickTask(o) { o = Object.assign({}, o); const qp = ecQuickParse(o.title); if (qp.due) o.due = qp.due; if (qp.owner) o.owner = qp.owner; if (qp.art && !o.art) o.art = qp.art; o.title = qp.title;
    const id = 'q' + Date.now().toString(36) + TASKS.length + Math.random().toString(36).slice(2, 5), owner = o.owner || 'Du';
    const x = { id, created: (typeof EC_TODAY !== 'undefined' ? EC_TODAY : ''), title: o.title, proj: o.proj || 'Ohne Projekt', due: o.due || TODAY_ISO, bucket: 'Backlog', prio: 'Mittel', owner, mine: owner === 'Du', ms: o.ms || null, desc: 'Direkt angelegt am ' + TODAY_DM + '', co: [] }; if (+o.h > 0) x.est = +o.h; if (o.art && o.art !== 'aufgabe') { x.art = o.art; if (o.art === 'bug') x.sev = o.sev || 'Normal'; } if (o.epic) x.epic = o.epic;
    TASKS.push(x); TASK[id] = x; const bk = Object.assign({}, this.state.bk), done = Object.assign({}, this.state.done); if (o.bucket) { bk[id] = o.bucket; done[id] = this.catOf(x, o.bucket) === 'fertig'; }
    this.setState({ bk, done, rev: (this.state.rev || 0) + 1, qa: null, qaText: '' }); return id; }
  catOf(x, key) { const b = this.bucketsOf(this.pkOf(x)).find(y => y.key === key); return b ? b.cat : (key === 'Erledigt' ? 'fertig' : 'aktiv'); }
  doneKey(x) { const b = this.bucketsOf(this.pkOf(x)).find(y => y.cat === 'fertig'); return b ? b.key : 'Erledigt'; }
  bucketName(x, key) { const b = this.bucketsOf(this.pkOf(x)).find(y => y.key === key); return b ? b.name : key; }
  bucketColor(x, key) { const b = this.bucketsOf(this.pkOf(x)).find(y => y.key === key); return b ? b.color : (BUCKET[key] || '#5C5C5C'); }
  ownerOf(x) { if (!x) return ''; return (this.state.ownerOv && this.state.ownerOv[x.id]) || x.owner; }
  // „+ Neu“: Anlegen-Dialog im passenden Projekt öffnen (auch aus der Befehlspalette, dann mit vorbelegtem Titel)
  neu(title) { const s = this.state; if (s.erst) return this.setState({ screen: 'arbeit', panel: null, navOpen: false }); const inP = s.screen === 'projekt' && PNAME_OF[s.proj], inU = s.screen === 'pn' && (s.uprojs || []).find(u => u.key === s.upSel);
    this.setState({ panel: { kind: 'new', id: 'new', from: s.screen }, nt: Object.assign({}, s.nt, { who: 'ich', title: title || '', parent: null, owner: 'Du', ctx: inP ? s.proj : null, proj: inP ? PNAME_OF[s.proj] : (inU ? inU.name : 'Ohne Projekt'), kind: 'aufgabe', co: [], due: TODAY_ISO }) });
    setTimeout(() => { const f = typeof document !== 'undefined' && document.getElementById('nt-title'); if (f) { f.focus(); const n = f.value.length; if (f.setSelectionRange) f.setSelectionRange(n, n); } }, 60); }
  reassign(id, p) {
    const o = Object.assign({}, this.state.ownerOv), oldO = this.ownerOf(TASK[id]); o[id] = p; this.logH('t:' + id, 'Verantwortlich', oldO, p);
    this.setState({ ownerOv: o, kbMsg: '', boardMsg: '', mvMsg: '„' + TASK[id].title + '“ ist jetzt bei ' + (p === 'Du' ? 'dir' : p) + '. Im Projekt gilt das ohne Freigabe; ' + (p === 'Du' ? 'du wirst' : p + ' wird') + ' benachrichtigt.' });
  }
  dragStart(id) { return e => { this._drag = id; try { e.dataTransfer.setData('text/plain', String(id)); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ältere Browser */ } }; }
  dragOver(key) { return e => { if (e && e.preventDefault) e.preventDefault(); if (this.state.dragOver !== key) this.setState({ dragOver: key }); }; }
  dropOn(key, fn) { return e => { if (e && e.preventDefault) e.preventDefault(); const id = this._drag; this._drag = null; this.setState({ dragOver: null }); if (id) fn(id); }; }
  dragEnd() { return () => { this._drag = null; if (this.state.dragOver) this.setState({ dragOver: null }); }; }
  taskStatus(task) { if (!task) return 'plan';
    if (this.isDone(task)) return 'erledigt';
    if (task.zs) return 'zurueck';   // zurückgestellt: zählt nicht als überfällig oder heute fällig
    const due = D(task.due);
    if (due < TODAY) return 'ueberfaellig';
    if (+due === +TODAY) return 'heute';
    return 'plan';
  }
  nodeStatus(n) {
    if (n.done) return 'erledigt';
    const kids = n.children || [], ts = (n.tasks || []).map(id => TASK[id]).filter(Boolean);
    if (kids.length + ts.length > 0 && kids.every(k => this.nodeStatus(k) === 'erledigt') && ts.every(x => this.isDone(x))) return 'erledigt';
    if (D(n.end) < TODAY) return 'ueberfaellig';
    return 'plan';
  }
  overdueBelow(n) {
    let c = 0;
    (n.children || []).forEach(k => { if (this.nodeStatus(k) === 'ueberfaellig') c++; c += this.overdueBelow(k); });
    (n.tasks || []).forEach(id => { if (this.taskStatus(TASK[id]) === 'ueberfaellig') c++; });
    return c;
  }
  chip(status, t, accent) {
    if (status === 'erledigt') return { label: '✓ Erledigt', bg: GREEN, fg: '#FFFFFF', bd: GREEN };
    if (status === 'zurueck') return { label: '⏸ Zurückgestellt', bg: t.surface2, fg: t.muted, bd: t.border };
    if (status === 'ueberfaellig') return { label: '! Überfällig', bg: RED, fg: '#FFFFFF', bd: RED };
    if (status === 'heute') return { label: 'Heute', bg: accent, fg: '#FFFFFF', bd: accent };
    return { label: 'Im Plan', bg: t.surface, fg: t.text, bd: t.strong };
  }
  dueLabel(x) { const ts = this.taskStatus(x); return (ts === 'ueberfaellig' ? '! ' : (ts === 'erledigt' ? '✓ ' : '')) + fmt(D(x.due)); }

  openTask(id, from) { const x = TASK[id]; if (x && x.story) return this.setState({ panel: { kind: 'story', id: x.story, from }, pSub: null, akMsg: '', pMsg: '' }); this.setState({ panel: { kind: 'task', id, from }, pSub: null, akMsg: '', pMsg: '', pAdd: null }); }
  openNode(id, from) { if (VNODE[id]) return this.setState({ panel: { kind: 'vnode', id, from } }); this.setState({ panel: { kind: 'node', id, from }, pSub: null, akMsg: '', pMsg: '', pAdd: null }); }
  jumpTo(nodeId) {
    if (NODE[nodeId] && NODE[nodeId].pd) { const mview = Object.assign({}, this.state.mview, { pdp: 'vmodel' }); return this.setState({ screen: 'projekt', proj: 'pd', ptab: 'planung', mview, panel: VNODE[nodeId] ? { kind: 'vnode', id: nodeId, from: 'vmodel' } : null }); }
    const expanded = Object.assign({}, this.state.expanded);
    let p = PARENT[nodeId]; while (p) { expanded[p] = true; p = PARENT[p]; }
    const mview = Object.assign({}, this.state.mview, { sm42p: 'gantt' });
    this.setState({ screen: 'projekt', proj: 'sm42', ptab: 'planung', ampel: 'alle', expanded, highlight: nodeId, mview, panel: { kind: 'node', id: nodeId, from: 'planung' }, akMsg: '' });
  }
  toggleDone(id) {
    const t = TASK[id];
    if (t.us && !this.isDone(t)) { const g = ecStoryOffen(this, t); if (g) return this.setState({ boardMsg: g, akMsg: g }); }
    if (t.story) return t.ms ? this.storyTo(t.story, this.isDone(t) ? 'Review' : 'Done') : this.setState({ boardMsg: STORIES[t.story].key + ' liegt im Product Backlog und wird über die Sprint-Planung eingeplant.' });
    if (t.kb) return this.kbTo(t.kb, this.isDone(t) ? 'arbeit' : 'erledigt');
    const done = Object.assign({}, this.state.done), was = this.isDone(t); done[id] = !was; t.doneAt = !was ? TODAY_ISO_EC() : null; if (typeof ecShStamp === 'function') ecShStamp(this, t, was ? 'offen' : 'fertig'); this.setState({ done }); this.logH('t:' + id, 'Status', was ? 'erledigt' : 'offen', was ? 'offen' : 'erledigt');
    if (!was) this.repeatNext(t);
    if (t.src === 'LPA') { const st = was ? 'OPEN' : 'DONE';
      this.lpaLogPush((was ? '↺ „' : '✓ „') + t.title + '“ im Cockpit ' + (was ? 'wieder geöffnet: an das LPA-Tool gemeldet (OPEN).' : 'erledigt: an das LPA-Tool gemeldet (DONE). Der Auditor prüft jetzt die Wirksamkeit.'), { lpaL: Object.assign({}, this.state.lpaL, { [t.ext]: Object.assign({}, (this.state.lpaL || {})[t.ext], { status: st }) }) }, 'POST /api/v1/massnahmen/' + t.ext + '/status  {"status":"' + (was ? 'offen' : 'erledigt') + '"}  → ' + st); }
  }
  // Wiederkehrende Aufgabe (täglich … jährlich): Beim Erledigen legt das Cockpit die nächste an (gleiche Fälligkeitsfolge, nie in der Vergangenheit). „nach Betriebsstunden“ bleibt Handarbeit.
  repeatNext(t) {
    const rep = t && t.repeat, step = { 'täglich': [1, 0], 'wöchentlich': [7, 0], 'monatlich': [0, 1], 'quartalsweise': [0, 3], 'jährlich': [0, 12] }[rep];
    if (!step || (t.repNext && TASK[t.repNext])) return;
    const add = iso => { const d = D(iso); if (step[0]) d.setDate(d.getDate() + step[0]); else d.setMonth(d.getMonth() + step[1]); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    let nd = add(t.due || TODAY_ISO), n = 0; while (nd <= TODAY_ISO && n++ < 400) nd = add(nd);
    const id = 'r' + Date.now().toString(36) + TASKS.length + Math.random().toString(36).slice(2, 5), x = Object.assign({}, t, { id, due: nd, bucket: (t.bucket === 'Erledigt' ? 'Backlog' : t.bucket), doneAt: null, repNext: null, created: (typeof EC_TODAY !== 'undefined' ? EC_TODAY : ''), desc: 'Wiederholung (' + rep + ') von „' + t.title + '“' });
    delete x.zs; delete x.zsWieder; t.repNext = id; TASKS.push(x); TASK[id] = x;
    const ck = (this.state.chk || {})[t.id] || (CHK_SEED[t.id] || []).map(([tt]) => ({ t: tt, d: false })), bk = Object.assign({}, this.state.bk), done = Object.assign({}, this.state.done); delete bk[id]; delete done[id];
    this.setState({ chk: ck.length ? Object.assign({}, this.state.chk, { [id]: ck.map(c => Object.assign({}, c, { d: false })) }) : this.state.chk, bk, done, rev: (this.state.rev || 0) + 1, boardMsg: '🔁 Nächste Aufgabe „' + t.title + '“ ist angelegt, fällig am ' + fmt(D(nd)) + (fmt(D(nd)).slice(-1) === '.' ? '' : '.') });
  }
  lpaLogPush(m, extra, api) { const L = this.state.lpaLog || [], n = L.length, hh = String(10 + Math.floor(n / 6)).padStart(2, '0'), mm = String((n * 7 + 2) % 60).padStart(2, '0');
    this.setState(Object.assign({ lpaLog: [{ t: '' + TODAY_DM + ' ' + hh + ':' + mm, m, api: api || '' }].concat(L).slice(0, 40), igMsg: m, lpaSeit: '' + TODAY_ISO + 'T' + hh + ':' + mm + ':00' }, extra || {})); }
  lpaSt(x) { return ((this.state.lpaL || {})[x.id] || {}).status || x.status; }
  lpaTask(x) { const id = 'lpa_' + x.id; if (TASK[id]) return id;
    const tk = { id, title: 'LPA #' + x.id + ': ' + x.mass, proj: x.proj, due: x.due, bucket: 'Backlog', prio: x.prio || 'Hoch', owner: x.who, mine: x.who === 'Du', ms: null, desc: 'Aus dem LPA-Tool (Maßnahme ' + x.id + ') · Ebene ' + x.layer + ' · ' + x.org + ' · ' + x.period + ' · Frage: „' + x.q + '“ → nicht in Ordnung · Befund: ' + x.befund + (x.img ? ' · ' + x.img + (x.img > 1 ? ' Bilder' : ' Bild') + ' im LPA-Tool' : '') + '. „Erledigt“ hier meldet DONE an das LPA-Tool; der Auditor prüft dort die Wirksamkeit (VERIFIED).', est: 1, co: [], ext: x.id, src: 'LPA' };
    TASKS.push(tk); TASK[id] = tk; return id; }
  lpaSync(push) { const s = this.state, items = s.lpaItems || LPA_SEED.filter(x => !x.later), T2 = Object.assign({}, s.lpaT || {}), CH = s.lpaChg || {}, fin = ['DONE', 'VERIFIED', 'REJECTED'];
    const neu = items.filter(x => !T2[x.id] && !fin.includes(this.lpaSt(x))), api = [];
    api.push(push ? 'LPA → POST <cockpit>/hooks/lpa  (schema lpa.measure.v1, ' + neu.length + ' Maßnahme)' : 'GET /api/v1/massnahmen?nur_neue=true&zugewiesen=true  → ' + neu.length + ' neu');
    neu.forEach(x => { T2[x.id] = this.lpaTask(x); api.push(push ? 'Antwort {"external_task_id":"' + T2[x.id] + '"}  → LPA setzt transferred_at' : 'POST /api/v1/massnahmen/' + x.id + '/uebertragen  {"external_task_id":"' + T2[x.id] + '"}  → 200'); });
    const ch = push ? [] : Object.keys(CH).filter(k => T2[k]);
    if (!push) api.push('GET /api/v1/massnahmen?status=alle&seit=' + (s.lpaSeit || '' + TODAY_ISO + 'T08:00:00') + '  → ' + ch.length + ' geändert');
    ch.forEach(k => { const tk = TASK[T2[k]]; if (tk && CH[k].due) tk.due = CH[k].due; });
    const msg = (push ? '⚡ Webhook vom LPA-Tool: ' : '⇄ Abgleich: ') + neu.length + ' neue Maßnahme' + (neu.length === 1 ? '' : 'n') + ' als Aufgabe übernommen' + (ch.length ? ', ' + ch.length + ' geänderte Frist' + (ch.length === 1 ? '' : 'en') + ' übernommen' : '') + '.';
    this.lpaLogPush(msg, { lpaT: T2, lpaChg: push ? CH : {}, lpaSynced: true, rev: (s.rev || 0) + 1 }, api.join('\n')); return neu.length; }
  openInbox(id) { const read = Object.assign({}, this.state.read); read[id] = true; this.setState({ screen: 'eingang', inSel: id, read, panel: null, inTab: 'msg', inFilter: 'alle', navOpen: false, inOpen: true }); }
  isUnread(m) { return !this.state.read[m.id] && (m.ec || ['i1', 'i8', 'i2', 'i3', 'i4'].includes(m.id)); }
  decide(id, text) { const result = Object.assign({}, this.state.result); result[id] = text; this.setState({ result }); }
