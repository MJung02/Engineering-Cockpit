
    // Personen (Auslastung je Woche, Aufgaben per Ziehen neu zuweisen)
    const WEEKS = (typeof EC_REAL !== 'undefined' && EC_REAL) ? this.repWeeks(6).map(w => ['KW ' + w.kw, w.a]) : [['KW 46', '2026-11-09'], ['KW 47', '2026-11-16'], ['KW 48', '2026-11-23'], ['KW 49', '2026-11-30'], ['KW 50', '2026-12-07'], ['KW 51', '2026-12-14']];
    const weekOf = x => { const d = D(x.due); if (d < D(WEEKS[1][1])) return 0; for (let j = WEEKS.length - 1; j >= 0; j--) if (d >= D(WEEKS[j][1])) return d < new Date(D(WEEKS[j][1]).getTime() + 7 * DAY) ? j : -1; return -1; };
    const shareOf = p => this.shareOf(mvPk, p).anteil;
    const people = uniq(ctxTasks.map(ownerOf).concat(ctxTasks.reduce((a, x) => a.concat(this.coOf(x)), []))).sort((a, b) => (a === 'Du' ? -1 : (b === 'Du' ? 1 : a.localeCompare(b))));
    const peRows = people.map(p => {
      const partOf = x => estOf(x) / (1 + this.coOf(x).length);
      const open = ctxTasks.filter(x => (ownerOf(x) === p || this.coOf(x).includes(p)) && !x.zs && !this.isDone(x)).sort(byDue), cap = shareOf(p) * PLAN_H, key = mvCtx + '|pe|' + p, hot = s.dragOver === key;
      const cells = WEEKS.map(([kw], j) => { const h = Math.round(open.filter(x => weekOf(x) === j).reduce((a, x) => a + partOf(x), 0) * 10) / 10, r = cap ? h / cap : 0;
        return { label: h ? h.toLocaleString('de-DE') + ' h' : '–', bg: !h ? t.surface2 : (r > 1 ? RED : (r > 0.8 ? '#A33F06' : accent)), fg: h ? '#FFFFFF' : t.muted, title: nm(p) + ' ' + kw + ': ' + h.toLocaleString('de-DE') + ' h von ' + cap.toLocaleString('de-DE') + ' h Anteil' }; });
      const skill = mvPk === 'ih' ? (IH_SKILL[p] ? ' · ' + IH_SKILL[p] : '') : '';
      const qkP = 'pe|' + mvCtx + '|' + p, adP = s.qa === qkP;
      return { adding: adP, notAdding: !adP, add: () => this.setState({ qa: qkP, qaText: '' }), save: qaSave(qkP, { proj: qaProj(null), owner: p, due: s.qaDue || ecDatumOder('2026-11-27', 7) }), name: nm(p), ini: ecIni(p), av: ecAv(p, accent), sub: (mvProj ? (this.shareOf(mvPk, p).gesetzt ? 'Anteil ' + Math.round(shareOf(p) * 100) + ' %' : 'Anteil nicht eingetragen, gerechnet mit 50 %') + ' = ' + cap.toLocaleString('de-DE') + ' h/Woche' : '') + skill,
        cells, total: (Math.round(open.reduce((a, x) => a + partOf(x), 0) * 10) / 10).toLocaleString('de-DE') + ' h', bg: hot ? t.soft : 'transparent', bd: hot ? accent : t.border, bdStyle: hot ? 'dashed' : 'solid',
        over: this.dragOver(key), drop: this.dropOn(key, id => { if (ownerOf(TASK[id]) !== p) this.reassign(id, p); }),
        tasks: open.map(x => { const c = this.chip(this.taskStatus(x), t, accent); return { label: (ownerOf(x) === p ? '' : '👥 ') + x.title + ' · ' + (Math.round(partOf(x) * 10) / 10).toLocaleString('de-DE') + ' h', title: x.title + ' · fällig ' + fmt(D(x.due)), bg: c.bg === t.surface ? t.surface2 : c.bg, fg: c.fg, bd: c.bd, open: () => this.openTask(x.id, mvFrom), drag: this.dragStart(x.id), dragEnd: this.dragEnd() }; }) };
    });
    // Kapazitätsabgleich (REQ-RES-009 bis -011): erst Vorschlag, dann ganz oder teilweise übernehmen; übernehmen darf die Projektleitung
    const abgl = (() => {
      const st0 = s.abgl && s.abgl.pk === mvPk ? s.abgl : null, fertig = st0 && st0.fertig ? st0.fertig : '', st = fertig ? null : st0, kann = this.cfKann(mvPk), F = iso => fmt(D(iso)), fix = s.dueFix || {};
      const rechnen = (extra) => { const r = ecAbgleich(ecAbgleichDaten(this, mvPk, 12, extra && extra.dueFix)); this.setState(Object.assign({ abgl: { pk: mvPk, moves: r.moves.map(m => Object.assign({ on: true }, m)), konflikte: r.konflikte, vorher: r.ueberVorher, nachher: r.ueberNachher } }, extra || {})); };
      const festIds = Object.keys(fix).filter(id => fix[id] && TASK[id] && TASK[id].proj === this.pnm(mvPk) && !this.isDone(TASK[id]));
      const setze = (id, on) => { const d = Object.assign({}, this.state.dueFix || {}); if (on) d[id] = true; else delete d[id]; return d; };
      const mv = st ? st.moves : [], an = mv.filter(m => m.on).length;
      return { show: mvProj && mvCtx !== 'ihp', offen: !!st, zu: !st, kann, hatFertig: !!fertig, fertig, nicht: !kann,
        intro: 'Schiebt Aufgaben in spätere Wochen, bis niemand über seinem Anteil liegt: niedrige Priorität zuerst, nie hinter den Meilenstein. Überfällige, feste und Aufgaben auf dem kritischen Pfad bleiben. Erst kommt ein Vorschlag.',
        start: () => rechnen(),
        leer: !!st && !mv.length && !st.konflikte.length, leerTxt: 'Niemand liegt über seinem Anteil. Nichts zu verschieben.',
        sum: st && (mv.length || st.konflikte.length) ? (mv.length ? mv.length + (mv.length === 1 ? ' Verschiebung' : ' Verschiebungen') : 'Keine Verschiebung möglich') + ' · Wochen über dem Anteil: vorher ' + st.vorher + ', danach ' + st.nachher : '',
        rows: mv.map(m => ({ on: m.on ? 'true' : 'false', mark: m.on ? '✓' : '', bg: m.on ? GREEN : t.surface, bd: m.on ? GREEN : t.strong, titel: m.titel, aria: 'Übernehmen: ' + m.titel,
          wer: m.wer.map(nm).join(', '), termin: F(m.alt) + ' → ' + F(m.neu), grund: m.wer.length === 1 && m.grund.indexOf(m.wer[0] + ' ') === 0 ? m.grund.slice(m.wer[0].length + 1) : m.grund,
          toggle: () => this.setState({ abgl: Object.assign({}, this.state.abgl, { moves: this.state.abgl.moves.map(z => (z.id === m.id ? Object.assign({}, z, { on: !z.on }) : z)) }) }),
          open: () => this.openTask(m.id, mvFrom),
          festLabel: 'Termin fest', festAria: 'Termin von ' + m.titel + ' festhalten, nicht verschieben',
          fest: () => { if (!kann) return this.setState({ pMsg: 'Termine festhalten darf die Projektleitung.' }); rechnen({ dueFix: setze(m.id, true) }); } })),
        hatKonf: !!st && st.konflikte.length > 0,
        konf: (st ? st.konflikte : []).map(k => ({ titel: nm(k.wer) + ', KW ' + k.kw + ': ' + k.h.toLocaleString('de-DE') + ' h von ' + k.kap.toLocaleString('de-DE') + ' h', text: k.text })),
        hatMv: mv.length > 0, an: an, uebLabel: mv.length === 1 ? (an ? 'Übernehmen' : 'Nichts ausgewählt') : an === mv.length ? 'Alle ' + an + ' übernehmen' : an + ' von ' + mv.length + ' übernehmen', uebDis: !kann || !an,
        uebernehmen: () => { if (!kann) return this.setState({ pMsg: 'Den Abgleich übernimmt die Projektleitung.' }); const sel = (this.state.abgl.moves || []).filter(m => m.on);
          const fest = this.state.dueFix || {}; let n = 0; sel.forEach(m => { if (TASK[m.id] && TASK[m.id].due === m.alt && !fest[m.id]) { this.changeDue(m.id, m.neu); n++; } });
          this.setState({ abgl: { pk: mvPk, fertig: '✓ ' + n + (n === 1 ? ' Termin' : ' Termine') + ' verschoben. Steht im Verlauf der Aufgaben; die Bearbeiter sehen die neuen Termine sofort.' } }); },
        verwerfen: () => this.setState({ abgl: null }),
        nichtTxt: 'Übernehmen darf die Projektleitung. Den Vorschlag kannst du dir trotzdem ansehen.',
        hatFest: festIds.length > 0, festTxt: festIds.length + (festIds.length === 1 ? ' Termin ist fest: ' : ' Termine sind fest: ') + festIds.slice(0, 4).map(id => TASK[id].title).join(', ') + (festIds.length > 4 ? ' …' : ''),
        loesen: () => { if (!kann) return; const d = Object.assign({}, this.state.dueFix || {}); festIds.forEach(id => delete d[id]); this.setState({ dueFix: d, abgl: null, pMsg: 'Feste Termine gelöst. Der nächste Abgleich darf sie wieder verschieben.' }); } };
    })();
    const pe = { abgl, title: mvCtx === 'ihp' ? 'Einsatzplanung nach Person und Woche' : 'Wer hat was, Woche für Woche', weeks: WEEKS.map(w => w[0]), rows: peRows,
      sub: mvCtx === 'ihp' ? 'Stunden aus offenen Aufträgen gegen den Anteil der Person, mit Qualifikationen. Überfällige zählen in die laufende Woche.' : 'Stunden aus offenen Aufgaben dieses Projekts gegen den Projektanteil der Person (Anteil × 28 h planbar). Überfällige zählen in die laufende Woche.',
      dragHint: 'Aufgabe auf eine andere Person ziehen, um sie neu zuzuweisen (im Projekt ohne Freigabe).' };
