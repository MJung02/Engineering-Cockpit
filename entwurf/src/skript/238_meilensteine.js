
    // Meilensteine
    const REAL238 = typeof EC_REAL !== 'undefined' && EC_REAL, M0 = mvProj ? PR0 : (REAL238 ? new Date(TODAY.getTime() - 45 * DAY) : D('2026-10-01')), M1 = mvProj ? PR1 : (REAL238 ? new Date(TODAY.getTime() + 135 * DAY) : D('2027-02-01')), MSPAN = dd(M0, M1);
    const mp = d => pct(Math.max(0, Math.min(100, dd(M0, d) / MSPAN * 100)));
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const msSorted = ctxMs.slice().sort((a, b) => D(a.end) - D(b.end));
    const msLine = msSorted.map((n, i) => { const c = this.chip(this.nodeStatus(n), t, accent); return { rot: n.type === 'gate' && !n.msPoint ? 'none' : 'rotate(45deg)', left: mp(D(n.end)), top: (i % 2 ? 22 : 6) + 'px', bg: stBg(this.nodeStatus(n)), bd: c.bd === t.strong ? t.text : c.bd, title: n.name + ' · ' + fmt(D(n.end)) + ' · ' + c.label, nid: n.id, ctx: 'n:' + n.id, open: () => this.openNode(n.id, mvFrom) }; });
    const msMonths = []; for (let d = new Date(M0); d < M1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) msMonths.push({ label: MON[d.getMonth()] + (d.getMonth() === 0 ? ' ' + d.getFullYear() : ''), left: mp(d) });
    const msRows = msSorted.map(n => {
      const st = this.nodeStatus(n), tk = (n.tasks || []).map(id => TASK[id]), open = tk.filter(x => !this.isDone(x)).length, tot = tk.length;
      const pr = st === 'erledigt' ? 100 : (tot ? Math.round((tot - open) / tot * 100) : 0);
      return { nid: n.id, ctx: 'n:' + n.id, name: n.name, col2: mvProj ? phaseOf(n) : (n.pd ? 'Prüfstand Drehmoment' : 'SM42 Schraubstation'), date: fmt(D(n.end)), chip: this.chip(st, t, accent), bg: stBg(st), bd: stc(st) === t.strong ? t.text : stc(st),
        prog: pr + '%', progColor: st === 'ueberfaellig' ? RED : (st === 'erledigt' ? GREEN : accent), openTasks: tot ? open + ' von ' + tot : '–', openColor: open && st === 'ueberfaellig' ? RED : t.text, open: () => this.openNode(n.id, mvFrom) };
    });
