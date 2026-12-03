
    // Start-Dashboard: Kacheln ziehen, Größe ändern, ausblenden
    const DKEYS = ['aufgaben', 'fokus', 'eingang', 'projekte', 'last', 'woche'];
    const DTITLE = { aufgaben: 'Meine Aufgaben', fokus: 'Mein Fokus heute', eingang: 'Posteingang', projekte: 'Meine Projekte', last: 'Meine Auslastung', woche: 'Die nächsten 5 Arbeitstage' };
    const DSIZES = [['1 1 300px', 'schmal'], ['2 1 460px', 'mittel'], ['3 1 620px', 'breit'], ['1 1 100%', 'ganze Breite']];
    const DSIZE0 = { aufgaben: 0, fokus: 0, eingang: 0, projekte: 2, last: 0, woche: 2 };
    const noop = () => {};
    const DHS = [['auto', 'auto', 'visible', 'auto'], ['260px', 'auto', 'auto', 'kompakt'], ['none', '480px', 'visible', 'hoch']];
    const visOrder = () => s.dOrder.filter(x => !s.dHidden[x] && (DKEYS.includes(x) || (s.dExtra || []).includes(x)));
    const dMove = (k, d) => () => { const v = visOrder(), i = v.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= v.length) return; const o = s.dOrder.slice(), a = o.indexOf(k), b = o.indexOf(v[j]); o[a] = v[j]; o[b] = k; this.setState({ dOrder: o, dashMsg: '' }); };
    const dCommon = k => { const hi = (s.dH || {})[k] || 0; return { left: dMove(k, -1), right: dMove(k, 1), maxH: DHS[hi][0], minH: DHS[hi][1], ovf: DHS[hi][2], hLabel: DHS[hi][3], taller: () => this.setState({ dH: Object.assign({}, s.dH, { [k]: (hi + 1) % DHS.length }) }) }; };
    const dash = {};
    DKEYS.forEach(k => {
      const sz = s.dSize[k] !== undefined ? s.dSize[k] : DSIZE0[k], hot = s.dragOver === 'dash|' + k;
      const setSize = d => () => { const o = Object.assign({}, s.dSize); o[k] = Math.max(0, Math.min(DSIZES.length - 1, sz + d)); this.setState({ dSize: o }); };
      dash[k] = { order: s.dOrder.indexOf(k), disp: s.dHidden[k] ? 'none' : 'block', flex: DSIZES[sz][0], sizeLabel: DSIZES[sz][1],
        border: hot ? '3px solid ' + accent : wBorder, draggable: 'true',
        start: e => { if (e && e.target !== e.currentTarget) return; this.dragStart('w:' + k)(e); }, over: this.dragOver('dash|' + k),
        drop: true ? this.dropOn('dash|' + k, id => { if (typeof id !== 'string' || id.indexOf('w:') !== 0) return; const from = id.slice(2); if (from === k) return; const o = s.dOrder.filter(x => x !== from); o.splice(o.indexOf(k), 0, from); this.setState({ dOrder: o }); }) : noop,
        smaller: setSize(-1), wider: setSize(1), hide: () => { const o = Object.assign({}, s.dHidden); o[k] = true; this.setState({ dHidden: o }); } };
      Object.assign(dash[k], dCommon(k));
    });