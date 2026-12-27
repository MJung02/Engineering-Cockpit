
    // Globale Suche über alles
    const qq = (s.q || '').trim().toLowerCase(), hitQ = str => String(str || '').toLowerCase().includes(qq);
    // Kürzel der Befehlspalette (öffnet Befehle und Suche): ⌘K auf dem Mac, sonst Strg K
    const EC_MACK = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(String(navigator.platform || navigator.userAgent || ''));
    const sr = { kbd: EC_MACK ? '⌘K' : 'Strg K', kbdTitle: (EC_MACK ? '⌘K' : 'Strg+K') + ' öffnet die Befehlspalette (Suche und Befehle), ' + (EC_MACK ? '⌘M' : 'Strg+M') + ' setzt den Cursor in dieses Suchfeld, ' + (EC_MACK ? '⌘⇧M' : 'Strg+Shift+M') + ' öffnet den Assistenten', open: qq.length >= 2, q: s.q || '', set: e => this.setState({ q: e && e.target ? e.target.value : '' }), clear: () => this.setState({ q: '' }), groups: [], none: false, count: '0' };
    if (sr.open) {
      const goQ = fn => () => { this.setState({ q: '' }); fn(); };
      const objName = k => (k[0] === 't' ? (TASK[k.slice(2)] || {}).title : (NODE[k.slice(2)] || {}).name) || k;
      const openAk = (k, sub) => { if (k[0] === 't') this.openTask(k.slice(2), s.screen); else this.openNode(k.slice(2), s.screen); this.setState({ pSub: sub }); };
      const G = [
        ['Aufgaben', TASKS.filter(x => !x.story && (hitQ(x.title) || hitQ(x.desc) || hitQ(x.proj) || hitQ(this.ownerOf(x)) || Object.values(this.cfVals(x)).some(v => typeof v === 'string' && hitQ(v)))).slice(0, 6).map(x => ({ title: x.title, sub: x.proj + ' · ' + this.ownerOf(x) + ' · fällig ' + fmt(D(x.due)), go: goQ(() => this.openTask(x.id, s.screen)) }))],
        ['Meilensteine und Gates', Object.values(NODE).filter(n => n.type !== 'phase' && hitQ(n.name)).slice(0, 5).map(n => ({ title: '◆ ' + n.name, sub: PNAME_OF[this.pkOfNode(n.id)] + ' · ' + fmt(D(n.end)), go: goQ(() => this.openNode(n.id, s.screen)) }))],
        ['Projekte', Object.keys(PNAME_OF).filter(k => hitQ(PNAME_OF[k])).map(k => ({ title: PNAME_OF[k], sub: 'Projekt', go: goQ(() => this.openProject(k)) }))],
        ['Wissen', WISSEN.filter(w => hitQ(w.title) || (w.tags || []).some(hitQ) || (w.f || []).some(f => hitQ(f[1]))).slice(0, 4).map(w => ({ title: w.title, sub: w.cat + ' · ' + w.origin, go: goQ(() => this.setState({ screen: 'wissen', panel: { kind: 'wissen', id: w.id, from: 'wissen' } })) }))],
        ['Dateien und Doku', Object.keys(AKTE_SEED).reduce((acc, k) => acc.concat((AKTE_SEED[k].files || []).filter(f => hitQ(f[1])).map(f => ({ title: f[1], sub: 'Datei an „' + objName(k) + '“', go: goQ(() => openAk(k, 'dateien')) })))
          .concat((AKTE_SEED[k].doku || []).filter(d2 => hitQ(d2[3])).map(d2 => ({ title: d2[0] + ': ' + d2[3].slice(0, 70), sub: 'Doku an „' + objName(k) + '“', go: goQ(() => openAk(k, 'doku')) }))), []).slice(0, 5)],
        ['Kommentare', Object.keys(COMMENTS).reduce((acc, id) => acc.concat(COMMENTS[id].filter(c2 => hitQ(c2[2])).map(c2 => ({ title: '„' + c2[2].slice(0, 70) + '“', sub: c2[0] + ' an „' + TASK[id].title + '“', go: goQ(() => this.openTask(id, s.screen)) }))), []).slice(0, 4)],
        ['Personen', Object.keys(AV).filter(n => n !== 'Du' && hitQ(n)).slice(0, 4).map(n => ({ title: n, sub: 'Aufgaben: ' + TASKS.filter(x => this.ownerOf(x) === n && !this.isDone(x)).length + ' offen', go: goQ(() => this.setState({ screen: (typeof EC_REAL !== 'undefined' && EC_REAL && !window.EC_FIRMA) ? 'arbeit' : 'teams' })) }))]
      ].filter(g => g[1].length).map(([label, items]) => ({ label, items }));
      sr.groups = G; sr.none = !G.length; sr.count = String(G.reduce((acc, g) => acc + g.items.length, 0));
    }
