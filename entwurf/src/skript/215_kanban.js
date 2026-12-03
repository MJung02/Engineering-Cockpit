
    // ── Kanban ──
    const KB_BY = {}; KB.forEach(k => { KB_BY[k.id] = k; });
    const kbCount = col => Object.values(s.kb).filter(c => c === col).length;
    const KBC = this.kbColsOf(), kbGrid = 'repeat(' + KBC.length + ', minmax(200px, 1fr))', kbMinW = (KBC.length * 220) + 'px';
    const kbHead = KBC.map(([key, name, lim, color], ci) => {
      const n = kbCount(key), full = lim && n >= lim, LIMS = [null, 2, 3, 4, 5, 6], nextLim = LIMS[(LIMS.indexOf(lim) + 1) % LIMS.length];
      const swap = d => { const o = KBC.slice(), j = ci + d; if (j < 0 || j >= o.length) return; [o[ci], o[j]] = [o[j], o[ci]]; this.kbSetCols(o, '„' + name + '“ verschoben.'); };
      return { name, color, lim: lim ? n + ' / ' + lim : String(n), limBg: full ? RED : t.track, limFg: full ? '#FFFFFF' : t.text, bg: full ? (this.props.dark ? '#3A1F22' : '#FDF3F4') : t.surface, bd: full ? RED : t.border,
        limTitle: (lim ? 'WIP-Limit ' + lim : 'Ohne WIP-Limit') + '. Klick: ' + (nextLim ? 'Limit ' + nextLim : 'ohne Limit'),
        cycleLim: () => this.kbSetCols(KBC.map(c => (c[0] === key ? [c[0], c[1], nextLim, c[3]] : c)), '„' + name + '“: ' + (nextLim ? 'WIP-Limit ' + nextLim + '.' : 'kein WIP-Limit mehr.')),
        rename: e => { const v = e && e.target ? e.target.value : name; this.setState({ kbCols: this.kbColsOf().map(c => (c[0] === key ? [c[0], v, c[2], c[3]] : c)) }); },
        left: () => swap(-1), right: () => swap(1), leftLabel: 'Spalte ' + name + ' nach links', rightLabel: 'Spalte ' + name + ' nach rechts', delLabel: 'Spalte ' + name + ' löschen',
        del: () => { if (key === 'erledigt') return this.setState({ kbMsg: '„' + name + '“ ist die Erledigt-Spalte und bleibt.', kbOk: false }); if (KBC.length <= 2) return this.setState({ kbMsg: 'Mindestens zwei Spalten müssen bleiben.', kbOk: false });
          const target = KBC.find(c => c[0] !== key), kb = Object.assign({}, s.kb); let m = 0; Object.keys(kb).forEach(id => { if (kb[id] === key) { kb[id] = target[0]; m++; } });
          this.setState({ kbCols: KBC.filter(c => c[0] !== key), kb, kbOk: true, kbMsg: 'Spalte „' + name + '“ gelöscht' + (m ? '; ' + m + (m === 1 ? ' Karte liegt' : ' Karten liegen') + ' jetzt in „' + target[1] + '“.' : '.') }); } };
    });
    const kbAddCol = () => { const fi = KBC.findIndex(c => c[0] === 'erledigt'), o = KBC.slice(); o.splice(fi < 0 ? o.length : fi, 0, ['c' + Date.now().toString(36), 'Neue Spalte', null, '#8764B8']); this.kbSetCols(o, 'Spalte „Neue Spalte“ angelegt. Namen direkt in der Überschrift ändern, Klick auf die Zahl setzt ein WIP-Limit.'); };
    const KA = s.kbAdd || null, KAT = ['Störung', 'Wartung', 'Auftrag'], KAO = ['A. Schulz', 'D. Petrov', 'K. Weber', 'M. Yilmaz', 'R. Fischer', 'Du'];
    const kbAddSave = () => { const a = this.state.kbAdd; if (!a) return; const tt = (a.title || '').trim(); if (!tt) return this.setState({ kbMsg: 'Bitte einen Titel eingeben, z. B. „Presse 2: Leckage am Zylinder“.', kbOk: false }); this.kbNew(a.col, { title: tt, type: a.type || 'Auftrag', anlage: (a.anlage || '').trim(), owner: a.owner || 'R. Fischer', exp: !!a.exp }); };
    const kbAdd = KA ? { title: KA.title || '', setTitle: e => this.setState({ kbAdd: Object.assign({}, this.state.kbAdd, { title: e && e.target ? e.target.value : '' }) }), anlage: KA.anlage || '', setAnlage: e => this.setState({ kbAdd: Object.assign({}, this.state.kbAdd, { anlage: e && e.target ? e.target.value : '' }) }),
      key: e => { if (e && e.key === 'Enter') kbAddSave(); if (e && e.key === 'Escape') this.setState({ kbAdd: null }); },
      types: KAT.map(ty => ({ label: ty, pressed: (KA.type || 'Auftrag') === ty ? 'true' : 'false', bg: (KA.type || 'Auftrag') === ty ? KB_TYPE[ty] : t.surface, fg: (KA.type || 'Auftrag') === ty ? '#FFFFFF' : t.text, go: () => this.setState({ kbAdd: Object.assign({}, this.state.kbAdd, { type: ty }) }) })),
      owners: KAO.map(o => ({ label: o === 'Du' ? 'ich' : o, pressed: (KA.owner || 'R. Fischer') === o ? 'true' : 'false', ring: (KA.owner || 'R. Fischer') === o ? accent : t.border, bg: (KA.owner || 'R. Fischer') === o ? t.soft : t.surface, go: () => this.setState({ kbAdd: Object.assign({}, this.state.kbAdd, { owner: o }) }) })),
      expLabel: KA.exp ? '✓ Expedite (sofort)' : 'Expedite (sofort)', expRing: KA.exp ? RED : t.border, exp: () => this.setState({ kbAdd: Object.assign({}, this.state.kbAdd, { exp: !KA.exp }) }),
      save: kbAddSave, cancel: () => this.setState({ kbAdd: null }) } : {};
    const kbReport = () => this.setState({ kbAdd: { col: KBC[0][0], lane: s.lane === 'keine' ? '' : '\u0000', type: 'Störung', owner: 'R. Fischer', exp: true, title: '', anlage: '' }, lane: 'keine', kbMsg: '' });
    const kbCard = k => {
      const col = s.kb[k.id], ci = this.kbColsOf().findIndex(c => c[0] === col), moved = col !== k.col;
      const age = moved ? 0 : k.age, done = col === 'erledigt';
      return { title: (TASK['ik' + k.id] || k).title, open: () => this.openTask('ik' + k.id, 'proj'), type: k.type, typeBg: KB_TYPE[k.type], anlage: k.anlage, cls: k.cls === 'Fester Termin' ? 'Termin ' + k.due : k.cls, hasClass: k.cls !== 'Standard', classBg: KB_CLASS[k.cls] || t.strong,
        ini: ini(this.ownerOf(TASK['ik' + k.id])), avColor: AV[this.ownerOf(TASK['ik' + k.id])] || accent, drag: this.dragStart('ik' + k.id), dragEnd: this.dragEnd(),
        age: done ? '✓ erledigt' : (age === 0 ? 'heute in Spalte' : age + ' Tage in Spalte'), ageColor: done ? GREEN : (age >= 8 ? RED : (age >= 5 ? '#8A3707' : t.muted)),
        bg: done ? t.surface : (age >= 8 ? (this.props.dark ? '#3A1F22' : '#FDE7E9') : (age >= 5 ? (this.props.dark ? '#3A3320' : '#FFF4CE') : t.surface)), bd: age >= 8 && !done ? RED : (age >= 5 && !done ? '#C19C00' : t.border),
        canLeft: ci > 0, canRight: ci < this.kbColsOf().length - 1, left: () => this.moveKb(k.id, -1), right: () => this.moveKb(k.id, 1),
        leftLabel: k.title + ' nach ' + (this.kbColsOf()[ci - 1] || ['', ''])[1], rightLabel: k.title + ' nach ' + (this.kbColsOf()[ci + 1] || ['', ''])[1] };
    };
    let laneDefs;
    if (s.lane === 'person') laneDefs = ['A. Schulz', 'D. Petrov', 'K. Weber', 'M. Yilmaz', 'R. Fischer'].map(p => ({ title: p, color: AV[p] || accent, filter: k => this.ownerOf(TASK['ik' + k.id]) === p }));
    else if (s.lane === 'klasse') laneDefs = [['Expedite', RED], ['Fester Termin', '#5B2D90'], ['Standard', t.muted]].map(([c, col]) => ({ title: c, color: col, filter: k => k.cls === c }));
    else laneDefs = [{ title: '', color: t.text, filter: () => true }];
    const kbLanes = laneDefs.map(l => {
      const ks = KB.filter(l.filter).filter(k => s.kb[k.id] !== 'neu');
      return { title: l.title, color: l.color, showTitle: s.lane !== 'keine', count: String(ks.length),
        cells: this.kbColsOf().map(([key]) => { const dk = 'kb|' + l.title + '|' + key, hot = s.dragOver === dk;
          const addingH = !!KA && KA.col === key && (KA.lane === l.title || (KA.lane === '\u0000' && l.title === ''));
          return { cards: ks.filter(k => s.kb[k.id] === key).map(kbCard), over: this.dragOver(dk), adding: addingH, notAdding: !addingH, add: () => this.setState({ kbAdd: { col: key, lane: l.title, type: 'Auftrag', owner: s.lane === 'person' ? l.title : 'R. Fischer', title: '', anlage: '' }, kbMsg: '' }), bg: hot ? t.soft : t.surface2, bd: hot ? accent : t.border, bdStyle: hot ? 'dashed' : 'solid',
            drop: this.dropOn(dk, tid => { const x = TASK[tid]; if (!x || !x.kb) return; if (s.lane === 'person' && this.ownerOf(x) !== l.title) this.reassign(tid, l.title); this.kbTo(x.kb, key); }) }; }) };
    }).filter(l => s.lane === 'keine' || l.count !== '0');
    const laneBtns = [['keine', 'Keine'], ['person', 'Person'], ['klasse', 'Serviceklasse']].map(([k, l]) => { const on = s.lane === k; return { label: l, sel: on ? 'true' : 'false', bg: on ? t.surface : 'transparent', fg: on ? t.text : t.muted, go: () => this.setState({ lane: k }) }; });
    const openStoer = KB.filter(k => k.type === 'Störung' && s.kb[k.id] !== 'erledigt' && s.kb[k.id] !== 'neu').length;
    const oldest = Math.max.apply(null, KB.filter(k => s.kb[k.id] === k.col && k.col !== 'erledigt').map(k => k.age).concat([0]));
    const kbKpis = [
      { label: 'Offene Störungen', value: String(openStoer), color: openStoer ? RED : t.text },
      { label: 'In Arbeit (WIP-Limit 3)', value: kbInArbeit + ' / 3', color: kbInArbeit >= 3 ? '#8A3707' : t.text },
      { label: 'Ø Durchlaufzeit', value: '3,4 Tage', color: t.text },
      { label: 'Älteste Karte in Spalte', value: oldest + ' Tage', color: oldest >= 8 ? RED : t.text }
    ];
    const kbMsg = { show: !!s.kbMsg, text: s.kbMsg, bg: s.kbOk ? t.soft : '#FDE7E9', fg: s.kbOk ? t.text : '#A4262C', bd: s.kbOk ? accent : '#FDE7E9' };
    const cx = i => 30 + i * 60, cyv = v => 140 - v * 120 / 75;
    const E = [10, 22, 35, 47, 58], W = [6, 7, 6, 8, 7], Q = [5, 6, 4, 5, 5];
    const layer = (top, bottom) => top.map((v, i) => cx(i) + ',' + cyv(v)).concat(bottom.map((v, i) => cx(i) + ',' + cyv(v)).reverse()).join(' ');
    const EW = E.map((v, i) => v + W[i]), EWQ = EW.map((v, i) => v + Q[i]);
    const cfd = { done: layer(E, [0, 0, 0, 0, 0]), wip: layer(EW, E), queue: layer(EWQ, EW) };
