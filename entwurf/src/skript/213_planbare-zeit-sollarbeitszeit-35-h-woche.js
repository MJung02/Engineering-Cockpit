
    // Planbare Zeit: Sollarbeitszeit 35 h/Woche × Planungsfaktor 80 % = 28 h/Woche = 5,6 h/Tag, 10 Arbeitstage
    const capacity = [['J. Novak', 1, 1, '1 Tag Urlaub'], ['S. Keller', 0.5, 0, '–'], ['M. Yilmaz', 0.5, 2, '2 Tage Schulung'], ['F. Roth', 0.3, 0, '–']]
      .map(([name, share, away, awayText]) => ({ name, pct: Math.round(share * 100) + ' %', away: awayText, h: (Math.round((10 - away) * 5.6 * share * 10) / 10).toLocaleString('de-DE') + ' h' }));
    const sprintIds = s.s5 ? s.plan5.slice() : ['s1', 's2', 's3', 's4'];
    const goal5 = s.goal5 !== undefined ? s.goal5 : 'Safety-Zuhaltung und Rezeptverwaltung abnahmebereit';
    const sp5 = { goal: goal5, setGoal: e => this.setState({ goal5: e && e.target ? e.target.value : '' }), started: !!s.s5, notStarted: !s.s5,
      hasMsg: !!s.sp5Msg, msg: s.sp5Msg || '', msgColor: s.s5 ? GREEN : RED, goBoard: () => this.setState({ sview: 'board', boardMsg: '' }),
      boardName: s.s5 ? 'Sprint 5' : 'Sprint 4', boardGoal: s.s5 ? goal5 : 'HMI-Grundbedienung und Not-Halt über Safety-SPS lauffähig', chip: s.s5 ? 'Sprint 5 · 16.11.–27.11. · Tag 1 von 10' : 'Sprint 4 · 02.11.–' + TODAY_DM + ' · endet heute',
      start: () => { const g = (goal5 || '').trim(), sum = s.plan5.reduce((a, id) => a + STORIES[id].sp, 0);
        if (!g) return this.setState({ sp5Msg: 'Ohne Sprintziel geht es nicht: Was soll am Ende des Sprints erreicht sein? Ein Satz reicht.' });
        if (!sum) return this.setState({ sp5Msg: 'Noch keine Story eingeplant. Links aus dem Backlog mit „+“ in den Sprint holen.' });
        if (sum > 18) return this.setState({ sp5Msg: 'Über der Kapazität: ' + (sum - 18) + ' SP zu viel. Erst eine Story herausnehmen, sonst ist die Zusage nicht zu halten.' });
        const sst = Object.assign({}, s.sst); s.plan5.forEach(id => { if (!sst[id] || sst[id] === 'Done') sst[id] = 'To Do'; });
        const back = ['s1', 's2', 's3', 's4'].filter(id => !s.plan5.includes(id) && s.sst[id] !== 'Done').map(id => STORIES[id].key);
        this.setState({ s5: true, sst, sp5Msg: 'Sprint 5 gestartet: ' + s.plan5.length + ' Stories, ' + sum + ' SP, Ziel „' + g + '“. Das Team sieht sie jetzt im Sprint-Board.' + (back.length ? ' Nicht übernommen und zurück im Backlog: ' + back.join(', ') + '.' : '') }); } };
    const sboard = SB_COLS.map(([name, color], ci) => {
      const ids = sprintIds.filter(id => s.sst[id] === name), sbKey = 'sb|' + name, sbHot = s.dragOver === sbKey;
      return { name, color, over: this.dragOver(sbKey), drop: this.dropOn(sbKey, tid => { const x = TASK[tid]; if (x && x.story) this.storyTo(x.story, name); }),
        bg: sbHot ? t.soft : t.surface2, bd: sbHot ? accent : t.border, bdStyle: sbHot ? 'dashed' : 'solid', sp: String(ids.reduce((a, id) => a + STORIES[id].sp, 0)),
        cards: ids.map(id => {
          const st2 = STORIES[id], a = s.acs[id], ok = a.filter(Boolean).length, full = ok === a.length;
          return { key: st2.key, title: st2.title, sp: String(st2.sp), ini: ini(st2.owner), avColor: AV[st2.owner] || accent, ac: ok + '/' + a.length,
            acBg: full ? GREEN : t.surface, acFg: full ? '#FFFFFF' : t.text, acBd: full ? GREEN : t.strong,
            canLeft: ci > 0, canRight: ci < SB_COLS.length - 1, left: () => this.moveStory(id, -1), right: () => this.moveStory(id, 1),
            leftLabel: st2.key + ' nach ' + (SB_COLS[ci - 1] || [''])[0], rightLabel: st2.key + ' nach ' + (SB_COLS[ci + 1] || [''])[0], open: () => openStory(id), drag: this.dragStart('rt' + id), dragEnd: this.dragEnd() };
        }) };
    });
    const doneSp = sprintIds.filter(id => s.sst[id] === 'Done').reduce((a, id) => a + STORIES[id].sp, 0);
    const spTot = s.s5 ? Math.max(1, s.plan5.reduce((a, id) => a + STORIES[id].sp, 0)) : 26;
    const rest = spTot - doneSp;
    const bx = i => 24 + i * 30, by = v => 140 - v / spTot * 120;
    const actualVals = [26, 26, 26, 26, 21, 21, 21, 21, 21, Math.min(rest, 21)];
    if (doneSp < 5) actualVals[9] = rest;
    const burn = { rest: String(rest), total: String(spTot), from: s.s5 ? '16.11.' : '02.11.', to: s.s5 ? '27.11.' : TODAY_DM,
      ideal: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => bx(i) + ',' + by(spTot - spTot * i / 9)).join(' '),
      actual: (s.s5 ? [spTot, rest] : actualVals).map((v, i) => bx(i) + ',' + by(v)).join(' '),
      aria: (s.s5 ? 'Burndown Sprint 5, Tag 1: Rest ' : 'Burndown Sprint 4: Rest ') + rest + ' von ' + spTot + ' Story Points' };
    const boardMsg = { show: !!s.boardMsg, text: s.boardMsg };
    const GB = [['erreicht', 'Erreicht'], ['teilweise', 'Teilweise'], ['nicht', 'Nicht erreicht']];
    const goalBtns = GB.map(([k, l]) => { const on = s.goal === k; return { label: l, sel: on ? 'true' : 'false', bg: on ? accent : t.surface, fg: on ? '#FFFFFF' : t.text, bd: on ? accent : t.strong, go: () => this.setState({ goal: k }) }; });
    const setAcc = (id, v) => { const a = Object.assign({}, s.accept); if (v === null) delete a[id]; else a[id] = v; this.setState({ accept: a }); };
    const reviewRows = sprintIds.map(id => {
      const st2 = STORIES[id], a = s.acs[id], dec = s.accept[id];
      return { key: st2.key, title: st2.title, sp: String(st2.sp), state: s.sst[id], ac: a.filter(Boolean).length + '/' + a.length,
        undecided: !dec, decided: !!dec, result: dec === 'ja' ? '✓ Angenommen' : 'Nicht angenommen → zurück ins Backlog',
        resBg: dec === 'ja' ? GREEN : t.surface, resFg: dec === 'ja' ? '#FFFFFF' : t.text, resBd: dec === 'ja' ? GREEN : t.strong,
        yesBg: t.surface, yesFg: this.props.dark ? '#6CCB5F' : GREEN,
        yes: () => setAcc(id, 'ja'), no: () => setAcc(id, 'nein'), reset: () => setAcc(id, null) };
    });
    const accSp = sprintIds.filter(id => s.accept[id] === 'ja').reduce((a, id) => a + STORIES[id].sp, 0);
    const review = { accSp: String(accSp), rel: Math.round(accSp / 26 * 100) + ' %' };
    const RX = s.retroX || {}, rAdd = s.retroAdd || null, rWho = s.retroWho || 'J. Novak', RTEAM = ['Du', 'J. Novak', 'S. Keller', 'M. Yilmaz', 'F. Roth'];
    const retro = [
      { k: 'gut', title: 'Lief gut', bg: '#DFF6DD', fg: '#0E4F0E', items: [{ text: 'HMI-Prototyp früh mit Bedienern getestet' }, { text: 'Daily kurz und pünktlich' }], ph: 'Was lief gut? z. B. Abstimmung mit der Schicht', addLabel: '+ Karte' },
      { k: 'verb', title: 'Verbessern', bg: '#FFF4CE', fg: '#5C4300', items: [{ text: 'Safety-Validierung zu spät begonnen' }, { text: 'Testanlage oft belegt' }], ph: 'Was hat gebremst oder gestört?', addLabel: '+ Karte' },
      { k: 'mass', title: 'Maßnahmen', bg: '#DCEAF7', fg: '#0C3B5E', items: [{ text: 'Safety-Validierung ab Sprintbeginn einplanen', owner: 'J. Novak' }, { text: 'Slots für die Testanlage im Kalender reservieren', owner: 'S. Keller' }], ph: 'Was machen wir konkret anders?', addLabel: '+ Maßnahme' }
    ].map(c => { const adding = rAdd === c.k;
      const save = () => { const v = (this.state.retroT || '').trim(); if (!v) return this.setState({ retroMsg: 'Bitte erst einen Text eingeben.' }); const it = { text: v }; let msg = 'Karte in „' + c.title + '“ ergänzt.';
        if (c.k === 'mass') { it.owner = rWho; this.quickTask({ title: v, proj: 'Retrofit Linie 2', due: '2026-11-27', owner: rWho }); msg = 'Maßnahme angelegt und als Aufgabe für ' + (rWho === 'Du' ? 'dich' : rWho) + ' eingeplant, fällig zum Sprintende am 27.11. In der nächsten Retro prüft ihr, ob sie gewirkt hat.'; }
        this.setState({ retroX: Object.assign({}, this.state.retroX, { [c.k]: ((this.state.retroX || {})[c.k] || []).concat([it]) }), retroAdd: null, retroT: '', retroMsg: msg }); };
      return Object.assign({}, c, { items: c.items.concat(RX[c.k] || []).map(it => ({ text: it.text, owner: it.owner || '', hasOwner: !!it.owner, canPromote: c.k === 'verb', promote: () => this.setState({ retroAdd: 'mass', retroT: it.text.replace(/^./, m => m.toUpperCase()) + ' – Gegenmaßnahme: ', retroMsg: '' }) })),
        adding, notAdding: !adding, isMass: c.k === 'mass', text: adding ? (s.retroT || '') : '', setText: e => this.setState({ retroT: e && e.target ? e.target.value : '' }),
        key: e => { if (e && e.key === 'Enter') save(); if (e && e.key === 'Escape') this.setState({ retroAdd: null, retroT: '' }); },
        whos: RTEAM.map(n => ({ label: n === 'Du' ? 'ich' : n, pressed: rWho === n ? 'true' : 'false', ring: rWho === n ? '#0C3B5E' : '#D1D1D1', go: () => this.setState({ retroWho: n }) })),
        saveLabel: c.k === 'mass' ? 'Anlegen (wird Aufgabe)' : 'Hinzufügen', save, add: () => this.setState({ retroAdd: c.k, retroT: '', retroMsg: '' }), cancel: () => this.setState({ retroAdd: null, retroT: '' }) }); });
    const retroInfo = { hasMsg: !!s.retroMsg, msg: s.retroMsg || '' };
    const moodBtns = [1, 2, 3, 4, 5].map(n => { const on = s.mood === n; return { n: String(n), sel: on ? 'true' : 'false', aria: 'Stimmung ' + n + ' von 5', bg: on ? accent : t.surface, fg: on ? '#FFFFFF' : t.text, bd: on ? accent : t.strong, go: () => this.setState({ mood: n }) }; });
    const moods = [4, 3, 4].concat(s.mood ? [s.mood] : []);
    const moodAvg = (Math.round(moods.reduce((a, b) => a + b, 0) / moods.length * 10) / 10).toLocaleString('de-DE') + ' von 5 (' + moods.length + ' Stimmen)';
    const velocity = [['Sprint 1', 18, 15], ['Sprint 2', 20, 19], ['Sprint 3', 22, 21], ['Sprint 4', 26, doneSp]].map(([label, c, d]) => ({ label, c: String(c), d: String(d), ch: Math.round(c / 30 * 170) + 'px', dh: Math.round(d / 30 * 170) + 'px' }));
    const scrumKpis = [
      { label: 'Velocity Ø Sprint 1–3', value: '18 SP', sub: 'Grundlage für die Planung von Sprint 5' },
      { label: 'Zusagezuverlässigkeit Sprint 4', value: Math.round(doneSp / 26 * 100) + ' %', sub: doneSp + ' von 26 SP erledigt' },
      { label: 'Release 1 (Epics HMI, Safety)', value: 'Sprint 8', sub: 'Prognose aus Rest-Backlog und Velocity' }
    ];
