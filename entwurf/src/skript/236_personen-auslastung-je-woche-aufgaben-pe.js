
    // Personen (Auslastung je Woche, Aufgaben per Ziehen neu zuweisen)
    const WEEKS = (typeof EC_REAL !== 'undefined' && EC_REAL) ? this.repWeeks(6).map(w => ['KW ' + w.kw, w.a]) : [['KW 46', '2026-11-09'], ['KW 47', '2026-11-16'], ['KW 48', '2026-11-23'], ['KW 49', '2026-11-30'], ['KW 50', '2026-12-07'], ['KW 51', '2026-12-14']];
    const weekOf = x => { const d = D(x.due); if (d < D(WEEKS[1][1])) return 0; for (let j = WEEKS.length - 1; j >= 0; j--) if (d >= D(WEEKS[j][1])) return d < new Date(D(WEEKS[j][1]).getTime() + 7 * DAY) ? j : -1; return -1; };
    const shareOf = p => ((PSHARE[mvPk] || {})[p] || 0.5);
    const people = uniq(ctxTasks.map(ownerOf).concat(ctxTasks.reduce((a, x) => a.concat(this.coOf(x)), []))).sort((a, b) => (a === 'Du' ? -1 : (b === 'Du' ? 1 : a.localeCompare(b))));
    const peRows = people.map(p => {
      const partOf = x => estOf(x) / (1 + this.coOf(x).length);
      const open = ctxTasks.filter(x => (ownerOf(x) === p || this.coOf(x).includes(p)) && !x.zs && !this.isDone(x)).sort(byDue), cap = shareOf(p) * PLAN_H, key = mvCtx + '|pe|' + p, hot = s.dragOver === key;
      const cells = WEEKS.map(([kw], j) => { const h = Math.round(open.filter(x => weekOf(x) === j).reduce((a, x) => a + partOf(x), 0) * 10) / 10, r = cap ? h / cap : 0;
        return { label: h ? h.toLocaleString('de-DE') + ' h' : '–', bg: !h ? t.surface2 : (r > 1 ? RED : (r > 0.8 ? '#A33F06' : accent)), fg: h ? '#FFFFFF' : t.muted, title: nm(p) + ' ' + kw + ': ' + h.toLocaleString('de-DE') + ' h von ' + cap.toLocaleString('de-DE') + ' h Anteil' }; });
      const skill = mvPk === 'ih' ? (IH_SKILL[p] ? ' · ' + IH_SKILL[p] : '') : '';
      const qkP = 'pe|' + mvCtx + '|' + p, adP = s.qa === qkP;
      return { adding: adP, notAdding: !adP, add: () => this.setState({ qa: qkP, qaText: '' }), save: qaSave(qkP, { proj: qaProj(null), owner: p, due: s.qaDue || ecDatumOder('2026-11-27', 7) }), name: nm(p), ini: ecIni(p), av: ecAv(p, accent), sub: (mvProj ? 'Anteil ' + Math.round(shareOf(p) * 100) + ' % = ' + cap.toLocaleString('de-DE') + ' h/Woche' : '') + skill,
        cells, total: (Math.round(open.reduce((a, x) => a + partOf(x), 0) * 10) / 10).toLocaleString('de-DE') + ' h', bg: hot ? t.soft : 'transparent', bd: hot ? accent : t.border, bdStyle: hot ? 'dashed' : 'solid',
        over: this.dragOver(key), drop: this.dropOn(key, id => { if (ownerOf(TASK[id]) !== p) this.reassign(id, p); }),
        tasks: open.map(x => { const c = this.chip(this.taskStatus(x), t, accent); return { label: (ownerOf(x) === p ? '' : '👥 ') + x.title + ' · ' + (Math.round(partOf(x) * 10) / 10).toLocaleString('de-DE') + ' h', title: x.title + ' · fällig ' + fmt(D(x.due)), bg: c.bg === t.surface ? t.surface2 : c.bg, fg: c.fg, bd: c.bd, open: () => this.openTask(x.id, mvFrom), drag: this.dragStart(x.id), dragEnd: this.dragEnd() }; }) };
    });
    const pe = { title: mvCtx === 'ihp' ? 'Einsatzplanung nach Person und Woche' : 'Wer hat was, Woche für Woche', weeks: WEEKS.map(w => w[0]), rows: peRows,
      sub: mvCtx === 'ihp' ? 'Stunden aus offenen Aufträgen gegen den Anteil der Person, mit Qualifikationen. Überfällige zählen in die laufende Woche.' : 'Stunden aus offenen Aufgaben dieses Projekts gegen den Projektanteil der Person (Anteil × 28 h planbar). Überfällige zählen in die laufende Woche.',
      dragHint: 'Aufgabe auf eine andere Person ziehen, um sie neu zuzuweisen (im Projekt ohne Freigabe).' };
