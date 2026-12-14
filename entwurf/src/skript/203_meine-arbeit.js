
    // Meine Arbeit
    const waitRows = TASKS.filter(x => x.zs && x.zs.wer === 'Du' && this.ownerOf(x) !== 'Du' && TASK[x.id]).map(x => ({ title: x.title, sub: this.ownerOf(x) + ' wartet' + (x.zs.text ? ': ' + x.zs.text : '') + (x.zs.bis ? ' · bis ' + fmt(D(x.zs.bis)) : ''), open: () => this.openTask(x.id, 'arbeit') })), waitMe = { has: waitRows.length > 0, rows: waitRows };
    const mine = TASKS.filter(x => x.mine && !x.zs);   // zurückgestellte Aufgaben zählen hier nicht
    const st = mine.map(x => ({ x, s: this.taskStatus(x) }));
    const overdueCount = st.filter(a => a.s === 'ueberfaellig').length;
    const C = [
      { key: 'ueberfaellig', label: 'Überfällig', count: overdueCount, dot: RED, dotBd: RED, num: RED },
      { key: 'heute', label: 'Heute fällig', count: st.filter(a => a.s === 'heute').length, dot: accent, dotBd: accent, num: t.text },
      { key: 'plan', label: 'Im Plan', count: st.filter(a => a.s === 'plan' || a.s === 'heute').length, dot: t.surface, dotBd: t.strong, num: t.text },
      { key: 'erledigt', label: 'Erledigt', count: st.filter(a => a.s === 'erledigt').length, dot: GREEN, dotBd: GREEN, num: GREEN }
    ];
    const counters = C.map(c => ({ label: c.label, count: c.count, dot: c.dot, dotBd: c.dotBd, numColor: c.num, pressed: s.filter === c.key ? 'true' : 'false', ring: s.filter === c.key ? accent : t.border,
      pick: () => this.setState({ filter: s.filter === c.key ? 'alle' : c.key }),
      goArbeit: () => this.setState({ screen: 'arbeit', arbTab: 'aufgaben', filter: c.key, panel: null }) }));
    const bisSo = (7 - TODAY.getDay()) % 7;
    const groupOf = a => {
      if (a.s === 'erledigt' || a.s === 'ueberfaellig' || a.s === 'heute') return a.s;
      const d = a.x.due ? dd(TODAY, D(a.x.due)) : NaN;
      return d <= bisSo ? 'woche' : (d <= bisSo + 7 ? 'naechste' : 'spaeter');
    };
    const pass = a => s.filter === 'alle' || (s.filter === 'plan' ? (a.s === 'plan' || a.s === 'heute') : a.s === s.filter);
    const G = [['ueberfaellig', 'Überfällig', RED], ['heute', 'Heute', accentText], ['woche', 'Diese Woche', t.text], ['naechste', 'Nächste Woche', t.text], ['spaeter', 'Später', t.muted], ['erledigt', 'Erledigt', GREEN]];
    const groups = G.map(([key, title, color]) => {
      const items = st.filter(a => groupOf(a) === key && pass(a));
      const rows = items.map(a => {
        const x = a.x, done = a.s === 'erledigt';
        return {
          title: ecArtTitel(x), proj: ecTaskBezug(this, x) || x.proj, projColor: PROJCOL[x.proj] || accent,
          bucket: this.bucketOf(x), bucketBg: BUCKET[this.bucketOf(x)], prio: x.prio, prioBg: PRIO[x.prio],
          chip: this.chip(a.s, t, accent), dueLabel: this.dueLabel(x),
          rowBg: s.panel && s.panel.id === x.id ? t.hl : 'transparent', strike: done ? 'line-through' : 'none',
          checkFill: done ? GREEN : 'none', checkColor: done ? GREEN : t.strong, checkMark: done ? '#FFFFFF' : 'transparent',
          checkLabel: (done ? 'Als offen markieren: ' : 'Als erledigt markieren: ') + x.title,
          toggle: () => this.toggleDone(x.id), open: () => this.openTask(x.id, 'arbeit')
        };
      });
      const byB = {}; items.forEach(a => { const b = this.bucketOf(a.x); byB[b] = (byB[b] || 0) + 1; });
      const dist = Object.keys(byB).map(b => ({ label: b + ': ' + byB[b], flex: byB[b], color: BUCKET[b] }));
      return { title, color, count: items.length, rows, dist, show: items.length > 0 };
    }).filter(g => g.show);
    const filterHint = s.filter === 'alle' ? 'Alle offenen und erledigten Aufgaben' : 'Gefiltert, Klick auf den Zähler hebt den Filter auf';
