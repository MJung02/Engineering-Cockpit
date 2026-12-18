
    // Projekt-Autopilot (Übersicht eigener Projekte): prüft das Projekt nach festen Regeln und erledigt Fehlendes mit einem Klick.
    // Aufgaben für leere Phasen (KI auf dem Server, sonst Regeln), überfällige Aufgaben neu terminieren, Akzeptanzkriterien für Stories,
    // fehlende Verifikationen im V-Modell, Ziele und Risiken der laufenden Spiral-Runde. Jede Aktion lässt sich zurücknehmen.
    if (upCur && pn && pn.name) {
      const u = upCur, pk = u.key, real = typeof EC_REAL !== 'undefined' && EC_REAL, tasks = TASKS.filter(x => x.proj === u.name);
      const open = tasks.filter(x => !this.isDone(x)), items = [];
      const B = this.briefOf ? this.briefOf(pk) : (u.brief || {});
      const spNode = n => !!(n.spz || n.spq);
      const flat = []; (function w(l) { (l || []).forEach(n => { flat.push(n); w(n.children); }); })(u.tree || []);
      // Rückgängig: eine Funktion je Aktion, global gemerkt (nur Sitzung)
      const merke = (undo, msg) => { window.__ecApUndo = { pk, undo }; this.setState({ apMsg: msg, pnMsg: '', rev: (this.state.rev || 0) + 1 }); };
      const neueAufgaben = list => list.map(o => { const id = this.quickTask(Object.assign({ proj: u.name, owner: 'Du' }, o)); if (TASK[id]) { TASK[id].desc = 'Vom Autopiloten angelegt (' + (o.quelle || 'Regel') + ')'; TASK[id].title = o.title; TASK[id].due = o.due; } return id; });
      const weg = ids => () => { ids.forEach(id => { const i = TASKS.findIndex(x => x.id === id); if (i >= 0) TASKS.splice(i, 1); delete TASK[id]; }); };
      // 1. Phasen ohne Aufgaben (noch nicht vorbei, ohne Spiral-Runden)
      const leer = flat.filter(n => n.type === 'phase' && !spNode(n) && !(n.children || []).some(k => k.type === 'phase') && n.end >= TODAY_ISO && !this.verTasks(n.id).length && !tasks.some(x => !x.ms && x.due && x.due >= n.start && x.due <= n.end)).slice(0, 6);
      if (leer.length) {
        const regel = n => { const nm = n.name.replace(/^\d+[.)]?\s*/, ''); return [nm + ': Vorgehen und Zuständigkeiten klären', nm + ' durchführen', nm + ': Ergebnis prüfen und freigeben'].map(tt => ({ t: tt, n })); };
        items.push({ key: 'leer', icon: '☐', title: leer.length === 1 ? 'Phase „' + leer[0].name + '“ hat noch keine Aufgaben' : leer.length + ' Phasen haben noch keine Aufgaben', sub: (leer.length > 1 ? leer.map(n => n.name).join(', ') + '. ' : '') + (real ? 'Die KI schlägt passende Aufgaben vor, fällig zum Phasenende.' : 'Vorschlag je Phase: klären, durchführen, Ergebnis prüfen.'), btn: real ? '✨ Aufgaben vorschlagen' : 'Aufgaben anlegen', auto: true,
          run: fertig => { const done = (vor, quelle, hinweis) => { const ids = neueAufgaben(vor.map(v => ({ title: v.t, due: v.n.end, ms: v.n.id, quelle }))); merke(weg(ids), ids.length + ' Aufgaben in ' + leer.length + (leer.length === 1 ? ' Phase' : ' Phasen') + ' angelegt' + hinweis + ', fällig jeweils zum Phasenende.'); if (fertig) fertig(); };
            if (!real || typeof ecKiPlan !== 'function') return done([].concat(...leer.map(regel)), 'Regel', '');
            this.setState({ apBusy: true, apMsg: '✨ Die KI schlägt Aufgaben vor …' });
            const iv = ['Projekt: ' + u.name, 'Vorgehen: ' + ecModelLabel(u), B.auf ? 'Auftrag: ' + B.auf : '', B.ziel ? 'Ziel: ' + B.ziel : '', 'Schon vorhandene Aufgaben: ' + (tasks.slice(0, 25).map(x => x.title).join('; ') || 'keine')].filter(Boolean).join('\n');
            ecKiPlan(iv, ecModelLabel(u), leer.map(n => n.name), (f, p) => { this.setState({ apBusy: false });
              const vor = !f && p && p.aufgaben && p.aufgaben.length ? p.aufgaben.map(a => ({ t: a.t, n: leer[Math.min(leer.length - 1, a.ph || 0)] })) : null;
              done(vor || [].concat(...leer.map(regel)), vor ? 'KI' : 'Regel', vor ? ' (von der KI vorgeschlagen)' : ' (KI nicht erreichbar, nach festen Regeln)'); }); } });
      }
      const gresAp = Object.assign({}, s.upGate || {}, s.gateRes || {});
      // Plan-Prüfung: Phasen ohne Dauer, Restplan in der Vergangenheit, Aufgaben außerhalb ihrer Phase. Termine ändern sich direkt an den Knoten (wie in der Zeitleiste).
      const planPh = flat.filter(n => n.type === 'phase' && !spNode(n) && !n.done && !(n.children || []).some(k => k.type === 'phase'));
      const offenIn = n => this.verTasks(n.id).filter(x => !this.isDone(x) && !x.zs); // zurückgestellt (wartet auf …) ist nicht planbar
      const setNd = (n, a0, b0) => { n.start = a0; n.end = b0; if (typeof VNODE !== 'undefined' && VNODE[n.id]) { VNODE[n.id].start = a0; VNODE[n.id].end = b0; } };
      const merkNodes = L => L.map(n => [n, n.start, n.end]), zurueck = M => () => M.forEach(([n, a0, b0]) => setNd(n, a0, b0));
      const clamp = (d, a0, b0) => (d < a0 ? a0 : (d > b0 ? b0 : d));
      // P1: Phase mit Beginn = Ende, aber Aufgaben darin (meist als Gruppe gemeint): Dauer bis zur spätesten Fälligkeit
      const nullP = planPh.filter(n => n.start && n.end && n.end <= n.start && offenIn(n).length);
      if (nullP.length) {
        const bis = n => offenIn(n).reduce((m, x) => (x.due && x.due > m ? x.due : m), addDays(n.start, 14));
        items.push({ key: 'pnull', icon: '↔', title: nullP.length === 1 ? 'Phase „' + nullP[0].name + '“ dauert keinen Tag, hat aber Aufgaben' : nullP.length + ' Phasen dauern keinen Tag, haben aber Aufgaben', sub: nullP.map(n => n.name + ' → bis ' + fmt(D(bis(n))) + D(bis(n)).getFullYear()).slice(0, 4).join(', ') + '. Im Gantt erscheinen sie sonst als Strich und gelten sofort als vorbei.', btn: 'Dauer aus den Aufgaben', auto: true,
          run: fertig => { const M = merkNodes(nullP); nullP.forEach(n => setNd(n, n.start, bis(n))); merke(zurueck(M), nullP.length + (nullP.length === 1 ? ' Phase reicht' : ' Phasen reichen') + ' jetzt bis zur letzten Fälligkeit ihrer Aufgaben.'); if (fertig) fertig(); } });
      }
      // P2: Restplan liegt in der Vergangenheit, obwohl dort noch Arbeit offen ist: ab heute nachziehen (Dauern und Abstände bleiben)
      const pnachIds = new Set();
      const spaet = planPh.filter(n => n.end && n.end < TODAY_ISO && n.end > n.start && offenIn(n).length);
      if (spaet.length) {
        const p0 = spaet.reduce((m, n) => (n.start < m.start ? n : m)), tage = dd(D(p0.start), D(TODAY_ISO));
        const mit = flat.filter(n => !spNode(n) && !n.done && n.start && n.start >= p0.start && !(n.type === 'gate' && gresAp[n.id]));
        mit.forEach(n => pnachIds.add(n.id));
        const nOff = spaet.reduce((a0, n) => a0 + offenIn(n).length, 0);
        items.push({ key: 'pnach', icon: '⇥', rot: true, title: 'Der Plan ist ab „' + p0.name + '“ nicht mehr aktuell', sub: nOff + (nOff === 1 ? ' Aufgabe liegt' : ' Aufgaben liegen') + ' in ' + (spaet.length === 1 ? 'einer Phase' : spaet.length + ' Phasen') + ', die schon vorbei ' + (spaet.length === 1 ? 'ist' : 'sind') + '. Vorschlag: ' + mit.length + ' Planelemente um ' + tage + ' Tage verschieben, „' + p0.name + '“ beginnt dann heute; Dauern und Abstände bleiben.', btn: 'Ab heute nachziehen', auto: true,
          run: fertig => { const M = merkNodes(mit), ids = new Set(mit.map(n => n.id)), T0 = open.filter(x => x.ms && ids.has(x.ms)).map(x => [x.id, x.due]);
            mit.forEach(n => setNd(n, addDays(n.start, tage), addDays(n.end, tage)));
            T0.forEach(([id, d0]) => { const x = TASK[id], n = NODE[x.ms]; if (n) x.due = clamp(d0 ? addDays(d0, tage) : n.end, n.start, n.end); });
            merke(() => { zurueck(M)(); T0.forEach(([id, d0]) => { if (TASK[id]) TASK[id].due = d0; }); }, mit.length + ' Planelemente um ' + tage + ' Tage verschoben, ' + T0.length + (T0.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' mitgenommen. Die Baseline zeigt den alten Plan zum Vergleich.'); if (fertig) fertig(); } });
      }
      // P3: Aufgaben, die außerhalb ihrer (laufenden oder kommenden) Phase fällig sind
      const raus = open.filter(x => !x.zs && x.ms && x.due && NODE[x.ms] && NODE[x.ms].type === 'phase' && NODE[x.ms].end >= TODAY_ISO && (x.due < NODE[x.ms].start || x.due > NODE[x.ms].end) && !(spaet.length && NODE[x.ms].start >= spaet.reduce((m, n) => (n.start < m ? n.start : m), '9')));
      if (raus.length) items.push({ key: 'praus', icon: '⇄', title: raus.length + (raus.length === 1 ? ' Aufgabe ist' : ' Aufgaben sind') + ' außerhalb ihrer Phase fällig', sub: raus.slice(0, 3).map(x => x.title + ' (' + fmt(D(x.due)) + ', ' + NODE[x.ms].name + ' bis ' + fmt(D(NODE[x.ms].end)) + ')').join(', ') + (raus.length > 3 ? ' …' : '') + '. Vorschlag: Fälligkeit in die Phase legen.', btn: 'Termine angleichen', auto: true,
        run: fertig => { const alt = raus.map(x => [x.id, x.due]); raus.forEach(x => { const n = NODE[x.ms]; TASK[x.id].due = clamp(x.due, n.start < TODAY_ISO ? TODAY_ISO : n.start, n.end); });
          merke(() => alt.forEach(([id, d0]) => { if (TASK[id]) TASK[id].due = d0; }), raus.length + (raus.length === 1 ? ' Fälligkeit liegt' : ' Fälligkeiten liegen') + ' jetzt in ihrer Phase.'); if (fertig) fertig(); } });
      // 2. Überfällige Aufgaben neu terminieren: auf den nächsten Freitag
      const over = open.filter(x => x.due && x.due < TODAY_ISO && !x.zs && !(x.ms && pnachIds.has(x.ms))); // Aufgaben im nachzuziehenden Plan wandern mit ihrer Phase
      if (over.length) {
        const fr = (() => { const k = (5 - D(TODAY_ISO).getDay() + 7) % 7 || 7; return addDays(TODAY_ISO, k); })();
        items.push({ key: 'over', icon: '!', title: over.length + (over.length === 1 ? ' Aufgabe ist überfällig' : ' Aufgaben sind überfällig'), sub: over.slice(0, 3).map(x => x.title).join(', ') + (over.length > 3 ? ' …' : '') + ' → neu fällig am ' + fmt(D(fr)), btn: 'Neu terminieren', auto: true, rot: true,
          run: fertig => { const jetzt = over.filter(x => TASK[x.id] && TASK[x.id].due < TODAY_ISO), alt = jetzt.map(x => [x.id, x.due]); jetzt.forEach(x => { TASK[x.id].due = fr; });
            merke(() => alt.forEach(([id, d]) => { if (TASK[id]) TASK[id].due = d; }), over.length + (over.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' auf ' + fmt(D(fr)) + ' verschoben. Prüfe, ob der nächste Meilenstein noch hält.'); if (fertig) fertig(); } });
      }
      // 3. Meilensteine und Gates: bald fällig mit offenen Aufgaben, oder vorbei und nicht bewertet (Hinweis mit Sprung in die Planung)
      const gres = Object.assign({}, s.upGate || {}, s.gateRes || {});
      flat.filter(n => n.type === 'gate' && !gres[n.id]).forEach(n => { const rest = dd(D(TODAY_ISO), D(n.end)), par = PARENT[n.id], offen = par ? this.verTasks(par).filter(x => !this.isDone(x)).length : 0;
        if (rest < 0) items.push({ key: 'g' + n.id, icon: '◆', title: '„' + n.name + '“ war am ' + fmt(D(n.end)) + ' und ist noch nicht bewertet', sub: 'Bestanden, mit Auflagen oder nicht bestanden: Die Entscheidung gehört in den Plan.', btn: 'Zur Planung', go: () => this.setState({ upTab: 'planung' }) });
        else if (rest <= 14 && offen) items.push({ key: 'g' + n.id, icon: '◆', title: '„' + n.name + '“ in ' + rest + (rest === 1 ? ' Tag' : ' Tagen'), sub: offen + (offen === 1 ? ' Aufgabe ist' : ' Aufgaben sind') + ' in dieser Phase noch offen.', btn: 'Zur Planung', go: () => this.setState({ upTab: 'planung' }) }); });
      // 4. Scrum: Stories ohne Akzeptanzkriterien
      const ohneAk = tasks.filter(x => x.us && !this.isDone(x) && !(Array.isArray(x.ak) && x.ak.length));
      if (ohneAk.length) {
        items.push({ key: 'ak', icon: '⟳', title: ohneAk.length + (ohneAk.length === 1 ? ' User Story hat' : ' User Stories haben') + ' keine Akzeptanzkriterien', sub: 'Ohne Kriterien ist unklar, wann eine Story fertig ist. Vorschlag: drei Standardkriterien je Story, danach anpassen.', btn: 'Kriterien ergänzen', auto: true,
          run: fertig => { const alt = ohneAk.map(x => [x.id, x.ak]); ohneAk.forEach(x => { TASK[x.id].ak = ['„' + x.title + '“ ist umgesetzt und im Review gezeigt', 'Tests dazu sind bestanden', 'Product Owner hat abgenommen'].map(tt => ({ t: tt, ok: false })); });
            merke(() => alt.forEach(([id, a]) => { if (TASK[id]) TASK[id].ak = a; }), 'Akzeptanzkriterien für ' + ohneAk.length + (ohneAk.length === 1 ? ' Story' : ' Stories') + ' ergänzt. Passe sie in der Story an.'); if (fertig) fertig(); } });
      }
      // 5. V-Modell: Testebenen ohne Verifikation gegen ihre Spezifikationsebene
      if (/V-Modell/.test(u.model || '') && this.vLevels) {
        const cur = this.verList(pk), fehlt = this.vLevels(pk).filter(l => l.side === 'R' && l.pair && NODE[l.id] && NODE[l.pair] && !cur.some(e => e.pruefung === l.id && e.gegen === l.pair));
        if (fehlt.length) items.push({ key: 'ver', icon: 'V', title: fehlt.length + (fehlt.length === 1 ? ' Testebene prüft' : ' Testebenen prüfen') + ' noch nichts', sub: fehlt.map(l => NODE[l.id].name + ' → ' + NODE[l.pair].name).join(', '), btn: 'Verifikationen anlegen', auto: true,
          run: fertig => { const prev = this.state.verBy; this.verPut(pk, cur.concat(fehlt.map(l => ({ pruefung: l.id, gegen: l.pair, status: 'offen', datum: '', notiz: '' }))));
            merke(() => this.setState({ verBy: prev }), fehlt.length + (fehlt.length === 1 ? ' Verifikation' : ' Verifikationen') + ' angelegt (Status offen).'); if (fertig) fertig(); } });
      }
      // 6. Spirale: laufende Runde ohne Ziele oder ohne Risiken
      if (real && typeof ecSpScope === 'function') { const sc = ecSpScope(this, pk, null), z = sc && sc.cur;
        if (z && !(z.ziele || []).length) { const zl = String(B.ziel || '').split(/[.;\n]+/).map(x => x.trim()).filter(x => x.length > 3).slice(0, 3);
          items.push({ key: 'spz', icon: '◎', title: z.name + ' hat noch keine Ziele', sub: zl.length ? 'Vorschlag aus dem Steckbrief: ' + zl.join('; ') : 'Lege zwei bis fünf Ziele für diese Runde fest.', btn: zl.length ? 'Ziele übernehmen' : 'Zur Planung', auto: zl.length > 0,
            run: zl.length ? fertig => { z.ziele = zl.map(tt => ({ t: tt, ok: false })); merke(() => { z.ziele = []; }, zl.length + ' Ziele für ' + z.name + ' übernommen.'); ecSpSave(this, ''); if (fertig) fertig(); } : null, go: () => this.setState({ upTab: 'planung' }) }); }
        const pr = this.risksOf(pk).filter(r => r.st !== 'geschlossen');
        if (z && !(z.risiken || []).length && pr.length) items.push({ key: 'spr', icon: '◎', title: z.name + ' hat noch keine Risiken', sub: 'Vorschlag: die ' + pr.length + ' offenen Projektrisiken in die Runde übernehmen und dort bewerten.', btn: 'Risiken übernehmen', auto: true,
          run: fertig => { z.risiken = pr.slice(0, 5).map(r => ({ t: r.t, lvl: r.w * r.a >= 12 ? 'hoch' : (r.w * r.a >= 6 ? 'mittel' : 'niedrig'), ok: false })); merke(() => { z.risiken = []; }, 'Risiken in ' + z.name + ' übernommen.'); ecSpSave(this, ''); if (fertig) fertig(); } });
      }
      // 7. Grundlagen: Risiken und Steckbrief
      if (!this.risksOf(pk).length) items.push({ key: 'rk', icon: '△', title: 'Noch keine Risiken erfasst', sub: real ? 'Im Reiter Risiken schlägt die KI passende Risiken vor; du übernimmst sie einzeln.' : 'Im Reiter Risiken erfasst du Risiken mit Wahrscheinlichkeit und Auswirkung.', btn: 'Zu den Risiken', go: () => this.setState({ upTab: 'risiken' }) });
      if (!B.auf && !B.ziel) items.push({ key: 'br', icon: '✎', title: 'Der Steckbrief ist leer', sub: 'Auftrag, Ziel und Nutzen in drei Sätzen: Daran messen Portfolio und Berichte das Projekt.', btn: 'Steckbrief ausfüllen', go: () => this.setState({ briefEdit: pk, briefF: {} }) });
      // Pausiertes Projekt: Prüfungen ruhen, nur der Hinweis (Fortsetzen in den Projekteinstellungen)
      const pz = ((s.psetBy || {})[pk] || {}).pstatus;
      if (pz && pz.s === 'pausiert') { items.length = 0; items.push({ key: 'pause', icon: '⏸', title: 'Projekt pausiert' + (pz.am ? ' seit ' + fmt(D(pz.am)) + D(pz.am).getFullYear() : '') + ': „' + (pz.grund || 'ohne Grund') + '“', sub: 'Der Autopilot prüft erst wieder, wenn das Projekt weiterläuft. Die Aufgaben zählen solange nicht in deine Auslastung.', btn: 'Fortsetzen …', go: () => this.setState({ screen: 'pn', upSel: pk }) }); }
      const autos = items.filter(x => x.auto && x.run), U0 = window.__ecApUndo;
      pn.ap = {
        items: items.map(x => ({ icon: x.icon, title: x.title, sub: x.sub, btn: x.btn, iconBg: x.rot ? RED : accent, go: () => { if (this.state.apBusy) return; if (x.run) x.run(); else if (x.go) x.go(); } })),
        has: items.length > 0, busy: !!s.apBusy,
        head: items.length ? items.length + (items.length === 1 ? ' Punkt' : ' Punkte') + (autos.length ? ', ' + autos.length + ' davon erledigt der Autopilot mit einem Klick' : '') : 'Alles im Lot: keine leeren Phasen, nichts überfällig, nichts vergessen.',
        allHas: autos.length > 1, allLabel: 'Alle ' + autos.length + ' erledigen',
        all: () => { if (this.state.apBusy) return; const L = autos.slice(), undos = [], msgs = [];
          const step = () => { const U = window.__ecApUndo; if (U && U.pk === pk) { undos.push(U.undo); msgs.push(this.state.apMsg); }
            const nx = L.shift(); window.__ecApUndo = null; if (nx) return nx.run(step);
            window.__ecApUndo = { pk, undo: () => undos.slice().reverse().forEach(f => f()) }; this.setState({ apMsg: 'Autopilot: ' + msgs.filter(Boolean).join(' '), rev: (this.state.rev || 0) + 1 }); };
          window.__ecApUndo = null; L.shift().run(step); },
        hasMsg: !!s.apMsg, msg: s.apMsg || '',
        canUndo: !!(U0 && U0.pk === pk) && !s.apBusy, undo: () => { const U = window.__ecApUndo; if (!U || U.pk !== pk) return; U.undo(); window.__ecApUndo = null; this.setState({ apMsg: 'Rückgängig gemacht.', rev: (this.state.rev || 0) + 1 }); }
      };
          // Serie anlegen: eine Aufgabe je Maschine/Anlage mit gleicher Checkliste, über die Wochen verteilt
      {
        const F = s.serF || {}, setF = k => e => this.setState({ serF: Object.assign({}, this.state.serF || {}, { [k]: e && e.target ? e.target.value : e }) });
        const nums = (() => { const raw = String(F.nums || '').trim(); if (!raw) return [];
          let L = raw.split(/[\n,;\t]+/).map(z => z.trim()).filter(Boolean);
          if (L.length === 1 && /\s/.test(L[0]) && L[0].split(/\s+/).every(z => /^[\w.\-\/]+$/.test(z))) L = L[0].split(/\s+/);
          return L.filter((z, i) => L.indexOf(z) === i).slice(0, 200); })();
        const ckL = String(F.ck || '').split('\n').map(z => z.trim()).filter(Boolean).slice(0, 30).map(z => { const m = /^(.*?)[\s|:;–-]+(\d+(?:[.,]\d+)?)\s*(h|std\.?|stunden?)?$/i.exec(z);
          return m && m[1].trim() ? { t: m[1].trim(), h: +m[2].replace(',', '.') } : { t: z.replace(/\s*\|\s*$/, '') }; });
        const hJe = ckL.reduce((a0, z) => a0 + (z.h > 0 ? z.h : 1), 0), proWo = Math.max(1, Math.min(20, parseInt(F.proWo, 10) || 2));
        const mo = (() => { const k = (8 - D(TODAY_ISO).getDay()) % 7 || 7; return addDays(TODAY_ISO, k); })(), ab = /^\d{4}-\d\d-\d\d$/.test(F.ab || '') ? F.ab : mo;
        const fr0 = (() => { const k = (5 - D(ab).getDay() + 7) % 7; return addDays(ab, k); })(), due = i => addDays(fr0, 7 * Math.floor(i / proWo));
        const pre = String(F.pre || '').trim(), titel = z => (pre ? pre + ' ' : '') + z, schon = new Set(tasks.map(x => (x.title || '').trim()));
        const neu = nums.filter(z => !schon.has(titel(z))), dop = nums.length - neu.length;
        const phs = planPh.filter(n => n.end >= TODAY_ISO), ph = phs.find(n => n.id === F.ms) || null;
        const vorl = tasks.filter(x => ((s.chk || {})[x.id] || []).length).slice(-3).map(x => ({ label: 'wie ' + this.kenn(x), go: () => this.setState({ serF: Object.assign({}, this.state.serF || {}, { ck: ((this.state.chk || {})[x.id] || []).map(z => z.t + (z.h ? ' | ' + String(z.h).replace('.', ',') : '')).join('\n') }) }) }));
        pn.ser = { open: !!s.serOpen, closed: !s.serOpen, toggle: () => this.setState({ serOpen: !s.serOpen }), pre: F.pre || '', setPre: setF('pre'), nums: F.nums || '', setNums: setF('nums'), ck: F.ck || '', setCk: setF('ck'),
          ab, setAb: setF('ab'), proWo: String(proWo), setProWo: setF('proWo'), hasVorl: vorl.length > 0, vorl,
          phases: [{ label: 'keine Phase', pressed: !ph ? 'true' : 'false', ring: !ph ? accent : t.border, go: () => setF('ms')('') }].concat(phs.map(n => ({ label: n.name, pressed: ph === n ? 'true' : 'false', ring: ph === n ? accent : t.border, go: () => setF('ms')(n.id) }))), hasPhases: phs.length > 0,
          preview: !nums.length ? 'Noch keine Nummern eingetragen.' : neu.length + (neu.length === 1 ? ' Aufgabe' : ' Aufgaben') + (neu.length ? ' (z. B. „' + titel(neu[0]) + '“)' : '') + (ckL.length ? ' · je ' + ckL.length + ' Checklisten-Punkte, ' + hJe.toLocaleString('de-DE') + ' h' : ' · ohne Checkliste, je 1 h') + (neu.length ? ' · fällig ' + fmt(D(due(0))) + ' bis ' + fmt(D(due(neu.length - 1))) + D(due(neu.length - 1)).getFullYear() + ', ' + proWo + ' pro Woche' : '') + (ph ? ' · Phase ' + ph.name : '') + (dop ? ' · ' + dop + ' gibt es schon, die bleiben' : '') + '.',
          last: neu.length ? (neu.length * (ckL.length ? hJe : 1) / proWo > 0 ? 'Belastung etwa ' + (Math.round(proWo * (ckL.length ? hJe : 1) * 10) / 10).toLocaleString('de-DE') + ' h pro Woche von 28 h planbar.' : '') : '',
          can: neu.length > 0, hasErr: !!F.err, err: F.err || '',
          create: () => { if (!neu.length) return this.setState({ serF: Object.assign({}, F, { err: 'Bitte mindestens eine Nummer oder Anlage eintragen.' }) });
            const ids = neu.map((z, i) => { const id = this.quickTask({ title: titel(z), proj: u.name, owner: 'Du', due: due(i), ms: ph ? ph.id : null }); if (TASK[id]) { TASK[id].title = titel(z); TASK[id].due = due(i); TASK[id].desc = 'Aus der Serie „' + (pre || 'Serie') + '“'; } return id; });
            if (ckL.length) this.setState({ chk: Object.assign({}, this.state.chk, ...ids.map(id => ({ [id]: ckL.map(z => Object.assign({ t: z.t, d: false }, z.h > 0 ? { h: z.h } : {})) }))) });
            merke(() => { weg(ids)(); const c0 = Object.assign({}, this.state.chk); ids.forEach(id => delete c0[id]); this.setState({ chk: c0 }); }, ids.length + (ids.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' der Serie „' + (pre || 'Serie') + '“ angelegt, fällig ab ' + fmt(D(due(0))) + '.');
            this.setState({ serOpen: false, serF: {} }); } };
      }
    }
