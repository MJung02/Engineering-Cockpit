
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
      // 2. Überfällige Aufgaben neu terminieren: auf den nächsten Freitag
      const over = open.filter(x => x.due && x.due < TODAY_ISO);
      if (over.length) {
        const fr = (() => { const k = (5 - D(TODAY_ISO).getDay() + 7) % 7 || 7; return addDays(TODAY_ISO, k); })();
        items.push({ key: 'over', icon: '!', title: over.length + (over.length === 1 ? ' Aufgabe ist überfällig' : ' Aufgaben sind überfällig'), sub: over.slice(0, 3).map(x => x.title).join(', ') + (over.length > 3 ? ' …' : '') + ' → neu fällig am ' + fmt(D(fr)), btn: 'Neu terminieren', auto: true, rot: true,
          run: fertig => { const alt = over.map(x => [x.id, x.due]); over.forEach(x => { TASK[x.id].due = fr; });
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
    }
