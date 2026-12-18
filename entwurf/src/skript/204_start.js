
    // Start
    const focus = st.filter(a => a.s === 'ueberfaellig' || a.s === 'heute').map(a => ({ title: a.x.title, proj: a.x.proj, chip: this.chip(a.s, t, accent), dueLabel: this.dueLabel(a.x), open: () => this.openTask(a.x.id, 'start') }));
    const palette = ['Kennzahl', 'Aufgabenliste', 'Kalender', 'Diagramm', 'Meilensteine', 'Burndown', 'Workload', 'Notiz'];
    const wBorder = s.editDash ? '2px dashed ' + accent : '1px solid ' + t.border;
    const editBtn = s.editDash ? { label: 'Fertig', bg: accent, fg: '#FFFFFF', bd: accent } : { label: 'Dashboard anpassen', bg: t.surface, fg: t.text, bd: t.strong };
    const myLoadRaw = (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecMyLoad(this) : [95, 112, 85, 70, 60, 40];
    const MAXL = 130;
    const myLoad = myLoadRaw.map((v, i) => ({ kw: KWS[i], label: v + ' %', h: pct(v / MAXL * 100), bg: v > 100 ? RED : (v >= 80 ? '#C19C00' : accent), fg: v > 100 ? RED : t.text }));
    const loadLine = pct(100 / MAXL * 100 * 0.85);
    const noEstL = TASKS.filter(x => x && this.ownerOf(x) === 'Du' && !x.zs && !x.story && !this.isDone(x) && !ecPausiert(this, x) && ecEstInfo(x).src === 'keine');
    const loadNoEst = { has: noEstL.length > 0, text: noEstL.length === 1 ? '1 offene Aufgabe hat noch keine Zeit und zählt mit 1 h.' : noEstL.length + ' offene Aufgaben haben noch keine Zeit und zählen je 1 h.',
      tip: 'Zeit eintragen: Aufgabe öffnen › Details › ⏱ Aufwand. Hat die Aufgabe eine Checkliste mit Zeiten, zählt deren Summe.',
      first: () => { const x = noEstL.slice().sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))[0]; if (x) this.openTask(x.id, 'start'); } };
    const days = (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecDays() : [['Fr ' + TODAY_DM + '', TODAY_ISO], ['Mo 16.11.', '2026-11-16'], ['Di 17.11.', '2026-11-17'], ['Mi 18.11.', '2026-11-18'], ['Do 19.11.', '2026-11-19']];
    const MEET = (typeof EC_REAL !== 'undefined' && EC_REAL) ? (typeof ecMeetMap === 'function' ? ecMeetMap() : {}) : { TODAY_ISO: [['10:00 Daily SM42', 'Teams-Besprechung']], '2026-11-16': [['09:00 Gate-Review G2', 'mit Geschäftsführung']], '2026-11-18': [['14:00 Kunden-Call', 'SM42 Statusbericht']] };
    const week = days.map(([label, iso], i) => {
      const items = [];
      const dnd = id => ({ drag: this.dragStart(id), dragEnd: this.dragEnd(), draggable: s.editDash ? 'false' : 'true', mvOn: s.wkSel === id ? 'true' : 'false', mvBg: s.wkSel === id ? t.soft : t.surface, mvBd: s.wkSel === id ? accent : t.border, mvLabel: s.wkSel === id ? '✓ gewählt – Tag antippen' : '⇄ Verschieben',
        mv: () => this.setState({ wkSel: s.wkSel === id ? null : id, weekMsg: s.wkSel === id ? '' : 'Jetzt beim Ziel-Tag auf „⤓ Hierher“ tippen.' }) });
      Object.keys(MEET).forEach(d0 => (MEET[d0] || []).forEach(([a, b]) => { if (((s.meetDay || {})[a] || d0) === iso) items.push(Object.assign({ title: a, sub: b, bg: t.surface2, fg: t.text, bd: t.border, open: () => {} }, dnd('wk:m:' + a))); }));
      TASKS.filter(x => x.mine && !x.zs && x.due === iso && !x.story && !x.kb).forEach(x => { const ch = this.chip(this.taskStatus(x), t, accent); items.push(Object.assign({ title: x.title, sub: x.proj, bg: ch.bg === t.surface ? t.surface : ch.bg, fg: ch.fg, bd: ch.bd, open: () => this.openTask(x.id, 'start') }, dnd('wk:t:' + x.id))); });
      Object.values(NODE).filter(n => n.type !== 'phase' && n.end === iso && (!(typeof EC_REAL !== 'undefined' && EC_REAL) || !['sm42', 'rl2', 'pd', 'ih'].includes(this.pkOfNode(n.id)))).forEach(n => items.push(Object.assign({ title: '◆ ' + n.name, sub: n.pd ? 'Ebene · Prüfstand Drehmoment' : (n.kindLabel || KIND[n.type].split(' /')[0]) + ' · ' + PNAME_OF[this.pkOfNode(n.id)], bg: t.surface, fg: t.text, bd: t.strong, open: () => this.openNode(n.id, 'start') }, dnd('wk:n:' + n.id))));
      const key = 'wk|' + iso, hot = s.dragOver === key;
      return { label, items, bg: hot ? t.hl : (i === 0 ? t.soft : t.surface2), bd: hot ? accent : (i === 0 ? accent : t.border), bw: hot ? '2px' : '1px', fg: i === 0 ? accentText : t.muted,
        over: this.dragOver(key), drop: this.dropOn(key, id => this.moveToDay(id, iso, label)),
        canDrop: !!s.wkSel, pick: () => { const id = this.state.wkSel; if (!id) return; this.setState({ wkSel: null }); this.moveToDay(id, iso, label); } };
    });
