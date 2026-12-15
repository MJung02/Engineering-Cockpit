
    // Beteiligte: eine Liste mit Avatar und Rolle, Personen über Suche hinzufügen
    const mkPpl = (O, C, note, k) => { const strip = l => String(l).replace(/^[✓+]\s*/, ''), own = O.find(o => o.pressed === 'true'), ownN = own ? strip(own.label) : '';
      const co = C.filter(c => c.pressed === 'true'), open = s.pplOpen === k, q = (s.pplQ || '').toLowerCase(), person = n => ({ name: n, ini: ecIni(n), av: ecAv(n, '#5C5C5C') });
      const rows = (own ? [Object.assign(person(ownN), { role: 'Verantwortlich', isOwner: true, notOwner: false, remove: () => {} })] : []).concat(co.map(c => Object.assign(person(strip(c.label)), { role: 'Beteiligt', isOwner: false, notOwner: true, remove: c.go })));
      const cands = O.map(o => strip(o.label)).filter(n => n !== ownN && !co.some(c => strip(c.label) === n) && (!q || n.toLowerCase().indexOf(q) >= 0)).map(n => { const cc = C.find(c => strip(c.label) === n), oo = O.find(o => strip(o.label) === n);
        return Object.assign(person(n), { canAdd: !!cc, add: () => { if (cc) cc.go(); this.setState({ pplQ: '' }); }, makeOwner: () => { if (oo) oo.go(); this.setState({ pplOpen: null, pplQ: '' }); } }); });
      return { rows, open, openA: open ? 'true' : 'false', toggle: () => this.setState({ pplOpen: open ? null : k, pplQ: '' }), q: s.pplQ || '', setQ: e => this.setState({ pplQ: e && e.target ? e.target.value : '' }),
        cands, noCands: cands.length === 0, note, hasNote: !!note, addLabel: open ? 'Fertig' : '+ Person' }; };
