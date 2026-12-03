
    // Projektübersicht: Kacheln je Projekt und Person
    const OV_ALL = ['brief', 'ms', 'next', 'overdue', 'team', 'mine', 'budget', 'log', 'themen', 'ki'];
    const OV_T = { brief: 'Projektsteckbrief', ms: 'Meilensteine nach Termin', next: 'Nächste Meilensteine', overdue: 'Überfällig im Projekt', team: 'Team und Projektanteile', mine: 'Meine Aufgaben hier', budget: 'Budget', log: 'Letzte Aktivität', themen: 'Themen', ki: 'KI-Zusammenfassung' };
    const ovS = Object.assign({ order: OV_ALL, hidden: { mine: true, budget: true, log: true, themen: true, ki: true }, size: { brief: 2 } }, s.ovBy[OVK] || {});
    const OSZ = [['1 1 300px', 'schmal'], ['2 1 460px', 'mittel'], ['1 1 100%', 'ganze Breite']];
    const setOv = patch => { const cur = Object.assign({ order: OV_ALL, hidden: { mine: true, budget: true, log: true, themen: true, ki: true }, size: { brief: 2 } }, (this.state.ovBy || {})[OVK] || {}); const p2 = typeof patch === 'function' ? patch(cur) : patch; this.setState({ ovBy: Object.assign({}, this.state.ovBy, { [OVK]: Object.assign({}, cur, p2) }) }); };
    const ovw = {};
    OV_ALL.forEach(k => { const sz = ovS.size[k] !== undefined ? ovS.size[k] : 0, hot = s.dragOver === 'ov|' + k;
      ovw[k] = { order: ovS.order.indexOf(k), disp: ovS.hidden[k] ? 'none' : 'block', flex: OSZ[sz][0], sizeLabel: OSZ[sz][1], border: hot ? '3px solid ' + accent : '1px solid ' + t.border, draggable: 'true',
        start: e => { if (e && e.target !== e.currentTarget) return; this.dragStart('ov:' + k)(e); }, over: this.dragOver('ov|' + k),
        drop: true ? this.dropOn('ov|' + k, id => { if (typeof id !== 'string' || id.indexOf('ov:') !== 0) return; const from = id.slice(3); if (from === k) return; setOv(cur => { const o = cur.order.filter(x => x !== from); o.splice(o.indexOf(k), 0, from); return { order: o }; }); }) : () => {},
        smaller: () => setOv(cur => ({ size: Object.assign({}, cur.size, { [k]: Math.max(0, (cur.size[k] || 0) - 1) }) })), wider: () => setOv(cur => ({ size: Object.assign({}, cur.size, { [k]: Math.min(OSZ.length - 1, (cur.size[k] || 0) + 1) }) })),
        hide: () => setOv(cur => ({ hidden: Object.assign({}, cur.hidden, { [k]: true }) })) }; });
    const ovPal = OV_ALL.filter(k => ovS.hidden[k]).map(k => ({ label: '+ ' + OV_T[k], go: () => setOv(cur => { const h = Object.assign({}, cur.hidden); delete h[k]; return { hidden: h }; }) }));
    const myHere = TASKS.filter(x => x.proj === PNAME_OF[OVK] && this.ownerOf(x) === 'Du' && !this.isDone(x)).map(x => ({ title: x.title, chip: this.chip(this.taskStatus(x), t, accent), dueLabel: this.dueLabel(x), open: () => this.openTask(x.id, 'uebersicht') }));
    const nOver = ovMs.filter(n => this.nodeStatus(n) === 'ueberfaellig');
    const kiText = PNAME_OF[OVK] + ': ' + cnt('erledigt') + ' von ' + ovMs.length + ' Meilensteinen sind erledigt' + (nOver.length ? ', überfällig ist ' + nOver.map(n => '„' + n.name + '“').join(', ') : ', nichts ist überfällig') + '. '
      + (nextMs[0] ? 'Als Nächstes steht „' + nextMs[0].name + '“ am ' + nextMs[0].date + ' an. ' : '') + finSum.label.replace(/^[!✓] /, '') + '.' + (log[0] ? ' Zuletzt: ' + log[0].text : '');
    const ovx = { edit: !!s.ovEdit, editLabel: s.ovEdit ? 'Fertig' : 'Übersicht anpassen', toggle: () => this.setState({ ovEdit: !s.ovEdit }), palette: ovPal, noPalette: ovPal.length === 0,
      reset: () => { const o = Object.assign({}, s.ovBy); delete o[OVK]; this.setState({ ovBy: o }); },
      mine: myHere, noMine: myHere.length === 0, themes: (this.themesOf(OVK) || []).map(k => { const th = THEMES.find(z => z[0] === k); return { label: th ? th[1] : k, color: th ? th[2] : t.strong }; }), logTop: log.slice(0, 4),
      kiDone: !!s.kiSum[OVK], kiNot: !s.kiSum[OVK], kiText, kiRun: () => this.setState({ kiSum: Object.assign({}, s.kiSum, { [OVK]: true }) }), goFin: () => this.setState({ ptab: 'finanzen' }) };
    const hMax = OVK !== 'sm42' ? PFIN[OVK].hmax : 320;
    const hours = (OVK !== 'sm42' ? PFIN[OVK].hours : [['Du', 260, 50], ['T. Brandt', 230, 30], ['S. Keller', 110, 30], ['L. Wagner', 170, 20]]).map(([name, ok, pre]) => ({ name, ok: pct(ok / hMax * 100), pre: pct(pre / hMax * 100), total: (ok + pre) + ' h' }));
    const INVS = { bezahlt: { label: '✓ Bezahlt', bg: GREEN, fg: '#FFFFFF', bd: GREEN }, plan: { label: 'Im Plan', bg: t.surface, fg: t.text, bd: t.strong }, bestellt: { label: 'Bestellt', bg: '#8A3707', fg: '#FFFFFF', bd: '#8A3707' }, pruefung: { label: 'In Prüfung', bg: accent, fg: '#FFFFFF', bd: accent }, entwurf: { label: 'Entwurf', bg: t.surface, fg: t.text, bd: t.strong } };
    const invoices0 = OVK !== 'sm42' ? PFIN[OVK].inv.map(([name, sub, k]) => ({ name, sub, st: INVS[k] })) : [['Vorrechnung 30 %', '144.000 € · gestellt 30.09.', { label: '✓ Bezahlt', bg: GREEN, fg: '#FFFFFF', bd: GREEN }], ['Zwischenbericht Q4', 'Berichtspflicht Kunde · fällig 31.12.', { label: 'Im Plan', bg: t.surface, fg: t.text, bd: t.strong }], ['Endrechnung', 'nach FAT · Entwurf vorhanden', { label: 'Entwurf', bg: t.surface, fg: t.text, bd: t.strong }]]
      .map(([name, sub, stt]) => ({ name, sub, st: stt }));
    const invoices = invoices0.concat(((s.invAdd || {})[OVK] || []).map(([name, sub, k]) => ({ name, sub, st: INVS[k] || INVS.plan })));
