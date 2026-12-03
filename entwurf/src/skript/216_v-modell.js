
    // ── V-Modell ──
    const VNx = (typeof EC_REAL !== 'undefined' && EC_REAL) && ecIsOwnV(this, s.proj) ? ecVNodes(this, s.proj) : VN; const vnodes = VNx.map(v => {
      const stv = this.vStatus(v), ch = this.chip(stv, t, accent), done = v.kids.filter(k => k[2]).length;
      const sub = v.side === 'R' ? 'Abdeckung ' + v.cov + ' % · ' + done + '/' + v.kids.length + ' Tests' : done + '/' + v.kids.length + ' erledigt · bis ' + fmt(D(v.end));
      const selV = s.panel && s.panel.id === v.id;
      return { name: v.name, sub, left: v.x + '%', top: v.y + '%', bg: ch.bg, fg: ch.fg, bd: selV ? accent : ch.bd, shadow: selV ? '0 0 0 3px ' + accent : '0 1px 3px rgba(0,0,0,0.12)',
        aria: v.name + ', ' + ch.label + ', ' + sub, open: () => (v.nodeId ? this.openNode(v.nodeId, 'planung') : this.setState({ panel: { kind: 'vnode', id: v.id, from: 'vmodel' } })) };
    });
    const vlinks = VNx.filter(v => v.side === 'L' && v.pair).map(v => { const r = VNx.find(z => z.id === v.pair) || VNODE[v.pair]; return { left: (v.x + 10) + '%', width: (100 - 2 * (v.x + 10)) + '%', top: v.y + '%', cov: r.cov + ' %' }; });
