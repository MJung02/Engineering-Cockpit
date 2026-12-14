
    // Übertrag: an anderen Tagen eingeplant? Dann hier nur zeigen, wenn dort nicht geschafft oder ein Rest offen ist.
    const nowOf = iso => (iso < TODAY_ISO ? 99 : (iso === TODAY_ISO ? NOW : -1));
    const elsewhere = id => { let info = null; Object.keys(s.dayPlan || {}).filter(d => d !== dIso).forEach(d => (s.dayPlan[d] || []).filter(p => p.id === id).forEach(p => { info = info || []; info.push(Object.assign({ day: d }, p)); })); return info; };
    const carry = id => { const ps = elsewhere(id); if (!ps) return { show: true, note: '' }; if (ps.some(p => p.day > dIso)) return { show: false };
      if (this.isDone(TASK[id])) return { show: false };
      const dayL = d => (DAYS2.find(x => x[0] === d) || [d, fmt(D(d))])[1].replace('Heute, ', '');
      const missed = ps.filter(p => p.start + p.h <= nowOf(p.day)), planned = ps.reduce((a, p) => a + p.h, 0), rest = needOf(id) - planned;
      if (missed.length) return { show: true, note: '↻ ' + dayL(missed[0].day) + ' ' + hhmm(missed[0].start) + '–' + hhmm(missed[0].start + missed[0].h) + ' nicht geschafft', rest: null };
      if (rest > 0) return { show: true, note: '↻ Rest ' + fmtH2(rest) + ' von ' + dayL(ps[0].day), rest };
      return { show: false }; };
    const hOf = id => { const old = dPlan.find(p => p.id === id); if (old) return old.h; const c = carry(id); return c && c.rest ? c.rest : needOf(id); };
    const firstFree = (h, plan, skipId) => { const st0 = isToday ? NOW : H0, cand = []; for (let a = st0; a + h <= H1; a += 0.5) cand.push(a); const pref = cand.filter(a => fokEv.some(f => a < f.start + f.h && a + h > f.start)); for (const a of pref.concat(cand)) if (!clash(a, h, skipId, plan)) return a; return null; };
    const bestGap = (plan, skipId) => { let best = null; for (let a = isToday ? NOW : H0; a + 0.5 <= H1; a += 0.5) { if (clash(a, 0.5, skipId, plan)) continue; let h = 0.5; while (a + h + 0.5 <= H1 && !clash(a, h + 0.5, skipId, plan)) h += 0.5; if (!best || h > best.h) best = { a, h }; } return best; };
    const setPlan = (list, msg) => this.setState({ dayPlan: Object.assign({}, this.state.dayPlan, { [dIso]: list }), dayMsg: msg });
    const placeAt = (id, a) => { const x = TASK[id]; if (!x) return; const h = hOf(id);
      if (a + h > H1) return this.setState({ dayMsg: '„' + x.title + '“ braucht ' + fmtH2(h) + ' und passt ab ' + hhmm(a) + ' nicht mehr in den Tag.' });
      if (isToday && a < NOW) return this.setState({ dayMsg: 'Es ist schon nach ' + hhmm(a) + '. Wähle eine spätere Zeit.' });
      const c = clash(a, h, id); if (c) return this.setState({ dayMsg: hhmm(a) + '–' + hhmm(a + h) + ' überschneidet sich mit „' + c + '“. Nimm eine andere Zeit oder plane die Aufgabe kürzer.' });
      setPlan(dPlan.filter(p => p.id !== id).concat([{ id, start: a, h }]), '„' + x.title + '“ von ' + hhmm(a) + ' bis ' + hhmm(a + h) + ' eingeplant.'); };
    const placeAuto = id => { const rest = dPlan.filter(p => p.id !== id), a = firstFree(hOf(id), rest, id); if (a !== null) return placeAt(id, a);
      const g = bestGap(rest, id); if (!g) return this.setState({ dayMsg: 'Heute ist keine Zeit mehr frei für „' + TASK[id].title + '“. Plane sie auf Montag.' });
      setPlan(rest.concat([{ id, start: g.a, h: g.h }]), '„' + TASK[id].title + '“ braucht ' + fmtH2(hOf(id)) + ', am Stück frei sind nur ' + fmtH2(g.h) + ': ' + hhmm(g.a) + '–' + hhmm(g.a + g.h) + ' eingeplant, den Rest am Montag.'); };
    const fokH = fokEv.reduce((a, f) => a + f.h - evs.filter(e => e.start < f.start + f.h && e.start + e.h > f.start).reduce((x, e) => x + Math.min(e.start + e.h, f.start + f.h) - Math.max(e.start, f.start), 0), 0);
    const evH = evs.reduce((a, e) => a + e.h, 0), plH = dPlan.reduce((a, p) => a + p.h, 0), dayLeft = Math.max(0, H1 - (isToday ? NOW : H0) - evs.filter(e => e.start >= (isToday ? NOW : H0)).reduce((a, e) => a + e.h, 0) - dPlan.reduce((a, p) => a + p.h, 0));
    const unplF = fList.filter(id => !dPlan.some(p => p.id === id)), needF = unplF.reduce((a, id) => a + hOf(id), 0);
    const carriedIds = Object.keys(s.dayPlan || {}).filter(d => d < dIso).reduce((a, d) => a.concat((s.dayPlan[d] || []).map(p => p.id)), []);
    const dayCands = Array.from(new Set(fList.concat(TASKS.filter(x => x.mine && !x.zs && !x.story && !x.kb && !this.isDone(x) && D(x.due) <= D(dIso) && !fList.includes(x.id)).map(x => x.id)).concat(carriedIds)))
      .filter(id => TASK[id] && !this.isDone(TASK[id]) && !dPlan.some(p => p.id === id) && carry(id).show);