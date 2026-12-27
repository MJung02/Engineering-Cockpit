
    // Projekteinstellungen: Buckets, Rollen und Rechte, Automatisierungen
    const SKU = s.screen === 'pn' ? (s.uprojs || []).find(u => u.key === s.upSel) : null, SK = SKU ? SKU.key : OVK;
    const PJS = PJ[SK] || { name: SKU ? SKU.name : '', code: SKU ? SKU.code : '', meta: '' };
    const setGo = sub => () => this.setState({ setSub: sub, setMsg: '' });
    const bks = this.bucketsOf(SK);
    const bkCount = key => TASKS.filter(x => x.proj === this.pnm(SK) && this.bucketOf(x) === key).length;
    const setBk = list => this.setState({ bucketsBy: Object.assign({}, s.bucketsBy, { [SK]: list }) });
    const bucketsUI = bks.map((b, i) => ({ name: b.name, color: b.color, aria: 'Name von Bucket ' + (i + 1), count: String(bkCount(b.key)),
      lim: b.lim ? String(b.lim) : '', limAria: 'WIP-Limit für ' + b.name, limTxt: b.lim ? (bkCount(b.key) > b.lim ? '▲ ' + bkCount(b.key) + ' / ' + b.lim + ' – Limit überschritten' : bkCount(b.key) + ' / ' + b.lim) : 'kein Limit', limColor: b.lim && bkCount(b.key) > b.lim ? '#C50F1F' : t.muted,
      setLim: e => { const v = Math.floor(+(e && e.target ? e.target.value : 0)); setBk(bks.map(x => { if (x.key !== b.key) return x; const y = Object.assign({}, x); if (v >= 1 && v <= 99) y.lim = v; else delete y.lim; return y; })); },
      catLabel: BCAT[b.cat][0], catBg: BCAT[b.cat][1], upOp: i === 0 ? '0.3' : '1', upLabel: b.name + ' nach oben', delLabel: b.name + ' löschen',
      rename: e => { const v = e && e.target ? e.target.value : b.name; setBk(bks.map(x => (x.key === b.key ? Object.assign({}, x, { name: v }) : x))); },
      cycle: () => { const order = ['offen', 'aktiv', 'wartet', 'fertig'], nc = order[(order.indexOf(b.cat) + 1) % order.length];
        if (b.cat === 'fertig' && bks.filter(x => x.cat === 'fertig').length === 1) return this.setState({ setMsg: 'Mindestens ein Bucket muss „Erledigt“ bedeuten, sonst wird nie etwas fertig.' });
        setBk(bks.map(x => (x.key === b.key ? Object.assign({}, x, { cat: nc, color: BCAT[nc][1] }) : x))); },
      up: () => { if (!i) return; const o = bks.slice(); [o[i - 1], o[i]] = [o[i], o[i - 1]]; setBk(o); },
      del: () => {
        if (b.cat === 'fertig' && bks.filter(x => x.cat === 'fertig').length === 1) return this.setState({ setMsg: '„' + b.name + '“ ist der einzige Erledigt-Bucket und kann nicht gelöscht werden.' });
        const target = bks.find(x => x.key !== b.key && x.cat === 'offen') || bks.find(x => x.key !== b.key);
        const moved = TASKS.filter(x => x.proj === this.pnm(SK) && this.bucketOf(x) === b.key);
        const bk = Object.assign({}, s.bk); moved.forEach(x => { bk[x.id] = target.key; });
        this.setState({ bk, bucketsBy: Object.assign({}, s.bucketsBy, { [SK]: bks.filter(x => x.key !== b.key) }), setMsg: '„' + b.name + '“ gelöscht. ' + (moved.length ? moved.length + ' Aufgaben liegen jetzt in „' + target.name + '“, nichts geht verloren.' : 'Er war leer.') });
      } }));
    const FIXED = { rl2: SB_COLS.map(([n, c]) => ({ name: n, color: c, sub: n === 'Done' ? 'nur mit erfüllten Akzeptanzkriterien' : 'Status-Workflow' })),
      ih: this.kbColsOf().map(([k, n, lim, c]) => ({ name: n, color: c, sub: lim ? 'WIP-Limit ' + lim : 'ohne Limit' })) };
    const ROLES_P = ['Owner', 'Bearbeiter', 'Mitwirkender', 'Leser', 'Gast'].concat(s.rolesExtra[SK] || []);
    const RM = s.rightsBy[SK] || RIGHTS_INIT;
    const memCount = r => PMEMBERS[SK].filter(m => m[1] === r).length;
    const asR = s.asRole || 'Leser', asIdx = ROLES_P.indexOf(asR);
    const allowed = RIGHTS.filter((_, i) => (RM[i] || [])[asIdx]);
    // Automatisierungen: Bausteine mit festen Schlüsseln (der Server führt sie aus, server/automatik.py); [Schlüssel, Knopf, Satzteil]
    const rb = s.rb, ix = (v, list) => Math.max(0, Math.min(list.length - 1, v | 0));
    const T0 = AUTO_TRIG[ix(rb.trig, AUTO_TRIG)], O0 = AUTO_OBJ[ix(rb.obj, AUTO_OBJ)], A0 = AUTO_ACT[ix(rb.act, AUTO_ACT)], Z0 = AUTO_TO[ix(rb.to, AUTO_TO)];
    const firstTask = TASKS.find(x => x.proj === this.pnm(SK));
    const sentence = 'Wenn ' + O0[2] + ' ' + T0[2] + ', dann ' + A0[2] + (A0[0] === 'mail' ? ' ' + Z0[2] : '') + '.';
    const ECR = typeof EC_REAL !== 'undefined' && EC_REAL;
    const autoRules = s.rulesBy[SK] || (ECR ? [] : RULES_INIT);
    const lauf = (s.autoLauf || {})[SK] || {};
    const runsOf = r => (!r.on ? 'pausiert' : !ECR ? (r.runs || '') : !r.trig ? 'nur Text, wird nicht ausgeführt. Bitte mit den Bausteinen neu anlegen.'
      : lauf[r.id] && lauf[r.id].n ? lauf[r.id].n + '× ausgelöst, zuletzt am ' + String(lauf[r.id].zuletzt || '').slice(8, 10) + '.' + String(lauf[r.id].zuletzt || '').slice(5, 7) + '.' : 'aktiv, noch nicht ausgelöst');
    const neueRegel = x => Object.assign({ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), on: true }, x);
    const chatHinweis = ' Für Teams/Slack braucht das Projekt einen Kanal (Projekteinstellungen › Benachrichtigungen).';
    const setRules = list => this.setState({ rulesBy: Object.assign({}, s.rulesBy, { [SK]: list }) });
    const partOf = (label, list, key) => ({ label, opts: list.map((l, i) => ({ label: l, pressed: rb[key] === i ? 'true' : 'false', ring: rb[key] === i ? accent : t.border, bg: rb[key] === i ? t.soft : t.surface, go: () => this.setState({ rb: Object.assign({}, rb, { [key]: i }) }) })) });
    const SUBT = { schicht: 'Schichten und Übergabe', buckets: 'Buckets', rollen: 'Rollen und Rechte', auto: 'Automatisierungen', lbl: 'Etiketten', cf: 'Eigene Felder', stamm: 'Stammdaten', stufe: 'Stufe und Module', modell: 'Vorgehensmodell', arch: 'Archivieren oder löschen', git: 'Git (GitHub/GitLab)' };
    const set = {
      isMain: !s.setSub, isBuckets: s.setSub === 'buckets', isRollen: s.setSub === 'rollen', isAuto: s.setSub === 'auto', title: SUBT[s.setSub] || 'Einstellungen',
      hasMsg: !!s.setMsg, msg: s.setMsg || '', back: setGo(null),
      bEditable: !FIXED[SK], bFixed: !!FIXED[SK], fixedCols: FIXED[SK] || [], buckets: bucketsUI,
      bNote: FIXED[SK] ? (SK === 'rl2' ? 'Im Scrum-Projekt sind die Spalten der Status-Workflow der Stories. Ändern über das Vorgehensmodell.' : 'Im Kanban-Projekt sind die Spalten der Fluss mit WIP-Limits. Ändern im Kanban-Board.') : 'Anlegen, umbenennen, sortieren, löschen. Die Spalten im Board ändern sich sofort.',
      addBucket: () => { const n = Object.keys(s.bucketsBy).length + bks.length + 1, nb = { key: 'b' + Date.now(), name: 'Neuer Bucket ' + n, cat: 'aktiv', color: BCAT.aktiv[1] };
        const o = bks.slice(), fi = o.findIndex(x => x.cat === 'fertig'); o.splice(fi < 0 ? o.length : fi, 0, nb); setBk(o); this.setState({ setMsg: 'Bucket angelegt. Namen direkt im Feld ändern.' }); },
      nRoles: ROLES_P.length,
      roles: ROLES_P.map(r => ({ short: r.length > 7 ? r.slice(0, 6) + '.' : r, title: r, count: memCount(r) + ' P.' })),
      rights: RIGHTS.map((name, i) => ({ name, cells: ROLES_P.map((r, j) => { const on = !!(RM[i] || [])[j];
        return { pressed: on ? 'true' : 'false', mark: on ? '✓' : '', bg: on ? GREEN : t.surface, bd: on ? GREEN : t.border, aria: r + ': ' + name,
          toggle: () => { if (j === 0 && i === 5) return this.setState({ setMsg: 'Der Owner behält immer das Recht, Mitglieder und Rollen zu verwalten.' });
            const m = RM.map(row => row.slice()); while (m[i].length < ROLES_P.length) m[i].push(false); m[i][j] = !on; this.setState({ rightsBy: Object.assign({}, s.rightsBy, { [SK]: m }), setMsg: '' }); } }; }) })),
      extraRoles: (s.rolesExtra[SK] || []).map((r0, ri) => ({ name: r0, rename: e => { const v = e && e.target ? e.target.value : r0; const ex = (this.state.rolesExtra[SK] || []).slice(), old = ex[ri]; ex[ri] = v; PMEMBERS[SK] = PMEMBERS[SK].map(m => (m[1] === old ? [m[0], v].concat(m.slice(2)) : m)); this.setState({ rolesExtra: Object.assign({}, this.state.rolesExtra, { [SK]: ex }) }); },
        del: () => { const ex = (this.state.rolesExtra[SK] || []).slice(), old = ex[ri], idx = 5 + ri; ex.splice(ri, 1); PMEMBERS[SK] = PMEMBERS[SK].map(m => (m[1] === old ? [m[0], 'Leser'].concat(m.slice(2)) : m)); const RM0 = (this.state.rightsBy[SK] || RIGHTS_INIT).map(row => row.filter((v, c) => c !== idx)); this.setState({ rolesExtra: Object.assign({}, this.state.rolesExtra, { [SK]: ex }), rightsBy: Object.assign({}, this.state.rightsBy, { [SK]: RM0 }), setMsg: 'Rolle „' + old + '“ gelöscht. Mitglieder mit dieser Rolle sind jetzt Leser.' }); } })),
      addRoleLabel: (s.rolesExtra[SK] || []).length ? '+ Weitere Rolle' : '+ Eigene Rolle, z. B. „Prüfer“',
      addRole: () => { const ex = s.rolesExtra[SK] || [], name = ['Prüfer', 'Lieferant', 'Werkstudent'][ex.length] || 'Rolle ' + (ex.length + 6);
        const m = RM.map((row, i) => row.concat([i === 2 || i === 3])); this.setState({ rolesExtra: Object.assign({}, s.rolesExtra, { [SK]: ex.concat([name]) }), rightsBy: Object.assign({}, s.rightsBy, { [SK]: m }), setMsg: 'Rolle „' + name + '“ angelegt: darf eigene Aufgaben bearbeiten und Dateien ablegen.' }); },
      asRole: ROLES_P.map(r => ({ label: r, pressed: asR === r ? 'true' : 'false', ring: asR === r ? accent : t.border, bg: asR === r ? t.soft : t.surface, go: () => this.setState({ asRole: r }) })),
      asText: 'Als ' + asR + ': ' + (allowed.length ? 'darf ' + allowed.join(', ') + '. Alles andere nur lesen.' : 'nur lesen, keine Änderungen, keine Uploads.') + (asR === 'Gast' ? ' Sieht nur freigegebene Bereiche, keine Finanzen.' : ''),
      rules: autoRules.map((r, i) => ({ text: r.text, runs: runsOf(r), checked: r.on ? 'true' : 'false', trackBg: r.on ? GREEN : t.strong, justify: r.on ? 'flex-end' : 'flex-start', aria: 'Regel an oder aus: ' + r.text, delLabel: 'Regel löschen: ' + r.text,
        toggle: () => setRules(autoRules.map((x, j) => (j === i ? Object.assign({}, x, { on: !x.on }) : x))), del: () => setRules(autoRules.filter((_, j) => j !== i)) })),
      parts: [partOf('Wenn', AUTO_TRIG.map(x => x[1]), 'trig'), partOf('bei', AUTO_OBJ.map(x => x[1]), 'obj'), partOf('dann', AUTO_ACT.map(x => x[1]), 'act')].concat(A0[0] === 'mail' ? [partOf('an', AUTO_TO.map(x => x[1]), 'to')] : []),
      sentence,
      testRule: () => this.setState({ setMsg: 'Testlauf, nichts wurde gesendet: ' + (A0[0] === 'mail' ? 'Nachricht „⚙ ' + (firstTask ? '„' + firstTask.title + '“' : 'Aufgabe') + ' …“ ginge ' + Z0[2] + ' (im Cockpit und per Mail).'
        : A0[0] === 'chat' ? 'Nachricht ginge in den Teams-/Slack-Kanal des Projekts.' + chatHinweis : A0[0] === 'fokus' ? 'Die Aufgabe käme in den Bucket Fokus.' : 'Es entstünde eine Folgeaufgabe „Nachfassen: …“, fällig in 3 Tagen.') },),
      saveRule: () => { setRules(autoRules.concat([neueRegel({ text: sentence, trig: T0[0], obj: O0[0], act: A0[0], to: A0[0] === 'mail' ? Z0[0] : undefined })]));
        this.setState({ setMsg: (ECR ? 'Regel gespeichert und aktiv. Sie läuft auf dem Server, auch wenn niemand das Cockpit offen hat.' : 'Regel gespeichert (Vorschau: es wird nichts gesendet).') + (A0[0] === 'chat' ? chatHinweis : '') }); },
      recipes: AUTO_REZEPTE.map(r => ({ label: r.text, go: () => { setRules(autoRules.concat([neueRegel(r)])); this.setState({ setMsg: 'Rezept übernommen und aktiv.' + (r.act === 'chat' ? chatHinweis : '') }); } }))
    };
    const MODEL = { sm42: 'Gantt (Wasserfall) mit Quality Gates', rl2: 'Scrum, Sprints à 2 Wochen', pd: 'V-Modell, 9 Ebenen', ih: 'Kanban mit WIP-Limits' }; (this.state.uprojs || []).forEach(u => { if (!MODEL[u.key]) MODEL[u.key] = ecModelLabel(u) || 'Liste und Board'; });
    const psetOf = k => { const u0 = (s.uprojs || []).find(u => u.key === k); return Object.assign({}, PSET0[k] || (u0 ? { stufe: u0.stufe, mods: u0.mods || {} } : { stufe: 2, mods: {} }), (s.psetBy || {})[k] || {}); };
    const modOn = (ps, k, isV) => { const m = P_MODS.find(x => x[0] === k); return ps.mods && ps.mods[k] !== undefined ? ps.mods[k] : (m ? ecModStd(k, ps.stufe, isV, m[2]) : true); };
    const setPs = (k, patch, msg) => this.setState({ psetBy: Object.assign({}, s.psetBy, { [k]: Object.assign({}, psetOf(k), patch) }), setMsg: msg || '' });
    const PS = psetOf(SK);
    const MODELTXT = { sm42: 'Phasen, Meilensteine und Quality Gates im Gantt. Arbeitspakete lassen sich ziehen, Gates haben Checklisten.', rl2: 'Product Backlog, Sprint-Planung, Sprint-Board und Review. Der Status-Workflow der Stories ersetzt die Buckets.', pd: 'Ebenen des V von Anforderung bis Validierung, mit Verfolgbarkeit Anforderung ↔ Test.', ih: 'Fluss mit WIP-Limits, Störungen kommen ungeplant, Wartungen wiederkehrend.' }; (this.state.uprojs || []).forEach(u => { if (!MODELTXT[u.key]) MODELTXT[u.key] = /Spiral/.test(u.model || '') ? 'Zyklen mit je vier Schritten: Ziele und Alternativen, Risiken analysieren, Entwickeln und testen, Review und nächsten Zyklus planen. Einfache Ausprägung nach Boehm; Methodentreue: einfach.' : (u.hybrid ? 'Rahmen ' + (/V-Modell/.test(u.model || '') ? 'V-Modell' : 'Gantt (Wasserfall)') + '. Je Phase legt die Projektleitung die Arbeitsweise fest: Liste, Kanban, Scrum oder Spirale (im Detail der Phase).' : 'Eigenes Projekt, Vorgehen ' + (u.model || 'Liste und Board') + '. Phasen, Meilensteine und Aufgaben im Gantt, Board und in der Liste.'); });
    const lblRen = (pk, k) => e => { const v = e && e.target ? e.target.value : ''; this.setState({ lblNames: Object.assign({}, s.lblNames, { [pk]: Object.assign({}, (s.lblNames || {})[pk] || {}, { [k]: v }) }) }); };
    const lblCount = (pname, k) => TASKS.filter(x => x.proj === pname && ((s.lbl || {})[x.id] || LBL_SEED[x.id] || []).includes(k)).length;
    Object.assign(set, { isLbl: s.setSub === 'lbl', lblNew: s.lblNew || '', setLblNew: e => this.setState({ lblNew: e && e.target ? e.target.value : '' }),
      lblAdd: () => { const v = (this.state.lblNew || '').trim(); if (!v) return this.setState({ setMsg: 'Erst einen Namen eingeben, z. B. „Wartet auf Kunde“.' }); const PAL = ['#B4009E', '#33691E', '#8A3707', '#0E6E7A', '#5C5C5C', '#C50F1F'], cur = (this.state.lblX || {})[SK] || [];
        this.setState({ lblX: Object.assign({}, this.state.lblX, { [SK]: cur.concat([['x' + Date.now().toString(36), v, PAL[cur.length % PAL.length]]]) }), lblNew: '', setMsg: 'Etikett „' + v + '“ angelegt. An einer Aufgabe unter „Etiketten“ zuweisen, im Board und in Listen filtern.' }); }, lbls: this.labelsOf(SK).map(([k, l, c]) => ({ c, del: () => this.setState({ lblDel: Object.assign({}, s.lblDel, { [SK]: Object.assign({}, (s.lblDel || {})[SK] || {}, { [k]: true }) }), setMsg: '„' + this.lblName(SK, k) + '“ gelöscht. Aufgaben verlieren nur dieses Etikett.' }), name: this.lblName(SK, k), rename: lblRen(SK, k), count: (n0 => n0 + (n0 === 1 ? ' Aufgabe' : ' Aufgaben'))(lblCount(this.pnm(SK), k)) })),
      isSicht: s.setSub === 'sicht',
      sichtRows: [['planung', 'Planung'], ['risiken', 'Risiken'], ['zeiten', 'Zeiten'], ['kapazitaet', 'Kapazität'], ['status', 'Statusbericht'], ['opl', 'Offene Punkte'], ['dokumente', 'Dokumente'], ['budget', 'Finanzen'], ['aenderungen', 'Change Requests'], ['abschluss', 'Abschluss'], ['anf', 'Anforderungen'], ['verlauf', 'Verlauf']].map(([k, l]) => ({ name: l, cells: ['Bearbeiter', 'Mitwirkender', 'Leser', 'Gast'].map(r => { const on = this.tabSeen(SK, r, k);
        return { v: on ? '✓' : '–', bg: on ? '#107C10' : t.surface2, fg: on ? '#FFFFFF' : t.muted, aria: l + ' für ' + r + (on ? ' sichtbar' : ' verborgen'), go: () => { const cur = (this.state.pTabRole || {})[SK] || {}; this.setState({ pTabRole: Object.assign({}, this.state.pTabRole, { [SK]: Object.assign({}, cur, { [r]: Object.assign({}, cur[r] || {}, { [k]: !on }) }) }), setMsg: l + (on ? ' ist für ' + r + ' jetzt verborgen.' : ' ist für ' + r + ' jetzt sichtbar.') }); } }; }) })),
      asRoles: ['Owner', 'Bearbeiter', 'Mitwirkender', 'Leser', 'Gast'].map(r => ({ label: r, pressed: ((s.pnAs || {})[SK] || 'Owner') === r ? 'true' : 'false', ring: ((s.pnAs || {})[SK] || 'Owner') === r ? accent : t.border, bg: ((s.pnAs || {})[SK] || 'Owner') === r ? t.soft : t.surface, go: () => this.setState({ pnAs: Object.assign({}, s.pnAs, { [SK]: r === 'Owner' ? null : r }), setMsg: r === 'Owner' ? 'Vorschau beendet.' : 'Das Projekt zeigt jetzt die Reiter, die ein ' + r + ' sieht.' }) })),
      canModel: !!SKU, models: ['Liste und Board', 'Kanban mit WIP-Limits', 'Gantt (Wasserfall) mit Quality Gates', 'V-Modell', 'Scrum', 'Spiralmodell (einfach)'].map(m => ({ label: m, pressed: SKU && String(SKU.model || '').replace(/^Wasserfall/, 'Gantt (Wasserfall)') === m ? 'true' : 'false', ring: SKU && String(SKU.model || '').replace(/^Wasserfall/, 'Gantt (Wasserfall)') === m ? accent : t.border, bg: SKU && String(SKU.model || '').replace(/^Wasserfall/, 'Gantt (Wasserfall)') === m ? t.soft : t.surface,
        go: () => { if (!SKU) return; const tree = SKU.tree = SKU.tree || [], empty = !tree.length;
          const nid0 = () => { let i = Object.keys(NODE).length, id; do { id = SK + 'x' + (i++); } while (NODE[id]); return id; }, dmap = {};  // eindeutige IDs, auch nach Löschungen
          const mk = list => { let d = SKU.start > TODAY_ISO ? SKU.start : TODAY_ISO, prev = null; list.forEach(([nm, days, gate, isMs]) => { const id = nid0(), e = addDays(d, days - 1), ph = { id, name: nm, type: 'phase', start: d, end: e, children: [], owner: 'Du', tasks: [], kindLabel: 'Phase' }; NODE[id] = ph; PARENT[id] = null;
            if (prev) dmap[id] = [prev]; prev = id;  // Phase n+1 hängt an Phase n: verschiebt sich mit
            if (gate) { const gid = nid0(), g = { id: gid, name: gate, type: 'gate', start: e, end: e, owner: 'Du', tasks: [], msPoint: !!isMs, kindLabel: isMs ? 'Meilenstein' : 'Quality Gate', checks: isMs ? [] : ['Checkliste vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet'] }; ph.children.push(g); NODE[gid] = g; PARENT[gid] = id; }
            tree.push(ph); d = addDays(e, 1); }); if (Object.keys(dmap).length) this.setState({ deps: Object.assign({}, this.depsOf(), dmap) }); };
          const BK = (list) => list.map(([k, n, c, col]) => ({ key: k, name: n, cat: c, color: col }));
          const P = { 'Scrum': { b: BK([['Backlog', 'Product Backlog', 'offen', '#5C5C5C'], ['Fokus', 'In Arbeit', 'aktiv', '#0F6CBD'], ['Warten auf', 'Blockiert', 'wartet', '#A33F06'], ['Erledigt', 'Done', 'fertig', '#107C10']]), ph: [], sc: true, mods: { plan: true }, t: 'Board jetzt Product Backlog, In Arbeit, Blockiert, Done; Sprints im Reiter Scrum' },
            'Kanban mit WIP-Limits': { b: BK([['Backlog', 'Eingang', 'offen', '#5C5C5C'], ['gepl', 'Geplant', 'offen', '#0E6E7A'], ['Fokus', 'In Arbeit', 'aktiv', '#0F6CBD'], ['Warten auf', 'Warten auf', 'wartet', '#A33F06'], ['Erledigt', 'Erledigt', 'fertig', '#107C10']]), ph: [], mods: {}, t: 'Board jetzt Eingang, Geplant, In Arbeit, Warten auf, Erledigt' },
            'V-Modell': { b: null, ph: [['Anforderungen', 14, 'Anforderungen freigegeben'], ['Systementwurf', 14, 'Entwurf freigegeben'], ['Umsetzung', 28, null], ['Integration und Test', 14, 'Integrationstest bestanden'], ['Abnahme', 7, 'Abnahme durch Kunde']], mods: { plan: true, req: true, test: true }, t: 'Reiter Anforderungen mit Testfällen eingeschaltet' },
            'Spiralmodell (einfach)': { b: null, ph: [], sp: true, mods: { plan: true }, t: 'Planung mit Zyklen, je vier Schritte (einfache Ausprägung)' },
            'Gantt (Wasserfall) mit Quality Gates': { b: null, ph: [['Konzept', 14, 'G1 Konzept freigegeben'], ['Konstruktion', 21, 'G2 Konstruktionsfreigabe'], ['Fertigung und Montage', 28, null], ['Inbetriebnahme', 14, 'G3 Inbetriebnahme'], ['Abnahme', 7, 'G4 Abnahme']], mods: { plan: true }, t: 'Planung mit Phasen und Quality Gates' },
            'Liste und Board': { b: null, ph: [], mods: { plan: false }, t: 'nur noch Aufgaben mit Liste und Board, Planung ausgeblendet (Daten bleiben)' } }[m];
          const done = [P.t]; if (P.sp && !tree.some(n0 => n0.spz)) { const z0 = ecSpZyklus(SK, 1, SKU.start > TODAY_ISO ? SKU.start : TODAY_ISO, addDays(SKU.start > TODAY_ISO ? SKU.start : TODAY_ISO, 27)); tree.push(z0); (function rg(n0, par) { NODE[n0.id] = n0; PARENT[n0.id] = par; (n0.children || []).forEach(k0 => rg(k0, n0.id)); })(z0, null); done.push('Zyklus 1 mit vier Schritten angelegt'); } else if (P.sp) done.push('bestehende Zyklen bleiben'); else if (P.ph.length && empty) { mk(P.ph); done.push(P.ph.length + (m === 'Scrum' ? ' Sprints' : ' Phasen') + ' angelegt'); } else if (P.ph.length) done.push('bestehende Phasen bleiben');
          if (P.b) this.bkSet(SK, P.b);
          this.setState({ uprojs: (this.state.uprojs || []).map(u0 => (u0.key === SK ? Object.assign({}, u0, P.sc && !u0.scrum ? { scrum: ecScDefault() } : {}, { model: m, hybrid: u0.hybrid && ((/V-Modell/.test(m)) === (u0.hybrid.rahmen === 'v')) && /V-Modell|Wasserfall/.test(m) ? u0.hybrid : undefined }) : u0)), psetBy: Object.assign({}, this.state.psetBy, { [SK]: Object.assign({}, psetOf(SK), { mods: Object.assign({}, psetOf(SK).mods, P.mods) }) }), rev: (this.state.rev || 0) + 1,
            setMsg: 'Vorgehen jetzt: ' + m + '. ' + done.join(', ') + '. Aufgaben, Termine und Dokumente bleiben erhalten.', pnMsg: 'Vorgehen auf ' + m + ' umgestellt: ' + done.join(', ') + '.' }); } })),
      isStamm: s.setSub === 'stamm', isStufe: s.setSub === 'stufe', isModell: s.setSub === 'modell', rechte: (() => { const rr = s.setSub === 'modell' && typeof ecRechteFor === 'function' ? ecRechteFor(this, SK, t, accent) : null; return rr ? Object.assign({ has: true }, rr) : { has: false }; })(), tie: (() => { const tt = s.setSub === 'modell' && typeof ecTieFor === 'function' ? ecTieFor(this, SK, t, accent) : null; return tt ? Object.assign({ has: true }, tt) : { has: false }; })(), isArch: s.setSub === 'arch', isGit: s.setSub === 'git', git: (s.setSub === 'git' && typeof ecGitVals === 'function') ? ecGitVals(this, SK) : {},
      isSchicht: s.setSub === 'schicht', sch: (s.setSub === 'schicht' && typeof ecSchichtSet === 'function') ? ecSchichtSet(this, SK, t, accent) : { rows: [] },
      isHooks: s.setSub === 'hooks', hk: (s.setSub === 'hooks' && typeof ecHookVals === 'function') ? ecHookVals(this, SK) : { liste: [], arten: [], evs: [] },
      art: (s.setSub === 'stamm' && typeof ecArtVals === 'function') ? ecArtVals(this, SK) : { show: false },
      // Stundensatz (€ je Stunde, optional): am Projekt gespeichert (uprojs.stundensatz). Ändern dürfen Projektleitung und Planungsberechtigte (der Server prüft dasselbe).
      rate: (() => { const U1 = (s.uprojs || []).find(u => u.key === SK), can = !!U1 && ((PL_OF[SK] || 'Du') === 'Du' || this.canPlan(SK)), cur = ecRate(U1), dr = (s.rateDr || {})[SK], txt = dr !== undefined ? dr : (cur ? String(cur).replace('.', ',') : ''), pr = ecRateParse(txt), bad = txt !== '' && isNaN(pr);
        const setDr = v => this.setState({ rateDr: Object.assign({}, this.state.rateDr, { [SK]: v }) });
        return { show: !!U1, can, dis: !can, val: txt, bad, hasHint: bad || !can, hint: bad ? 'Bitte eine Zahl größer als 0 eingeben, z. B. 90 oder 85,50.' : 'Den Stundensatz ändern die Projektleitung und wer im Projekt planen darf.',
          hintColor: bad ? '#C50F1F' : t.muted,
          set: e => { if (!can) return; const v = e && e.target ? e.target.value : '', n = ecRateParse(v); setDr(v); if (isNaN(n)) return;
            this.setState({ uprojs: (this.state.uprojs || []).map(u0 => { if (u0.key !== SK) return u0; const o = Object.assign({}, u0); if (n === null) delete o.stundensatz; else o.stundensatz = n; return o; }) }); } }; })(),
      pname: PJS.name, pcode: PJS.code, kst: this.kstOf(SK), setKst: e => setPs(SK, { kst: e && e.target ? e.target.value : '' }), ia: this.iaOf(SK), setIa: e => setPs(SK, { ia: e && e.target ? e.target.value : '' }),
      colors: PCOLORS.map(c => ({ c, pressed: (PS.color || '') === c ? 'true' : 'false', ring: (PS.color || '') === c ? t.text : 'transparent', go: () => setPs(SK, { color: c }, 'Farbe geändert. Gilt in Projektliste, Kalender und Karten.') })),
      stufen: STUFEN.map(([n, name, desc]) => ({ n: String(n), name, desc, pressed: PS.stufe === n ? 'true' : 'false', ring: PS.stufe === n ? accent : t.border, bg: PS.stufe === n ? t.soft : t.surface,
        go: () => setPs(SK, { stufe: n }, 'Stufe ' + n + ' · ' + name + '. ' + (n < PS.stufe ? 'Ausgeblendete Bereiche behalten ihre Daten.' : 'Neue Bereiche sind jetzt sichtbar.')) })),
      modGroups: this.modGroups(PS, (k, on, label) => setPs(SK, { mods: Object.assign({}, PS.mods, { [k]: !on }) }, label + (on ? ' ausgeblendet.' : ' eingeschaltet.')), t, accent, !!SKU, /V-Modell/.test(MODEL[SK] || (SKU ? SKU.model : ''))),
      mods: P_MODS.map(([k, label, lv]) => { const on = modOn(PS, k, /V-Modell/.test(MODEL[SK] || (SKU ? SKU.model : ''))), extra = PS.mods && PS.mods[k] !== undefined; return { label: (on ? '✓ ' : '+ ') + label + (extra ? (on ? ' (zugeschaltet)' : ' (abgeschaltet)') : ''), pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => { if (k === 'tasks') return this.setState({ setMsg: 'Aufgaben sind die Grundlage und bleiben immer an.' }); setPs(SK, { mods: Object.assign({}, PS.mods, { [k]: !on }) }, label + (on ? ' ausgeblendet.' : ' eingeschaltet.')); } }; }),
      model: (MODEL[SK] || (SKU ? SKU.model : "")), modelText: (MODELTXT[SK] || 'Eigenes Projekt, Vorgehen ' + (SKU ? SKU.model : '') + '.') + (SKU ? ' Du kannst das Vorgehen jederzeit wechseln; Daten bleiben erhalten.' : ' Beispielprojekt: Vorgehen fest.'),
      saveTpl: () => this.setState({ userTpl: (s.userTpl || []).concat([{ key: 'ut' + (s.userTpl || []).length, name: PJS.name + ' (Vorlage)', stufe: PS.stufe, model: ((SKU && SKU.model) || MODEL[SK] || ''), from: SK }]), setMsg: 'Als Vorlage gespeichert: Struktur, Dauern und Abhängigkeiten, ohne Zeiten, Kommentare und Personen. Steht ab jetzt unter „+ Neues Projekt“.' }),
      pst: (() => { const ST = PS.pstatus || null, ed = s.pstEd, isPL = (PL_OF[SK] || 'Du') === 'Du', nm = this.pnm(SK) || (PJS && PJS.name) || SK;
        const go = () => { const E = this.state.pstEd || {}, grund = (E.grund || '').trim(); if (!grund) return this.setState({ setMsg: 'Bitte einen Grund angeben.' });
          const st = { s: E.k === 'abbruch' ? 'abgebrochen' : 'pausiert', grund, am: TODAY_ISO_EC(), by: 'Du' };
          setPs(SK, Object.assign({ pstatus: st }, E.k === 'abbruch' ? { archived: true } : {}), E.k === 'abbruch' ? 'Projekt abgebrochen. Es ist aus den aktiven Listen raus und bleibt über „Abgeschlossene anzeigen“ erreichbar.' : 'Projekt pausiert. Es bleibt in der Liste mit dem Hinweis „⏸ Pausiert“.');
          if (E.ll) WISSEN.unshift({ id: 'w' + Date.now().toString(36), cat: 'Lessons Learned', kind: 'verbessern', title: (E.k === 'abbruch' ? 'Projektabbruch: ' : 'Projekt pausiert: ') + nm, origin: nm, okey: SK, date: fmt(TODAY) + TODAY.getFullYear(), author: 'Du', help: 0, tags: [E.k === 'abbruch' ? 'Projektabbruch' : 'Pause', 'Projektsteuerung'], f: [['Beobachtung', grund], ['Ursache', E.ursache || ''], ['Empfehlung', E.empf || '']].filter(x => x[1]) });
          this.setState({ pstEd: null, rev: (this.state.rev || 0) + 1 }); };
        const setE = patch => this.setState({ pstEd: Object.assign({}, this.state.pstEd, patch), setMsg: '' }), inp = k => e => setE({ [k]: e && e.target ? e.target.value : '' });
        return { can: isPL, hasStatus: !!ST, statusText: ST ? (ST.s === 'abgebrochen' ? '✕ Abgebrochen' : '⏸ Pausiert') + ' seit ' + ST.am.slice(8, 10) + '.' + ST.am.slice(5, 7) + '.' + ST.am.slice(0, 4) + ': „' + ST.grund + '“' : '',
          pause: () => setE({ k: 'pause', grund: '', ll: false }), abbruch: () => setE({ k: 'abbruch', grund: '', ll: true }), resume: () => { setPs(SK, { pstatus: null, archived: false }, 'Projekt läuft wieder.'); },
          open: !!ed, title: ed && ed.k === 'abbruch' ? 'Projekt abbrechen' : 'Projekt pausieren', grund: (ed || {}).grund || '', setGrund: inp('grund'), ursache: (ed || {}).ursache || '', setUrsache: inp('ursache'), empf: (ed || {}).empf || '', setEmpf: inp('empf'),
          ll: !!(ed || {}).ll, llA: (ed || {}).ll ? 'true' : 'false', llMark: (ed || {}).ll ? '✓' : '', toggleLl: () => setE({ ll: !(this.state.pstEd || {}).ll }), go, goLabel: ed && ed.k === 'abbruch' ? 'Abbrechen bestätigen' : 'Pausieren', cancel: () => this.setState({ pstEd: null }),
          ph: ed && ed.k === 'abbruch' ? 'Warum wird das Projekt abgebrochen? z. B. Kunde hat storniert, Nutzen entfällt' : 'Warum wird pausiert, und wann geht es weiter? z. B. wartet auf Budget 2027' }; })(),
      archText: PS.archived ? 'Das Projekt ist archiviert: nur lesbar, nicht mehr in Listen und Auswertungen.' : 'Archivieren macht das Projekt nur lesbar und blendet es aus Listen und Auswertungen aus. Wiederherstellen geht jederzeit. Gelöschte Projekte liegen 30 Tage im Papierkorb.',
      archLabel: PS.archived ? 'Wiederherstellen' : 'Archivieren', archive: () => setPs(SK, { archived: !PS.archived }, PS.archived ? 'Wiederhergestellt.' : 'Archiviert. In der Projektliste unter „archiviert“.'),
      del: () => { const u0 = (this.state.uprojs || []).find(u => u.key === SK);
        if (!u0) return this.setState({ setMsg: 'Löschen braucht die Bestätigung durch ' + (PL_OF[SK] === 'Du' ? 'die Bereichsleitung' : PL_OF[SK]) + '. Anfrage gesendet; bis dahin passiert nichts.' });
        if ((PL_OF[SK] || 'Du') !== 'Du') return this.setState({ setMsg: 'Löschen darf nur die Projektleitung (' + PL_OF[SK] + ').' });
        const tk = TASKS.filter(x => x.proj === u0.name); tk.forEach(x => { const i = TASKS.indexOf(x); if (i >= 0) TASKS.splice(i, 1); delete TASK[x.id]; });
        this.setState({ uprojs: (this.state.uprojs || []).filter(u => u.key !== SK), pTrash: [{ u: u0, tasks: tk, when: fmt(TODAY), by: 'Du' }].concat(this.state.pTrash || []), panel: null, screen: 'projekte', proj: null, trashOpen: true,
          trMsg: '„' + u0.name + '“ mit ' + tk.length + (tk.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' liegt im Papierkorb, 30 Tage wiederherstellbar.', rev: (this.state.rev || 0) + 1 }); },
      closeGo: () => { setPs(SK, { mods: Object.assign({}, PS.mods || {}, { close: true }) }, ''); this.setState({ panel: null, screen: 'projekt', proj: SK, ptab: 'abschluss' }); } });
    // Eigene Felder (REQ-KERN-004): anlegen und ändern dürfen Projektleitung und Owner (der Server prüft dasselbe), Werte an der Aufgabe setzt jeder, der sie bearbeiten darf
    set.cf = (() => {
      const defs = this.cfOf(SK), kann = this.cfKann(SK), ti = Math.max(0, Math.min(CF_TYP.length - 1, s.cfTyp | 0)), nm0 = s.cfNeu || '';
      const setDefs = (list, msg) => this.setState({ cfBy: Object.assign({}, this.state.cfBy, { [SK]: list }), setMsg: msg === undefined ? '' : msg });
      const patch = (id, p) => setDefs(this.cfOf(SK).map(f => (f.id === id ? Object.assign({}, f, p) : f)));
      const nWerte = id => Object.keys(this.state.cf || {}).filter(tid => { const v = (this.state.cf || {})[tid]; return v && v[id] !== undefined && v[id] !== '' && TASK[tid] && TASK[tid].proj === this.pnm(SK); }).length;
      const optTxt = f => { const d = (s.cfOptDr || {})[f.id]; return d !== undefined ? d : (f.opts || []).join(', '); };
      return {
        kann, nicht: !kann, nichtTxt: 'Eigene Felder legt die Projektleitung an. Werte an den Aufgaben kannst du trotzdem eintragen.',
        leer: !defs.length, voll: defs.length >= CF_MAX,
        rows: defs.map((f, i) => { const ty = CF_TYP.find(c => c[0] === f.typ) || CF_TYP[0], n = nWerte(f.id), weg = s.cfDel === f.id;
          return { name: f.name, typ: ty[2] + ' ' + ty[1], aria: 'Name von Feld ' + (i + 1), dis: !kann, info: n ? n + (n === 1 ? ' Aufgabe hat einen Wert' : ' Aufgaben haben einen Wert') : 'noch ohne Werte',
            rename: e => patch(f.id, { name: String(e && e.target ? e.target.value : f.name).slice(0, 60) }),
            isAuswahl: f.typ === 'auswahl', opts: optTxt(f), optAria: 'Auswahlwerte für ' + f.name + ', mit Komma getrennt',
            setOpts: e => { const v = String(e && e.target ? e.target.value : ''); this.setState({ cfOptDr: Object.assign({}, this.state.cfOptDr, { [f.id]: v }) });
              patch(f.id, { opts: Array.from(new Set(v.split(',').map(z => z.trim().slice(0, 60)).filter(Boolean))).slice(0, 50) }); },
            isZahl: f.typ === 'zahl', einheit: f.einheit || '', einAria: 'Einheit für ' + f.name, setEinheit: e => patch(f.id, { einheit: String(e && e.target ? e.target.value : '').slice(0, 12) }),
            liste: f.liste ? 'true' : 'false', listeMark: f.liste ? '✓' : '', listeBg: f.liste ? GREEN : t.surface, listeBd: f.liste ? GREEN : t.strong,
            toggleListe: () => { if (!kann) return; patch(f.id, { liste: !f.liste }); },
            upOp: i === 0 ? '0.3' : '1', upLabel: f.name + ' nach oben', up: () => { if (!kann || !i) return; const o = this.cfOf(SK).slice(); [o[i - 1], o[i]] = [o[i], o[i - 1]]; setDefs(o); },
            delLabel: weg ? 'Wirklich löschen' : 'Löschen', delAria: f.name + ' löschen', delBg: weg ? '#C50F1F' : 'transparent', delFg: weg ? '#FFFFFF' : '#C50F1F',
            del: () => { if (!kann) return; if (!weg) return this.setState({ cfDel: f.id, setMsg: '„' + f.name + '“ löschen? Das Feld verschwindet an allen Aufgaben' + (n ? ' (' + n + ' mit Wert)' : '') + '. Zum Bestätigen noch einmal klicken.' });
              this.setState({ cfDel: null }); setDefs(this.cfOf(SK).filter(z => z.id !== f.id), '„' + f.name + '“ gelöscht.'); } }; }),
        typen: CF_TYP.map((c, i) => ({ label: c[2] + ' ' + c[1], pressed: ti === i ? 'true' : 'false', ring: ti === i ? accent : t.border, bg: ti === i ? t.soft : t.surface, go: () => this.setState({ cfTyp: i }) })),
        neu: nm0, ph: 'Name, ' + CF_TYP[ti][3], setNeu: e => this.setState({ cfNeu: e && e.target ? e.target.value : '' }),
        add: () => { const v = (this.state.cfNeu || '').trim().slice(0, 60), cur = this.cfOf(SK);
          if (!kann) return this.setState({ setMsg: 'Eigene Felder legt die Projektleitung an.' });
          if (!v) return this.setState({ setMsg: 'Erst einen Namen eingeben, ' + CF_TYP[ti][3] + '.' });
          if (cur.length >= CF_MAX) return this.setState({ setMsg: 'Höchstens ' + CF_MAX + ' eigene Felder je Projekt.' });
          if (cur.some(f => f.name.toLowerCase() === v.toLowerCase())) return this.setState({ setMsg: 'Ein Feld „' + v + '“ gibt es schon.' });
          const f = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: v, typ: CF_TYP[ti][0] };
          if (f.typ === 'auswahl') f.opts = [];
          this.setState({ cfNeu: '' }); setDefs(cur.concat([f]), 'Feld „' + v + '“ angelegt.' + (f.typ === 'auswahl' ? ' Jetzt die Auswahlwerte eintragen, mit Komma getrennt.' : ' Es erscheint im Überblick jeder Aufgabe dieses Projekts.')); }
      };
    })();
    set.isCf = s.setSub === 'cf';
    const settings = [
      ['Stammdaten', PJS.name + ' · Farbe, Kostenstelle', 'stamm'], ['Stufe und Module', 'Stufe ' + PS.stufe + ' · ' + P_MODS.filter(m => modOn(PS, m[0], /V-Modell/.test(MODEL[SK] || (SKU ? SKU.model : '')))).length + ' von ' + P_MODS.length + ' Modulen an', 'stufe'], ['Vorgehensmodell', (MODEL[SK] || (SKU ? SKU.model : "")), 'modell'],
      ['Etiketten', this.labelsOf(SK).map(l => this.lblName(SK, l[0])).join(', '), 'lbl'],
      ['Eigene Felder', this.cfOf(SK).length ? this.cfOf(SK).map(f => f.name).join(', ') : 'Noch keine · z. B. Schaltplan-Nr., SPS-Baustein, Prüfer', 'cf'],
      ['Buckets', FIXED[SK] ? 'Spalten des ' + (SK === 'rl2' ? 'Sprint-Boards' : 'Kanban-Boards') : bks.map(b => b.name).join(', '), 'buckets'],
      ['Sichtbarkeit der Reiter', 'Wer welche Reiter sieht, z. B. Elektriker nur Übersicht und Aufgaben', 'sicht'],
      ['Mitglieder, Rollen und Rechte', PMEMBERS[SK].length + ' Mitglieder · ' + ROLES_P.length + ' Rollen', 'rollen'],
      ['Automatisierungen', autoRules.filter(r => r.on).length + ' aktive Regeln', 'auto']].concat((typeof ecIsKanban === 'function' && ecIsKanban(this, SK)) ? [['Schichten und Übergabe', (SKU && SKU.schichten && SKU.schichten.length) ? SKU.schichten.map(z => z.n).join(', ') : 'Schichtzeiten optional · Übergabe an die nächste Schicht', 'schicht']] : []).concat((typeof EC_REAL !== 'undefined' && EC_REAL) ? [['Git (GitHub/GitLab)', 'Commits und Pull-Requests an den Aufgaben', 'git'], ['Benachrichtigungen (Teams, Slack …)', 'Meldungen in Chat-Kanäle und eigene Dienste', 'hooks']] : []).concat([['Archivieren oder löschen', PS.archived ? 'archiviert' : 'Papierkorb 30 Tage', 'arch']
    ]).map(([name, sub, k]) => ({ name, sub, go: k ? setGo(k) : () => this.setState({ setMsg: name + ': im Entwurf nur angedeutet.' }) }));
