
    // Gruppieren nach und gespeicherte Ansichten
    const GBDEF = mvProj ? (mvPk === 'rl2' ? 'sprint' : (((typeof EC_REAL !== 'undefined' && EC_REAL)) && !ctxMs.length ? 'status' : 'ms')) : 'status', gb = (s.mvg || {})[mvCtx] || GBDEF;
    const GBOPT = [[GBDEF, GBDEF === 'status' ? 'Status' : (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein')], ['bucket', 'Bucket'], ['person', 'Person'], ['due', 'Fälligkeit'], ['prio', 'Priorität'], ['art', 'Typ'], ['lbl', 'Etikett']];
    if (gb !== GBDEF) { const xs = ctxTasks.slice().sort(byDue); let defs = [];
      if (gb === 'bucket') defs = (mvProj ? this.bucketsOf(mvPk) : DEF_BUCKETS).map(b => [b.name, b.color, x => this.bucketOf(x) === b.key]);
      if (gb === 'person') defs = uniq(xs.map(ownerOf)).sort((a, b) => (a === 'Du' ? -1 : (b === 'Du' ? 1 : a.localeCompare(b)))).map(p => [nm(p), AV[p] || accent, x => ownerOf(x) === p]);
      if (gb === 'due') defs = [['Überfällig', RED, x => this.taskStatus(x) === 'ueberfaellig'], ['Heute', accentText, x => !this.isDone(x) && x.due === TODAY_ISO], ['Diese Woche', t.text, x => !this.isDone(x) && x.due > TODAY_ISO && x.due <= ecPlus((7 - TODAY.getDay()) % 7)], ['Nächste Woche', t.text, x => !this.isDone(x) && x.due > ecPlus((7 - TODAY.getDay()) % 7) && x.due <= ecPlus((7 - TODAY.getDay()) % 7 + 7)], ['Später', t.muted, x => !this.isDone(x) && (!x.due || x.due > ecPlus((7 - TODAY.getDay()) % 7 + 7))], ['Erledigt', GREEN, x => this.isDone(x)]];
      if (gb === 'prio') defs = Object.keys(PRIO).map(pr => [pr, PRIO[pr], x => x.prio === pr]);
      if (gb === 'art') defs = Object.keys(VTYP).map(k => [VTYP[k][1] + ' ' + VTYP[k][0], VTYP[k][2], x => ecArt(x) === k]);
      if (gb === 'lbl') defs = this.labelsOf(mvf_fPk).map(([k, l, c]) => [this.lblName(mvf_fPk, k), c, x => mvf_lblsOf(x).includes(k)]).concat([['Ohne Etikett', t.muted, x => !mvf_lblsOf(x).length]]);
      mvGroups = defs.map(([title, color, test]) => { const rows = xs.filter(test).map(mvRow); return { title, color, count: rows.length, rows }; }).filter(g => g.count > 0); }
    const SV0 = { sm42: [{ name: 'Meine überfälligen', f: { who: 'Du', due: 'ueber' }, g: null }, { name: 'Nächste Woche nach Person', f: { due: 'naechste' }, g: 'person' }], arbeit: [{ name: 'Überfällig', f: { due: 'ueber' }, g: null }, { name: 'Nach Priorität', f: {}, g: 'prio' }] };
    const svList = (s.svBy || {})[mvCtx] || SV0[mvCtx] || [], setSv = list => this.setState({ svBy: Object.assign({}, s.svBy, { [mvCtx]: list }) });
    const curSig = JSON.stringify([mvf_mf.who, mvf_mf.prio, mvf_mf.due, mvf_mf.lbl, mvf_mf.art || null, gb === GBDEF ? null : gb]), sigOf = v => JSON.stringify([v.f.who || null, v.f.prio || null, v.f.due || null, v.f.lbl || null, v.f.art || null, v.g || null]);
    const autoName = () => [mvf_mf.who ? (mvf_mf.who === 'Du' ? 'Meine' : nm(mvf_mf.who)) : '', mvf_mf.due ? mvf_DUEF[mvf_mf.due][0] : '', mvf_mf.art ? ({ aufgabe: 'Aufgaben', story: 'Storys', bug: 'Bugs', epic: 'Epics' })[mvf_mf.art] : '', mvf_mf.prio || '', mvf_mf.lbl ? this.lblName(mvf_fPk, mvf_mf.lbl) : '', gb !== GBDEF ? 'nach ' + (GBOPT.find(o => o[0] === gb) || ['', ''])[1] : ''].filter(Boolean).join(' · ') || 'Alle Aufgaben';
    const mvG = { groupBy: GBOPT.map(([k, l]) => ({ label: l, pressed: gb === k ? 'true' : 'false', ring: gb === k ? accent : t.border, bg: gb === k ? t.soft : t.surface, go: () => this.setState({ mvg: Object.assign({}, s.mvg, { [mvCtx]: k }) }) })),
      saved: svList.map((v, i) => { const on = sigOf(v) === curSig; return { label: v.name, title: 'Filter und Gruppierung dieser Ansicht anwenden', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => this.setState({ mvf: Object.assign({}, s.mvf, { [mvCtx]: Object.assign({ who: null, prio: null, due: null, lbl: null, art: null, q: '' }, v.f) }), mvg: Object.assign({}, s.mvg, { [mvCtx]: v.g || GBDEF }), boardMsg: '' }),
        del: () => { setSv(svList.filter((z, k) => k !== i)); this.setState({ boardMsg: 'Ansicht „' + v.name + '“ gelöscht.' }); } }; }),
      canSave: (mvf_mf.who || mvf_mf.art || mvf_mf.prio || mvf_mf.due || mvf_mf.lbl || gb !== GBDEF) && !svList.some(v => sigOf(v) === curSig),
      saveView: () => { const name = autoName(); setSv(svList.concat([{ name, f: { who: mvf_mf.who, prio: mvf_mf.prio, due: mvf_mf.due, lbl: mvf_mf.lbl, art: mvf_mf.art }, g: gb === GBDEF ? null : gb }])); this.setState({ boardMsg: 'Ansicht „' + name + '“ gespeichert. Ein Klick darauf stellt Filter und Gruppierung wieder her.' }); } };
    const mv = { ...mvQa, ...mvF, ...mvG,
      tabs: mvTabsK.map(k => ({ label: MV_ALL[k][0], icon: MV_ALL[k][1], sel: mvView === k ? 'true' : 'false', bg: mvView === k ? t.surface : 'transparent', fg: mvView === k ? t.text : t.muted, sh: mvView === k ? '0 1px 2px rgba(0,0,0,0.12)' : 'none', go: mvSet(k) })),
      is: { eisen: mvView === 'eisen', liste: mvView === 'liste', board: mvView === 'board', kalender: mvView === 'kalender', personen: mvView === 'personen', psp: mvView === 'psp', ms: mvView === 'ms',
        gantt: mvView === 'gantt' && mvCtx !== 'sm42p', fullGantt: mvView === 'gantt' && mvCtx === 'sm42p', vmodel: mvView === 'vmodel', scrum: mvView === 'scrum', kanban: mvView === 'kanban', trace: mvView === 'trace', rel: mvView === 'rel' },
      hint: HINT[mvCtx] || '', hasMsg: !!mvMsg, msg: mvMsg || '',
      col2: mvProj ? (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein') : 'Projekt', groups: mvGroups, more: mvMore, listEmpty: mvGroups.length === 0 && !mvMore.has,
      cols: mvCols, lanes: mvLanes, laneBtns: laneBtnsMv, laneHint: laneMode === 'person' ? 'Auf eine andere Person ziehen weist die Aufgabe neu zu.' : '',
      boardGrid: 'repeat(' + mvCols.length + ', minmax(230px, 1fr))', boardMinW: (mvCols.length * 245) + 'px',
      cal: mvCal, calPeople, pe, psp,
      calHint: calArb ? 'Ziehen plant deinen Arbeitstag um („Geplant am“); die Fälligkeit im Projekt bleibt. Eigene To-dos verschiebst du direkt. Oben rechts im Tag: deine Stunden (Ziel höchstens ' + CAL_CAP + ' h).' : (calPl === 'Du' ? 'Ziehen ändert die Fälligkeit. Du leitest das Projekt; andere dürfen bis ' + calTol + ' Tage ohne deine Freigabe verschieben.' : 'Ziehen ändert die Fälligkeit: früher immer, bis ' + calTol + ' Tage später ohne Freigabe, mehr mit Freigabe von ' + calPl + '.'),
      calIsArb: calArb, calBalance, calMoveOn: s.calMove ? 'true' : 'false', calMoveLabel: s.calMove ? '✓ Tippen zum Verschieben (an)' : '⇄ Tippen zum Verschieben', calMoveToggle: () => this.setState({ calMove: !s.calMove, calPick: null, calMsg: !s.calMove ? 'Erst eine Aufgabe antippen, dann beim Zieltag „⇣ hierher“. Am PC geht auch Ziehen.' : '' }),
      calHasMsg: !!s.calMsg, calMsg: s.calMsg || '', calCanTol: !calArb && !!mvPk && calPl === 'Du',
      calTols: [0, 3, 5, 10].map(n => ({ label: n ? n + ' Tage' : 'immer Freigabe', pressed: calTol === n ? 'true' : 'false', ring: calTol === n ? accent : t.border, bg: calTol === n ? t.soft : t.surface, go: () => this.setState({ dueTol: Object.assign({}, this.state.dueTol, { [mvPk]: n }), calMsg: n ? 'Teammitglieder dürfen jetzt bis ' + n + ' Tage ohne deine Freigabe verschieben.' : 'Jede spätere Fälligkeit braucht jetzt deine Freigabe.' }) })),
      msLine, msMonths, msRows, msToday: mp(TODAY), msCol2: mvProj ? 'Phase' : 'Projekt', gantt, tr: trc, rel: relV
    };
    pt.kanban = mvProj && mvPk === 'ih' && s.ptab === 'aufgaben' && mvView === 'kanban';
