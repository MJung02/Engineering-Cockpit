
    // Zusatzkacheln mit echten Daten
    const dOpt = s.dOpt || {}, optOf = (k, d) => (dOpt[k] !== undefined ? dOpt[k] : d);
    const gates = Object.values(NODE).filter(n => (n.type === 'gate' || n.msPoint) && !n.done && (!(typeof EC_REAL !== 'undefined' && EC_REAL) || (s.uprojs || []).some(u => u.key === this.pkOfNode(n.id))));  // im Echtbetrieb nur Meilensteine eigener Projekte, nie Beispieldaten
    const certAll = [].concat(...Object.keys(TEAMS).map(k => TEAMS[k].certs.map(c => ({ name: c[0], cert: c[1], until: c[2], team: TEAMS[k].name }))));
    const XW = {
      termine: { icon: '📅', title: 'Termine heute', desc: 'Outlook-Termine des Tages, Fokuszeit grün', opts: null,
        rows: () => (OUTLOOK[TODAY_ISO] || []).map(([st, h, title, where, kind]) => ({ label: st + ' ' + title, sub: where + ' · ' + fmtH2(h), val: kind === 'fokus' || /fokus/i.test(title) ? 'frei für Aufgaben' : '', color: kind === 'fokus' || /fokus/i.test(title) ? GREEN : '#8764B8', go: () => this.setState({ screen: 'arbeit', arbTab: 'tag' }) })), empty: 'Heute keine Termine.' },
      teamein: { icon: '👥', title: 'Team-Eingang', desc: 'Offene Aufgaben eines Teams', optLabel: 'Team', opts: Object.keys(TEAMS).map(k => [k, TEAMS[k].name]), def: 'automatisierung',
        rows: o => TEAMS[o].inbox.concat((s.teamAdd || {})[o] || []).filter(it => !s.claimed[it.id]).map(it => ({ label: it.title, sub: it.type + ' · ' + it.needs, val: 'fällig ' + it.due, color: it.typeBg, go: () => this.setState({ screen: 'teams', team: o, tpH: 'woche', tpSel: it.id }) })), empty: '✓ Nichts offen.' },
      meilen: { icon: '◆', title: 'Meilensteine und Gates', desc: 'Was in den nächsten Tagen ansteht', optLabel: 'Zeitraum', opts: [[14, '14 Tage'], [30, '30 Tage'], [90, '90 Tage']], def: 30,
        rows: o => gates.filter(n => dd(TODAY, D(n.end)) >= -7 && dd(TODAY, D(n.end)) <= o).sort((x, y) => (x.end < y.end ? -1 : 1)).map(n => { const dl = dd(TODAY, D(n.end)); return { label: (n.msPoint ? '◆ ' : '◈ ') + n.name, sub: (n.owner || '') + ' · ' + fmt(D(n.end)), val: dl < 0 ? 'überfällig' : (dl === 0 ? 'heute' : 'in ' + dl + ' T.'), color: dl < 0 ? RED : (dl <= 7 ? '#A33F06' : accent), go: () => this.setState({ panel: { kind: 'node', id: n.id, from: 'start' }, akMsg: '' }) }; }), empty: 'Nichts in diesem Zeitraum.' },
      zert: { icon: '🎓', title: 'Zertifikate laufen ab', desc: 'Schulungen und Berechtigungen aller Teams', optLabel: 'Ablauf in', opts: [[60, '60 Tage'], [180, '6 Monate'], [365, '1 Jahr']], def: 180,
        rows: o => certAll.filter(c => dd(TODAY, D(c.until)) <= o).sort((x, y) => (x.until < y.until ? -1 : 1)).map(c => { const dl = dd(TODAY, D(c.until)); return { label: c.name + ': ' + c.cert, sub: 'Team ' + c.team, val: dl + ' Tage', color: dl <= 30 ? RED : (dl <= 60 ? '#A33F06' : GREEN), go: () => this.setState({ screen: 'teams' }) }; }), empty: 'Nichts läuft ab.' },
      kivor: { icon: '✨', title: 'KI-Vorschläge', desc: 'Entwürfe und Wissens-Vorschläge, die auf dich warten', opts: null,
        rows: () => [{ label: 'Entwürfe für Mails und Termine', sub: 'im Posteingang, einer nach dem anderen', val: '›', color: '#5B2D90', go: () => this.setState({ screen: 'eingang' }) }, { label: 'Wissen und Vorlagen pflegen', sub: 'Lessons Learned, Technik-Gedächtnis', val: '›', color: '#5B2D90', go: () => this.setState({ screen: 'wissen' }) }], empty: '' },
      portfolio: { icon: '🚦', title: 'Portfolio-Ampel', desc: 'Alle eigenen Projekte mit Ampel für Termin, Kosten und Qualität: Rot zuerst, dann Gelb, dann nach dem nächsten Meilenstein', optLabel: 'Anzeigen', opts: [['top', 'Wichtigste'], ['alle', 'Alle']], def: 'top',
        rows: o => { const N = 6, dk = r => r.nextD || '9999', srt = portAll.slice().sort((a, b) => (b.stufe - a.stufe) || (dk(a) < dk(b) ? -1 : (dk(a) > dk(b) ? 1 : 0)) || (a.rank - b.rank)), cn = [0, 1, 2].map(k => portAll.filter(r => r.stufe === k).length);
          const rowP = p => { const rot = p.amps.filter(a => a.val === 'rot'), worst = [GREEN, '#8A5A00', RED][p.stufe];
            return { label: p.name, sub: p.amps.map(a => a.long).join(' · ') + (p.gap ? ' · ' + p.gap + ' h/Wo fehlen' : ''), val: rot.length ? '! ' + rot.length + ' kritisch' : (p.stufe === 1 ? '▲ ' + (p.gap ? 'Kapazität' : 'Budget') : '✓ im Plan'), color: worst, go: () => (p.open ? p.open() : null) }; };
          if (!srt.length) return [];
          const alle = () => this.setState({ dOpt: Object.assign({}, this.state.dOpt, { portfolio: 'alle' }) });
          const kopf = { label: srt.length + (srt.length === 1 ? ' Projekt' : ' Projekte') + ' · ' + cn[2] + ' rot · ' + cn[1] + ' gelb · ' + cn[0] + ' grün', sub: 'Klick öffnet das Portfolio mit Filter und Sortierung', val: '', color: accentText, go: () => this.setState({ screen: 'berichte', rview: 'portfolio' }) };
          const show = o === 'alle' ? srt : srt.filter(r => r.stufe > 0).slice(0, N), rest = srt.length - show.length;
          const out = [kopf].concat(show.map(rowP));
          if (!show.length) out.push({ label: 'Alles im Plan', sub: 'Kein Projekt ist rot oder gelb.', val: '✓', color: GREEN, go: alle });
          if (rest > 0) out.push({ label: '+ ' + rest + ' weitere anzeigen', sub: 'alle Projekte in der Kachel', val: '', color: accentText, go: alle });
          return out; }, empty: 'Noch keine Projekte. Lege eins unter „Projekte“ an.' },
      notiz: { icon: '📝', title: 'Notiz', desc: 'Freier Text, nur für dich', opts: null, note: true, rows: () => [], empty: '' }
    };
    const dashX = (s.dExtra || []).filter(k => XW[k]).map(k => { const w = XW[k], sz = s.dSize[k] !== undefined ? s.dSize[k] : 0, hot = s.dragOver === 'dash|' + k, o = optOf(k, w.def), rows = w.rows(o);
      const setSize = d => () => this.setState({ dSize: Object.assign({}, s.dSize, { [k]: Math.max(0, Math.min(DSIZES.length - 1, sz + d)) }) });
      return Object.assign({ key: k, icon: w.icon, title: w.title + (w.opts ? ' · ' + (w.opts.find(x => x[0] === o) || ['', ''])[1] : ''), order: s.dOrder.indexOf(k), flex: DSIZES[sz][0], sizeLabel: DSIZES[sz][1], border: hot ? '3px solid ' + accent : wBorder,
        draggable: s.editDash ? 'true' : 'false', start: s.editDash ? this.dragStart('w:' + k) : noop, over: s.editDash ? this.dragOver('dash|' + k) : noop,
        drop: s.editDash ? this.dropOn('dash|' + k, id => { if (typeof id !== 'string' || id.indexOf('w:') !== 0) return; const from = id.slice(2); if (from === k) return; const or = s.dOrder.filter(x => x !== from); or.splice(or.indexOf(k), 0, from); this.setState({ dOrder: or }); }) : noop,
        smaller: setSize(-1), wider: setSize(1), remove: () => this.setState({ dExtra: s.dExtra.filter(x => x !== k), dOrder: s.dOrder.filter(x => x !== k), dashMsg: '„' + w.title + '“ entfernt.' }),
        hasOpts: !!w.opts, optOpen: s.dOptOpen === k ? 'true' : 'false', showOpts: !!w.opts && (s.dOptOpen === k || s.editDash), optToggle: () => this.setState({ dOptOpen: s.dOptOpen === k ? null : k }), optLabel: w.optLabel || '',
        opts: (w.opts || []).map(([v, l]) => ({ label: l, pressed: o === v ? 'true' : 'false', ring: o === v ? accent : t.border, bg: o === v ? t.soft : t.surface, go: () => this.setState({ dOpt: Object.assign({}, s.dOpt, { [k]: v }) }) })),
        isNote: !!w.note, note: s.dNote || '', setNote: e => this.setState({ dNote: e && e.target ? e.target.value : '' }),
        rows, empty: !w.note && rows.length === 0, emptyText: w.empty }, dCommon(k)); });
    // Firmenkonten mit mehreren eigenen Projekten bekommen die Portfolio-Ampel einmalig von selbst (danach wie jede Kachel änderbar); Privatkonten nicht
    if ((typeof EC_REAL !== 'undefined' && EC_REAL) && typeof window !== 'undefined' && window.EC_FIRMA && !s.dPortSeen && !this._portAuto && s.screen === 'start' && (s.uprojs || []).filter(u => u && !u.archived && !(((s.psetBy || {})[u.key]) || {}).archived).length >= 2) {
      this._portAuto = true; setTimeout(() => { const st = this.state; if (st.dPortSeen) return; const ord = (st.dOrder || []).filter(x => x !== 'portfolio'), at = ord.indexOf('aufgaben') + 1; ord.splice(at, 0, 'portfolio');
        this.setState({ dPortSeen: true, dExtra: (st.dExtra || []).includes('portfolio') ? st.dExtra : (st.dExtra || []).concat(['portfolio']), dOrder: ord, dSize: Object.assign({}, st.dSize, { portfolio: 2 }) }); }, 0); }
    const addX = k => () => this.setState({ dExtra: (s.dExtra || []).concat([k]), dOrder: s.dOrder.filter(x => x !== k).concat([k]), dashMsg: '„' + XW[k].title + '“ hinzugefügt, ganz unten. Mit ◀ oder Ziehen nach vorne holen.' });
    const paletteItems = DKEYS.filter(k => s.dHidden[k]).map(k => ({ label: '↺ ' + DTITLE[k], desc: 'Wieder einblenden', go: () => { const o = Object.assign({}, s.dHidden); delete o[k]; this.setState({ dHidden: o }); } }))
      .concat(Object.keys(XW).filter(k => !(s.dExtra || []).includes(k)).map(k => ({ label: '+ ' + XW[k].icon + ' ' + XW[k].title, desc: XW[k].desc, go: addX(k) })));
    const DLAY = EC_DLAY;  // Layouts stehen in 04_startfragen.js (auch für die Startfragen)
    const dashLayouts = Object.keys(DLAY).filter(k => k !== 'std').map(k => ({ label: DLAY[k][0], desc: DLAY[k][1], go: () => this.setState(Object.assign({ dashMsg: 'Layout „' + DLAY[k][0] + '“ geladen. Alles lässt sich weiter anpassen.' }, DLAY[k][2])) }));
    const dashReset = () => this.setState(Object.assign({ dashMsg: 'Zurückgesetzt auf Standard.' }, DLAY.std[2]));
