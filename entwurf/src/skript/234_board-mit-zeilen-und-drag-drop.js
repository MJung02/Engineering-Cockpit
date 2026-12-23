
    // Board mit Zeilen und Drag & Drop
    const BKS = ['Backlog', 'Fokus', 'Warten auf', 'Erledigt'];
    const BOARD = mvProj && mvPk === 'rl2'
      ? { cols: [['Product Backlog', '#5C5C5C']].concat(SB_COLS).map(c => [c[0], c[1], c[0]]),
          colOf: x => (x.story ? (x.ms ? s.sst[x.story] : 'Product Backlog') : { Backlog: 'To Do', Fokus: 'In Arbeit', 'Warten auf': 'Review', Erledigt: 'Done' }[this.bucketOf(x)]),
          to: (id, c) => { const x = TASK[id];
            if (!x.story) return c === 'Product Backlog' ? this.setState({ boardMsg: '„' + x.title + '“ ist eine Aufgabe, keine Story, und bleibt im Sprint.' }) : this.bucketTo(id, { 'To Do': 'Backlog', 'In Arbeit': 'Fokus', 'Review': 'Warten auf', 'Done': 'Erledigt' }[c]);
            if (c === 'Product Backlog' || !x.ms) return this.setState({ boardMsg: STORIES[x.story].key + ': Stories wechseln nur über die Sprint-Planung zwischen Product Backlog und Sprint.' });
            this.storyTo(x.story, c); } }
      : { cols: (mvProj ? this.bucketsOf(mvPk) : DEF_BUCKETS).map(b => [b.key, b.color, b.name]), colOf: x => this.bucketOf(x), to: (id, c) => { const bk1 = mvProj ? this.bucketsOf(mvPk).find(b => b.key === c) : null; const kbB = typeof ecKbBlock === 'function' ? ecKbBlock(this, mvPk, TASK[id], c) : ''; if (kbB) return this.setState({ boardMsg: kbB }); if (bk1 && bk1.lim && TASKS.filter(x => x.proj === PNAME_OF[mvPk] && this.bucketOf(x) === c).length >= bk1.lim) { const wm = 'WIP-Limit „' + bk1.name + '“ erreicht (' + bk1.lim + '). Erst eine Karte weiterziehen oder abschließen, dann eine neue beginnen.'; if (typeof ecShAusnahmeDarf === 'function' && ecShAusnahmeDarf(this, mvPk)) return this.setState({ wipAsk: { id, c, pk: mvPk }, wipTxt: '', boardMsg: wm + ' Als Projektleitung kannst du mit Begründung trotzdem verschieben.' }); return this.setState({ wipAsk: null, boardMsg: wm + (typeof ecShAusnahmeNur === 'function' ? ' ' + ecShAusnahmeNur(mvPk) : '') }); } if (this.state.wipAsk) this.setState({ wipAsk: null }); this.bucketTo(id, c); } };
    const colNames = BOARD.cols.map(c => c[0]);
    const bkEdit = !!(mvProj && mvPk !== 'rl2' && mvPk !== 'ih');
    const RLB = { 'Product Backlog': 'Backlog', 'To Do': 'Backlog', 'In Arbeit': 'Fokus', 'Review': 'Warten auf', 'Done': 'Erledigt' };
    const qaProj = lnKey => (mvProj ? PNAME_OF[mvPk] : (laneModeQ() === 'projekt' && lnKey && lnKey !== '-' ? lnKey : 'Ohne Projekt'));
    const laneModeQ = () => s.blane[mvCtx] || 'keine';
    const qaSave = (key, o) => () => { const tt = (this.state.qaText || '').trim(); if (!tt) return this.setState({ boardMsg: 'Erst einen Titel eingeben.' }); this.quickTask(Object.assign({ title: tt }, o)); this.setState({ qa: key, boardMsg: '„' + tt + '“ angelegt' + (o.owner && o.owner !== 'Du' ? ' für ' + o.owner : '') + (o.due ? ', fällig ' + fmt(D(o.due)) : '') }); };
    const laneMode = s.blane[mvCtx] || 'keine';
    const laneOpts = mvProj ? [['keine', 'Keine'], ['person', 'Nach Person']] : [['keine', 'Keine'], ['projekt', 'Nach Projekt']];
    const laneBtnsMv = laneOpts.map(([k, l]) => ({ label: l, sel: laneMode === k ? 'true' : 'false', bg: laneMode === k ? t.surface : 'transparent', fg: laneMode === k ? t.text : t.muted, go: () => { const o = Object.assign({}, s.blane); o[mvCtx] = k; this.setState({ blane: o }); } }));
    const uniq = arr => arr.filter((v, i) => arr.indexOf(v) === i);
    let laneList;
    if (laneMode === 'person') laneList = uniq(ctxTasks.map(ownerOf)).sort().map(p => ({ key: p, title: nm(p), ini: ecIni(p), av: ecAv(p, accent), test: x => ownerOf(x) === p }));
    else if (laneMode === 'projekt') laneList = uniq(ctxTasks.map(x => x.proj)).map(p => ({ key: p, title: p, ini: p.slice(0, 2).toUpperCase(), av: PROJCOL[p] || accent, test: x => x.proj === p }));
    else laneList = [{ key: '-', title: '', ini: '', av: accent, test: () => true }];
    const cardMeta = x => { const w = s.wait[x.id], nC = (COMMENTS[x.id] || []).length + (s.comments[x.id] || []).length, wt = w && !x.story && !x.kb && this.catOf(x, this.bucketOf(x)) === 'wartet';
      const ckL = (s.chk || {})[x.id] || (CHK_SEED[x.id] || []).map(([tt, d]) => ({ t: tt, d })), lbL = ((s.lbl || {})[x.id] || LBL_SEED[x.id] || []).map(k => this.lblName(this.pkOf(x), k)).filter(Boolean);
      const co3 = this.coOf(x), parts = [this.blockersOf(x.id).length ? '⛔ blockiert' : '', ecArt(x) === 'bug' && /Blocker|Kritisch/.test(x.sev || '') ? '⚠ ' + x.sev : '', ecArt(x) === 'epic' ? (() => { const k = TASKS.filter(z => z.epic === x.id); return k.length ? '▦ ' + k.filter(z => this.isDone(z)).length + '/' + k.length : ''; })() : '', lbL.length ? '● ' + lbL.join(', ') : '', x.zs && typeof ecZsText === 'function' ? ecZsText(x.zs) : '', ckL.length ? '☑ ' + ckL.filter(c => c.d).length + '/' + ckL.length : '', x.repeat ? '🔁 ' + x.repeat : '', wt ? '⏳ wartet auf ' + w.who : '', co3.length ? '👥 +' + co3.join(', ') : '', nC ? '💬 ' + nC : ''].filter(Boolean); return { hasMeta: parts.length > 0, meta: parts.join(' · ') }; };
    const cardOf = x => { const ts = this.taskStatus(x), o = ownerOf(x), ci = colNames.indexOf(BOARD.colOf(x));
      return { ctx: 't:' + x.id, dim: x.zs ? '0.6' : '1', title: ecArtTitel(x), sub: ecTaskBezug(this, x) || (mvProj ? (x.ms ? NODE[x.ms].name : noMs) : x.proj), owner: nm(o), ini: ecIni(o), av: ecAv(o, accent), chip: this.chip(ts, t, accent), dueLabel: this.dueLabel(x),
        edge: stc(ts), strike: ts === 'erledigt' ? 'line-through' : 'none', open: () => this.openTask(x.id, mvFrom), drag: this.dragStart(x.id), dragEnd: this.dragEnd(),
        left: () => ci > 0 && BOARD.to(x.id, colNames[ci - 1]), right: () => ci < colNames.length - 1 && BOARD.to(x.id, colNames[ci + 1]), leftOp: ci === 0 ? '0.3' : '1', rightOp: ci === colNames.length - 1 ? '0.3' : '1',
        leftLabel: x.title + ' nach ' + (colNames[ci - 1] || '–'), rightLabel: x.title + ' nach ' + (colNames[ci + 1] || '–'), ...cardMeta(x) }; };
    const mvLanes = laneList.map(ln => {
      const items = ctxWeek.filter(ln.test);
      return { title: ln.title, ini: ln.ini, av: ln.av, showTitle: laneMode !== 'keine', sub: items.filter(x => !this.isDone(x)).length + ' offen',
        cells: colNames.map(cn => { const key = mvCtx + '|' + ln.key + '|' + cn, hot = s.dragOver === key;
          return { bbucket: RLB[cn] || cn, bg: hot ? t.soft : t.surface2, bd: hot ? accent : t.border, bdStyle: hot ? 'dashed' : 'solid', over: this.dragOver(key),
            drop: this.dropOn(key, id => { const x = TASK[id]; if (laneMode === 'person' && ownerOf(x) !== ln.key) this.reassign(id, ln.key); if (BOARD.colOf(x) !== cn) BOARD.to(id, cn); }),
            cards: items.filter(x => BOARD.colOf(x) === cn).sort(byDue).map(cardOf),
            ...(() => { const qk = 'mv|' + mvCtx + '|' + ln.key + '|' + cn, ad = s.qa === qk; return { adding: ad, notAdding: !ad, add: () => this.setState({ qa: qk, qaText: '' }),
              save: qaSave(qk, { proj: qaProj(ln.key), bucket: mvPk === 'rl2' && mvProj ? RLB[cn] : cn, owner: laneMode === 'person' ? ln.key : 'Du', due: TODAY_ISO }) }; })() }; }) };
    });
    const mvCols = BOARD.cols.map(([cn, color, label]) => {
      const items = ctxWeek.filter(x => BOARD.colOf(x) === cn), h = items.reduce((a, x) => a + estOf(x), 0);
      let hint = '', hc = t.muted;
      if (cn === 'Fokus' && !mvProj) { hint = h.toLocaleString('de-DE') + ' h von ' + PLAN_DAY.toLocaleString('de-DE') + ' h heute'; if (h > PLAN_DAY) hc = RED; }
      else if (mvPk === 'rl2' && mvProj) hint = items.reduce((a, x) => a + (x.story ? STORIES[x.story].sp : 0), 0) + ' SP';
      else { const bk0 = mvProj ? this.bucketsOf(mvPk).find(b => b.key === cn) : null; if (bk0 && bk0.lim) { hint = items.length > bk0.lim ? '▲ ' + items.length + ' / ' + bk0.lim + ' – WIP-Limit überschritten' : 'WIP-Limit ' + items.length + ' / ' + bk0.lim; if (items.length >= bk0.lim) hc = RED; } else hint = h.toLocaleString('de-DE') + ' h Aufwand'; }
      const ed = bkEdit; return { name: label || cn, color, count: items.length, hint, hintColor: hc, editable: ed, fixed: !ed,
        rename: e => this.bkRename(mvPk, cn, e && e.target ? e.target.value : (label || cn)), left: () => this.bkMove(mvPk, cn, -1), right: () => this.bkMove(mvPk, cn, 1), del: () => this.bkDel(mvPk, cn, PNAME_OF[mvPk]) };
    });
