
    // Lücken nach dem Gesetzten, und KI-Vorschläge aus dem Backlog
    const gaps = []; { let a = isToday ? NOW : H0; while (a < H1) { if (clash(a, 0.5)) { a += 0.5; continue; } let h = 0.5; while (a + h < H1 && !clash(a + h, 0.5)) h += 0.5; gaps.push({ a, h }); a += h; } }
    const PRIO_W = { Hoch: 0, Mittel: 1, Niedrig: 2 };
    const pool = TASKS.filter(x => x.mine && !x.zs && !x.story && !x.kb && !this.isDone(x) && !dayCands.includes(x.id) && !dPlan.some(p => p.id === x.id) && !elsewhere(x.id) && !fList.includes(x.id))
      .sort((p1, p2) => (PRIO_W[p1.prio] - PRIO_W[p2.prio]) || (D(p1.due) - D(p2.due)));
    const usedS = new Set();
    const kiSug = gaps.filter(g => g.h >= 0.5).slice(0, 3).map(g => { const gk = dIso + '|' + g.a, skip = (s.kiSkip || {})[gk] || [];
      const fit = pool.filter(x => !usedS.has(x.id) && !skip.includes(x.id)), best = fit.find(x => needOf(x.id) <= g.h) || fit[0]; if (!best) return null; usedS.add(best.id);
      const h = Math.min(needOf(best.id), g.h), dd2 = Math.round((D(best.due) - D(dIso)) / 86400000);
      return { gap: hhmm(g.a) + '–' + hhmm(g.a + g.h) + (inFokus(g.a, g.h) ? ' · deine Fokuszeit' : ' frei') + ' (' + fmtH2(g.h) + ')', title: best.title, why: (dd2 < 0 ? 'überfällig' : 'fällig in ' + dd2 + ' Tagen') + ' · Priorität ' + best.prio + ' · ' + (needOf(best.id) <= g.h ? 'passt mit ' + fmtH2(needOf(best.id)) + ' hinein' : 'braucht ' + fmtH2(needOf(best.id)) + ', ' + fmtH2(h) + ' davon heute') + ' · ' + best.proj,
        take: () => setPlan(dPlan.concat([{ id: best.id, start: g.a, h }]), 'KI-Vorschlag übernommen: „' + best.title + '“ ' + hhmm(g.a) + '–' + hhmm(g.a + h) + '.'),
        other: () => this.setState({ kiSkip: Object.assign({}, s.kiSkip, { [gk]: skip.concat([best.id]) }) }) }; }).filter(Boolean);
    const slots = []; for (let a = H0; a < H1; a += 0.5) { const key = 'dy|' + a, hot = s.dragOver === key, past = isToday && a < NOW;
      slots.push({ top: ((a - H0) * PX) + 'px', line: a % 1 ? 'dashed' : 'solid', bg: hot ? t.soft : (past ? t.surface2 : 'transparent'), aria: hhmm(a),
        over: this.dragOver(key), drop: this.dropOn(key, id => { if (typeof id === 'string' && id.indexOf('dp:') === 0) placeAt(id.slice(3), a); }), click: () => { if (s.daySel2) { placeAt(s.daySel2, a); this.setState({ daySel2: null }); } } }); }
    const fokBands = fokEv.map(f => ({ title: '🎯 Fokuszeit · Platz für Aufgaben', sub: hhmm(f.start) + '–' + hhmm(f.start + f.h) + ' · aus Outlook, für andere als beschäftigt', top: ((f.start - H0) * PX + 1) + 'px', h: (f.h * PX - 2) + 'px',
      bg: this.props.dark ? '#1F3B2A' : '#E7F5EA', fg: this.props.dark ? '#BFE6C8' : '#0E4F0E', edge: GREEN, isTask: false, isPast: false, done: () => {}, draggable: 'false', drag: () => {}, dragEnd: () => {}, cursor: 'default', shorter: () => {}, longer: () => {}, remove: () => {}, open: () => {}, aria: 'Fokuszeit', pe: 'none', left: '0px', z: '0', bstyle: 'dashed' }));
    const blocks = fokBands.concat(evs.map(e => ({ title: (e.kind === 'pause' ? '' : '📅 ') + e.title, sub: e.kind === 'pause' ? hhmm(e.start) + '–' + hhmm(e.start + e.h) : hhmm(e.start) + '–' + hhmm(e.start + e.h) + (e.where ? ' · ' + e.where : '') + ' · Outlook',
        top: ((e.start - H0) * PX + 1) + 'px', h: (e.h * PX - 2) + 'px', bg: e.kind === 'pause' ? t.track : (this.props.dark ? '#3B3A4A' : '#E8E6F4'), fg: t.text, edge: e.kind === 'pause' ? t.strong : '#5B2D90',
        isTask: false, isPast: false, done: () => {}, draggable: 'false', drag: () => {}, dragEnd: () => {}, cursor: 'default', shorter: () => {}, longer: () => {}, remove: () => {}, open: () => {}, aria: e.title, pe: 'auto', left: '6px', z: '1', bstyle: 'solid' })))
      .concat(dPlan.map(p => { const x = TASK[p.id], ts = this.taskStatus(x);
        const resize = d => () => { const nh = Math.max(0.5, p.h + d); if (p.start + nh > H1) return this.setState({ dayMsg: 'Länger geht nicht, der Arbeitstag endet um ' + hhmm(H1) + '.' }); const c = clash(p.start, nh, p.id); if (c) return this.setState({ dayMsg: 'Länger geht nicht, danach kommt „' + c + '“.' }); setPlan(dPlan.map(q => q.id === p.id ? Object.assign({}, q, { h: nh }) : q), '„' + x.title + '“ jetzt ' + hhmm(p.start) + '–' + hhmm(p.start + nh) + ' (' + (d > 0 ? '+' : '−') + '30 Min., ' + fmtH2(nh) + ').'); };
        const past = isToday && p.start + p.h <= NOW && ts !== 'erledigt';
        return { isPast: past, done: () => this.toggleDone(p.id), title: (this.bucketOf(x) === 'Fokus' ? '★ ' : '') + x.title, sub: hhmm(p.start) + '–' + hhmm(p.start + p.h) + ' (' + fmtH2(p.h) + ')' + (past ? ' · vorbei, nicht erledigt' : '') + ' · ' + x.proj, top: ((p.start - H0) * PX + 1) + 'px', h: (p.h * PX - 2) + 'px',
          bg: ts === 'erledigt' ? GREEN : (past ? '#A33F06' : accent), fg: '#FFFFFF', edge: ts === 'ueberfaellig' ? RED : '#0C3B5E', isTask: true, draggable: 'true', drag: this.dragStart('dp:' + p.id), dragEnd: this.dragEnd(), cursor: 'grab',
          pe: 'auto', left: '6px', z: '2', bstyle: 'solid', shorter: resize(-0.5), longer: resize(0.5), remove: () => setPlan(dPlan.filter(q => q.id !== p.id), '„' + x.title + '“ wieder ausgeplant.'), open: () => this.openTask(p.id, 'arbeit'), aria: x.title }; }));
    const dy = {
      kiOpen: !!s.dyKi, kiOpenA: s.dyKi ? 'true' : 'false', kiBtn: s.dyKi ? '💡 Vorschläge ausblenden' : '💡 Vorschläge für freie Lücken', kiToggle: () => this.setState({ dyKi: !this.state.dyKi }),
      days: DAYS2.map(([iso, label]) => ({ label, pressed: dIso === iso ? 'true' : 'false', ring: dIso === iso ? accent : t.border, bg: dIso === iso ? t.soft : t.surface, go: () => this.setState({ daySel: iso, dayMsg: '' }) })),
      H: ((H1 - H0) * PX) + 'px', hours: Array.from({ length: (H1 - H0) * 2 + 1 }, (_, i) => ({ label: i % 2 ? ':30' : hhmm(H0 + i / 2), top: (i * PX / 2 - 7) + 'px', fs: i % 2 ? '10px' : '11px', op: i % 2 ? '0.6' : '1' })), slots, blocks,
      showNow: isToday, nowTop: ((NOW - H0) * PX) + 'px',
      stats: 'Termine ' + fmtH2(evH) + (fokEv.length ? ' · Fokuszeit ' + fmtH2(fokH) + ' (frei für Aufgaben)' : '') + ' · eingeplant ' + fmtH2(plH) + ' · noch frei ' + fmtH2(dayLeft),
      fitText: !unplF.length ? (fList.length ? '✓ Alle Fokusaufgaben haben eine Zeit.' : 'Noch nichts im Fokus. Ziehe Aufgaben hierher oder setze sie mit ★ in den Fokus.')
        : (needF > dayLeft ? '! Dein Fokus braucht noch ' + fmtH2(needF) + ', frei sind nur ' + fmtH2(dayLeft) + '. Nimm etwas aus dem Fokus oder plane es auf Montag.' : 'Noch ' + unplF.length + ' Fokusaufgaben (' + fmtH2(needF) + ') ohne Zeit. Platz ist da: ' + fmtH2(dayLeft) + ' frei.'),
      fitColor: unplF.length && needF > dayLeft ? RED : (unplF.length ? t.text : GREEN), fitBd: unplF.length && needF > dayLeft ? RED : t.border,
      hasMsg: !!s.dayMsg, msg: s.dayMsg || '',
      todo: dayCands.map(id => { const x = TASK[id], inFo = fList.includes(id), cr = carry(id); return { title: x.title, note: cr.note || '', hasNote: !!cr.note, sub: (inFo ? '★ Fokus · ' : 'fällig ' + fmt(D(x.due)) + ' · ') + fmtH2(hOf(id)) + ' · ' + x.proj, ring: s.daySel2 === id ? accent : (inFo ? accent : t.border), bg: s.daySel2 === id ? t.soft : t.surface,
        drag: this.dragStart('dp:' + id), dragEnd: this.dragEnd(), pick: () => this.setState({ daySel2: s.daySel2 === id ? null : id, dayMsg: s.daySel2 === id ? '' : 'Jetzt eine Uhrzeit in der Zeitachse anklicken.' }), auto: () => placeAuto(id), autoLabel: 'Nächste freie Zeit für ' + x.title }; }),
      hasTodo: dayCands.length > 0, noTodo: dayCands.length === 0, kiSug, hasKi: kiSug.length > 0, noKi: kiSug.length === 0, kiNote: gaps.length ? 'Gesetzt sind deine Fokus- und fälligen Aufgaben. Für die restlichen Lücken schlägt die KI auf dem Cockpit-Server Aufgaben aus deinem Backlog vor.' : 'Der Tag ist voll, keine Lücke mehr frei.',
      autoAll: () => { let plan = dPlan.slice(); const miss = [], cut = []; unplF.forEach(id => { const h = hOf(id), a = firstFree(h, plan, id); if (a !== null) { plan = plan.concat([{ id, start: a, h }]); return; }
          const g = bestGap(plan, id); if (g) { plan = plan.concat([{ id, start: g.a, h: g.h }]); cut.push(TASK[id].title + ' (' + fmtH2(g.h) + ' von ' + fmtH2(h) + ')'); } else miss.push(TASK[id].title); });
        if (!unplF.length) return this.setState({ dayMsg: 'Alle Fokusaufgaben haben schon eine Zeit.' });
        setPlan(plan, (unplF.length - miss.length) + ' Fokusaufgaben in freie Zeiten gelegt, Fokuszeit zuerst.' + (cut.length ? ' Gekürzt, Rest am Montag: ' + cut.join(', ') + '.' : '') + (miss.length ? ' Kein Platz mehr für: ' + miss.join(', ') + '.' : '')); },
      toOutlook: () => (window.ecDesktop && typeof ecDayToOutlook === 'function') ? ecDayToOutlook(this, dPlan, dIso) : this.setState({ dayMsg: ((typeof EC_REAL !== 'undefined' && EC_REAL) && dPlan.length) ? 'In Outlook eintragen geht in der Desktop-App (Einstellungen › Kalender und KI).' : dPlan.length ? dPlan.length + ' Blöcke würden als „Fokuszeit“ in deinen Outlook-Kalender eingetragen. Kollegen sähen dich dort als beschäftigt, Inhalte bleiben privat. (Vorschau: simuliert, hier ist kein Outlook angebunden.)' : 'Noch nichts eingeplant.' })
    };

