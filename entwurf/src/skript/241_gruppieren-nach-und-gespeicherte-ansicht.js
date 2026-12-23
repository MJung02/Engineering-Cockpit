
    // Gruppieren nach und gespeicherte Ansichten
    const GBDEF = mvProj ? (mvPk === 'rl2' ? 'sprint' : (((typeof EC_REAL !== 'undefined' && EC_REAL)) && !ctxMs.length ? 'status' : 'ms')) : 'status', gb = (s.mvg || {})[mvCtx] || GBDEF;
    const GBOPT = [[GBDEF, GBDEF === 'status' ? 'Status' : (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein')], ['bucket', 'Bucket'], ['person', 'Person'], ['due', 'Fälligkeit'], ['prio', 'Priorität'], ['art', 'Typ'], ['lbl', 'Etikett']];
    if (gb !== GBDEF) { const xs = ctxTasks.slice().sort(byDue); let defs = [];
      if (gb === 'bucket') defs = (mvProj ? this.bucketsOf(mvPk) : DEF_BUCKETS).map(b => [b.name, b.color, x => this.bucketOf(x) === b.key]);
      if (gb === 'person') defs = uniq(xs.map(ownerOf)).sort((a, b) => (a === 'Du' ? -1 : (b === 'Du' ? 1 : a.localeCompare(b)))).map(p => [nm(p), AV[p] || accent, x => ownerOf(x) === p]);
      if (gb === 'due') defs = [['Überfällig', RED, x => this.taskStatus(x) === 'ueberfaellig'], ['Heute', accentText, x => !this.isDone(x) && x.due === TODAY_ISO], ['Diese Woche', t.text, x => !this.isDone(x) && x.due > TODAY_ISO && x.due <= ecPlus((7 - TODAY.getDay()) % 7)], ['Nächste Woche', t.text, x => !this.isDone(x) && x.due > ecPlus((7 - TODAY.getDay()) % 7) && x.due <= ecPlus((7 - TODAY.getDay()) % 7 + 7)], ['Später', t.muted, x => !this.isDone(x) && (!x.due || x.due > ecPlus((7 - TODAY.getDay()) % 7 + 7))], ['Erledigt', GREEN, x => this.isDone(x)]];
      if (gb === 'prio') defs = Object.keys(PRIO).map(pr => [pr, PRIO[pr], x => x.prio === pr]);
      if (gb === 'art') defs = Object.keys(VTYP).map(k => [VTYP[k][1] + ' ' + VTYP[k][0], VTYP[k][2], x => ecArt(x) === k]);
      if (gb === 'lbl') defs = this.labelsOf(mvf_fPk).map(([k, l, c]) => [this.lblName(mvf_fPk, k), c, x => mvf_lblsOf(x).includes(k)]).concat([['Ohne Etikett', t.muted, x => !mvf_lblsOf(x).length]]);
      mvGroups = defs.map(([title, color, test]) => { const rows = xs.filter(test).map(mvRow); return { title, color, count: rows.length, rows }; }).filter(g => g.count > 0); }
    const SV0 = { sm42: [{ name: 'Meine überfälligen', f: { who: 'Du', due: 'ueber' }, g: null }, { name: 'Nächste Woche nach Person', f: { due: 'naechste' }, g: 'person' }], arbeit: [{ name: 'Überfällig', f: { due: 'ueber' }, g: null }, { name: 'Nach Priorität', f: {}, g: 'prio' }] };
    const svList = (s.svBy || {})[mvCtx] || SV0[mvCtx] || [], setSv = list => this.setState({ svBy: Object.assign({}, s.svBy, { [mvCtx]: list }) });
    const curSig = JSON.stringify([mvf_mf.who, mvf_mf.prio, mvf_mf.due, mvf_mf.lbl, mvf_mf.art || null, gb === GBDEF ? null : gb]), sigOf = v => JSON.stringify([v.f.who || null, v.f.prio || null, v.f.due || null, v.f.lbl || null, v.f.art || null, v.g || null]);
    const autoName = () => [mvf_mf.who ? (mvf_mf.who === 'Du' ? 'Meine' : nm(mvf_mf.who)) : '', mvf_mf.due ? mvf_DUEF[mvf_mf.due][0] : '', mvf_mf.art ? ({ aufgabe: 'Aufgaben', story: 'Storys', bug: 'Bugs', epic: 'Epics' })[mvf_mf.art] : '', mvf_mf.prio || '', mvf_mf.lbl ? this.lblName(mvf_fPk, mvf_mf.lbl) : '', gb !== GBDEF ? 'nach ' + (GBOPT.find(o => o[0] === gb) || ['', ''])[1] : ''].filter(Boolean).join(' · ') || 'Alle Aufgaben';
    // Filterleiste einklappbar: Standard zu, mit „Filter (n) ▾“; offen, sobald ein Filter oder eine Gruppierung aktiv ist. Die Wahl „offen lassen“ merkt sich das Gerät (nicht synchronisiert).
    const fltN = ['who', 'art', 'prio', 'due', 'lbl', 'el', 'zs'].filter(k => mvf_mf[k]).length + (mvView === 'liste' && gb !== GBDEF ? 1 : 0);
    const fltDev = (() => { if (typeof s.fltOpen === 'boolean') return s.fltOpen; try { const v = localStorage.getItem('ecFltOpen'); return v === null ? !!(s.ecUi && s.ecUi.filter) : v === '1'; } catch (e) { return !!(s.ecUi && s.ecUi.filter); } })();  // ohne eigene Wahl auf diesem Gerät gilt die Vorgabe aus Meine Oberfläche
    const fltOpen = fltN > 0 || fltDev;
    const mvFlt = { fOpen: fltOpen, fOpenA: fltOpen ? 'true' : 'false', fOpenListe: fltOpen && mvView === 'liste', fLabel: 'Filter' + (fltN ? ' (' + fltN + ')' : '') + (fltOpen ? ' ▴' : ' ▾'), fAria: fltN ? 'Filter, ' + fltN + (fltN === 1 ? ' aktiv' : ' aktiv') + (fltOpen ? ', zuklappen' : ', aufklappen') : (fltOpen ? 'Filter zuklappen' : 'Filter und Gruppieren aufklappen'),
      fBd: fltN ? accent : t.border, fBg: fltN ? t.soft : t.surface, fFw: fltN ? '700' : '500',
      fToggle: () => { if (fltN) { /* aktive Filter halten die Leiste offen: erst „Filter löschen“ */ return this.setState({ boardMsg: 'Die Filterleiste bleibt offen, solange ein Filter aktiv ist. „Filter löschen“ räumt auf.' }); } const nv = !fltDev; try { localStorage.setItem('ecFltOpen', nv ? '1' : '0'); } catch (e) { /* ohne Speicher */ } this.setState({ fltOpen: nv }); } };
    const mvG = Object.assign(mvFlt, { groupBy: GBOPT.map(([k, l]) => ({ label: l, pressed: gb === k ? 'true' : 'false', ring: gb === k ? accent : t.border, bg: gb === k ? t.soft : t.surface, go: () => this.setState({ mvg: Object.assign({}, s.mvg, { [mvCtx]: k }) }) })),
      saved: svList.map((v, i) => { const on = sigOf(v) === curSig; return { label: v.name, title: 'Filter und Gruppierung dieser Ansicht anwenden', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => this.setState({ mvf: Object.assign({}, s.mvf, { [mvCtx]: Object.assign({ who: null, prio: null, due: null, lbl: null, art: null, q: '' }, v.f) }), mvg: Object.assign({}, s.mvg, { [mvCtx]: v.g || GBDEF }), boardMsg: '' }),
        del: () => { setSv(svList.filter((z, k) => k !== i)); this.setState({ boardMsg: 'Ansicht „' + v.name + '“ gelöscht.' }); } }; }),
      canSave: (mvf_mf.who || mvf_mf.art || mvf_mf.prio || mvf_mf.due || mvf_mf.lbl || gb !== GBDEF) && !svList.some(v => sigOf(v) === curSig),
      saveView: () => { const name = autoName(); setSv(svList.concat([{ name, f: { who: mvf_mf.who, prio: mvf_mf.prio, due: mvf_mf.due, lbl: mvf_mf.lbl, art: mvf_mf.art }, g: gb === GBDEF ? null : gb }])); this.setState({ boardMsg: 'Ansicht „' + name + '“ gespeichert. Ein Klick darauf stellt Filter und Gruppierung wieder her.' }); } });
    // Massenbearbeitung (REQ-SUCHE-007): markieren, dann Bucket, Person, Priorität, Fälligkeit, Erledigt oder Löschen für alle auf einmal
    const mvBulk = (() => {
      const m = mvSel || {}, on = !!mvSel, ids = Object.keys(m.ids || {}).filter(id => TASK[id]), n = ids.length, nT = k => k === 1 ? '1 Aufgabe' : k + ' Aufgaben';
      const visIds = []; mvGroups.forEach(g => g.rows.forEach(r => { if (r.id != null && !visIds.includes(String(r.id))) visIds.push(String(r.id)); }));
      const allOn = visIds.length > 0 && visIds.every(id => (m.ids || {})[id]);
      const setM = patch => this.setState({ msel: Object.assign({ ctx: mvCtx, ids: {}, menu: null }, m, patch) });
      const fertig = (txt, extra) => this.setState(Object.assign({ mvMsg: txt, boardMsg: '', kbMsg: '', rev: (this.state.rev || 0) + 1, msel: Object.assign({}, this.state.msel, { menu: null }) }, extra || {}));
      const tasks = () => ids.map(id => TASK[id]).filter(Boolean);
      const people = (() => { const echte = Array.isArray(window.EC_USERS) && window.EC_USERS.length ? window.EC_USERS.map(u => u.ich ? 'Du' : u.kuerzel) : Object.keys(AV);
        return uniq(['Du'].concat(mvf_fPeople, echte)).filter(p => p && p !== 'System' && p !== 'Kunde'); })();
      const buckets = mvProj ? this.bucketsOf(mvPk) : DEF_BUCKETS;
      const opt = (label, go, dot) => ({ label, go, dot: dot || '', hasDot: !!dot });
      const MENUS = {
        bucket: ['Bucket für ' + nT(n), buckets.map(b => opt(b.name, () => { tasks().forEach(x => { if (this.bucketOf(x) !== b.key) this.bucketTo(x.id, b.key); }); fertig(nT(n) + ' nach „' + b.name + '“ verschoben.'); }, b.color))],
        person: ['Zuweisen an', people.map(p => opt(p === 'Du' ? 'mich' : nm(p), () => { tasks().forEach(x => { if (ownerOf(x) !== p) { const o = Object.assign({}, this.state.ownerOv); this.logH('t:' + x.id, 'Verantwortlich', ownerOf(x), p); o[x.id] = p; this.setState({ ownerOv: o }); } }); fertig(nT(n) + ' jetzt bei ' + (p === 'Du' ? 'dir' : nm(p)) + (p === 'Du' ? '.' : '; ' + nm(p) + ' wird benachrichtigt.')); }, AV[p] || accent))],
        prio: ['Priorität', Object.keys(PRIO).map(pr => opt(pr, () => { tasks().forEach(x => { if (x.prio !== pr) { this.logH('t:' + x.id, 'Priorität', x.prio, pr); x.prio = pr; } }); fertig('Priorität „' + pr + '“ für ' + nT(n) + ' gesetzt.'); }, PRIO[pr]))],
        due: ['Fällig am', [['heute', 0], ['morgen', 1], ['in einer Woche', 7], ['in zwei Wochen', 14]].map(([l, d]) => opt(l + ' (' + ecPlus(d).slice(8, 10) + '.' + ecPlus(d).slice(5, 7) + '.)', () => setDue(ecPlus(d))))],
        del: ['Wirklich ' + nT(n) + ' in den Papierkorb legen? 30 Tage wiederherstellbar.', [opt('Ja, ' + nT(n) + ' löschen', () => { const k = n; ids.forEach(id => this.trashTask(id)); this.setState({ boardMsg: '', msel: { ctx: mvCtx, ids: {}, menu: null } }); fertig(nT(k) + ' liegen im Papierkorb (oben neben der Glocke), 30 Tage wiederherstellbar.'); }, RED), opt('Abbrechen', () => setM({ menu: null }))]]
      };
      const setDue = iso => { let hin = 0; tasks().forEach(x => { if (x.due !== iso) { const r = this.changeDue(x.id, iso, 'Massenbearbeitung'); if (r === 'antrag') hin++; } }); fertig('Fällig ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) + ' für ' + nT(n) + (hin ? '; ' + hin + ' davon brauchen die Freigabe der Projektleitung.' : '.')); };
      const menu = on && n && MENUS[m.menu] ? m.menu : null;
      const act = (k, label, col) => ({ label, go: () => setM({ menu: m.menu === k ? null : k }), openA: menu === k ? 'true' : 'false', ring: menu === k ? accent : (col || t.border), fg: col || t.text, bg: menu === k ? t.soft : t.surface });
      return { on, onA: on ? 'true' : 'false', label: on ? '✓ Auswahl beenden' : '☐ Mehrere bearbeiten', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        toggle: () => this.setState({ msel: on ? null : { ctx: mvCtx, ids: {}, menu: null }, mvMsg: on ? '' : 'Tippe die Aufgaben an, die du gemeinsam ändern willst.' }),
        count: n ? nT(n) + ' markiert' : 'Nichts markiert', has: n > 0, allLabel: allOn ? 'Keine' : 'Alle sichtbaren (' + visIds.length + ')',
        all: () => { const nid = {}; if (!allOn) visIds.forEach(id => { nid[id] = true; }); setM({ ids: nid, menu: null }); },
        acts: [act('bucket', 'Bucket ▾'), act('person', 'Person ▾'), act('prio', 'Priorität ▾'), act('due', 'Fällig ▾'),
          { label: '✓ Erledigt', go: () => { let k = 0; tasks().forEach(x => { if (!this.isDone(x)) { this.toggleDone(x.id); k++; } }); fertig(k ? nT(k) + ' erledigt.' : 'Alle markierten waren schon erledigt.'); }, openA: 'false', ring: t.border, fg: t.text, bg: t.surface },
          act('del', '🗑 Löschen', RED)],
        menuOpen: !!menu, menuTitle: menu ? MENUS[menu][0] : '', opts: menu ? MENUS[menu][1] : [], isDue: menu === 'due',
        setDue: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) setDue(v); } };
    })();
    const mv = { ...mvQa, ...mvF, ...mvG, bulk: mvBulk,
      tabs: mvTabsK.map(k => ({ label: MV_ALL[k][0], icon: MV_ALL[k][1], sel: mvView === k ? 'true' : 'false', bg: mvView === k ? t.surface : 'transparent', fg: mvView === k ? t.text : t.muted, sh: mvView === k ? '0 1px 2px rgba(0,0,0,0.12)' : 'none', go: mvSet(k) })),
      is: { eisen: mvView === 'eisen', liste: mvView === 'liste', board: mvView === 'board', kalender: mvView === 'kalender', personen: mvView === 'personen', psp: mvView === 'psp', ms: mvView === 'ms',
        gantt: mvView === 'gantt' && mvCtx !== 'sm42p', fullGantt: mvView === 'gantt' && mvCtx === 'sm42p', vmodel: mvView === 'vmodel', scrum: mvView === 'scrum', kanban: mvView === 'kanban', trace: mvView === 'trace', rel: mvView === 'rel' },
      hint: HINT[mvCtx] || '', hasMsg: !!mvMsg, msg: mvMsg || '', wipAsk: typeof ecShWipFrage === 'function' && mvProj ? ecShWipFrage(this, mvPk) : { show: false },
      col2: mvProj ? (mvPk === 'rl2' ? 'Sprint' : 'Meilenstein') : 'Projekt', groups: mvGroups, more: mvMore, listEmpty: mvGroups.length === 0 && !mvMore.has, listEmptyTxt: (Object.keys(mvf_MF0).some(k => !!mvf_mf[k]) || (!mvProj && s.filter && s.filter !== 'alle')) ? 'Keine Aufgaben zu diesem Filter.' : 'Noch keine Aufgaben hier.',
      cols: mvCols, lanes: mvLanes, laneBtns: laneBtnsMv, laneHint: laneMode === 'person' ? 'Auf eine andere Person ziehen weist die Aufgabe neu zu.' : '',
      boardGrid: 'repeat(' + mvCols.length + ', minmax(230px, 1fr))', boardMinW: (mvCols.length * 245) + 'px',
      cal: mvCal, calPeople, pe, psp, ...calNav,
      calHint: calArb ? 'Ziehen plant deinen Arbeitstag um („Geplant am“); die Fälligkeit im Projekt bleibt. Eigene To-dos verschiebst du direkt. Oben rechts im Tag: deine Stunden (Ziel höchstens ' + CAL_CAP + ' h).' : (calPl === 'Du' ? 'Ziehen ändert die Fälligkeit. Du leitest das Projekt; andere dürfen bis ' + calTol + ' Tage ohne deine Freigabe verschieben.' : 'Ziehen ändert die Fälligkeit: früher immer, bis ' + calTol + ' Tage später ohne Freigabe, mehr mit Freigabe von ' + calPl + '.'),
      calIsArb: calArb, calBalance, calMoveOn: s.calMove ? 'true' : 'false', calMoveLabel: s.calMove ? '✓ Tippen zum Verschieben (an)' : '⇄ Tippen zum Verschieben', calMoveToggle: () => this.setState({ calMove: !s.calMove, calPick: null, calMsg: !s.calMove ? 'Erst eine Aufgabe antippen, dann beim Zieltag „⇣ hierher“. Am PC geht auch Ziehen.' : '' }),
      calHasMsg: !!s.calMsg, calMsg: s.calMsg || '', calCanTol: !calArb && !!mvPk && calPl === 'Du',
      calTols: [0, 3, 5, 10].map(n => ({ label: n ? n + ' Tage' : 'immer Freigabe', pressed: calTol === n ? 'true' : 'false', ring: calTol === n ? accent : t.border, bg: calTol === n ? t.soft : t.surface, go: () => this.setState({ dueTol: Object.assign({}, this.state.dueTol, { [mvPk]: n }), calMsg: n ? 'Teammitglieder dürfen jetzt bis ' + n + ' Tage ohne deine Freigabe verschieben.' : 'Jede spätere Fälligkeit braucht jetzt deine Freigabe.' }) })),
      msLine, msMonths, msRows, msToday: mp(TODAY), msCol2: mvProj ? 'Phase' : 'Projekt', gantt, tr: trc, rel: relV
    };
    pt.kanban = mvProj && mvPk === 'ih' && s.ptab === 'aufgaben' && mvView === 'kanban';
