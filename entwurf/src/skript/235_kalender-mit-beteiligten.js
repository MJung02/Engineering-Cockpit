
    // Kalender mit Beteiligten
    const calSel = s.calP[mvCtx] || null;
    const calOwners = uniq(ctxTasks.map(ownerOf)).sort();
    const calPeople = [{ label: 'Alle', ini: '∗', av: t.strong, title: 'Alle Beteiligten', pressed: !calSel ? 'true' : 'false', ring: !calSel ? accent : t.border, bg: !calSel ? t.soft : t.surface, go: () => { const o = Object.assign({}, s.calP); o[mvCtx] = null; this.setState({ calP: o }); } }]
      .concat(calOwners.map(p => ({ label: nm(p), ini: ecIni(p), av: ecAv(p, accent), title: ctxTasks.filter(x => ownerOf(x) === p).length + ' Aufgaben', pressed: calSel === p ? 'true' : 'false', ring: calSel === p ? accent : t.border, bg: calSel === p ? t.soft : t.surface,
        go: () => { const o = Object.assign({}, s.calP); o[mvCtx] = calSel === p ? null : p; this.setState({ calP: o }); } })));
    const calOff = s.calOff || 0, calMo = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - ((TODAY.getDay() + 6) % 7) - 7 + calOff * 28);
    // sechs Wochen ab Montag der Vorwoche (eine Woche Rückblick, fünf voraus); ‹ › blättern um je vier Wochen
    const C0 = calMo, CAL_CAP = 6, calArb = mvCtx === 'arbeit';
    const calMoveTo = (id, iso) => { if (!/^calt:/.test(String(id))) return; const tid = String(id).slice(5), x = TASK[tid]; if (!x) return; if (calArb && this.dueRule(x, null).proj) return this.setPlan(tid, iso); this.changeDue(tid, iso); };
    const calBalance = () => { const mine = ctxTasks.filter(x => ownerOf(x) === 'Du' && !x.zs && !this.isDone(x)), est3 = x => EST[x.id] || x.est || 1, plan = Object.assign({}, this.state.planOv), load = {}, pr = { Niedrig: 0, Mittel: 1, Hoch: 2 };
      const pOf = x => plan[x.id] || x.due; mine.forEach(x => { load[pOf(x)] = (load[pOf(x)] || 0) + est3(x); });
      const days = Array.from({ length: 42 }, (_, i) => new Date(C0.getFullYear(), C0.getMonth(), C0.getDate() + i)).filter(d => d.getDay() !== 0 && d.getDay() !== 6 && d >= TODAY).map(isoD);
      let moved = 0, stuck = 0, late = 0; days.forEach(iso => { if ((load[iso] || 0) <= CAL_CAP) return;
        mine.filter(x => pOf(x) === iso).sort((a, b) => ((pr[a.prio] || 1) - (pr[b.prio] || 1)) || (a.due < b.due ? 1 : -1)).forEach(x => { if ((load[iso] || 0) <= CAL_CAP) return; const e3 = est3(x);
          const room = d2 => (load[d2] || 0) + e3 <= CAL_CAP, tgt = days.find(d2 => d2 > iso && d2 <= x.due && room(d2)) || days.find(d2 => d2 < iso && room(d2)) || (x.due < iso ? days.find(d2 => d2 > iso && room(d2)) : null);
          if (!tgt) { stuck++; return; } if (x.due < tgt) late++; if (this.dueRule(x, null).proj) plan[x.id] = tgt; else { x.due = tgt; delete plan[x.id]; } load[iso] -= e3; load[tgt] = (load[tgt] || 0) + e3; moved++; }); });
      this.setState({ planOv: plan, rev: (this.state.rev || 0) + 1, calMsg: moved ? '⚖ ' + moved + ' Aufgaben auf Tage mit Luft verteilt' + (late ? ', ' + late + ' davon sind schon überfällig und bekommen den nächsten freien Tag' : ', jeweils vor ihrer Fälligkeit') + '. Fälligkeiten im Projekt bleiben gleich.' + (stuck ? ' ' + stuck + ' passen vor ihrer Fälligkeit nirgends mehr hin: Termin verschieben (mit Freigabe) oder abgeben.' : '') : (stuck ? stuck + ' Aufgaben passen nicht mehr vor ihre Fälligkeit: Termin verschieben (mit Freigabe) oder abgeben.' : 'Kein Tag hat mehr als ' + CAL_CAP + ' h. Nichts zu verteilen.') }); };
    const calPl = mvPk ? (PL_OF[mvPk] || 'Du') : 'Du', calTol = mvPk ? this.dueTolOf(mvPk) : 3;
    const mvCal = Array.from({ length: 42 }, (_, i) => {
      const d = new Date(C0.getFullYear(), C0.getMonth(), C0.getDate() + i), iso = isoD(d), isToday = +d === +TODAY, wk = d.getDay() === 0 || d.getDay() === 6;
      const dayK = 'cald|' + mvCtx + '|' + iso, dayOf = x => (calArb ? this.planOf(x) : x.due);
      const items = ctxTasks.filter(x => dayOf(x) === iso && (!calSel || ownerOf(x) === calSel || this.coOf(x).includes(calSel))).map(x => { const c = this.chip(this.taskStatus(x), t, accent), o = ownerOf(x), co2 = this.coOf(x), rq = ((s.dueReq || {})[x.id] || {}).st === 'offen', moved = calArb && this.planOf(x) !== x.due, pick = s.calPick === x.id;
        return { ctx: 't:' + x.id, label: (x.zs ? '⏸ ' : '') + (rq ? '⏳ ' : '') + x.title + (co2.length ? ' (+' + co2.length + ')' : '') + (moved ? ' · fällig ' + fmt(D(x.due)) : ''), title: x.title + ' · ' + [o].concat(co2).map(nm).join(', ') + ' · ' + c.label + (moved ? ' · eingeplant ' + fmt(D(iso)) + ', fällig ' + fmt(D(x.due)) : '') + (rq ? ' · Verschiebung beantragt' : ''), bg: c.bg, fg: c.fg, bd: pick ? accent : c.bd, ini: ecIni(o), av: ecAv(o, accent),
          drag: this.dragStart('calt:' + x.id), dragEnd: this.dragEnd(), open: s.calMove ? () => this.setState({ calPick: x.id, calMsg: '„' + x.title + '“ ausgewählt. Jetzt beim Zieltag auf „⇣ hierher“ tippen.' }) : () => this.openTask(x.id, mvFrom) }; })
        .concat(ctxMs.filter(n => n.end === iso && (!calSel || n.owner === calSel)).map(n => { const c = this.chip(this.nodeStatus(n), t, accent); return { ctx: 'n:' + n.id, label: '◆ ' + n.name, title: n.name + ' · ' + nm(n.owner) + ' · ' + c.label + ' · Termin im Gantt ändern', bg: t.soft, fg: t.text, bd: c.bd, ini: ecIni(n.owner), av: ecAv(n.owner, accent), drag: () => {}, dragEnd: () => {}, open: () => this.openNode(n.id, mvFrom) }; }));
      const hrs = wk || !calArb ? 0 : ctxTasks.filter(x => ownerOf(x) === 'Du' && !x.zs && !this.isDone(x) && this.planOf(x) === iso).reduce((a, x) => a + (EST[x.id] || x.est || 1), 0);
      const qk = 'cal|' + mvCtx + '|' + iso, ad = s.qa === qk;
      return { over: this.dragOver(dayK), drop: this.dropOn(dayK, id => calMoveTo(id, iso)), ol: s.dragOver === dayK ? '2px dashed ' + accent : 'none', canPick: !!s.calMove && !!s.calPick, pick: () => { const id = this.state.calPick; this.setState({ calPick: null }); calMoveTo('calt:' + id, iso); },
        load: hrs ? (Math.round(hrs * 10) / 10).toLocaleString('de-DE') + ' h' : '', loadC: hrs > CAL_CAP ? '#C50F1F' : t.muted, loadTitle: hrs > CAL_CAP ? 'Mehr als ' + CAL_CAP + ' h eingeplant: verteilen' : 'Eingeplante Stunden',
        label: fmt(d), adding: ad, add: () => this.setState({ qa: qk, qaText: '' }), save: qaSave(qk, { proj: qaProj(null), due: iso, owner: calSel || 'Du' }), num: d.getDate() === 1 ? d.getDate() + '. ' + ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'][d.getMonth()] : String(d.getDate()), items,
        bg: isToday ? t.soft : (wk ? t.surface2 : t.surface), bd: isToday ? '2px solid ' + accent : '1px solid ' + t.border, fw: isToday ? 800 : 600, numColor: isToday ? accentText : (d < TODAY ? t.muted : t.text) };
    });
    const CAL_MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    const calEnd = new Date(C0.getFullYear(), C0.getMonth(), C0.getDate() + 41);
    const calTitle = C0.getDate() + '. ' + CAL_MON[C0.getMonth()] + (C0.getFullYear() !== calEnd.getFullYear() ? ' ' + C0.getFullYear() : '') + ' bis ' + calEnd.getDate() + '. ' + CAL_MON[calEnd.getMonth()] + ' ' + calEnd.getFullYear();
    const calNav = { calTitle, calAtToday: calOff === 0 ? 'true' : 'false', calPrev: () => this.setState({ calOff: calOff - 1 }), calNext: () => this.setState({ calOff: calOff + 1 }), calToday: () => this.setState({ calOff: 0 }) };

