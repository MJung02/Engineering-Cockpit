
    // Tagesplanung im Team: jeder Arbeitstag bis 6 Monate voraus (26 Wochen ab KW 47)
    const TPH = { a1: 6, a2: 4, a3: 5, b1: 3, b2: 4, b3: 2, c1: 8 }, TPVAR = [1.1, 0.9, 1, 1.05, 0.95], DAYH = 5.6;
    const fmtH = v => (Math.round(v * 10) / 10).toLocaleString('de-DE');
    const needGap = (name, needs) => { const out = []; String(needs).split(',').forEach(part => { const m = part.trim().match(/^(.+?)\s*≥\s*(\d)/); if (!m) return; const si = TM.skills.indexOf(m[1].trim()); if (si < 0) return; const lv = (TM.levels[name] || [])[si] || 0; if (lv < +m[2]) out.push(m[1].trim() + ' Stufe ' + lv + ' statt ' + m[2]); }); return out; };
    const tp_WDN = ['Mo', 'Di', 'Mi', 'Do', 'Fr'], tp_WDNAME = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag'], tp_NWEEKS = 26;
    const tp_kwOf = w => ((typeof EC_REAL !== 'undefined' && EC_REAL) ? (m0 => { const d = new Date(m0); d.setDate(d.getDate() + 7 * w); return ecKw(d); })(ecMonday(TODAY)) : (w <= 6 ? 47 + w : w - 6));
    const tp_HOL = { '2026-12-24': 'Betriebsruhe', '2026-12-25': 'Weihnachten', '2026-12-28': 'Betriebsruhe', '2026-12-29': 'Betriebsruhe', '2026-12-30': 'Betriebsruhe', '2026-12-31': 'Betriebsruhe', '2027-01-01': 'Neujahr', '2027-03-26': 'Karfreitag', '2027-03-29': 'Ostermontag', '2027-05-06': 'Christi Himmelfahrt' };
    const tp_PDAYS = []; for (let w = 0; w < tp_NWEEKS; w++) for (let di = 0; di < 5; di++) { const iso = ((typeof EC_REAL !== 'undefined' && EC_REAL) ? (m0 => new Date(Date.UTC(m0.getFullYear(), m0.getMonth(), m0.getDate() + w * 7 + di)))(ecMonday(TODAY)) : new Date(Date.UTC(2026, 10, 16 + w * 7 + di))).toISOString().slice(0, 10);
      tp_PDAYS.push({ w, di, iso, label: tp_WDN[di] + ' ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.', mon: (+iso.slice(0, 4) - 2026) * 12 + (+iso.slice(5, 7)) - 12, hol: holAt(iso, 'NW'), holAny: SITES.map(([k, l]) => [k, holAt(iso, k)]).filter(z => z[1]) }); }
    const tp_ihWin = s.team === 'instandhaltung';
    const siteOf = n => (s.siteBy || {})[n] || SITE0[n] || 'NW';
    const tp_holOf = (d, n) => { const h = n ? holAt(d.iso, siteOf(n)) : d.hol; return h && !(tp_ihWin && h === 'Betriebsruhe') ? h : null; };
    const tp_ABS = (typeof EC_REAL !== 'undefined' && EC_REAL) ? {} : { 'Du': [['2027-02-08', '2027-02-12', 'Urlaub']], 'S. Keller': [['2027-02-22', '2027-02-26', 'Urlaub']], 'J. Novak': [['2027-04-06', '2027-04-09', 'Urlaub']], 'M. Yilmaz': [['2027-01-18', '2027-01-20', 'Schulung KUKA']],
      'D. Petrov': [['2027-03-01', '2027-03-12', 'Urlaub']], 'A. Schulz': [['2027-01-25', '2027-01-29', 'Urlaub']], 'R. Fischer': [['2027-04-19', '2027-04-23', 'Urlaub']], 'K. Weber': [['2027-02-15', '2027-02-16', 'Schulung Schaltberechtigung']],
      'L. Wagner': [['2027-03-15', '2027-03-19', 'Urlaub']], 'T. Brandt': [['2027-02-01', '2027-02-03', 'Messe']], 'P. Hoffmann': [['2027-05-10', '2027-05-14', 'Urlaub']], 'E. Lang': [['2027-04-12', '2027-04-16', 'Urlaub']], 'F. Roth': [['2027-01-11', '2027-01-15', 'Urlaub']] };
    const tp_awayOf = (name, loads, d) => { if (!(typeof EC_REAL !== 'undefined' && EC_REAL) && d.w + 1 < loads.length && loads[d.w + 1] === 0) return 'Urlaub'; const ab = (tp_ABS[name] || []).concat((s.absAdd || []).filter(x => x[3] === name)).find(([f, u]) => d.iso >= f && d.iso <= u); return ab ? ab[2] : null; };
    const tp_pctOf = (name, loads, d) => (d.w + 1 < loads.length ? loads[d.w + 1] : baseM(loads, Math.max(0, d.mon))) + (d.mon >= 0 ? demOn(name, d.mon) : 0);
    const tp_firstWd = ym => { const x = tp_PDAYS.find(d => !tp_holOf(d) && d.iso.slice(0, 7) === ym); return x ? x.iso : null; };
    const tp_recOn = (r, d) => { const sub = String(r[1]).toLowerCase(), f = r[4], mo = +d.iso.slice(5, 7), day = +d.iso.slice(8, 10);
      const wd = tp_WDNAME.findIndex(n => sub.indexOf(n) >= 0), nth = sub.match(/(\d)\.\s*(montag|dienstag|mittwoch|donnerstag|freitag)/);
      const monthly = () => (nth ? d.di === tp_WDNAME.indexOf(nth[2]) && Math.ceil(day / 7) === +nth[1] : tp_firstWd(d.iso.slice(0, 7)) === d.iso);
      if (f === 'täglich') return true;
      if (f === 'wöchentlich') return d.di === (wd >= 0 ? wd : 0);
      if (f === 'monatlich') return monthly();
      if (f === 'quartalsweise' || f === 'nach Betriebsstunden') return [1, 4, 7, 10].indexOf(mo) >= 0 && monthly();
      if (f === 'jährlich') return mo === 1 && d.di === 0 && day >= 8 && day <= 14;
      return false; };
    const tp_FUT = {
      automatisierung: [{ id: 'f1', type: 'Auftrag', typeBg: '#0F6CBD', title: 'MES: SPS-Datenbausteine definieren', needs: 'Profinet ≥ 3', due: '15.01.', dueIso: '2027-01-15', h: 6, proj: 'MES-Anbindung Halle 1' },
        { id: 'f2', type: 'Prüfung', typeBg: '#0E6E7A', title: 'FAT Teileerkennung Linie 3 vorbereiten', needs: 'KUKA ≥ 3', due: '12.02.', dueIso: '2027-02-12', h: 8, proj: 'Teileerkennung Linie 3' },
        { id: 'f3', type: 'Prüfung', typeBg: '#0E6E7A', title: 'Retrofit Linie 2: Safety-Abnahme mit TÜV', needs: 'Safety ≥ 3', due: '18.12.', dueIso: '2026-12-18', h: 5, proj: 'Retrofit Linie 2' }],
      instandhaltung: [{ id: 'f4', type: 'Wartung', typeBg: '#0E6E7A', title: 'Großinspektion Presse 2: Hydraulik', needs: 'Hydraulik ≥ 3', due: '30.12.', dueIso: '2026-12-30', h: 8, proj: 'Instandhaltung Halle 2' },
        { id: 'f5', type: 'Wartung', typeBg: '#0E6E7A', title: 'Schaltschränke Halle 2 thermografieren', needs: 'Elektrik ≥ 3', due: '26.02.', dueIso: '2027-02-26', h: 6, proj: 'Instandhaltung Halle 2' }],
      konstruktion: [{ id: 'f6', type: 'Auftrag', typeBg: '#0F6CBD', title: 'Greifer Linie 3: Konstruktion freigeben', needs: 'SolidWorks ≥ 3', due: '19.03.', dueIso: '2027-03-19', h: 6, proj: 'Teileerkennung Linie 3' }],
      software: [{ id: 'f7', type: 'Auftrag', typeBg: '#0F6CBD', title: 'MES: OPC-UA-Server Lasttest', needs: 'OPC UA ≥ 3', due: '05.03.', dueIso: '2027-03-05', h: 5, proj: 'MES-Anbindung Halle 1' }] };
    const tpPool = TM.inbox.concat(tp_FUT[s.team] || []), tp_hOf = it => it.h || TPH[it.id] || 4;
    const tp_kwIso = iso => { const d = tp_PDAYS.find(x => x.iso === iso); return d ? 'KW ' + tp_kwOf(d.w) : ''; };
    const tpOpen = tpPool.filter(it => !s.claimed[it.id]).sort((x, y) => (x.dueIso || '') < (y.dueIso || '') ? -1 : ((x.dueIso || '') > (y.dueIso || '') ? 1 : 0)), tpSelIt = tpOpen.find(it => it.id === s.tpSel);
    const tp_isW4 = s.tpZoom === 'w4', tp_nW = tp_isW4 ? 4 : 1, tp_w0 = Math.max(0, Math.min(tp_NWEEKS - tp_nW, s.tpW || 0));
    const tp_vis = tp_PDAYS.filter(d => d.w >= tp_w0 && d.w < tp_w0 + tp_nW), tp_last = tp_vis[tp_vis.length - 1];
    const tp_dayInfo = (name, loads, d, extra) => { const away = tp_awayOf(name, loads, d), hol = tp_holOf(d, name), off = away || hol;
      const recs = off ? [] : recur.filter(r => r[2] === name && tp_recOn(r, d));
      const planned = tpPool.filter(it => s.tplan[it.id] && s.tplan[it.id].who === name && s.tplan[it.id].iso === d.iso);
      const own = TASKS.filter(x => this.ownerOf(x) === name && !x.zs && x.due === d.iso && !this.isDone(x) && !Object.values(s.tplan || {}).some(p => p && p.task === x.id));
      const h = off ? 0 : tp_pctOf(name, loads, d) / 100 * DAYH * TPVAR[d.di] + recs.reduce((acc, r) => acc + r[3], 0) + planned.reduce((acc, it) => acc + tp_hOf(it), 0) + ((extra || {})[name + '|' + d.iso] || 0);
      return { away, hol, off, recs, planned, own, h }; };
    const tpAssign = (itId, who, iso, label) => { const it = tpPool.find(z => z.id === itId); if (!it || this.state.claimed[it.id]) return; const gap = needGap(who, it.needs), late = it.dueIso && iso > it.dueIso;
      const tid = this.quickTask({ title: it.title, proj: it.proj && (PK_OF[it.proj] || (this.state.uprojs || []).some(u => u.name === it.proj)) ? it.proj : 'Ohne Projekt', owner: who, due: iso, h: tp_hOf(it), bucket: 'Backlog' }); if (TASK[tid]) TASK[tid].desc = 'Aus dem Team-Eingang „' + (TM.name || '') + '“ eingeplant für ' + label.replace(/[.]$/, '') + '.' + (it.needs ? ' Benötigt: ' + it.needs + '.' : '');
      this.setState({ tplan: Object.assign({}, this.state.tplan, { [it.id]: { who, iso, task: tid } }), claimed: Object.assign({}, this.state.claimed, { [it.id]: 'Zugewiesen an ' + who + ' für ' + label + ' (' + tp_kwIso(iso) + ')' }), tpSel: null,
        tpMsg: '„' + it.title + '“ an ' + who + ' für ' + label + ' (' + tp_kwIso(iso) + ') · ' + who + ' hat die Aufgabe sofort in Meine Arbeit, ohne Annahme.' + (late ? ' Achtung: liegt nach der Fälligkeit ' + it.due + '.' : '') + (gap.length ? ' Achtung Qualifikation: ' + gap.join(', ') + '.' : '') }); };
    const tp_unplan = it => () => { const pl = Object.assign({}, this.state.tplan), c = Object.assign({}, this.state.claimed), tk0 = (pl[it.id] || {}).task; if (tk0 && TASK[tk0]) { const i0 = TASKS.indexOf(TASK[tk0]); if (i0 >= 0) TASKS.splice(i0, 1); delete TASK[tk0]; } delete pl[it.id]; delete c[it.id]; this.setState({ tplan: pl, claimed: c, tpMsg: '„' + it.title + '“ ist zurück bei „Noch nicht verteilt“.' }); };
    const tpRows = TM.members.map(([name, role, loads]) => ({ name, role: role + ' · ' + siteOf(name) + (projPctOf(name).sum ? ' · Projekte ' + projPctOf(name).sum + ' %' + (projPctOf(name).sum > 100 ? ' ⚠' : '') : ''), ini: ini(name), color: AV[name] || accent, cells: tp_vis.map(d => {
      const inf = tp_dayInfo(name, loads, d), h = inf.h, key = 'tp|' + name + '|' + d.iso, hot = s.dragOver === key;
      const fit = tpSelIt && !inf.off ? (needGap(name, tpSelIt.needs).length || (tpSelIt.dueIso && d.iso > tpSelIt.dueIso) ? 'warn' : 'ok') : null;
      const chips = inf.own.map(x => (x.priv && name !== 'Du' ? { label: '🔒 privat · ' + fmtH(x.est || 1) + ' h', bg: t.track, fg: t.muted, aria: 'Private Aufgabe, Inhalt nicht sichtbar', open: () => this.setState({ tpMsg: 'Private Aufgabe von ' + name + ': Titel und Inhalt sieht nur ' + name + ', auch Vorgesetzte nicht. Hier zählt nur die Dauer.' }) } : { label: (x.priv ? '🔒 ' : '') + x.title, bg: t.surface2, fg: t.text, aria: x.title + ' öffnen', open: () => this.openTask(x.id, 'teams') }))
        .concat(inf.recs.map(r => ({ label: '🔁 ' + r[0] + ' · ' + fmtH(r[3]) + ' h', bg: t.surface2, fg: t.text, aria: r[0] + ', ' + r[1], open: () => this.setState({ tpMsg: '„' + r[0] + '“ wiederholt sich (' + r[1] + ') und steht deshalb automatisch hier. Ändern unter 6 Monate › Wiederkehrende Aufgaben.' }) })))
        .concat(inf.planned.map(it => ({ label: it.title + ' · ' + fmtH(tp_hOf(it)) + ' h', bg: it.typeBg, fg: '#FFFFFF', aria: it.title + ' zurücknehmen', open: tp_unplan(it) })));
      const heat = inf.off ? t.track : (hot ? t.soft : (h > DAYH ? '#FDE7E9' : (h > 4.5 ? '#FFF4CE' : '#DFF6DD'))), heatFg = inf.off ? t.muted : (h > DAYH ? '#A4262C' : (h > 4.5 ? '#5C4300' : '#0E4F0E'));
      const mw = tp_ihWin && d.hol === 'Betriebsruhe' && !inf.off;
      return { away: !!inf.off, notAway: !inf.off, hText: inf.off ? inf.off : fmtH(h) + ' / 5,6 h', fill: pct(Math.min(100, h / DAYH * 100)), barBg: h > DAYH ? RED : (h > 4.5 ? '#C19C00' : GREEN), hColor: h > DAYH ? RED : t.text,
        bg: inf.off ? t.track : (hot ? t.soft : t.surface), bd: hot ? accent : (fit === 'ok' ? GREEN : (fit === 'warn' ? '#C19C00' : (tp_isW4 ? 'transparent' : t.border))), bw: hot || fit ? '2px' : '1px', aria: name + ', ' + d.label + (inf.off ? ', ' + inf.off : ', ' + fmtH(h) + ' Stunden'),
        hasTag: mw, tag: mw ? '🔧 Betriebsruhe: Wartungsfenster' : '', chips, heat, heatFg,
        short: inf.off ? (inf.away ? inf.away[0] : (inf.hol === 'Betriebsruhe' ? 'BR' : 'FT')) : fmtH(h), dots: inf.planned.length || inf.own.length ? '•'.repeat(Math.min(3, inf.planned.length + inf.own.length)) : (inf.recs.length ? '🔁' : ''),
        tip: d.label + ' · ' + name + ': ' + (inf.off ? inf.off : fmtH(h) + ' h' + (chips.length ? ' · ' + chips.map(x => x.label).join(', ') : '')),
        over: inf.off ? () => {} : this.dragOver(key), drop: inf.off ? () => {} : this.dropOn(key, id => { if (typeof id === 'string' && id.indexOf('tp:') === 0) tpAssign(id.slice(3), name, d.iso, d.label); }),
        click: inf.off ? () => this.setState({ tpMsg: name + ' am ' + d.label + ': ' + inf.off + '.' }) : () => { if (this.state.tpSel) tpAssign(this.state.tpSel, name, d.iso, d.label); else if (tp_isW4) this.setState({ tpW: d.w, tpZoom: 'w1', tpMsg: 'KW ' + tp_kwOf(d.w) + ' im Detail.' }); } }; }) }));
    const tp_MCH = [['Nov', '2026-11'], ['Dez', '2026-12'], ['Jan', '2027-01'], ['Feb', '2027-02'], ['Mär', '2027-03'], ['Apr', '2027-04'], ['Mai', '2027-05']];
    const tp_weekOfIso = (iso, mon) => { const d = tp_PDAYS.find(x => x.iso >= iso && (!mon || x.di === 0)); return d ? d.w : tp_NWEEKS - 1; };
    const tp_goW = w => this.setState({ tpW: Math.max(0, Math.min(tp_NWEEKS - tp_nW, w)), tpMsg: '' });
    const tp = { days: tp_vis.map(d => d.label + (d.hol ? ' · ' + d.hol : '')), rows: tpRows, lead: TM.lead, hasItems: tpOpen.length > 0, noItems: tpOpen.length === 0, hasMsg: !!s.tpMsg, msg: s.tpMsg || '',
      items: tpOpen.map(it => ({ title: it.title, type: it.type, typeBg: it.typeBg, needs: it.needs, due: it.due + (it.dueIso ? ' (' + tp_kwIso(it.dueIso) + ')' : ''), h: fmtH(tp_hOf(it)) + ' h', ring: s.tpSel === it.id ? accent : t.border, bg: s.tpSel === it.id ? t.soft : t.surface, pressed: s.tpSel === it.id ? 'true' : 'false',
        drag: this.dragStart('tp:' + it.id), dragEnd: this.dragEnd(), pick: () => this.setState({ tpSel: s.tpSel === it.id ? null : it.id, tpMsg: '' }) })),
      hint: tpSelIt ? '„' + tpSelIt.title + '“ gewählt: jetzt einen Tag anklicken. Grün umrandet: passt, gelb: Qualifikation fehlt oder nach der Fälligkeit.' : 'Aufgabe auf Person und Tag ziehen, oder erst anklicken und dann den Tag. Mit ‹ › oder den Monaten bis Mitte Mai blättern. Klick auf eine verteilte Aufgabe nimmt sie zurück.',
      hasJump: !!(tpSelIt && tpSelIt.dueIso && !(tpSelIt.dueIso >= tp_vis[0].iso && tpSelIt.dueIso <= tp_last.iso)), jumpLabel: tpSelIt && tpSelIt.dueIso ? 'Zur Fälligkeit ' + tpSelIt.due + ' (' + tp_kwIso(tpSelIt.dueIso) + ')' : '', jump: () => { if (tpSelIt && tpSelIt.dueIso) tp_goW(tp_weekOfIso(tpSelIt.dueIso) - tp_nW + 1); },
      isW1: !tp_isW4, isW4: tp_isW4, gridCols: '150px repeat(' + tp_vis.length + ', minmax(' + (tp_isW4 ? '30px' : '96px') + ', 1fr))',
      weekHeads: tp_isW4 ? [0, 1, 2, 3].map(k => 'KW ' + tp_kwOf(tp_w0 + k) + ' · ' + tp_vis[k * 5].label.slice(3)) : [],
      dayHeads: tp_vis.map(d => { const tmH = TM.members.map(m => [m[0], holAt(d.iso, siteOf(m[0]))]).filter(z => z[1]); return { wd: tp_WDN[d.di], num: d.iso.slice(8, 10), fg: tmH.length === TM.members.length ? RED : (tmH.length ? '#CA5010' : t.muted), title: d.label + (tmH.length ? ', ' + (tmH.length === TM.members.length ? tmH[0][1] + ' (alle)' : tmH.map(z => z[0] + ': ' + z[1]).join(', ')) : '') }; }),
      nav: { label: tp_isW4 ? 'KW ' + tp_kwOf(tp_w0) + ' bis ' + tp_kwOf(tp_w0 + 3) : 'KW ' + tp_kwOf(tp_w0), range: tp_vis[0].label + ' bis ' + tp_last.label + tp_last.iso.slice(0, 4),
        prev: () => tp_goW(tp_w0 - tp_nW), next: () => tp_goW(tp_w0 + tp_nW), today: () => tp_goW(0), prevOp: tp_w0 > 0 ? '1' : '0.35', nextOp: tp_w0 + tp_nW < tp_NWEEKS ? '1' : '0.35' },
      monthChips: tp_MCH.map(([l, ym]) => { const on = tp_vis[Math.min(2, tp_vis.length - 1)].iso.slice(0, 7) === ym; return { label: l, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => tp_goW(tp_weekOfIso(ym + '-01', true)) }; }),
      zooms: [['w1', '1 Woche, Details'], ['w4', '4 Wochen, kompakt']].map(([k, l]) => { const on = (s.tpZoom || 'w1') === k; return { label: l, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => this.setState({ tpZoom: k, tpW: tp_w0, tpMsg: '' }) }; }) };
    tp.sites = TM.members.map(([n]) => { const cur = siteOf(n); return { name: n, ini: ini(n), color: AV[n] || accent, site: cur, label: (SITES.find(z => z[0] === cur) || ['', cur])[1], go: () => { const i = SITES.findIndex(z => z[0] === cur), nx = SITES[(i + 1) % SITES.length][0]; this.setState({ siteBy: Object.assign({}, s.siteBy, { [n]: nx }), tpMsg: n + ': Standort jetzt ' + SITES.find(z => z[0] === nx)[1] + '. Feiertage in der Planung folgen dem Standort.' }); } }; });
    tp.siteNote = (() => { const vis = tp_vis.map(d => TM.members.map(m => [m[0], d, holAt(d.iso, siteOf(m[0]))]).filter(z => z[2] && z[2] !== 'Betriebsruhe')).reduce((a, b) => a.concat(b), []); const only = vis.filter(z => TM.members.some(m => !holAt(z[1].iso, siteOf(m[0])))); return only.length ? 'Standort-Feiertage im Zeitraum: ' + only.slice(0, 4).map(z => z[1].label + ' ' + z[2] + ' (' + z[0] + ')').join(', ') + (only.length > 4 ? ' …' : '') : 'Im sichtbaren Zeitraum gelten für alle dieselben Feiertage.'; })();

    const tpKiPlan = () => { const extra = {}, res = [];
      tpOpen.forEach(it => { const h = tp_hOf(it); let best = null;
        const cand = it.dueIso && it.dueIso > tp_vis[0].iso ? tp_PDAYS.filter(d => d.iso >= tp_vis[0].iso && d.iso <= it.dueIso) : tp_vis;
        TM.members.forEach(([name, role, loads]) => { const gap = needGap(name, it.needs).length;
          cand.forEach((d, k) => { const inf = tp_dayInfo(name, loads, d, extra); if (inf.off) return;
            const after = inf.h + h, score = gap * 100 + Math.max(0, after - DAYH) * 10 + after + k * 0.05;
            if (!best || score < best.score) best = { name, label: d.label, iso: d.iso, w: d.w, score, after, gap }; }); });
        if (best) { extra[best.name + '|' + best.iso] = (extra[best.name + '|' + best.iso] || 0) + h; res.push({ it, best }); } });
      return res; };
    const assignD = (id, name, m) => { const dm = demList.find(z => z.id === id); if (!dm) return; const gap = needGap(name, dm.need); const loads = (TM.members.find(x => x[0] === name) || [0, 0, [0]])[2];
      let peak = 0; for (let k = m; k < Math.min(6, m + dm.months); k++) peak = Math.max(peak, loadM(name, loads, k) + dm.pct);
      this.setState({ tdPlan: Object.assign({}, this.state.tdPlan, { [id]: { who: name, from: m } }), tdSel: null, tpMsg: '„' + dm.title + '“ ab ' + MONTHS[m] + ' bei ' + name + ' (' + dm.pct + ' % für ' + dm.months + ' Monate).' + (peak > 100 ? ' Achtung: Spitze ' + peak + ' %.' : ' Spitze ' + peak + ' %.') + (gap.length ? ' Qualifikation: ' + gap.join(', ') + '.' : '') }); };
    const kiMon = () => { const extra = {}, res = [];
      demList.filter(dm => !tdP[dm.id]).forEach(dm => { let best = null;
        const opts = [];
        TM.members.forEach(([name, role, loads]) => { const gap = needGap(name, dm.need).length;
          for (let sh = 0; sh <= 3 && dm.from + sh < 6; sh++) { const f0 = dm.from + sh; let peak = 0;
            for (let m = f0; m < Math.min(6, f0 + dm.months); m++) peak = Math.max(peak, loadM(name, loads, m, extra) + dm.pct);
            opts.push({ name, peak, gap, from: f0, shift: sh }); } });
        const fit = opts.filter(o => o.peak <= 100 && !o.gap).sort((x, y) => x.shift - y.shift || x.peak - y.peak);
        const fit2 = opts.filter(o => o.peak <= 100).sort((x, y) => x.gap - y.gap || x.shift - y.shift || x.peak - y.peak);
        best = fit[0] || opts.filter(o => !o.gap && !o.shift).sort((x, y) => x.peak - y.peak)[0] || fit2[0] || opts.filter(o => !o.shift).sort((x, y) => x.gap - y.gap || x.peak - y.peak)[0];
        if (best) { for (let m = best.from; m < Math.min(6, best.from + dm.months); m++) extra[best.name + '|' + m] = (extra[best.name + '|' + m] || 0) + dm.pct; res.push({ dm, best }); } });
      return res; };
    const isMon = s.tpH === 'monate';
    const kiW = s.tpKi && !isMon ? tpKiPlan() : [], kiM = s.tdKi && isMon ? kiMon() : [];
    const applyW = list => { const pl = Object.assign({}, this.state.tplan), cl = Object.assign({}, this.state.claimed); list.forEach(r => { pl[r.it.id] = { who: r.best.name, iso: r.best.iso }; cl[r.it.id] = 'Zugewiesen an ' + r.best.name + ' für ' + r.best.label + ' (KI-Vorschlag)'; });
      this.setState({ tplan: pl, claimed: cl, tpKi: list.length === kiW.length ? false : this.state.tpKi, tpMsg: (list.length === 1 ? '„' + list[0].it.title + '“' : list.length + ' Aufgaben') + ' nach KI-Vorschlag verteilt. Alle haben sie sofort in Meine Arbeit.' }); };
    const applyM = list => { const td = Object.assign({}, this.state.tdPlan); list.forEach(r => { td[r.dm.id] = { who: r.best.name, from: r.best.from }; });
      this.setState({ tdPlan: td, tdKi: list.length === kiM.length ? false : this.state.tdKi, tpMsg: (list.length === 1 ? '„' + list[0].dm.title + '“' : list.length + ' Bedarfe') + ' nach KI-Vorschlag eingeplant.' }); };
    const kiRows = isMon ? kiM.map(r => ({ title: r.dm.title, to: r.best.name + ' ab ' + MONTHS[r.best.from] + (r.best.shift ? ' (' + r.best.shift + ' Mon. später als gewünscht)' : ''), why: (r.best.gap ? '⚠ Qualifikation knapp' : '✓ ' + (r.dm.need || 'passt')) + ' · Spitze danach ' + r.best.peak + ' %' + (r.best.peak > 100 ? ' · geht nur mit Überlast, Projektleitung fragen' : '') + (r.best.shift ? ' · früher wäre jemand über 100 %' : ''), color: r.best.peak > 100 ? RED : (r.best.gap || r.best.shift ? '#A33F06' : GREEN), take: () => applyM([r]) }))
      : kiW.map(r => ({ title: r.it.title, to: r.best.name + ', ' + r.best.label + ' (KW ' + tp_kwOf(r.best.w) + ')', why: (r.best.gap ? '⚠ Qualifikation knapp' : '✓ ' + r.it.needs) + ' · Tag danach ' + fmtH(r.best.after) + ' von 5,6 h' + (r.best.after > DAYH ? ' · nur mit Mehrarbeit oder auf zwei Tage verteilt' : ''), color: r.best.after > DAYH ? RED : (r.best.gap ? '#A33F06' : GREEN), take: () => applyW([r]) }));
    Object.assign(tp, {
      isWoche: !isMon, isMonate: isMon, heading: isMon ? 'Grobplanung Dezember bis Mai' : 'Tagesplanung bis Mai · Aufgaben auf Person und Tag',
      horizons: [['woche', 'Tage (bis 6 Monate)'], ['monate', '6 Monate grob']].map(([k, l]) => ({ label: l, pressed: (s.tpH || 'woche') === k ? 'true' : 'false', ring: (s.tpH || 'woche') === k ? accent : t.border, bg: (s.tpH || 'woche') === k ? t.soft : t.surface, go: () => this.setState({ tpH: k, tpMsg: '' }) })),
      kiOn: s.kiPref.team !== false, kiBtn: () => this.setState(isMon ? { tdKi: !s.tdKi } : { tpKi: !s.tpKi }),
      kiOpen: (isMon ? s.tdKi : s.tpKi) && s.kiPref.team !== false, kiRows, kiHas: kiRows.length > 0, kiNone: kiRows.length === 0,
      kiNote: isMon ? 'Die KI verteilt offene Bedarfe so, dass die Qualifikation passt und niemand über 100 % kommt; wenn nötig schiebt sie den Start um bis zu 3 Monate. Grundlage: Projektanteile, wiederkehrende Aufgaben, Abwesenheiten.'
        : (kiW.some(r => r.best.after > DAYH) ? 'Die Woche ist voll: ' + kiW.filter(r => r.best.after > DAYH).length + ' von ' + kiW.length + ' Aufgaben passen nur mit Mehrarbeit. Besser einen späteren Tag vor der Fälligkeit wählen oder in Teile schneiden.' : 'Die KI verteilt so, dass die Qualifikation passt und die Tage unter 5,6 h bleiben. Aufgaben mit späterer Fälligkeit legt sie auf den ersten passenden Tag bis dahin, mit Urlaub, Feiertagen und wiederkehrenden Aufgaben.'),
      kiAll: () => (isMon ? applyM(kiM) : applyW(kiW)), kiClose: () => this.setState(isMon ? { tdKi: false } : { tpKi: false }),
      months: MONTHS,
      monRows: TM.members.map(([name, role, loads]) => ({ name, role, ini: ini(name), color: AV[name] || accent, cells: MONTHS.map((ml, m) => { const v2 = loadM(name, loads, m), key = 'td|' + name + '|' + m, hot = s.dragOver === key;
        const starts = demList.filter(dm => tdP[dm.id] && tdP[dm.id].who === name && tdP[dm.id].from === m);
        return { label: v2 + ' %', bg: hot ? t.soft : (v2 > 100 ? '#FDE7E9' : (v2 >= 80 ? '#FFF4CE' : '#DFF6DD')), fg: v2 > 100 ? '#A4262C' : (v2 >= 80 ? '#5C4300' : '#0E4F0E'), bd: hot ? accent : 'transparent', aria: name + ', ' + ml,
          chips: starts.map(dm => ({ label: '→ ' + dm.short + ' ' + dm.pct + ' % · ' + dm.months + ' Mon.', aria: dm.title + ' zurücknehmen', open: () => { const o = Object.assign({}, this.state.tdPlan); delete o[dm.id]; this.setState({ tdPlan: o, tpMsg: '„' + dm.title + '“ ist wieder offen.' }); } })),
          over: this.dragOver(key), drop: this.dropOn(key, id => { if (typeof id === 'string' && id.indexOf('td:') === 0) assignD(id.slice(3), name, m); }),
          click: () => { if (this.state.tdSel) assignD(this.state.tdSel, name, m); else { const d0 = tp_PDAYS.find(x => x.mon === m); this.setState({ tpH: 'woche', tpZoom: 'w4', tpW: Math.min(tp_NWEEKS - 4, d0 ? d0.w : 0), tpMsg: ml + ' Tag für Tag. Zurück zur Grobplanung über „6 Monate grob“.' }); } } }; }) })),
      demItems: demList.filter(dm => !tdP[dm.id]).map(dm => ({ title: dm.title, sub: dm.pct + ' % · ' + MONTHS[dm.from] + ' bis ' + MONTHS[Math.min(5, dm.from + dm.months - 1)] + (dm.need ? ' · ' + dm.need : ''), proj: dm.proj,
        ring: s.tdSel === dm.id ? accent : t.border, bg: s.tdSel === dm.id ? t.soft : t.surface, drag: this.dragStart('td:' + dm.id), dragEnd: this.dragEnd(), pick: () => this.setState({ tdSel: s.tdSel === dm.id ? null : dm.id }) })),
      noDem: demList.filter(dm => !tdP[dm.id]).length === 0,
      recur: recur.map(([title, rhythm, who, h, freq]) => ({ title, sub: rhythm + ' · ' + who + ' · ' + h.toLocaleString('de-DE') + ' h je Termin, etwa ' + (Math.round(h * (RFREQ[freq] || 1) * 10) / 10).toLocaleString('de-DE') + ' h im Monat' })),
      addRecur: () => this.setState({ panel: { kind: 'new', id: 'new', from: 'teams' }, nt: Object.assign({}, s.nt, { kind: 'aufgabe', who: 'ich', title: '', rep: 'wöchentlich', ctx: s.team === 'instandhaltung' ? 'ih' : null, proj: s.team === 'instandhaltung' ? 'Instandhaltung Halle 2' : 'Ohne Projekt', co: [] }) }),
      monHint: s.tdSel ? 'Bedarf gewählt: jetzt Person und Startmonat anklicken.' : 'Bedarf aus Projekten auf Person und Startmonat ziehen oder anklicken und dann die Zelle. Zellen zeigen die Auslastung inklusive Projektanteilen und wiederkehrender Aufgaben. Ohne Auswahl öffnet ein Klick den Monat Tag für Tag.'
    });
    const tm = {
      name: TM.name, code: TM.code, color: TM.color, lead: TM.lead, memberCount: TM.members.length,
      kpis: [
        { label: 'Im Team-Eingang', value: String(openInbox), color: t.text },
        { label: 'Störungen offen', value: String(TM.inbox.filter(it => it.type === 'Störung' && !s.claimed[it.id]).length), color: RED },
        { label: 'Ø Auslastung ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '', value: avgLoad + ' %', color: avgLoad > 100 ? RED : t.text },
        { label: 'Zertifikate ≤ 60 Tage', value: String(expiring), color: expiring ? '#8A3707' : t.text }
      ],
      heat, inbox, skills: TM.skills,
      skillRows: TM.members.map(([name]) => ({ name, levels: (TM.levels[name] || []).map((lv, i) => ({ aria: name + ', ' + TM.skills[i] + ': Stufe ' + lv + ' von 4', dots: [1, 2, 3, 4].map(n => ({ bg: n <= lv ? accent : 'transparent', bd: n <= lv ? accent : t.strong })) })) })),
      certs, noCerts: certs.length === 0
    };
