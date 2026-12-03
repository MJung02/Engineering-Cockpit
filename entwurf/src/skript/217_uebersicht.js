
    // Übersicht
    const OVK = ['sm42', 'rl2', 'pd', 'ih'].includes(s.proj) ? s.proj : 'sm42';
    const ovMs = []; PTREE_OF[OVK].forEach(ph => { if (ph.type !== 'phase') ovMs.push(ph); (ph.children || []).forEach(c => ovMs.push(c)); });
    const cnt = x => ovMs.filter(n => this.nodeStatus(n) === x).length;
    const msCounters = [
      { label: 'Erledigt', count: cnt('erledigt'), bg: GREEN, fg: '#FFFFFF', bd: GREEN, go: () => this.setState({ mview: Object.assign({}, s.mview, OVK === 'sm42' ? { sm42p: 'gantt' } : { [OVK + 'p']: 'ms' }), ptab: 'planung', ampel: 'erledigt' }) },
      { label: 'Im Plan', count: cnt('plan'), bg: t.surface, fg: t.text, bd: t.strong, go: () => this.setState({ mview: Object.assign({}, s.mview, OVK === 'sm42' ? { sm42p: 'gantt' } : { [OVK + 'p']: 'ms' }), ptab: 'planung', ampel: 'plan' }) },
      { label: 'Überfällig', count: cnt('ueberfaellig'), bg: RED, fg: '#FFFFFF', bd: RED, go: () => this.setState({ mview: Object.assign({}, s.mview, OVK === 'sm42' ? { sm42p: 'gantt' } : { [OVK + 'p']: 'ms' }), ptab: 'planung', ampel: 'ueberfaellig' }) }
    ];
    const nextMs = ovMs.filter(n => this.nodeStatus(n) !== 'erledigt' && D(n.end) >= TODAY).sort((a, b) => D(a.end) - D(b.end)).slice(0, 4)
      .map(n => ({ name: n.name, date: fmt(D(n.end)), chip: this.chip(this.nodeStatus(n), t, accent), open: () => this.openNode(n.id, 'uebersicht') }));
    const projOverdue = []
      .concat(ovMs.filter(n => this.nodeStatus(n) === 'ueberfaellig').map(n => ({ kind: n.type === 'gate' ? 'Gate' : 'Meilenstein', name: n.name, date: fmt(D(n.end)), open: () => this.openNode(n.id, 'uebersicht') })))
      .concat(TASKS.filter(x => x.proj === PNAME_OF[OVK] && this.taskStatus(x) === 'ueberfaellig').map(x => ({ kind: 'Aufgabe', name: x.title, date: fmt(D(x.due)), open: () => this.openTask(x.id, 'uebersicht') })));
    const team = PTEAM[OVK]
      .map(([name, role, p]) => ({ name, role, pct: p, ini: ini(name), color: AV[name] }));
