
    // PSP
    let psp;
    const leafOf = x => ({ label: (this.isDone(x) ? '✓ ' : '· ') + x.title, color: stc(this.taskStatus(x)) === t.strong ? t.muted : stc(this.taskStatus(x)) });
    if (mvProj) {
      const cols = PTREE.map((ph, i) => { const st = this.nodeStatus(ph);
        const items = ph.children ? ph.children.map((c, j) => ({ code: '1.' + (i + 1) + '.' + (j + 1), name: c.name, sub: nm(c.owner) + ' · ' + fmt(D(c.end)), color: stc(this.nodeStatus(c)), open: () => this.openNode(c.id, mvFrom), leaves: (c.tasks || []).map(id => leafOf(TASK[id])) }))
          : (ph.tasks || []).map((id, j) => ({ code: '1.' + (i + 1) + '.' + (j + 1), name: TASK[id].title, sub: 'Aufgabe · ' + fmt(D(TASK[id].due)), color: stc(this.taskStatus(TASK[id])), open: () => this.openTask(id, mvFrom), leaves: [] }));
        return { code: '1.' + (i + 1), name: ph.name, state: this.chip(st, t, accent).label, color: stc(st) === t.strong ? accent : stc(st), open: () => this.openNode(ph.id, mvFrom), items }; });
      psp = { root: PNAME, rootCode: '1', rootColor: PCOLOR, cols };
    } else {
      const projs = uniq(ctxTasks.map(x => x.proj));
      const cols = projs.map((pn, i) => {
        const tks = ctxTasks.filter(x => x.proj === pn), msIds = uniq(tks.map(x => x.ms || '-'));
        const items = msIds.map((k, j) => ({ code: (i + 1) + '.' + (j + 1), name: k === '-' ? 'ohne Meilenstein' : NODE[k].name, sub: k === '-' ? 'Einzelaufgaben' : 'Meilenstein · ' + fmt(D(NODE[k].end)), color: k === '-' ? t.strong : stc(this.nodeStatus(NODE[k])),
          open: () => (k === '-' ? null : this.openNode(k, mvFrom)), leaves: tks.filter(x => (x.ms || '-') === k).map(leafOf) }));
        const over = tks.some(x => this.taskStatus(x) === 'ueberfaellig');
        return { code: String(i + 1), name: pn, state: tks.length + ' Aufgaben' + (over ? ' · überfällig' : ''), color: over ? RED : (PROJCOL[pn] || accent), open: () => { const k2 = { 'SM42 Schraubstation': 'sm42', 'Retrofit Linie 2': 'rl2', 'Instandhaltung Halle 2': 'ih' }[pn]; if (k2) this.openProject(k2); }, items };
      });
      psp = { root: 'Meine Arbeit', rootCode: 'alle Projekte', rootColor: '#5B2D90', cols };
    }
    psp.n = psp.cols.length; psp.minW = (psp.cols.length * 210) + 'px'; psp.lineInset = pct(50 / psp.cols.length);
