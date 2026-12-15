
    // Verfolgbarkeit
    const reqOfTask = id => REQS_SM.filter(r => r.tasks.includes(id));
    const tchip = x => { const c = this.chip(this.taskStatus(x), t, accent); return { label: x.title, bg: c.bg, fg: c.fg, bd: c.bd, open: () => this.openTask(x.id, mvFrom) }; };
    const msCell = id => { if (!id) return { label: '–', bg: 'transparent', bd: t.strong, open: () => {} }; const n = NODE[id], st = this.nodeStatus(n); return { label: n.name, bg: stBg(st), bd: stc(st) === t.strong ? t.text : stc(st), open: () => this.openNode(id, mvFrom) }; };
    const stOK = { label: '✓ vollständig', bg: GREEN, fg: '#FFFFFF', bd: GREEN }, stGap = { label: '! Nachweis fehlt', bg: RED, fg: '#FFFFFF', bd: RED }, stNone = { label: '! ohne Bezug', bg: '#A33F06', fg: '#FFFFFF', bd: '#A33F06' };
    let trc = { title: '', sub: '', head: [], rows: [], kpis: [], hasOrphans: false, orphanTitle: '', orphans: [] };
    if (mvProj && mvPk === 'pd') {
      const spec = VN.filter(v => v.side !== 'R');
      const rows = spec.map(v => { const pr = VNODE[v.pair], cov = pr.cov || 0;
        return { a: { code: v.side === 'B' ? 'Umsetzung' : 'Spezifikation', label: v.name, open: () => this.openNode(v.id, mvFrom) }, b: msCell(pr.id),
          c: (NODE[v.id].tasks || []).map(id => tchip(TASK[id])), d: (NODE[pr.id].tasks || []).map(id => TASK[id].title).join(' · ') || 'noch keine Testfälle', dColor: (NODE[pr.id].tasks || []).length ? t.text : RED,
          st: cov >= 100 ? stOK : (cov > 0 ? { label: cov + ' % abgedeckt', bg: '#A33F06', fg: '#FFFFFF', bd: '#A33F06' } : Object.assign({}, stGap, { label: '! 0 % abgedeckt' })) }; });
      const covs = VN.filter(v => v.side === 'R').map(v => v.cov || 0);
      trc = { title: 'Spezifikation ↔ Testebene', sub: 'Jede Ebene des linken Asts ist mit ihrer Testebene rechts gepaart. Abdeckung = Anteil der Anforderungen dieser Ebene mit bestandenem Testfall.',
        head: ['Spezifikationsebene', 'Testebene', 'Arbeitspakete', 'Testfälle', 'Abdeckung'], rows,
        kpis: [{ label: 'Ebenen', value: spec.length, color: t.text }, { label: 'Testabdeckung Ø', value: Math.round(covs.reduce((x, y) => x + y, 0) / covs.length) + ' %', color: '#A33F06' }, { label: 'ohne bestandenen Test', value: covs.filter(c => c === 0).length, color: RED }],
        hasOrphans: false, orphanTitle: '', orphans: [] };
    } else if (mvProj && mvPk === 'rl2') {
      const openS = sid => () => this.setState({ panel: { kind: 'story', id: sid, from: 'planung' } });
      const rows = Object.keys(STORIES).map(sid => { const st2 = STORIES[sid], a = s.acs[sid] || [], ok = a.filter(Boolean).length, x = TASK['rt' + sid];
        return { a: { code: st2.key + ' · Epic ' + st2.epic, label: st2.title, open: openS(sid) }, b: x.ms ? msCell(x.ms) : { label: 'Product Backlog', bg: 'transparent', bd: t.strong, open: () => {} },
          c: a.map((v, i) => ({ label: 'AK ' + (i + 1) + (v ? ' ✓' : ''), bg: v ? GREEN : t.surface, fg: v ? '#FFFFFF' : t.text, bd: v ? GREEN : t.strong, open: openS(sid) })),
          d: st2.sprint === 4 ? 'Sprint-4-Review heute' : 'noch nicht im Sprint', dColor: t.text,
          st: !a.length ? Object.assign({}, stGap, { label: '! keine Kriterien' }) : (ok === a.length ? (s.sst[sid] === 'Done' ? Object.assign({}, stOK, { label: '✓ Done' }) : Object.assign({}, stOK, { label: '✓ Kriterien erfüllt' })) : { label: ok + ' von ' + a.length + ' erfüllt', bg: t.surface2, fg: t.text, bd: t.strong }) }; });
      const noAc = Object.keys(STORIES).filter(sid => !(s.acs[sid] || []).length).length;
      trc = { title: 'User Story → Sprint → Akzeptanzkriterien → Abnahme', sub: 'Jede Story mit ihren Akzeptanzkriterien. Ohne Kriterien ist die Definition of Ready nicht erfüllt.',
        head: ['User Story', 'Sprint', 'Akzeptanzkriterien', 'Nachweis', 'Stand'], rows,
        kpis: [{ label: 'Stories', value: rows.length, color: t.text }, { label: 'Done', value: Object.values(s.sst).filter(v => v === 'Done').length, color: GREEN }, { label: 'ohne Kriterien', value: noAc, color: RED }],
        hasOrphans: false, orphanTitle: '', orphans: [] };
    } else if (mvProj) {
      const rows = REQS_SM.map(r => ({ a: { code: r.id, label: r.text, open: () => this.setState({ panel: null }) }, b: msCell(r.ms), c: r.tasks.map(id => tchip(TASK[id])), d: r.test || 'kein Prüfschritt definiert', dColor: r.test ? t.text : RED, st: r.test && r.tasks.length ? stOK : stGap }));
      const orph = ctxTasks.filter(x => reqOfTask(x.id).length === 0);
      trc = { title: 'Anforderung → Meilenstein → Aufgabe → Nachweis', sub: 'Jede Anforderung aus dem Lastenheft ist mit Arbeitspaket, Aufgaben und dem Prüfschritt der FAT verknüpft. Lücken sind rot.',
        head: ['Anforderung', 'Meilenstein', 'Aufgaben', 'Nachweis (FAT, Validierung)', 'Abdeckung'], rows,
        kpis: [{ label: 'Anforderungen', value: REQS_SM.length, color: t.text }, { label: 'mit Nachweis', value: REQS_SM.filter(r => r.test).length + ' von ' + REQS_SM.length, color: GREEN }, { label: 'Lücken', value: REQS_SM.filter(r => !r.test).length, color: RED }],
        hasOrphans: orph.length > 0, orphanTitle: 'Aufgaben ohne Bezug zu einer Anforderung (' + orph.length + ')', orphans: orph.map(x => ({ label: x.title, open: () => this.openTask(x.id, mvFrom) })) };
    } else {
      const rows = ctxTasks.map(x => { const rq = reqOfTask(x.id);
        return { a: { code: x.proj, label: x.title, open: () => this.openTask(x.id, mvFrom) }, b: msCell(x.ms),
          c: rq.map(r => ({ label: r.id + ' ' + r.text, bg: t.surface2, fg: t.text, bd: t.strong, open: () => { const o = Object.assign({}, s.mview); o.sm42p = 'trace'; this.setState({ mview: o, screen: 'projekt', proj: 'sm42', ptab: 'planung', panel: null }); } })),
          d: rq.length ? rq.map(r => r.test).filter(Boolean).join(', ') || 'kein Prüfschritt' : (x.ms ? 'über Meilenstein ' + NODE[x.ms].name : '–'), dColor: t.text,
          st: rq.length ? (rq.every(r => r.test) ? stOK : stGap) : (x.ms ? { label: 'Meilenstein', bg: t.surface2, fg: t.text, bd: t.strong } : stNone) }; });
      trc = { title: 'Meine Aufgabe → Meilenstein → Anforderung → Nachweis', sub: 'Wozu jede Aufgabe gehört.', head: ['Meine Aufgabe', 'Meilenstein', 'Anforderung', 'Nachweis', 'Bezug'], rows,
        kpis: [{ label: 'Meine Aufgaben', value: ctxTasks.length, color: t.text }], hasOrphans: false, orphanTitle: '', orphans: [] };
    }
    const mvMsg = s.boardMsg || (mvProj && mvPk === 'ih' ? s.kbMsg : '') || s.mvMsg;
    const HINT = { arbeit: filterHint, sm42: 'Arbeiten an den Aufgaben. Gantt, PSP, Meilensteine und Verfolgbarkeit stehen unter Planung.', pd: 'Arbeitspakete aller Ebenen. V-Modell, Gantt, PSP, Meilensteine und Verfolgbarkeit stehen unter Planung.',
      rl2: 'Alle Stories des Release. Sprint-Planung, Review und Kennzahlen stehen unter Planung › Scrum-Zyklus.', ih: 'Aufträge und Störungen. Wartungsplan und Einsatzplanung stehen unter Planung.',
      sm42p: 'Termine, Struktur und Nachweise. Die Arbeit an den Aufgaben steht unter Aufgaben.', pdp: 'Termine, Struktur und Nachweise. Die Arbeit an den Aufgaben steht unter Aufgaben.', rl2p: 'Scrum-Ablauf, Zeitplan der Sprints und Akzeptanzkriterien.', ihp: 'Wartungsplan, Prüftermine und Einsatz der Personen.' };
    const qaWhoList = mvProj ? uniq(['Du'].concat((PMEMBERS[mvPk] || []).map(m => m[0]).filter(m => m !== 'Kunde'))) : ['Du'];
    const qaW = qaWhoList.includes(s.qaWho) ? s.qaWho : 'Du';
    const mvQa = { qaText: s.qaText || '', setQa: e => this.setState({ qaText: e && e.target ? e.target.value : '' }), qaCancel: () => this.setState({ qa: null, qaText: '' }),
      qaDue: s.qaDue || TODAY_ISO, setQaDue: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) this.setState({ qaDue: v }); },
      qaWho: qaWhoList.slice(0, 8).map(n2 => ({ name: nm(n2), ini: ecIni(n2), av: ecAv(n2, accent), pressed: qaW === n2 ? 'true' : 'false', ring: qaW === n2 ? t.text : 'transparent', go: () => this.setState({ qaWho: n2 }) })),
      listAdd: () => { const tt = (this.state.qaText || '').trim(); if (!tt) return this.setState({ boardMsg: 'Erst einen Titel eingeben.' }); if (typeof ecLstReq === 'function' && mvProj) { const w0 = ecLstReq(this, mvPk, s.qaDue); if (w0) return this.setState({ boardMsg: w0 }); } this.quickTask({ title: tt, proj: qaProj(null), owner: qaW, due: s.qaDue || TODAY_ISO }); this.setState({ boardMsg: '„' + tt + '“ angelegt' + (qaW !== 'Du' ? ' für ' + qaW : '') + ', fällig ' + fmt(D(s.qaDue || TODAY_ISO)) }); },
      canAddCol: bkEdit, addCol: () => this.bkAdd(mvPk) };
    const mvf_fOpen = (s.mvfOpen || {})[mvCtx] || null, mvf_setFOpen = k => this.setState({ mvfOpen: Object.assign({}, s.mvfOpen, { [mvCtx]: mvf_fOpen === k ? null : k }) });
    const mvf_fPk = mvProj ? mvPk : 'arbeit', mvf_fPeople = uniq(ctxAll.map(ownerOf).concat(ctxAll.reduce((a, x) => a.concat(this.coOf(x)), []))).sort((a, b) => (a === 'Du' ? -1 : (b === 'Du' ? 1 : a.localeCompare(b))));
    const mvf_fGroup = (k, label, curLabel, opts) => { const on = !!mvf_mf[k], op = mvf_fOpen === k; return { label: on ? label + ': ' + curLabel : label, bd: on ? accent : t.border, bg: on ? t.soft : t.surface, fw: on ? '700' : '500', open: op, openA: op ? 'true' : 'false', toggle: () => mvf_setFOpen(k),
      opts: [{ label: 'Alle', dot: 'transparent', dotDisp: 'none', pressed: !on ? 'true' : 'false', ring: !on ? accent : t.border, bg: t.surface, go: () => { mvf_setMf({ [k]: null }); mvf_setFOpen(k); } }].concat(opts.map(([v, l, dot]) => ({ label: l, dot: dot || 'transparent', dotDisp: dot ? 'inline-block' : 'none', pressed: mvf_mf[k] === v ? 'true' : 'false', ring: mvf_mf[k] === v ? accent : t.border, bg: t.surface, go: () => { mvf_setMf({ [k]: v }); this.setState({ mvfOpen: Object.assign({}, this.state.mvfOpen, { [mvCtx]: null }) }); } }))) }; };
    const mvF = { fq: mvf_mf.q, setFq: e => mvf_setMf({ q: e && e.target ? e.target.value : '' }),
      fgroups: [mvf_fGroup('who', 'Person', mvf_mf.who ? nm(mvf_mf.who) : '', mvf_fPeople.map(p => [p, p === 'Du' ? 'Mir zugewiesen' : nm(p), AV[p] || null])),
        mvf_fGroup('art', 'Typ', mvf_mf.art ? VTYP[mvf_mf.art][0] : '', Object.keys(VTYP).map(k => [k, VTYP[k][1] + ' ' + VTYP[k][0], VTYP[k][2]])),
        mvf_fGroup('prio', 'Priorität', mvf_mf.prio || '', Object.keys(PRIO).map(pr => [pr, pr, PRIO[pr]])),
        mvf_fGroup('due', 'Fällig', mvf_mf.due ? mvf_DUEF[mvf_mf.due][0] : '', Object.keys(mvf_DUEF).map(k => [k, mvf_DUEF[k][0], k === 'ueber' ? RED : null])),
        ...(mvProj && (PTREE_OF[mvPk] || []).length ? [mvf_fGroup('el', 'Element', mvf_mf.el && NODE[mvf_mf.el] ? NODE[mvf_mf.el].name : '', (() => { const o = []; (function w(l, d) { (l || []).forEach(n => { if (!(n.type === 'gate' && n.msPoint)) o.push([n.id, '\u00a0'.repeat(d * 2) + n.name]); w(n.children, d + 1); }); })(PTREE_OF[mvPk], 0); return o.slice(0, 40); })())] : []),
        mvf_fGroup('zs', 'Zurückgestellte', mvf_mf.zs === 'aus' ? 'ausgeblendet' : 'nur diese', [['aus', 'Ausblenden'], ['nur', 'Nur zurückgestellte zeigen']]),
        mvf_fGroup('lbl', 'Etikett', mvf_mf.lbl ? this.lblName(mvf_fPk, mvf_mf.lbl) : '', this.labelsOf(mvf_fPk).map(([k, l, c]) => [k, this.lblName(mvf_fPk, k), c]))],
      fHas: !!(mvf_mf.zs || mvf_mf.who || mvf_mf.art || mvf_mf.prio || mvf_mf.due || mvf_mf.lbl || mvf_mf.q || mvf_mf.el), fClear: () => this.setState({ mvf: Object.assign({}, s.mvf, { [mvCtx]: Object.assign({}, mvf_MF0) }), mvfOpen: Object.assign({}, s.mvfOpen, { [mvCtx]: null }) }),
      fCount: ctxTasks.length + ' von ' + ctxAll.length + ' Aufgaben' };