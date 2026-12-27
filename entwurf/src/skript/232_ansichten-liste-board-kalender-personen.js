
    // Ansichten (Liste, Board, Kalender, Personen, PSP, Meilensteine, Gantt, Verfolgbarkeit) für Meine Arbeit und alle Projekte
    const PKS = ['sm42', 'rl2', 'pd', 'ih'];
    const mvPk = ecIsProj(s.proj) ? s.proj : 'sm42';
    const mvProj = s.screen === 'projekt';
    const mvPlan = mvProj && s.ptab === 'planung';
    const mvCtx = mvProj ? mvPk + (mvPlan ? 'p' : '') : 'arbeit';
    const mvFrom = mvPlan ? 'planung' : (mvProj ? 'aufgaben' : 'arbeit');
    const PINFO = { sm42: [TREE, 'SM42 Schraubstation', '#0F6CBD', START, END], pd: [PD_TREE, 'Prüfstand Drehmoment', '#5B2D90', D('2026-06-01'), D('2027-04-01')],
      rl2: [RL_TREE, 'Retrofit Linie 2', '#0E7A6E', D('2026-09-14'), D('2027-01-18')], ih: [IH_TREE, 'Instandhaltung Halle 2', '#A33F06', D('2026-11-02'), D('2027-02-01')] };
    (this.state.uprojs || []).forEach(u => { const tr = PTREE_OF[u.key] || [], d0 = tr.length ? tr.reduce((a, n) => (n.start < a ? n.start : a), tr[0].start) : (u.start || TODAY_ISO), d1 = tr.length ? tr.reduce((a, n) => (n.end > a ? n.end : a), tr[0].end) : (u.end || this.isoAdd(d0, 90)); PINFO[u.key] = [tr, u.name, u.color, D(d0), D(d1 > d0 ? d1 : this.isoAdd(d0, 30))]; });
    const [PTREE, PNAME, PCOLOR, PR0, PR1] = PINFO[mvPk];
    const PRS = dd(PR0, PR1);
    const treeIds = []; PTREE.forEach(ph => { treeIds.push(ph.id); (ph.children || []).forEach(c => treeIds.push(c.id)); });
    const MV_ALL = { eisen: ['Eisenhower', '⊞'], vmodel: ['V-Modell', '◇'], scrum: ['Scrum-Zyklus', '↻'], kanban: ['Kanban', '▥'], liste: ['Liste', '☰'], board: ['Board', '▦'], kalender: ['Kalender', '▤'], personen: ['Personen', '◉'],
      gantt: ['Gantt', '▬'], psp: ['PSP', '⌗'], ms: ['Meilensteine', '◆'], rel: ['Releases', '🏷'], trace: ['Verfolgbarkeit', '⇄'] };
    const MV_BY = { arbeit: ['liste', 'board', 'kalender', 'gantt', 'ms'],
      sm42: ['liste', 'board', 'kalender', 'personen', 'rel'], sm42p: ['gantt', 'psp', 'ms', 'trace'],
      pd: ['liste', 'board', 'kalender', 'personen'], pdp: ['vmodel', 'gantt', 'psp', 'ms', 'trace'],
      rl2: ['board', 'liste', 'kalender', 'personen'], rl2p: ['scrum', 'gantt', 'ms', 'trace'],
      ih: ['kanban', 'liste', 'kalender', 'personen'], ihp: ['gantt', 'ms', 'personen'] }; (this.state.uprojs || []).forEach(u => { if (!MV_BY[u.key]) { MV_BY[u.key] = (/Kanban|Scrum/.test(u.model || '') ? ['board', 'liste', 'kalender', 'personen'] : (/Liste/.test(u.model || '') && typeof ecLstViews === 'function' ? ecLstViews(u) : ['liste', 'board', 'kalender', 'personen'])); if (MV_BY[u.key].includes('board')) MV_BY[u.key] = MV_BY[u.key].concat(['rel']); MV_BY[u.key + 'p'] = (/V-Modell/.test(u.model || '') ? ['vmodel'] : []).concat(['gantt', 'psp', 'ms', 'trace']); } });
    (this.state.uprojs || []).forEach(u => { const kb = []; (function w(l) { (l || []).forEach(n => { if (n.arbeit === 'kanban') kb.push(n); w(n.children); }); })(u.tree); if (kb.length && MV_BY[u.key] && !MV_BY[u.key].includes('board')) MV_BY[u.key] = MV_BY[u.key].concat(['board']); });
    const mvTabsK = MV_BY[mvCtx];
    const mvView = mvTabsK.includes(s.mview[mvCtx]) ? s.mview[mvCtx] : mvTabsK[0];
    const mvSet = v => () => { const o = Object.assign({}, s.mview); o[mvCtx] = v; this.setState({ mview: o }); };
    const stc = st => st === 'erledigt' ? GREEN : (st === 'ueberfaellig' ? RED : t.strong);
    const stBg = st => st === 'erledigt' ? GREEN : (st === 'ueberfaellig' ? RED : t.surface);
    const isoD = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const ownerOf = x => this.ownerOf(x);
    const ctxAll = (mvProj ? TASKS.filter(x => x.proj === PNAME) : TASKS.filter(x => x.mine)).filter(x => !x.kb || s.kb[x.kb] !== 'neu').filter(x => !this.isDone(x) || String(x.doneAt || x.due || '') >= this.isoAdd(TODAY_ISO_EC(), -61));
    const mvf_MF0 = { who: null, prio: null, due: null, lbl: null, art: null, zs: null, q: '', el: null }, mvf_mf = Object.assign({}, mvf_MF0, (s.mvf || {})[mvCtx] || {}), mvf_setMf = patch => this.setState({ mvf: Object.assign({}, s.mvf, { [mvCtx]: Object.assign({}, mvf_mf, patch) }) });
    const mvf_DUEF = { ueber: ['Überfällig', x => this.taskStatus(x) === 'ueberfaellig'], heute: ['Heute', x => x.due === TODAY_ISO], woche: ['Diese Woche', x => x.due >= ecPlus((7 - TODAY.getDay()) % 7 - 6) && x.due <= ecPlus((7 - TODAY.getDay()) % 7)], naechste: ['Nächste Woche', x => x.due > ecPlus((7 - TODAY.getDay()) % 7) && x.due <= ecPlus((7 - TODAY.getDay()) % 7 + 7)], spaeter: ['Später', x => (!x.due || x.due > ecPlus((7 - TODAY.getDay()) % 7 + 7))] };
    const mvf_lblsOf = x => (s.lbl || {})[x.id] || LBL_SEED[x.id] || [];
    const mvf_fPass = x => (mvf_mf.zs === 'aus' ? !x.zs : (mvf_mf.zs === 'nur' ? !!x.zs : true)) && (!mvf_mf.el || (typeof ecInNode === 'function' && ecInNode(x, mvf_mf.el))) && (!mvf_mf.who || this.ownerOf(x) === mvf_mf.who || this.coOf(x).includes(mvf_mf.who)) && (!mvf_mf.prio || x.prio === mvf_mf.prio) && (!mvf_mf.art || ecArt(x) === mvf_mf.art) && (!mvf_mf.due || mvf_DUEF[mvf_mf.due][1](x)) && (!mvf_mf.lbl || mvf_lblsOf(x).includes(mvf_mf.lbl)) && (!mvf_mf.q || x.title.toLowerCase().indexOf(mvf_mf.q.toLowerCase()) >= 0 || (x.kid || '').toLowerCase().indexOf(mvf_mf.q.toLowerCase()) >= 0);
    const ctxTasks = ctxAll.filter(mvf_fPass);
    const wkEnd0 = ecPlus((7 - TODAY.getDay()) % 7 + 7), wkMon0 = ecPlus(-((TODAY.getDay() + 6) % 7));
    const ctxWeek = (!mvProj && !s.arbMore && s.filter !== 'erledigt') ? ctxTasks.filter(x => (this.isDone(x) ? String(x.doneAt || '') >= wkMon0 : (!x.due || x.due <= wkEnd0))) : ctxTasks;
    const msNodes = Object.values(NODE).filter(n => n.type !== 'phase');
    const ctxMs = mvProj ? msNodes.filter(n => treeIds.includes(n.id)) : msNodes.filter(n => ctxTasks.some(x => x.ms === n.id));
    const phaseOf = n => (PARENT[n.id] ? NODE[PARENT[n.id]].name : 'Projekt');
    const PLAN_DAY = PLAN_H / 5;
    const estOf = ecEstH;
    const noMs = mvPk === 'rl2' ? 'Product Backlog' : 'ohne Meilenstein';
    const nm = n => (n === 'Du' ? 'Du' : n);
    // Massenbearbeitung: im Auswahlmodus markiert der Kreis vorne (und ein Klick auf den Titel) die Aufgabe, statt sie zu erledigen
    const mvSel = s.msel && s.msel.ctx === mvCtx && mvView === 'liste' ? s.msel : null;
    const mvSelToggle = id => () => { const m = this.state.msel || {}, ids = Object.assign({}, m.ids); if (ids[id]) delete ids[id]; else ids[id] = true; this.setState({ msel: Object.assign({}, m, { ids }) }); };
    const mvRow = x => {
      const ts = this.taskStatus(x), dn = ts === 'erledigt', b = this.bucketOf(x), inF = b === 'Fokus', o = ownerOf(x);
      const c2 = ecTaskBezug(this, x) || (mvProj ? (x.ms ? ((this.codeOf(x.ms) ? this.codeOf(x.ms) + ' ' : '') + NODE[x.ms].name) : noMs) : x.proj), xc = this.codeOf('t:' + x.id);
      const r = { ctx: 't:' + x.id, dim: x.zs ? '0.6' : '1', title: ecArtTitel(x) + (x.zs && typeof ecZsText === 'function' ? '  ' + ecZsText(x.zs) : ''), code: xc, hasCode: !!xc, col2: c2, col2Color: mvProj ? (x.ms ? stc(this.nodeStatus(NODE[x.ms])) : t.strong) : (PROJCOL[x.proj] || t.strong),
        owner: nm(o), ini: ecIni(o), av: ecAv(o, accent),
        ...(() => { const cv = this.cfVals(x), txt = this.cfOf(this.pkOf(x)).filter(f => f.liste && cv[f.id] !== undefined && cv[f.id] !== '').map(f => f.name + ': ' + this.cfFmt(f, cv[f.id])).join(' · '); return { hasCf: !!txt, cfTxt: txt }; })(),
        open: () => this.openTask(x.id, mvFrom), toggle: () => this.toggleDone(x.id), checkLabel: (dn ? 'Wieder öffnen: ' : 'Erledigt: ') + x.title,
        checkColor: dn ? GREEN : t.strong, checkFill: dn ? GREEN : 'none', checkMark: dn ? '#FFFFFF' : 'none', strike: dn ? 'line-through' : 'none',
        bucket: x.story ? (s.sst[x.story] || 'Backlog') : (x.kb ? (this.kbColsOf().find(c => c[0] === s.kb[x.kb]) || ['', b])[1] : this.bucketName(x, b)), bucketBg: this.bucketColor(x, b), prio: x.prio, prioBg: PRIO[x.prio], chip: this.chip(ts, t, accent), dueLabel: this.dueLabel(x),
        inFocus: inF ? 'true' : 'false', star: inF ? '★' : '☆', starColor: inF ? accent : t.muted, focusLabel: (inF ? 'Aus dem Fokus nehmen: ' : 'In den Fokus legen: ') + x.title, focus: () => this.toggleFocus(x.id), id: x.id };
      if (mvSel) { const on = !!(mvSel.ids || {})[x.id]; Object.assign(r, { toggle: mvSelToggle(x.id), open: mvSelToggle(x.id), checkLabel: (on ? 'Abwählen: ' : 'Auswählen: ') + x.title,
        checkColor: on ? accent : t.strong, checkFill: on ? accent : 'none', checkMark: on ? '#FFFFFF' : 'none' }); }
      return r;
    };
    const byDue = (a, b) => D(a.due) - D(b.due);
