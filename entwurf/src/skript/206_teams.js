
    // Teams
    const tmed = (() => { const TB = s.teamsBy || {}, k = s.team, T0 = TEAMS[k] || {}, real = typeof EC_REAL !== 'undefined' && EC_REAL;
      const def = TB[k] || { name: T0.name || '', code: T0.code || '', color: T0.color || '#0F6CBD', lead: T0.lead || 'Du', members: (T0.members || []).map(m => [m[0], m[1]]), skills: (T0.skills || []).slice(), levels: Object.assign({}, T0.levels || {}) };
      const save = (patch, msg) => this.setState({ teamsBy: Object.assign({}, this.state.teamsBy, { [k]: Object.assign({}, def, patch) }), tmMsg: msg || '' });
      const people = real ? ['Du'].concat((window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel)) : Object.keys(AV).filter(n => !['System', 'Kunde'].includes(n));
      const COLS = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8A3707', '#2B5797', '#107C10', '#C239B3'];
      const chip = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
      const isMine = def.lead === 'Du' || !!(window.ecMe && window.ecMe.rolle === 'admin') || !real;
      return { open: !!s.tmEd, can: isMine, toggle: () => this.setState({ tmEd: !s.tmEd, tmMsg: '' }), edLabel: s.tmEd ? '✓ Fertig' : '✎ Team bearbeiten', hasMsg: !!s.tmMsg, msg: s.tmMsg || '',
        add: () => { const key = 'tm' + Date.now().toString(36); this.setState({ teamsBy: Object.assign({}, this.state.teamsBy, { [key]: { name: 'Neues Team', code: 'NT', color: COLS[Object.keys(TB).length % COLS.length], lead: 'Du', members: [['Du', 'Teamleitung']], skills: [], levels: {} } }), team: key, tmEd: true, tmMsg: 'Team angelegt. Name, Mitglieder und Fähigkeiten hier einstellen.' }); },
        name: def.name, setName: e => { const v = e && e.target ? e.target.value : ''; save({ name: v, code: ((w0 => (w0.length > 1 ? w0[0][0] + w0[1][0] : (w0[0] || 'T').slice(0, 2)))(v.split(/\s+/).filter(Boolean))).toUpperCase() }); },
        colors: COLS.map(c => ({ color: c, ring: def.color === c ? t.text : 'transparent', go: () => save({ color: c }) })),
        leads: def.members.map(([n]) => chip(def.lead === n, n, () => save({ lead: n }, n + ' leitet jetzt das Team.'))),
        members: def.members.map(([n, r], i) => ({ name: n, ini: ecIni(n), av: ecAv(n, accent), role: r || '', setRole: e => save({ members: def.members.map((m, j) => (j === i ? [m[0], e && e.target ? e.target.value : ''] : m)) }), canRm: n !== def.lead,
          rm: () => save({ members: def.members.filter((m, j) => j !== i) }, n + ' ist nicht mehr im Team.') })),
        addable: people.filter(n => !def.members.some(m => m[0] === n)).slice(0, 40).map(n => chip(false, '+ ' + n, () => save({ members: def.members.concat([[n, 'Mitarbeiter']]) }, n + ' ist jetzt im Team.'))),
        hasAddable: people.some(n => !def.members.some(m => m[0] === n)),
        skills: def.skills.map((sk, i) => ({ label: sk, rm: () => save({ skills: def.skills.filter((x, j) => j !== i) }) })), skNew: s.tmSk || '', setSkNew: e => this.setState({ tmSk: e && e.target ? e.target.value : '' }),
        skAdd: () => { const v = (this.state.tmSk || '').trim(); if (!v || def.skills.includes(v)) return; save({ skills: def.skills.concat([v]) }, 'Fähigkeit „' + v + '“ ergänzt; die Stufen je Person stellst du in der Qualifikationsmatrix ein.'); this.setState({ tmSk: '' }); },
        del: () => { if (Object.keys(TEAMS).length <= 1 && !TB[k]) return; this.setState({ teamsBy: Object.assign({}, this.state.teamsBy, { [k]: null }), team: Object.keys(TEAMS).find(x => x !== k) || 'alle', tmEd: false, tmMsg: 'Team „' + def.name + '“ gelöscht.' }); } }; })();
    const teamTabs = Object.keys(TEAMS).map(k => ({ name: TEAMS[k].name, color: TEAMS[k].color, sel: s.team === k ? 'true' : 'false', ring: s.team === k ? accent : t.border, bg: s.team === k ? t.soft : t.surface, go: () => this.setState({ team: k }) }));
    const TM0 = TEAMS[s.team], TM = Object.assign({}, TM0, { inbox: TM0.inbox.concat((s.teamAdd || {})[s.team] || []) });
    const heatCell = v => v === 0 && !(typeof EC_REAL !== 'undefined' && EC_REAL) ? { label: 'Urlaub', bg: '#E1E1E3', fg: '#3B3A39' } : (v > 100 ? { label: v + ' %', bg: '#FDE7E9', fg: '#A4262C' } : (v >= 80 ? { label: v + ' %', bg: '#FFF4CE', fg: '#5C4300' } : { label: v + ' %', bg: '#DFF6DD', fg: '#0E4F0E' }));
    const heat = TM.members.map(([name, role, loads]) => ({ name, role, ini: ini(name), color: AV[name] || accent, cells: loads.map((v, i) => Object.assign({ title: name + ' ' + KWS[i] }, heatCell(v))) }));
    const allLoads = TM.members.map(m => m[2][0]);
    const avgLoad = Math.round(allLoads.reduce((a, b) => a + b, 0) / allLoads.length);
    const certs = TM.certs.map(([name, cert, until]) => {
      const days = dd(TODAY, D(until));
      const c = days <= 30 ? { label: '! ' + days + ' Tage', bg: RED, fg: '#FFFFFF', bd: RED } : (days <= 60 ? { label: days + ' Tage', bg: '#FFF4CE', fg: '#5C4300', bd: '#C19C00' } : { label: '✓ gültig', bg: GREEN, fg: '#FFFFFF', bd: GREEN });
      return Object.assign({ name, cert, until: fmt(D(until)) + D(until).getFullYear() }, c);
    });
    const expiring = TM.certs.filter(c => dd(TODAY, D(c[2])) <= 60).length;
    const inbox = TM.inbox.map(it => {
      const r = s.claimed[it.id];
      return Object.assign({}, it, { open: !r, done: !!r, result: r || '',
        claim: () => { const c = Object.assign({}, s.claimed); c[it.id] = 'Übernommen von dir'; this.setState({ claimed: c }); },
        assign: () => { const c = Object.assign({}, s.claimed); c[it.id] = 'Zugewiesen an ' + it.sug; this.setState({ claimed: c }); } });
    });
    const openInbox = TM.inbox.filter(it => !s.claimed[it.id]).length;