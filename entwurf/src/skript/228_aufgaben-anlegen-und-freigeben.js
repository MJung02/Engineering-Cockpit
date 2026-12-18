
    // Aufgaben anlegen und freigeben
    const nts = s.nt, forOther = nts.who === 'andere', toTeam = nts.who === 'team', ntTk = TEAMS[nts.teamK] ? nts.teamK : 'instandhaltung', ntT = TEAMS[ntTk], target = forOther ? nts.person : (toTeam ? 'Team ' + ntT.name : 'Du');
    const tLoad = k => { const ms = TEAMS[k].members.filter(m => m[2][1] > 0); return Math.round(ms.reduce((acc, m) => acc + m[2][1], 0) / Math.max(1, ms.length)); };
    const tOpen = k => TEAMS[k].inbox.concat((s.teamAdd || {})[k] || []).filter(it => !s.claimed[it.id]).length;
    const bossOf = BOSS[target], inProj = nts.proj !== 'Ohne Projekt';
    const mode = ((typeof EC_REAL !== 'undefined' && EC_REAL) && !window.EC_FIRMA) ? (!forOther || toTeam ? 'ich' : 'projekt') : toTeam ? 'teamq' : !forOther ? 'ich' : (inProj ? 'projekt' : (bossOf === 'Du' ? 'chef' : (TEAM_OF[target] === TEAM_OF['Du'] ? 'team' : 'extern')));
    const selfApproved = mode !== 'extern' && mode !== 'team' && mode !== 'teamq';
    // Auslastung: Vorschau = feste Beispielwerte (KW 47); Echtbetrieb = echte offene Aufgaben der Woche, in der die neue Aufgabe fällig wird
    const REAL228 = typeof EC_REAL !== 'undefined' && EC_REAL;
    const wkNt = (() => { if (!REAL228) return null; const iso = (nts.due && /^\d{4}-\d\d-\d\d$/.test(nts.due) && nts.due > TODAY_ISO) ? nts.due : TODAY_ISO, d = D(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const a = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return { a, e: this.isoAdd(a, 6), kw: ecIsoKw(D(a)) }; })();
    const wkPct = n => { const h = TASKS.filter(x => !this.isDone(x) && !x.zs && this.ownerOf(x) === n && x.due && x.due <= wkNt.e && (x.due >= wkNt.a || wkNt.a <= TODAY_ISO)).reduce((a, x) => a + ecEstH(x), 0); return Math.round(h / PLAN_H * 100); };
    const realMem = REAL228 && toTeam ? ntT.members.map(m => m[0]).filter(Boolean) : [];
    const hasLoad = !REAL228 || (toTeam ? realMem.length > 0 : !!target);
    const ldBefore = REAL228 ? (hasLoad ? (toTeam ? Math.round(realMem.reduce((a, n) => a + wkPct(n), 0) / realMem.length) : wkPct(target)) : 0) : (toTeam ? tLoad(ntTk) : LOAD47[target]), ldAfter = Math.round(ldBefore + nts.h / PLAN_H * 100 / (toTeam ? Math.max(1, ntT.members.length) : 1));
    const ldKw = REAL228 ? 'KW ' + wkNt.kw : 'KW 47';
    const setNt = patch => () => this.setState({ nt: Object.assign({}, nts, patch) });
    const pick = (on, label, patch) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: setNt(patch) });
    const stepOf = (label, i, n) => ({ label, bg: i === n - 1 ? GREEN : accent, fg: '#FFFFFF', arrow: i === n - 1 ? 'none' : 'inline' });
    const FLOW = {
      ich: [['Du legst an', 'Sofort in Meine Arbeit'], 'Keine Freigabe nötig', 'Eigene Aufgaben stehen sofort in Meine Arbeit und zählen in deine planbare Zeit.', 'Aufgabe anlegen'],
      projekt: [['Du weist zu', target + ' arbeitet'], 'Im Projekt: direkt zugewiesen', 'Im Projekt gelten die Projektrollen. Keine Freigabe und keine Annahme nötig, die Aufgabe zählt in den freigegebenen Projektanteil von ' + target + '.', 'Aufgabe zuweisen'],
      chef: [['Du legst an', target + ' arbeitet'], 'Du bist Chef von ' + target, 'Die Aufgabe ist sofort freigegeben. ' + target + ' wird benachrichtigt.', 'Aufgabe anlegen'],
      team: [['Du gibst ab', target + ' nimmt an', target + ' arbeitet'], target + ' ist in deinem Team', 'Unter Teamkollegen braucht es keine Freigabe durch den Chef. ' + target + ' muss die Aufgabe annehmen und kann sie ablehnen oder einen anderen Termin vorschlagen.', 'An ' + target + ' senden'],
      teamq: [['Du gibst ans Team', ntT.lead + ' verteilt', 'Person arbeitet'], 'An Team ' + ntT.name + ' · Teamleitung ' + ntT.lead, 'Die Aufgabe landet im Team-Eingang. ' + ntT.lead + ' verteilt sie in der Tagesplanung auf Person und Tag, oder jemand aus dem Team übernimmt sie selbst. Bis dahin zählt sie in die Team-Kapazität, nicht bei einer Person. Du siehst unter „Von mir vergeben“, wer sie bekommen hat.', 'An Team ' + ntT.name + ' geben'],
      extern: [['Du fragst an', bossOf + ' gibt frei', target + ' arbeitet'], 'Freigabe durch ' + bossOf + ', Chef von ' + target, target + ' ist nicht in deinem Team. ' + target + ' sieht die Aufgabe sofort als „angefragt“ und kann einen Einwand schreiben; in die Kapazität zählt sie erst nach der Freigabe. Ohne Entscheidung erinnert das Cockpit ' + bossOf + ' nach 2 Arbeitstagen.', 'Zur Freigabe senden']
    }[mode];
    const stepL = FLOW[0];
    const NKIND = [['aufgabe', '☐', 'Aufgabe'], ['ms', '◆', 'Meilenstein'], ['gate', '◈', 'Quality Gate'], ['phase', '▭', 'Phase / Arbeitspaket'], ['projekt', '▣', 'Projekt'], ['antrag', '✚', 'Projektantrag']], NSHORT = { aufgabe: 'Aufgabe', ms: 'Meilenstein', gate: 'Gate', phase: 'Phase', projekt: 'Projekt', antrag: 'Antrag' };
    const ctxPk = nts.ctx && PNAME_OF[nts.ctx] ? nts.ctx : null, nPk = PK_OF[nts.proj] || ctxPk || 'sm42';
    const nKind = !ctxPk && ['ms', 'gate', 'phase'].includes(nts.kind) ? 'aufgabe' : (nts.kind || 'aufgabe'), isNodeK = ['ms', 'gate', 'phase'].includes(nKind);
    const isoN = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    const addDays = (iso, d) => { const x = D(iso); x.setDate(x.getDate() + d); return isoN(x); };
    const NDATES = [0, 7, 14, 28, 56, 98].map(n => { const d = new Date(TODAY.getTime() + n * DAY); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return [iso, n ? fmt(d) : 'Heute']; });
    const CHECKS = { 'Konstruktionsfreigabe': ['Zeichnungen freigegeben', 'Stückliste vollständig', 'Risikobeurteilung aktualisiert'], 'FAT': ['Prüfprotokoll vollständig', 'Mängelliste abgearbeitet', 'Dokumentation übergeben'], 'SAT / Abnahme': ['Abnahmeprotokoll unterschrieben', 'Einweisung der Bediener erfolgt', 'Restpunkte vereinbart'], 'Ohne Checkliste': [] };
    const phasesN = PTREE_OF[nPk].filter(n => n.type === 'phase' && !n.pd);
    const ownersN = (PMEMBERS[nPk] || []).map(m => m[0]).filter(n => n !== 'Kunde').concat(nKind === 'gate' ? ['Geschäftsführung', 'Kunde', 'Qualität'] : []);
    const nodeTitle = (nts.title || '').trim() || ({ ms: 'Neuer Meilenstein', gate: 'Neues Quality Gate', phase: 'Neue Phase' })[nKind] || '';
    const nt = {
      nodeHint: !ctxPk, kinds: NKIND.filter(k => (ctxPk ? !(k[0] === 'antrag' || k[0] === 'projekt') : !['ms', 'gate', 'phase'].includes(k[0]))).map(([k, icon, label]) => ({ icon, label, short: NSHORT[k], pressed: nKind === k ? 'true' : 'false', ring: nKind === k ? accent : t.border, bg: nKind === k ? t.soft : t.surface,
        go: setNt(Object.assign({ kind: k, parent: null, owner: 'Du' }, ['ms', 'gate', 'phase'].includes(k) && nts.proj === 'Ohne Projekt' ? { proj: 'SM42 Schraubstation' } : {})) })),
      inProjHint: !!ctxPk, ctxText: ctxPk ? 'Du bist im Projekt ' + PNAME_OF[ctxPk] + '. Was du hier anlegst, gehört zu diesem Projekt.' : '',
      leaveProj: setNt({ ctx: null, proj: 'Ohne Projekt', kind: 'aufgabe' }),
      hasTitle: nKind !== 'antrag', title: nts.title || '', setTitle: e => { const v = e && e.target ? e.target.value : ''; this.setState({ nt: Object.assign({}, this.state.nt, { title: v }) }); },
      titlePh: ({ projekt: 'Name des Projekts', aufgabe: 'Was ist zu tun? (Bug: … oder Story: … legt den Typ fest)', ms: 'z. B. Schaltschrank geliefert', gate: 'z. B. Gate G4: Abnahme beim Kunden', phase: 'z. B. Inbetriebnahme vor Ort' })[nKind] || '',
      isProjKind: nKind === 'projekt', isTaskKind: nKind === 'aufgabe', isNodeKind: isNodeK, isGateKind: nKind === 'gate', isPhaseKind: nKind === 'phase', isAntragKind: nKind === 'antrag',
      other: forOther, toTeam,
      teams: Object.keys(TEAMS).map(k => { const on = ntTk === k, ld = tLoad(k); return { name: TEAMS[k].name, color: TEAMS[k].color, sub: 'Leitung ' + TEAMS[k].lead + ' · ' + TEAMS[k].members.length + ' Personen', load: 'Ø ' + ld + ' % · ' + tOpen(k) + ' im Team-Eingang', loadColor: ld > 95 ? RED : (ld >= 85 ? '#A33F06' : GREEN),
        pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: setNt({ teamK: k, need: null }) }; }),
      needChips: ['egal'].concat(ntT.skills).map(sk => { const on = (nts.need || 'egal') === sk; return { label: sk === 'egal' ? 'keine Vorgabe' : sk + ' ≥ 3', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: setNt({ need: sk }) }; }),
      more: !!nts.more, moreOpen: nts.more ? 'true' : 'false', moreIcon: nts.more ? '▾' : '▸', moreToggle: setNt({ more: !nts.more }),
      moreSum: [(nts.rep || 'nie') !== 'nie' ? '🔁 ' + nts.rep : 'einmalig', (nts.co || []).length ? '👥 ' + nts.co.join(', ') : ''].filter(Boolean).join(' · '),
      forBtns: [['ich', 'Ich'], ['andere', 'Eine Person']].concat(((typeof EC_REAL !== 'undefined' && EC_REAL) && !window.EC_FIRMA) ? [] : [['team', 'Ein Team']]).map(([k, label]) => ({ label, pressed: nts.who === k ? 'true' : 'false', bg: nts.who === k ? t.surface : 'transparent', fg: nts.who === k ? t.text : t.muted, go: setNt({ who: k }) })),
      pq: nts.pq || '', setPq: e => this.setState({ nt: Object.assign({}, this.state.nt, { pq: e && e.target ? e.target.value : '' }) }),
      pqInfo: (q0 => q0 ? (h0 => h0 + ' Treffer' + (h0 > 8 ? ', die ersten 8. Genauer suchen, z. B. mit Abteilung.' : ''))(NT_PEOPLE.concat(DIR.map(d => d[0])).filter(n => (n + ' ' + (TEAM_OF[n] || '')).toLowerCase().includes(q0)).length) : 'Vorschläge: dein Umfeld. Die Suche findet alle 500 Kollegen nach Name oder Abteilung.')((nts.pq || '').trim().toLowerCase()),
      people: ((q0 => q0 ? NT_PEOPLE.concat(DIR.map(d => d[0])).filter(n => (n + ' ' + (TEAM_OF[n] || '')).toLowerCase().includes(q0)).slice(0, 8) : NT_PEOPLE.concat(nts.person && !NT_PEOPLE.includes(nts.person) ? [nts.person] : []))((nts.pq || '').trim().toLowerCase())).map(n => Object.assign(pick(nts.person === n, n, { person: n }), { name: n, ini: ecIni(n), av: ecAv(n, accent), boss: (TEAM_OF[n] === TEAM_OF['Du'] ? 'Dein Team' : 'Team ' + TEAM_OF[n]) + ' · Chef: ' + (BOSS[n] === 'Du' ? 'du' : BOSS[n]), load: (LOAD47[n] || 50) + ' %', loadColor: (LOAD47[n] || 50) >= 90 ? '#A33F06' : t.text })),
      projs: (ctxPk ? [PNAME_OF[ctxPk]] : NT_PROJ.concat((s.uprojs || []).filter(u => u && u.name && !u.archived && !(((s.psetBy || {})[u.key]) || {}).archived).map(u => u.name)).filter((n, i, a) => a.indexOf(n) === i)).map(n => pick(nts.proj === n, n, { proj: n })),
      hVal: nts.h, setH: e => { const v = parseFloat(String(e && e.target ? e.target.value : '').replace(',', '.')); if (v > 0) this.setState({ nt: Object.assign({}, this.state.nt, { h: Math.max(0.5, Math.round(v * 2) / 2) }) }); },
      dueTime: nts.dueTime || '', setDueTime: e => { const v = e && e.target ? e.target.value : ''; this.setState({ nt: Object.assign({}, this.state.nt, { dueTime: /^\d\d:\d\d$/.test(v) ? v : '' }) }); },
      hours: NT_H.map(h => pick(nts.h === h, h.toLocaleString('de-DE') + ' h', { h })),
      steps: stepL.map((l, i) => stepOf(l, i, stepL.length)),
      flowTitle: FLOW[1], flowText: FLOW[2],
      loadText: !hasLoad ? '' : (toTeam ? 'Team ' + ntT.name + ' in ' + ldKw + ': Ø ' + ldBefore + ' % → ' + ldAfter + ' % · ' + tOpen(ntTk) + ' Aufgaben warten schon im Team-Eingang' : (forOther ? 'Auslastung ' + target : 'Deine Auslastung') + ' in ' + ldKw + ': ' + ldBefore + ' % → ' + ldAfter + ' %' + (ldAfter > 100 ? ' · über der planbaren Zeit' : '')), hasLoad,
      loadColor: ldAfter > 100 ? RED : GREEN, boxBd: ldAfter > 100 ? RED : accent,
      nodeProjs: (ctxPk ? [PNAME_OF[ctxPk]] : Object.values(PNAME_OF)).map(n => pick(nts.proj === n, n, { proj: n, parent: null, owner: 'Du' })),
      parentLabel: nKind === 'phase' ? 'Wo einordnen?' : 'Gehört zu Phase',
      phases: [{ id: null, name: nKind === 'phase' ? 'Oberste Ebene (neue Phase)' : 'Ohne Phase' }].concat(phasesN).map(ph => pick((nts.parent || null) === ph.id, ph.id ? (nKind === 'phase' ? 'Arbeitspaket in „' + ph.name + '“' : ph.name) : ph.name, { parent: ph.id })),
      dateLabel: nKind === 'phase' ? 'Beginnt am' : 'Termin', dates: NDATES.map(([iso, l]) => pick(nts.date === iso, l, { date: iso })), dateIso: nts.date, setDate: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) this.setState({ nt: Object.assign({}, this.state.nt, { date: v }) }); },
      dueIso: nts.due || TODAY_ISO, setDue: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) this.setState({ nt: Object.assign({}, this.state.nt, { due: v }) }); },
      coChips: (inProj && PK_OF[nts.proj] ? (PMEMBERS[PK_OF[nts.proj]] || []).map(m => m[0]).filter(n => n !== 'Kunde' && n !== target) : []).map(n => { const on = (nts.co || []).includes(n); return { label: (on ? '✓ ' : '+ ') + n, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: setNt({ co: on ? (nts.co || []).filter(c => c !== n) : (nts.co || []).concat([n]) }) }; }),
      hasCo: !!(inProj && PK_OF[nts.proj]),
      repChip: (nts.rep || 'nie') === 'nie' ? '↻ Wiederholen' : '↻ ' + nts.rep, repToggle: setNt({ repOpen: !nts.repOpen }), repOpen: (nts.repOpen || (nts.rep || 'nie') !== 'nie') ? 'true' : 'false', repShow: !!nts.repOpen, repRing: (nts.rep || 'nie') !== 'nie' || nts.repOpen ? accent : t.border, repBg: (nts.rep || 'nie') !== 'nie' ? t.soft : t.surface,
      reps: ['nie', 'täglich', 'wöchentlich', 'monatlich', 'quartalsweise', 'jährlich', 'nach Betriebsstunden'].map(r => pick((nts.rep || 'nie') === r, r === 'nie' ? 'einmalig' : r, { rep: r })), repNote: (nts.rep || 'nie') === 'nie' ? '' : 'Das Cockpit legt die nächste Aufgabe automatisch an, sobald diese erledigt ist, und plant sie in Teamplanung und Kapazität ein.', hasRep: (nts.rep || 'nie') !== 'nie',
      durs: [[7, '1 Woche'], [14, '2 Wochen'], [28, '4 Wochen'], [56, '8 Wochen']].map(([d, l]) => pick(nts.dur === d, l, { dur: d })),
      ownerLabel: nKind === 'gate' ? 'Entscheidet' : 'Verantwortlich', owners: ownersN.map(n => pick(nts.owner === n, n, { owner: n })),
      checks: Object.keys(CHECKS).map(c => pick(nts.check === c, c, { check: c })), checkItems: (CHECKS[nts.check] || []).map(x => ({ text: x })), hasCheckItems: (CHECKS[nts.check] || []).length > 0,
      nodeInfo: nKind === 'ms' ? 'Ein Meilenstein ist ein Termin ohne Dauer (◆). Er steht danach im Gantt, in den Meilensteinen und im Kalender aller Beteiligten. Aufgaben ordnest du ihm in der Aufgabe zu.'
        : (nKind === 'gate' ? 'Ein Quality Gate ist ein Meilenstein mit Prüfung: Checkliste, Entscheider und Ergebnis „Bestanden“, „Mit Auflage bestanden“ oder „Nicht bestanden“.'
        : 'Auf oberster Ebene entsteht eine neue Phase, unter einer Phase ein Arbeitspaket mit Dauer. Beides lässt sich danach im Gantt ziehen.'),
      submitLabel: isNodeK ? NKIND.find(k => k[0] === nKind)[2] + ' anlegen' : (nKind === 'antrag' ? 'Zum Projektantrag' : (nKind === 'projekt' ? 'Weiter: Vorlage wählen' : FLOW[3])),
      submit: () => {
        if (nKind === 'antrag') return this.setState({ screen: 'antrag', aStep: 1, panel: null, aMsg: '' });
        if (nKind === 'projekt') return this.setState({ screen: 'pnew', panel: null, newP: { tpl: 'leer', name: (nts.title || '').trim(), start: ecDatumOder('2026-11-23', 0), color: '#0F6CBD', members: ['Du'], stufe: null, mods: {}, err: '' }, nt: Object.assign({}, nts, { title: '', kind: 'aufgabe' }) });
        if (isNodeK) {
          const pk = nPk, par = nts.parent ? NODE[nts.parent] : null, id = 'nn' + (s.rev || 0) + '_' + Object.keys(NODE).length;
          const end = nKind === 'phase' ? addDays(nts.date, nts.dur) : nts.date;
          const n = { id, name: nodeTitle, type: nKind === 'phase' ? (par ? 'ms' : 'phase') : 'gate', start: nts.date, end, owner: nts.owner || 'Du', tasks: [], done: false,
            kindLabel: nKind === 'ms' ? 'Meilenstein' : (nKind === 'gate' ? 'Quality Gate' : (par ? 'Arbeitspaket' : 'Phase')), msPoint: nKind === 'ms', checks: nKind === 'gate' ? (CHECKS[nts.check] || []) : [] };
          if (n.type === 'phase') n.children = [];
          if (par) par.children = (par.children || []).concat([n]); else PTREE_OF[pk].push(n);
          NODE[id] = n; PARENT[id] = par ? par.id : null;
          const fitMsg = (par ? this.fitInto(n, par) : '') + this.autoDep(id);
          const pv = { sm42: 'sm42p', rl2: 'rl2p', pd: 'pdp', ih: 'ihp' }[pk];
          return this.setState({ rev: (s.rev || 0) + 1, screen: 'projekt', proj: pk, ptab: 'planung', mview: Object.assign({}, s.mview, { [pv]: nKind === 'phase' ? 'gantt' : 'ms' }),
            panel: { kind: 'node', id, from: 'planung' }, nt: Object.assign({}, nts, { title: '' }),
            mvMsg: n.kindLabel + ' „' + nodeTitle + '“ angelegt' + (par ? ' in „' + par.name + '“' : '') + ', ' + (nKind === 'phase' ? fmt(D(n.start)) + ' bis ' + fmt(D(n.end)) : 'Termin ' + fmt(D(n.end))) + ' · alle Projektmitglieder sehen es sofort.' + fitMsg });
        }
        const [ntArt, ntRest] = ecArtVorsilbe((nts.title || '').trim()), title = ntRest.trim() || 'Neue Aufgabe ' + (s.sent.length + 1);
        if (selfApproved) { const id = 'tn' + s.sent.length + '_' + TASKS.length; const x = { id, title, proj: inProj ? nts.proj : 'Ohne Projekt', due: nts.due || TODAY_ISO, dueTime: nts.dueTime || undefined, bucket: 'Backlog', prio: 'Mittel', owner: target, mine: target === 'Du', ms: null, desc: 'Angelegt am ' + TODAY_DM + '', est: nts.h, co: inProj ? (nts.co || []) : [], repeat: (nts.rep || 'nie') !== 'nie' ? nts.rep : null }; if (ntArt && ntArt !== 'aufgabe') { x.art = ntArt; if (ntArt === 'bug') x.sev = 'Normal'; } TASKS.push(x); TASK[id] = x; }
        if (toTeam) { const due = nts.due || TODAY_ISO, id = 'tq' + (s.rev || 0) + '_' + s.sent.length, need = nts.need && nts.need !== 'egal' ? nts.need + ' ≥ 3' : 'keine Vorgabe';
          const it = { id, type: 'Von dir', typeBg: '#5B2D90', title, needs: need, due: due.slice(8, 10) + '.' + due.slice(5, 7) + '.', dueIso: due, h: +nts.h || 4, suggest: 'Teamleitung ' + ntT.lead + ' verteilt', sug: ntT.lead, proj: nts.proj, from: 'Du', repeat: (nts.rep || 'nie') !== 'nie' ? nts.rep : null };
          return this.setState({ rev: (s.rev || 0) + 1, teamAdd: Object.assign({}, s.teamAdd, { [ntTk]: ((s.teamAdd || {})[ntTk] || []).concat([it]) }),
            sent: s.sent.concat([{ title, who: 'Team ' + ntT.name, proj: nts.proj, h: nts.h, due: nts.due || TODAY_ISO, status: 'team', boss: ntT.lead, tq: id }]), panel: null, nt: Object.assign({}, nts, { title: '' }),
            screen: 'teams', team: ntTk, tpH: 'woche', tpSel: id, tpMsg: '„' + title + '“ liegt im Team-Eingang von ' + ntT.name + '. ' + ntT.lead + ' wurde benachrichtigt und verteilt sie auf Person und Tag.' }); }
        const recNew = (nts.rep || 'nie') !== 'nie' && s.panel && s.panel.from === 'teams' ? { recurAdd: Object.assign({}, s.recurAdd, { [s.team]: ((s.recurAdd || {})[s.team] || []).concat([[title, nts.rep, target, +nts.h || 1, nts.rep]]) }) } : {};
        this.setState(Object.assign(recNew, { rev: (s.rev || 0) + 1, sent: s.sent.concat([{ title, who: target, proj: nts.proj, h: nts.h, due: nts.due || TODAY_ISO, status: selfApproved ? 'aktiv' : (mode === 'team' ? 'annahme' : 'wartet'), boss: bossOf }]), panel: null, nt: Object.assign({}, nts, { title: '' }) },
          ctxPk ? { screen: 'projekt', proj: ctxPk, ptab: 'aufgaben' } : { screen: 'arbeit' }));
      }
    };
    const waitChip = { label: 'Wartet auf Freigabe', bg: t.surface2, fg: t.text, bd: '#8764B8' };
    const okChip = { label: '✓ Freigegeben', bg: GREEN, fg: '#FFFFFF', bd: GREEN };
    const setAns = (id, v) => () => { const o = Object.assign({}, s.reqAns); o[id] = v; this.setState({ reqAns: o }); };
    const btnP = { bg: accent, fg: '#FFFFFF', bd: accent }, btnS = { bg: t.surface, fg: t.text, bd: t.strong };
    const reqMe = REQ_ME.map(q => {
      const a = s.reqAns[q.id];
      let chip, acts = [], note = '';
      if (q.kind === 'team') {
        chip = a === 'an' ? Object.assign({}, okChip, { label: '✓ Angenommen' }) : (a === 'ab' ? { label: 'Abgelehnt', bg: t.surface2, fg: t.muted, bd: t.strong } : (a === 'termin' ? Object.assign({}, waitChip, { label: 'Anderer Termin vorgeschlagen' }) : Object.assign({}, waitChip, { label: 'Bitte annehmen · Teamkollege' })));
        if (!a) acts = [Object.assign({ label: 'Annehmen', go: setAns(q.id, 'an') }, btnP), Object.assign({ label: 'Anderer Termin …', go: openCmp('rq:' + q.id + ':termin') }, btnS), Object.assign({ label: 'Ablehnen …', go: openCmp('rq:' + q.id + ':ab') }, btnS)];
        const rt = s.reqTxt[q.id] ? ': „' + s.reqTxt[q.id] + '“' : '';
        note = a === 'an' ? 'Steht jetzt in deiner Liste und zählt in deine Kapazität' + (REAL228 ? '.' : ': KW 47 86 % → 100 %.') : (a === 'ab' ? q.from + ' wurde informiert' + rt + ' und kann die Aufgabe jemand anderem geben.' : (a === 'termin' ? q.from + ' bekommt deinen Vorschlag zur Bestätigung' + rt + '.' : ''));
      } else if (q.kind === 'extern') {
        chip = Object.assign({}, waitChip, { label: 'Wartet auf Freigabe ' + (window.EC_CHEF || 'Geschäftsleitung') + '' });
        if (!s.reqObj[q.id]) acts = [Object.assign({ label: 'Einwand schreiben …', go: openCmp('rq:' + q.id + ':einwand') }, btnS)];
        else note = 'Einwand an ' + (window.EC_CHEF || 'Geschäftsleitung') + ' und ' + q.from + ' gesendet: „' + s.reqObj[q.id] + '“';
      } else {
        chip = Object.assign({}, okChip, { label: '✓ Im Projekt zugewiesen' });
        note = 'Projektaufgabe nach Projektrolle, keine Freigabe nötig. Zählt in deinen Projektanteil Retrofit Linie 2.';
      }
      const RQC = {
        termin: { title: 'Welcher Termin passt dir, und warum?', chips: ['26.11. passt mir', '04.12. passt mir', 'Erst nach der FAT', 'Nur mit 2 h statt ' + q.h + ' h'], send: 'Vorschlag senden', onSend: v => this.setState({ reqAns: Object.assign({}, this.state.reqAns, { [q.id]: 'termin' }), reqTxt: Object.assign({}, this.state.reqTxt, { [q.id]: v }) }) },
        ab: { title: 'Warum lehnst du ab? ' + q.from + ' sieht deine Begründung.', chips: ['Kapazität in KW 47 voll', 'Fehlende Qualifikation', 'Gehört zu einem anderen Team', 'Bitte erst mit ' + (window.EC_CHEF || 'Geschäftsleitung') + ' abstimmen'], send: 'Ablehnen und senden', onSend: v => this.setState({ reqAns: Object.assign({}, this.state.reqAns, { [q.id]: 'ab' }), reqTxt: Object.assign({}, this.state.reqTxt, { [q.id]: v }) }) },
        einwand: { title: 'Dein Einwand an ' + (window.EC_CHEF || 'Geschäftsleitung') + ' und ' + q.from, chips: ['Termin zu knapp', 'Kapazität in KW 47 voll', 'Andere Person besser geeignet', 'Inhalt unklar, bitte Rücksprache'], send: 'Einwand senden', onSend: v => this.setState({ reqObj: Object.assign({}, this.state.reqObj, { [q.id]: v }) }) } };
      const ck = Object.keys(RQC).find(k => s.cmpOpen === 'rq:' + q.id + ':' + k);
      if (ck) acts = [];
      return { title: q.title, from: q.from, ini: ecIni(q.from), av: ecAv(q.from, accent), proj: q.proj, h: q.h + ' h', due: q.due, chip, acts, note, hasNote: !!note, cmp: ck ? cmp('rq:' + q.id + ':' + ck, RQC[ck]) : noCmp };
    });
    const sent = s.sent.map(x => ({ title: x.title, sub: (x.who === 'Du' ? 'für dich' : 'für ' + x.who) + ' · ' + x.proj + ' · ' + String(x.h).replace('.', ',') + ' h · fällig ' + fmt(D(x.due || TODAY_ISO)),
      chip: x.status === 'aktiv' ? Object.assign({}, okChip, { label: x.who === 'Du' ? '✓ In Meine Arbeit' : (x.proj === 'Ohne Projekt' ? '✓ Freigegeben' : '✓ Zugewiesen') }) : Object.assign({}, waitChip, { label: x.status === 'annahme' ? 'Wartet auf Annahme durch ' + x.who : (x.status === 'team' ? (s.tplan[x.tq] ? '→ ' + s.tplan[x.tq].who + ', ' + s.tplan[x.tq].iso.slice(8, 10) + '.' + s.tplan[x.tq].iso.slice(5, 7) + '.' : 'Im Team-Eingang, ' + x.boss + ' verteilt') : 'Wartet auf Freigabe ' + x.boss) }) }));
    const reqLoad = [['KW 47', 92, 21], ['KW 48', 80, 0]].map(([kw, b, a]) => ({ kw, before: pct(b / 1.2), add: pct(a / 1.2), line: pct(100 / 1.2),
      label: a ? b + ' % → ' + (b + a) + ' %' : b + ' % (gleich)', color: b + a > 100 ? RED : t.text }));
