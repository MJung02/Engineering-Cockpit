
    // Liste
    let mvGroups, mvMore = { has: false, label: '', go: () => {} };
    if (!mvProj || (((typeof EC_REAL !== 'undefined' && EC_REAL)) && mvPk !== 'rl2' && !ctxMs.length)) {
      const stA = ctxTasks.map(x => ({ x, s: this.taskStatus(x) })).filter(pass);
      const zu = s.arbMore || s.filter === 'erledigt' ? [] : ['spaeter', 'erledigt'];
      mvGroups = G.filter(([key]) => !zu.includes(key)).map(([key, title, color]) => { const rows = stA.filter(a => groupOf(a) === key).sort((a, b) => byDue(a.x, b.x)).map(a => mvRow(a.x)); return { title, color, count: rows.length, rows }; }).filter(g => g.count > 0);
      const nSp = stA.filter(a => groupOf(a) === 'spaeter').length, nEr = stA.filter(a => groupOf(a) === 'erledigt').length;
      mvMore = { has: s.filter !== 'erledigt' && (nSp + nEr > 0), label: s.arbMore ? 'Nur diese und nächste Woche zeigen' : 'Später (' + nSp + ') und Erledigt (' + nEr + ') anzeigen', go: () => this.setState({ arbMore: !this.state.arbMore }) };
      if (mvView === 'board') { const nH = ctxTasks.length - ctxWeek.length; mvMore = { has: s.filter !== 'erledigt' && (!!s.arbMore || nH > 0), label: s.arbMore ? 'Nur diese und nächste Woche zeigen' : 'Spätere Aufgaben und älteres Erledigtes (' + nH + ') einblenden', go: () => this.setState({ arbMore: !this.state.arbMore }) }; }
    } else {
      const grpNodes = PTREE.length === 1 ? PTREE[0].children : PTREE;
      mvGroups = grpNodes.map(gn => {
        const ids = [gn.id].concat(gn.children ? gn.children.map(c => c.id) : []);  // Aufgaben der Phase selbst und ihrer Meilensteine
        const rows = ctxTasks.filter(x => x.ms && ids.includes(x.ms)).sort(byDue).map(mvRow);
        const st = this.nodeStatus(gn);
        return { title: gn.name, color: st === 'plan' ? t.text : stc(st), count: rows.length, rows };
      }).filter(g => g.count > 0);
      const rest = ctxTasks.filter(x => !x.ms).sort(byDue).map(mvRow);
      if (rest.length) mvGroups.push({ title: noMs, color: t.muted, count: rest.length, rows: rest });
    }
