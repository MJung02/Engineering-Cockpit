
    // Kapazität in Prioritätsreihenfolge verteilen
    const gap = {}, gapTeams = {};
    const capRows = CAP_TEAMS.map(([tk, tn, n]) => {
      const cap = n * PLAN_H;
      let left = cap, demand = 0; const parts = [];
      ordered.forEach(x => {
        const d = x.demand[tk] || 0; if (!d) return;
        demand += d;
        const c = Math.max(0, Math.min(d, left)); left -= d;
        if (c > 0) parts.push({ x, h: c, ok: true });
        if (d - c > 0) { parts.push({ x, h: d - c, ok: false }); gap[x.key] = (gap[x.key] || 0) + (d - c); (gapTeams[x.key] = gapTeams[x.key] || []).push(tn + ' ' + (d - c) + ' h'); }
      });
      const scale = Math.max(cap, demand) * 1.06;
      const segs = parts.map(g => ({
        w: pct(g.h / scale * 100), bg: g.ok ? g.x.color : 'repeating-linear-gradient(45deg, #C50F1F 0 5px, #E8A0A6 5px 10px)',
        label: g.h >= 18 ? g.x.code + ' ' + g.h + ' h' : g.x.code,
        title: g.x.name + ': ' + g.h + ' h/Woche ' + (g.ok ? 'eingeplant' : 'nicht gedeckt'),
        open: () => this.setState({ rMsg: g.x.name + ' braucht in ' + tn + ' ' + (g.x.demand[tk]) + ' h/Woche' + (g.ok ? '.' : ', davon ' + g.h + ' h nicht gedeckt. Priorität erhöhen, Anteil umverteilen oder Termin schieben.') })
      }));
      const over = Math.max(0, demand - cap);
      return { name: tn, sub: n + ' Personen · ' + demand + ' von ' + cap + ' h/Woche', segs, capLeft: pct(cap / scale * 100),
        gapLabel: over ? '! ' + over + ' h fehlen' : '✓ ' + (cap - demand) + ' h frei', gapColor: over ? RED : GREEN };
    });
    const AMP = { gruen: ['✓', GREEN, GREEN, '#FFFFFF'], weiss: ['', t.surface, t.strong, t.text], rot: ['!', RED, RED, '#FFFFFF'] };
    const AMPN = ['Termin', 'Kosten', 'Qualität'];
    const AMPT = { gruen: 'besser als Plan', weiss: 'im Plan', rot: 'kritisch' };
    const pdAmp = VN.some(v => this.vStatus(v) === 'ueberfaellig') ? 'rot' : 'weiss';
    const rowOf = (x, i) => {
      const amp = x.key === 'pd' ? [pdAmp, x.amp[1], x.amp[2]] : x.amp;
      const g = gap[x.key] || 0;
      const res = g ? { label: '! ' + g + ' h/Wo fehlen', bg: RED, fg: '#FFFFFF', bd: RED, text: RED, title: gapTeams[x.key].join(', ') } : { label: '✓ Gedeckt', bg: GREEN, fg: '#FFFFFF', bd: GREEN, text: GREEN, title: 'Bedarf vollständig eingeplant' };
      const move = dir => () => { const o = ((typeof EC_REAL !== 'undefined' && EC_REAL) ? ecPorder(this) : s.porder).slice(), j = i + dir; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; this.setState({ porder: o, rMsg: x.name + ' steht jetzt auf Priorität ' + (j + 1) + '.' }); };
      const overB = x.budget[0] > x.budget[1];
      // Gesamt-Ampel je Projekt: rot = Termin, Kosten oder Qualität kritisch · gelb = Ressourcenlücke oder Budget zu mindestens 90 % verbraucht · sonst grün
      const hot = x.budget[1] > 0 && !overB && x.budget[0] / x.budget[1] >= 0.9, stufe = amp.some(a => a === 'rot') ? 2 : (g > 0 || hot ? 1 : 0);
      const nextD = (x.ms || []).filter(m => m[2] !== 'erledigt' && m[2] !== 'zurueck' && m[0]).map(m => m[0]).sort()[0] || x.nextEnd || '';
      return {
        stufe, stufeLabel: ['Grün', 'Gelb', 'Rot'][stufe], stufeMark: ['✓', '▲', '!'][stufe], stufeBg: [GREEN, '#FFD84D', RED][stufe], stufeFg: ['#FFFFFF', '#2B2100', '#FFFFFF'][stufe], nextD,
        stufeTitle: 'Gesamt-Ampel ' + ['Grün: im Plan', 'Gelb: ' + (g > 0 ? 'Ressourcen fehlen' : 'Budget fast verbraucht'), 'Rot: Termin, Kosten oder Qualität kritisch'][stufe],
        key: x.key, rank: i + 1, code: x.code, name: x.name, color: x.color, model: x.key === 'tl3' ? ((s.ko && s.ko.model) || 'offen') : x.model, pl: x.key === 'tl3' ? s.zt.pl : x.pl,
        sub: (x.status === 'genehmigt' ? 'Genehmigt · Start ' + fmt(D(x.start)) + D(x.start).getFullYear() : (x.status === 'pausiert' ? '⏸ Pausiert' + (x.pgrund ? ': ' + x.pgrund : '') + ' · zählt nicht zur Auslastung' : 'Laufend')) + ' · PL ' + (x.key === 'tl3' ? s.zt.pl : x.pl),
        clickable: !!PROJ_OPEN[x.key], static: !PROJ_OPEN[x.key], open: () => PROJ_OPEN[x.key] && this.openProject(x.key),
        amps: amp.map((a, k) => ({ mark: AMP[a][0], bg: AMP[a][1], bd: AMP[a][2], fg: AMP[a][3], title: AMPN[k] + ': ' + AMPT[a], long: AMPN[k] + ': ' + AMPT[a], val: a })),
        progress: progOf[x.key], budget: x.budget[0] + ' / ' + x.budget[1] + ' T€', budgetSub: !(x.budget[1] > 0) ? 'kein Budget eingetragen' : (overB ? 'überschritten um ' + Math.round((x.budget[0] / x.budget[1] - 1) * 100) + ' %' : Math.round(x.budget[0] / x.budget[1] * 100) + ' % verbraucht'), budgetColor: overB ? RED : t.text,
        next: x.next, res, gap: g, ziel: this.briefOf(x.key).ziel || '', hasZiel: !!this.briefOf(x.key).ziel, themes: (this.themesOf(x.key) || []).map((k, j) => ({ label: TH[k].name, color: TH[k].color, fw: j === 0 ? 700 : 500 })),
        resText: g ? 'Es fehlen ' + gapTeams[x.key].join(' und ') + ' pro Woche.' : 'Bedarf ist eingeplant.',
        ...(() => { const T = (s.standBy || {})[x.key] || {}, ed = s.stEd === x.key, can = (x.pl || 'Du') === 'Du', setT = k2 => e => this.setState({ standBy: Object.assign({}, this.state.standBy, { [x.key]: Object.assign({}, (this.state.standBy || {})[x.key] || {}, { [k2]: e && e.target ? e.target.value : '', am: TODAY_ISO_EC() }) }) });
          const stand = T.stand !== undefined ? T.stand : x.stand, schritte = T.schritte !== undefined ? T.schritte : x.schritte, bedarf = T.bedarf !== undefined ? T.bedarf : x.bedarf;
          return { stand, schritte, bedarf, hasNeed: !!bedarf, stCan: can && !ed, stEd: ed, stEdit: () => this.setState({ stEd: ed ? null : x.key }), stSetStand: setT('stand'), stSetSchritte: setT('schritte'), stSetBedarf: setT('bedarf'),
            stOwn: T.am ? 'von der Projektleitung ergänzt am ' + T.am.slice(8, 10) + '.' + T.am.slice(5, 7) + '.' : 'automatisch aus Plan und Aufgaben', stReset: () => { const o = Object.assign({}, this.state.standBy); delete o[x.key]; this.setState({ standBy: o, stEd: null }); } }; })(),
        up: move(-1), down: move(1), upOp: i === 0 ? '0.35' : '1', downOp: i === ordered.length - 1 ? '0.35' : '1',
        upLabel: x.name + ' höher priorisieren', downLabel: x.name + ' niedriger priorisieren'
      };
    };
    const portAll = ordered.map(rowOf);
    const RF = { kritisch: 'Termin oder Kosten kritisch', luecke: 'Ressourcen fehlen', genehmigt: 'Noch nicht gestartet' };
    const fPass = r => s.rFilter === 'alle' || (s.rFilter === 'kritisch' && r.amps.slice(0, 2).some(a => a.val === 'rot')) || (s.rFilter === 'luecke' && r.gap > 0) || (s.rFilter === 'genehmigt' && PORTK[r.key].status === 'genehmigt');
    // Portfolio für viele Projekte: Zähler, Ampel-Filter, Sortierung (Ampel zuerst, dann nächster Meilenstein), Gruppierung nach Vorgehen
    const pfN = portAll.length, pfCnt = [0, 1, 2].map(k => portAll.filter(r => r.stufe === k).length);
    const pfAmp = s.pfAmp || 'alle', pfSort = s.pfSort || (pfN >= 8 ? 'ampel' : 'prio'), pfGrp = s.pfGrp || 'keine';
    const ampPass = r => pfAmp === 'alle' || (pfAmp === 'rot' && r.stufe === 2) || (pfAmp === 'rotgelb' && r.stufe >= 1);
    const dKey = r => r.nextD || '9999-12-31';
    let pfList = (pfSort === 'ampel' ? portAll.slice().sort((a, b) => (b.stufe - a.stufe) || (dKey(a) < dKey(b) ? -1 : (dKey(a) > dKey(b) ? 1 : 0)) || (a.rank - b.rank)) : portAll).filter(r => fPass(r) && ampPass(r));
    const pfMove = pfSort === 'prio' && pfGrp === 'keine';
    if (pfGrp === 'methode') {
      const gs = []; pfList.forEach(r => { let g0 = gs.find(g1 => g1.k === r.model); if (!g0) { g0 = { k: r.model, rows: [], w: 0 }; gs.push(g0); } g0.rows.push(r); g0.w = Math.max(g0.w, r.stufe); });
      if (pfSort === 'ampel') gs.sort((a, b) => b.w - a.w);
      pfList = [].concat(...gs.map(g1 => g1.rows.map((r, j) => Object.assign({}, r, { grpHead: j === 0, grpLabel: g1.k + ' · ' + g1.rows.length + (g1.rows.length === 1 ? ' Projekt' : ' Projekte') }))));
    }
    const portRows = pfList.map(r => Object.assign({ grpHead: false, grpLabel: '' }, r, { canMove: pfMove }));
    const pfChip = (label, on, go) => ({ label, pressed: on ? 'true' : 'false', bg: on ? t.soft : t.surface, ring: on ? accent : t.border, fw: on ? 700 : 500, go });
    const pfSet = patch => () => this.setState(patch);
    const pfo = { show: pfN >= 2, n: pfN, aria: pfN + ' Projekte: ' + pfCnt[2] + ' rot, ' + pfCnt[1] + ' gelb, ' + pfCnt[0] + ' grün',
      parts: [{ label: pfN + (pfN === 1 ? ' Projekt' : ' Projekte'), bg: 'transparent', fg: t.text, bd: 'transparent' }, { label: '! ' + pfCnt[2] + ' rot', bg: RED, fg: '#FFFFFF', bd: RED }, { label: '▲ ' + pfCnt[1] + ' gelb', bg: '#FFD84D', fg: '#2B2100', bd: '#B38F00' }, { label: '✓ ' + pfCnt[0] + ' grün', bg: GREEN, fg: '#FFFFFF', bd: GREEN }],
      amp: [pfChip('Alle', pfAmp === 'alle', pfSet({ pfAmp: 'alle' })), pfChip('Nur Rot (' + pfCnt[2] + ')', pfAmp === 'rot', pfSet({ pfAmp: 'rot' })), pfChip('Rot + Gelb (' + (pfCnt[2] + pfCnt[1]) + ')', pfAmp === 'rotgelb', pfSet({ pfAmp: 'rotgelb' }))],
      sort: [pfChip('Priorität', pfSort === 'prio', pfSet({ pfSort: 'prio' })), pfChip('Ampel zuerst', pfSort === 'ampel', pfSet({ pfSort: 'ampel' }))],
      grp: [pfChip('Keine', pfGrp === 'keine', pfSet({ pfGrp: 'keine' })), pfChip('Nach Vorgehen', pfGrp === 'methode', pfSet({ pfGrp: 'methode' }))],
      hint: pfSort === 'ampel' ? 'Sortiert: Rot, Gelb, Grün; innerhalb davon nach dem nächsten offenen Meilenstein. Die Pfeile zum Umordnen gibt es bei „Priorität“.' : (pfGrp === 'methode' ? 'Gruppiert nach Vorgehen. Die Pfeile zum Umordnen gibt es ohne Gruppierung.' : ''),
      hasHint: pfSort === 'ampel' || pfGrp === 'methode', shown: portRows.length, hidden: pfN - portRows.length, hasHidden: pfN > portRows.length, showAll: () => this.setState({ pfAmp: 'alle', rFilter: 'alle' }) };
    const sumB = ordered.reduce((a, x) => [a[0] + x.budget[0], a[1] + x.budget[1]], [0, 0]);
    const gapSum = Object.values(gap).reduce((a, b) => a + b, 0);
    const kpi = (label, value, sub, color, f) => ({ label, value, sub, color, ring: s.rFilter === f ? accent : t.border, pressed: s.rFilter === f ? 'true' : 'false', go: () => this.setState({ rview: 'portfolio', rFilter: s.rFilter === f ? 'alle' : f }) });
    const rKpis = [
      kpi('Projekte', ordered.length, ordered.filter(x => x.status === 'laufend').length + ' laufend · ' + (ordered.some(x => x.status === 'pausiert') ? ordered.filter(x => x.status === 'pausiert').length + ' pausiert · ' : '') + ordered.filter(x => x.status === 'genehmigt').length + ' genehmigt', t.text, 'alle'),
      kpi('Termin oder Kosten kritisch', portAll.filter(r => r.amps.slice(0, 2).some(a => a.val === 'rot')).length, 'Klick filtert die Liste', RED, 'kritisch'),
      kpi('Ressourcenlücke', gapSum + ' h', 'pro Woche, nach Priorität', gapSum ? RED : GREEN, 'luecke'),
      kpi('Noch nicht gestartet', ordered.filter(x => x.status === 'genehmigt').length, 'genehmigt, Start geplant', t.text, 'genehmigt'),
      { label: 'Budget gesamt', value: Math.round(sumB[0] / sumB[1] * 100) + ' %', sub: sumB[0] + ' von ' + sumB[1] + ' T€ verbraucht', color: t.text, ring: t.border, pressed: 'false', go: () => this.setState({ rview: 'portfolio', rFilter: 'alle' }) },
      ((typeof EC_REAL !== 'undefined' && EC_REAL) ? (() => { const A = Object.values(s.antraege || {}).filter(a => a && ['eingereicht', 'bewertung', 'rueckfrage'].includes(a.status)); return { label: 'Offene Anträge', value: A.length, sub: A.length ? A.filter(a => a.an === 'Du').length + ' warten auf deine Entscheidung' : 'keine offenen Anträge', color: accentText, ring: t.border, pressed: 'false', go: () => this.setState({ screen: 'eingang' }) }; })() : { label: 'Offene Anträge', value: 1, sub: 'Bewertung im Posteingang', color: accentText, ring: t.border, pressed: 'false', go: () => this.openInbox('i3') })
    ];
    const rp = d => pct(Math.max(0, Math.min(100, dd(R0, D(d)) / dd(R0, R1) * 100)));
    const rMonths = (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecRoadMonths() : RMON.map((label, i) => ({ label, left: pct(dd(R0, new Date(2026, 5 + i, 1)) / dd(R0, R1) * 100) }));
    const roadRows = portAll.map(r => {
      const x = PORTK[r.key], endD = x.end || '2027-07-01';
      const w = dd(D(x.start), D(endD)) / dd(R0, R1) * 100;
      return { name: r.rank + '. ' + x.name, color: x.color, light: x.color + '33', bdStyle: x.end ? 'solid' : 'dashed', left: rp(x.start), width: pct(Math.max(w, 1)),
        done: x.end ? r.progress : '0%', title: x.name + ': ' + fmt(D(x.start)) + D(x.start).getFullYear() + ' bis ' + (x.end ? fmt(D(x.end)) + D(x.end).getFullYear() : 'laufend') + ' · ' + r.progress + ' erledigt',
        open: () => PROJ_OPEN[x.key] ? this.openProject(x.key) : this.setState({ rMsg: x.name + ' startet am ' + fmt(D(x.start)) + D(x.start).getFullYear() + '. Die Planung legt die Projektleitung nach dem Kick-off an.' }),
        ms: x.ms.map(([d, n, st3]) => { const c = this.chip(st3, t, accent); return { left: rp(d), bg: c.bg, bd: c.bd, title: n + ' · ' + fmt(D(d)) + ' · ' + c.label }; }) };
    });
    const reportRows = portAll;
    const rAutoBtn = s.rAuto ? { label: '✓ Jeden Freitag automatisch', bg: GREEN, fg: '#FFFFFF', bd: GREEN } : { label: 'Jeden Freitag automatisch', bg: t.surface, fg: t.text, bd: t.strong };
