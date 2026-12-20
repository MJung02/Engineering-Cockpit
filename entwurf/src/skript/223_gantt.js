
    // Gantt
    const months = [['September', 30], ['Oktober', 31], ['November', 30], ['Dezember', 31], ['Januar', 31]].map(([l, d]) => ({ label: l, flex: d }));
    let acc = 0; const monthLines = [30, 31, 30, 31].map(d => { acc += d; return { left: pct(acc / SPAN * 100) }; });
    const todayLeft = pct(dd(START, TODAY) / SPAN * 100);
    const rowsRaw = [];
    const walk = (list, depth) => list.forEach(n => {
      const status = this.nodeStatus(n);
      if (s.ampel === 'alle') { rowsRaw.push({ n, depth, status }); if (n.children && s.expanded[n.id]) walk(n.children, depth + 1); }
      else { if (status === s.ampel) rowsRaw.push({ n, depth: 0, status }); if (n.children) walk(n.children, depth + 1); }
    });
    walk(TREE, 0);
    const blAll = Object.assign({}, BL_SEED, s.blBy || {}), blCur = blAll.sm42 || null, blMap = blCur ? blCur.map : {}, blOn = s.blOn !== false;
    const depsG = this.depsOf(), critG = this.critSet(this.projNodes('p1'), depsG);
    const rows = rowsRaw.map(({ n, depth, status }) => {
      const a = D(n.start), b = D(n.end), point = n.type === 'gate', hint = this.overdueBelow(n), ch = this.chip(status, t, accent);
      const hasKids = !!(n.children && n.children.length) && s.ampel === 'alle';
      return {
        nid: n.id, name: n.name, de: this.dateEdit(n, true), dragMove: this.ganttStart(n.id, 'move'), dragDur: this.ganttStart(n.id, 'end'), dragStartH: this.ganttStart(n.id, 'start'), over: this.ganttOver(), drop: this.ganttDrop(SPAN), canResize: !point, endLeft: pct((dd(START, b) + 1) / SPAN * 100),
        fw: n.type === 'phase' ? 700 : 500, indent: (8 + depth * 22) + 'px', dates: point ? fmt(b) : fmt(a) + ' – ' + fmt(b),
        hasKids, noKids: !hasKids, expanded: s.expanded[n.id] ? 'true' : 'false', chev: s.expanded[n.id] ? 'rotate(90deg)' : 'none',
        toggleLabel: (s.expanded[n.id] ? 'Zuklappen: ' : 'Aufklappen: ') + n.name,
        toggle: () => { const e = Object.assign({}, s.expanded); e[n.id] = !e[n.id]; this.setState({ expanded: e }); },
        open: () => this.setState({ highlight: n.id, panel: { kind: 'node', id: n.id, from: 'planung' }, akMsg: '' }),
        hasHint: hint > 0 && status !== 'ueberfaellig', hint: hint + ' überfällig', chip: ch,
        left: pct(dd(START, a) / SPAN * 100), width: point ? '16px' : pct(Math.max((dd(a, b) + 1) / SPAN * 100, 0.8)),
        barH: point ? '16px' : (n.type === 'phase' ? '22px' : '16px'), barMt: point ? '-8px' : (n.type === 'phase' ? '-11px' : '-8px'),
        transform: point ? (n.msPoint ? 'translateX(-50%) rotate(45deg)' : 'translateX(-50%)') : 'none', radius: point ? (n.msPoint ? '3px' : '4px') : '6px',
        shadow: '0 1px 2px rgba(0,0,0,0.12)', isCrit: critG.has(n.id), critLine: critG.has(n.id) ? '3px dashed ' + this.theme().critC : 'none', ...this.depLabel(n, depsG),
        barText: point ? (n.msPoint ? '' : 'G') : (status === 'erledigt' ? ' ✓' : (status === 'ueberfaellig' ? ' !' : '')), aria: n.name + ', ' + ch.label,
        rowBg: (s.highlight === n.id || (s.panel && s.panel.id === n.id)) ? t.hl : 'transparent',
        ...(() => { const bm = blMap[n.id]; if (!bm || !blOn) return { blShow: false, blLeft: '0%', blWidth: '0%', hasDev: false, dev: '', devColor: t.muted, devTitle: '' };
          const ba = D(bm[0]), bb = D(bm[1]), dv = dd(bb, b), pt2 = n.type === 'gate';
          return { blShow: dv !== 0 || dd(ba, a) !== 0, blLeft: pct(dd(START, ba) / SPAN * 100), blWidth: pt2 ? '6px' : pct(Math.max((dd(ba, bb) + 1) / SPAN * 100, 0.8)),
            hasDev: dv !== 0, dev: (dv > 0 ? '+' : '−') + Math.abs(dv) + ' T. zur Baseline', devColor: dv > 0 ? RED : GREEN, devTitle: 'Baseline ' + fmt(ba) + (pt2 ? '' : ' – ' + fmt(bb)) + ', jetzt ' + (pt2 ? fmt(b) : fmt(a) + ' – ' + fmt(b)) }; })()
      };
    });
    const L = [['alle', 'Alle', t.track, t.strong], ['erledigt', 'Erledigt', GREEN, GREEN], ['plan', 'Im Plan', t.surface, t.strong], ['ueberfaellig', 'Überfällig', RED, RED]];
    const legend = L.map(([k, l, bg, bd]) => ({ label: l, bg, bd, pressed: s.ampel === k ? 'true' : 'false', ring: s.ampel === k ? accent : t.border, pick: () => this.setState({ ampel: k }) }));
    const allOpen = TREE.filter(n => n.children).every(n => s.expanded[n.id]);
    const toggleAll = () => { const e = {}; TREE.forEach(n => { if (n.children) e[n.id] = !allOpen; }); this.setState({ expanded: e, ampel: 'alle' }); };
