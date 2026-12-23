
    // ── V-Modell ──
    const vOwn = (typeof EC_REAL !== 'undefined' && EC_REAL) && ecIsOwnV(this, s.proj);
    const VNx = vOwn ? ecVNodes(this, s.proj) : VN;
    // Status je Ebene (eigene V-Projekte): nicht begonnen, in Arbeit, Gate offen, Gate nicht bestanden, abgeschlossen, überfällig
    const vGres = Object.assign({}, s.upGate || {}, s.gateRes || {}), vGr = id => { const r = vGres[id]; return r ? (r.r || r) : null; };
    const VST = { offen: ['○ nicht begonnen', t.strong], arbeit: ['▶ in Arbeit', accent], gate: ['◈ Gate offen', '#5B2D90'], nein: ['✗ Gate nicht bestanden', RED], ueber: ['! überfällig', RED], fertig: ['✓ abgeschlossen', GREEN] };
    const lvSt = n => { if (!n) return 'offen'; const kids = n.children || [], gates = kids.filter(k => k.type === 'gate' && !k.msPoint), work = kids.filter(k => !(k.type === 'gate' && !k.msPoint)), tk = (n.tasks || []).map(id => TASK[id]).filter(Boolean);
      if (gates.some(g => ['nicht', 'nein'].includes(vGr(g.id)))) return 'nein';
      const gOpen = gates.filter(g => !vGr(g.id)), workDone = work.every(k => this.nodeStatus(k) === 'erledigt') && tk.every(x => this.isDone(x)) && (work.length + tk.length > 0 || n.done);
      if ((this.nodeStatus(n) === 'erledigt' || workDone) && !gOpen.length) return 'fertig';
      if (gOpen.length && (workDone || gOpen.some(g => g.end <= TODAY_ISO))) return 'gate';
      if (D(n.end) < TODAY) return 'ueber';
      const begun = n.start <= TODAY_ISO || work.some(k => this.nodeStatus(k) === 'erledigt') || tk.some(x => this.isDone(x));
      return begun ? 'arbeit' : 'offen'; };
    const vnodes = VNx.map(v => {
      const stv = this.vStatus(v), ch = this.chip(stv, t, accent), done = v.kids.filter(k => k[2]).length;
      const sub = v.side === 'R' ? 'Abdeckung ' + v.cov + ' % · ' + done + '/' + v.kids.length + ' Tests' : done + '/' + v.kids.length + ' erledigt · bis ' + fmt(D(v.end));
      const selV = s.panel && s.panel.id === v.id;
      const lk = vOwn ? lvSt(NODE[v.id]) : null, L0 = lk ? VST[lk] : null, vA = vOwn && NODE[v.id] && NODE[v.id].arbeit && typeof EC_ARB !== 'undefined' ? EC_ARB[NODE[v.id].arbeit] : null;
      return { nid: NODE[v.nodeId || v.id] ? (v.nodeId || v.id) : '', ctx: NODE[v.nodeId || v.id] ? 'n:' + (v.nodeId || v.id) : '', name: v.name, sub, left: v.x + '%', top: v.y + '%', bg: L0 ? t.surface : ch.bg, fg: L0 ? t.text : ch.fg, bd: selV ? accent : (L0 ? L0[1] : ch.bd), shadow: selV ? '0 0 0 3px ' + accent : '0 1px 3px rgba(0,0,0,0.12)',
        hasSt: !!L0, stLabel: L0 ? L0[0] + (vA ? ' · ' + vA[0] + ' ' + vA[1] + ' ' + ecArbProg(this, v.id).pct + ' %' : '') : '', stColor: L0 ? L0[1] : t.text, edge: L0 ? L0[1] : 'transparent',
        aria: v.name + ', ' + (L0 ? L0[0] : ch.label) + ', ' + sub, open: () => (v.nodeId ? this.openNode(v.nodeId, 'planung') : this.setState({ panel: { kind: 'vnode', id: v.id, from: 'vmodel' } })) };
    });
    const vmx = (() => { if (!vOwn || !VNx.length) return { has: false, rows: [], legend: [] };
      const open = s.vmxOpen || {}, kidRows = n => (n.children || []).map(k => { const isG = k.type === 'gate' && !k.msPoint, r = isG ? vGr(k.id) : null, st = this.nodeStatus(k);
          const lab = isG ? (r ? ({ bestanden: '✓ bestanden', ok: '✓ bestanden', auflage: '✓ mit Auflage', nicht: '✗ nicht bestanden', nein: '✗ nicht bestanden' })[r] || r : '◈ offen') : (st === 'erledigt' ? '✓ erledigt' : (st === 'ueberfaellig' ? '! überfällig' : 'bis ' + fmt(D(k.end))));
          return { name: (isG ? '◈ ' : (k.type === 'gate' ? '◆ ' : '▬ ')) + k.name, st: lab, col: isG && r && /nicht|nein/.test(r) ? RED : (st === 'erledigt' || (r && !/nicht|nein/.test(r)) ? GREEN : (st === 'ueberfaellig' ? RED : t.muted)), go: () => this.openNode(k.id, 'planung') }; });
      const side = n => { if (!n) return null; const k = lvSt(n), L0 = VST[k], tk = (n.tasks || []).map(id => TASK[id]).filter(Boolean), dn = tk.filter(x => this.isDone(x)).length, hasGate = (n.children || []).some(c => c.type === 'gate' && !c.msPoint);
        return { nid: n.id, ctx: 'n:' + n.id, name: n.name, st: L0[0], col: L0[1], when: fmt(D(n.start)) + ' – ' + fmt(D(n.end)), tasks: tk.length ? dn + ' von ' + tk.length + ' Aufgaben erledigt' : 'keine Aufgaben', kids: kidRows(n), noKids: !(n.children || []).length,
          go: () => this.openNode(n.id, 'planung'), canGate: !hasGate && this.canPlan(s.proj), addGate: () => { const id = s.proj + 'g' + Date.now().toString(36), g = { id, name: 'Gate ' + n.name, type: 'gate', start: n.end, end: n.end, owner: 'Du', tasks: [], msPoint: false, kindLabel: 'Quality Gate', checks: ['Ergebnisse der Ebene vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet'] };
            n.children = (n.children || []).concat([g]); NODE[id] = g; PARENT[id] = n.id; this.setState({ rev: (this.state.rev || 0) + 1, pnMsg: 'Quality Gate „' + g.name + '“ am ' + fmt(D(g.end)) + ' angelegt. Die Ebene ist erst abgeschlossen, wenn das Gate bestanden ist; entscheiden im Detail des Gates.' }); } }; };
      const rows = VNx.filter(v => v.side === 'L' || v.side === 'B' || (v.side === 'R' && !v.pair)).map(v => { const l = v.side === 'R' ? null : NODE[v.id], r = v.side === 'L' && v.pair ? NODE[v.pair] : (v.side === 'R' ? NODE[v.id] : null), key = v.id, op = !!open[key];
        const rv = VNx.find(z => z.id === (r && r.id)), cov = rv ? rv.cov : 0;
        return { bottom: v.side === 'B', pair: v.side === 'L', L: side(l), R: side(r), hasL: !!l, hasR: !!r, cov: v.side === 'L' && r ? 'Abdeckung ' + cov + ' %' : (v.side === 'B' ? 'Umsetzung' : ''), covCol: cov >= 100 ? GREEN : (cov > 0 ? accentText : t.muted),
          open: op, openA: op ? 'true' : 'false', toggle: () => this.setState({ vmxOpen: Object.assign({}, this.state.vmxOpen, { [key]: !op }) }), tLabel: op ? '▾ Einzelheiten' : '▸ Einzelheiten' }; });
      // Nachweise: einzelne Spezifikationselemente (linker Ast) → Testelemente (rechter Ast), state.vTrace[specId] = [testIds]
      const tr = (() => { const isQG = k => k.type === 'gate' && !k.msPoint, ofSide = sd => { const out = []; VNx.filter(v => v.side === sd).forEach(v => { const n = NODE[v.id]; if (!n) return; out.push([n, 0, n.name]); (n.children || []).filter(k => !isQG(k)).forEach(k => out.push([k, 1, n.name])); }); return out; };
        const SP = ofSide('L'), TS = ofSide('R'), TR = s.vTrace || {}, tIds = new Set(TS.map(x => x[0].id)), linksOf = id => (TR[id] || []).filter(x => tIds.has(x) && NODE[x]);
        const testOk = n => { if (this.nodeStatus(n) === 'erledigt') return true; const gs = (n.children || []).filter(isQG); return gs.length > 0 && gs.every(g => { const r = vGr(g.id); return r && !/nicht|nein/.test(r); }); };
        const sel = s.vtSel && SP.some(x => x[0].id === s.vtSel) ? s.vtSel : null, can = this.canPlan(s.proj);
        const link = (sid, tid) => { if (!can) return this.setState({ pnMsg: 'Nachweise verknüpfen dürfen Projektleitung und Bearbeiter.' }); const cur = linksOf(sid);
          if (cur.includes(tid)) return this.setState({ vtSel: null, pnMsg: '„' + NODE[sid].name + '“ ist schon mit „' + NODE[tid].name + '“ verknüpft.' });
          this.setState({ vTrace: Object.assign({}, this.state.vTrace, { [sid]: cur.concat([tid]) }), vtSel: null, pnMsg: '🔗 „' + NODE[tid].name + '“ prüft jetzt „' + NODE[sid].name + '“.' }); };
        const unlink = (sid, tid) => () => { if (!can) return; this.setState({ vTrace: Object.assign({}, this.state.vTrace, { [sid]: linksOf(sid).filter(x => x !== tid) }), pnMsg: 'Verknüpfung „' + NODE[sid].name + '“ → „' + NODE[tid].name + '“ gelöst.' }); };
        const fromDrag = id => (typeof id === 'string' && id.indexOf('vt:') === 0 ? id.slice(3) : null);
        let belegt = 0;
        const specs = SP.map(([n, lv, lvl]) => { const L = linksOf(n.id), ok = L.some(x => testOk(NODE[x])); if (ok) belegt++; const on = sel === n.id;
          return { name: n.name, sub: lv ? lvl : 'Ebene', pad: lv ? '18px' : '0', fw: lv ? '500' : '700', drag: can ? this.dragStart('vt:' + n.id) : null, draggable: can ? 'true' : 'false',
            st: ok ? '✓ nachgewiesen' : (L.length ? '◷ Test offen' : '○ ohne Test'), col: ok ? GREEN : (L.length ? accentText : t.muted), ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
            pick: () => this.setState({ vtSel: on ? null : n.id, pnMsg: on ? '' : '„' + n.name + '“ gewählt – jetzt rechts den Test antippen, der sie prüft.' }), pickLabel: on ? '✕' : '🔗', pickAria: on ? 'Auswahl aufheben' : '„' + n.name + '“ mit einem Test verknüpfen', canPick: can,
            links: L.map(x => ({ label: NODE[x].name, ok: testOk(NODE[x]) ? '✓ ' : '', rm: unlink(n.id, x), rmAria: 'Verknüpfung mit ' + NODE[x].name + ' lösen', canRm: can })), noLinks: !L.length, open: () => this.openNode(n.id, 'planung') }; });
        const tests = TS.map(([n, lv, lvl]) => { const by = SP.filter(([sp]) => linksOf(sp.id).includes(n.id)).map(([sp]) => sp.name), ok = testOk(n), hot = s.dragOver === 'vt|' + n.id;
          return { name: n.name, sub: lv ? lvl : 'Ebene', pad: lv ? '18px' : '0', fw: lv ? '500' : '700', st: ok ? '✓ bestanden/erledigt' : 'offen', col: ok ? GREEN : t.muted,
            prueft: by.length ? 'prüft: ' + by.join(', ') : 'prüft noch nichts', ring: hot || sel ? accent : t.border, bg: hot ? t.soft : t.surface, bdS: sel ? 'dashed' : 'solid',
            over: this.dragOver('vt|' + n.id), drop: this.dropOn('vt|' + n.id, id => { const sid = fromDrag(id); if (sid && NODE[sid]) link(sid, n.id); }),
            tap: () => (sel ? link(sel, n.id) : this.openNode(n.id, 'planung')), aria: sel ? '„' + n.name + '“ als Test für „' + NODE[sel].name + '“ wählen' : n.name + ' öffnen' }; });
        const pct = SP.length ? Math.round(belegt / SP.length * 100) : 0;
        return { has: SP.length > 0 && TS.length > 0, specs, tests, sum: belegt + ' von ' + SP.length + ' Spezifikationselementen durch erledigte Tests belegt (' + pct + ' %)', sumCol: pct >= 100 ? GREEN : (pct > 0 ? accentText : t.muted),
          hint: sel ? 'Gewählt: „' + NODE[sel].name + '“. Jetzt rechts den prüfenden Test antippen (oder links ✕).' : (can ? 'Spezifikation links auf den prüfenden Test rechts ziehen – oder 🔗 antippen und dann den Test.' : 'Nur ansehen: Verknüpfen dürfen Projektleitung und Bearbeiter.') }; })();
      return { has: true, tr, hasMsg: !!s.pnMsg, msg: s.pnMsg || '', clearMsg: () => this.setState({ pnMsg: '' }), rows, legend: Object.keys(VST).map(k => ({ label: VST[k][0], col: VST[k][1] })) }; })();
    // ── Untermeilensteine, Aufgaben und Checklisten je Ebene (kompakt, auf- und zuklappbar) ──
    const vVio = t.bg === '#1B1B1B' ? '#B794F4' : '#7B3FC1', vbOpen = s.vbOpen || {}, vCan = this.verCan(s.proj), vScr = s.screen === 'pn' ? 'pn' : 'projekt';
    const ckOf = x => { const c = (s.chk || {})[x.id]; return c ? c.map(z => !!z.d) : ((typeof CHK_SEED !== 'undefined' && CHK_SEED[x.id]) || []).map(z => !!z[1]); };
    const vSumOf = nd => { const kids = (nd.children || []).filter(k => !(k.type === 'gate' && !k.msPoint)), tk = this.verTasks(nd.id), dn = tk.filter(x => this.isDone(x)).length;
      return { kids, tk, text: (kids.length ? kids.length + (kids.length === 1 ? ' Untermeilenstein' : ' Untermeilensteine') : 'Keine Untermeilensteine') + ' · ' + (tk.length ? tk.length + (tk.length === 1 ? ' Aufgabe' : ' Aufgaben') + ' (' + dn + ' erledigt)' : 'keine Aufgaben') }; };
    const vExtra = (v, idx) => { const nid = v.nodeId || v.id, nd = NODE[nid]; if (!nd) return { side: v.side, hasSum: false, sum: '', isOpen: false, openA: 'false', chev: '▸', toggle: () => {}, subs: [], tasks: [], hasMore: false, more: '', canAdd: false, addSub: () => {}, addTask: () => {}, hasRows: false, nRows: 0 };
      const sm = vSumOf(nd), op = !!vbOpen[v.id], direct = sm.tk.filter(x => (nd.tasks || []).includes(x.id) || x.ms === nd.id), SH = 5;
      const subs = (nd.children || []).slice(0, SH).map(k => { const isG = k.type === 'gate' && !k.msPoint, st = this.nodeStatus(k), kt = this.verTasks(k.id), kd = kt.filter(x => this.isDone(x)).length, nv = this.verOf(k.id).length;
        return { nid: k.id, ctx: 'n:' + k.id, side: v.side, name: (isG ? '◈ ' : '◆ ') + k.name, st: st === 'erledigt' ? '✓ erledigt' : (st === 'ueberfaellig' ? '! überfällig' : 'bis ' + fmt(D(k.end))), col: st === 'erledigt' ? GREEN : (st === 'ueberfaellig' ? RED : t.muted),
          tk: kt.length ? kd + ' von ' + kt.length + ' Aufgaben' : 'keine Aufgaben', vt: nv ? '✓ ' + nv + ' Verifikation' : '', hasVt: nv > 0, rq: vOwn ? ecAnfAmText(ecAnfAmElement(this, s.proj, k.id)) : '', hasRq: vOwn && !!ecAnfAmText(ecAnfAmElement(this, s.proj, k.id)), vio: vVio, open: () => this.openNode(k.id, vScr === 'pn' ? 'pn' : 'planung') }; });
      const tasks = direct.slice(0, SH).map(x => { const ck = ckOf(x), dn = this.isDone(x); return { ctx: 't:' + x.id, name: x.title, mark: dn ? '✓' : '○', col: dn ? GREEN : t.muted, strike: dn ? 'line-through' : 'none', ck: ck.length ? 'Checkliste ' + ck.filter(Boolean).length + '/' + ck.length : 'ohne Checkliste', due: fmt(D(x.due)), open: () => this.openTask(x.id, vScr) }; });
      const nMore = Math.max(0, (nd.children || []).length - SH) + Math.max(0, direct.length - SH);
      return { side: v.side, hasSum: true, sum: sm.text, isOpen: op, openA: op ? 'true' : 'false', chev: op ? '▾' : '▸', toggle: () => this.setState({ vbOpen: Object.assign({}, this.state.vbOpen, { [v.id]: !op }) }), subs, tasks, hasSubs: subs.length > 0, hasTasks: tasks.length > 0, hasMore: nMore > 0, more: '… und ' + nMore + ' weitere, im Detail', moreGo: () => this.openNode(nid, vScr === 'pn' ? 'pn' : 'planung'),
        canAdd: vCan, addSub: () => window.ecNodeAdd && window.ecNodeAdd.sub(nid), addTask: () => window.ecNodeAdd && window.ecNodeAdd.task(nid), hasRows: subs.length + tasks.length > 0, nRows: subs.length + tasks.length + (nMore ? 1 : 0), vio: vVio }; };
    vnodes.forEach((vn, i) => Object.assign(vn, vExtra(VNx[i], i)));
    // Anforderungen und Testfälle je Ebene (nur eigene V-Projekte; zählt auch alles darunter)
    vnodes.forEach((vn, i) => { const tx = vOwn ? ecAnfAmText(ecAnfAmElement(this, s.proj, VNx[i].nodeId || VNx[i].id)) : ''; vn.rq = tx; vn.hasRq = !!tx; });
    // Höhe der V-Fläche: wächst, wenn Ebenen aufgeklappt sind, damit nichts überlappt (Abstand zweier Ebenen im Ast = kleinster y-Abstand)
    const vBase = vOwn ? 660 : 620, ys = ['L', 'R'].map(sd => VNx.filter(z => z.side === sd).map(z => z.y).sort((a, b) => a - b)), vGap = Math.min(...ys.map(a => a.length > 1 ? Math.min(...a.slice(1).map((y, i) => y - a[i])) : 100).concat([60]));
    const vBoxMax = Math.max(0, ...vnodes.filter(z => z.isOpen).map(z => 130 + 56 * z.nRows + (z.canAdd ? 56 : 0))), vH = Math.min(1700, Math.max(vBase, Math.ceil((vBoxMax / 2 + 78) / (vGap / 100))));
    // ── Verifikationslinien: Prüfung (rechts) prüft Spezifikation (links); gestrichelt violett, Status am Symbol ──
    const verPk = s.proj, vDk = t.bg === '#1B1B1B', vVioX = vDk ? '#B794F4' : '#7B3FC1', verList = this.verList(verPk), verSum = this.verSummary(verPk), posV = {}; VNx.forEach(z => { posV[z.id] = z; });
    const VSTX = { offen: ['○', 'offen', t.muted], bestanden: ['✓', 'bestanden', vDk ? '#6CCB6C' : GREEN], nicht_bestanden: ['✕', 'nicht bestanden', vDk ? '#FF8A8A' : RED] }, dupC = {};
    // Liegt das Ziel in einem Untermeilenstein, endet die Linie dort, wenn der Ebenen-Kasten offen und der Untermeilenstein sichtbar ist (Feinschliff nach dem Zeichnen: ecVerSnap in 02_kontextmenue.js misst die Zeile).
    // Sonst bleibt sie am Kasten, und die Marke nennt den Untermeilenstein.
    const vnBy = {}; VNx.forEach((z, i) => { vnBy[z.id] = vnodes[i]; });
    const subVis = (lv, id) => { const A0 = posV[lv.id], vn = vnBy[lv.id]; if (!A0 || id === (A0.nodeId || A0.id)) return { sub: false, vis: false }; return { sub: true, vis: !!(vn && vn.isOpen && (vn.subs || []).some(z => z.nid === id)) }; };
    const kurz = x => (x.length > 26 ? x.slice(0, 25) + '…' : x);
    const vlinks = verList.map(e => { const lg = this.verLevelOf(verPk, e.gegen), lp = this.verLevelOf(verPk, e.pruefung), A = lg && posV[lg.id], B = lp && posV[lp.id]; if (!A || !B || A.side !== 'L' || B.side !== 'R') return null;
      const x1 = A.x + 10, y1 = A.y, x2 = B.x - 10, y2 = B.y, k = lg.id + '>' + lp.id, idx = dupC[k] === undefined ? (dupC[k] = 0) : ++dupC[k], X = VSTX[e.status] || VSTX.offen, cov = lp.id === e.pruefung && B.cov !== undefined ? 'Abdeckung ' + B.cov + ' %' : '', wide = (x2 - x1) * 9.4 >= 190;
      const sg = subVis(lg, e.gegen), sp = subVis(lp, e.pruefung), arrow = (sp.sub && !sp.vis ? ' ' + kurz(NODE[e.pruefung].name) : '') + (sg.sub && !sg.vis || sp.sub && !sp.vis ? ' →' : '') + (sg.sub && !sg.vis ? ' ' + kurz(NODE[e.gegen].name) : '');
      const txt = X[0] + ' ' + X[1] + (cov && wide ? ' · ' + cov : '') + arrow, nm = NODE[e.pruefung].name + ' prüft ' + NODE[e.gegen].name;
      return { x1: String(x1), y1: String(y1), x2: String(x2), y2: String(y2), vio: vVioX, left: (x1 + x2) / 2 + '%', top: (y1 + y2) / 2 + '%', shift: idx * 32 + 'px', sym: X[0], txt: wide || arrow ? txt : X[0], col: X[2], pad: wide || arrow ? '3px 10px' : '3px 8px', key: k + '#' + idx, ga: sg.vis ? e.gegen : '', pb: sp.vis ? e.pruefung : '',
        aria: 'Verifikation: ' + nm + ', ' + X[1] + (e.datum ? ' seit ' + fmt(D(e.datum)).replace(/\.$/, '') : '') + (e.notiz ? '. Notiz: ' + e.notiz : '') + '. Öffnet das Menü.', title: nm + ' · ' + X[1] + (e.notiz ? ' · ' + e.notiz : '') + ' · anklicken für Status, Notiz, Entfernen',
        click: ev => window.ecVer && window.ecVer.menuAt(verPk, e.pruefung, e.gegen, ev) }; }).filter(Boolean);
    const vOn = !!s.verMode && vCan;
    vmx.ver = { has: VNx.length > 0 && vCan, hasAny: VNx.length > 0, canEdit: vCan, on: vOn, onA: vOn ? 'true' : 'false', ring: vOn ? vVioX : t.border, bg: vOn ? t.soft : t.surface, label: vOn ? '✓ Fertig verbinden' : '✓ Verifikation verbinden', vio: vVioX, h: vH + 'px', bm: Math.round(vBase * 0.13) + 'px', toggle: () => window.ecVer && window.ecVer.toggle(),
      hasSum: !!verSum, sum: verSum ? verSum.text : '', sumCol: verSum && verSum.ok === verSum.total ? (vDk ? '#6CCB6C' : GREEN) : (verSum && verSum.failed ? (vDk ? '#FF8A8A' : RED) : t.muted),
      hint: vOn ? 'Zieh vom Punkt an einem Meilenstein auf einen Meilenstein der anderen Seite des V. Rechts steht die Prüfung, links die Spezifikation.' : '', legend: Object.keys(VSTX).map(k => ({ sym: VSTX[k][0], label: VSTX[k][1], col: VSTX[k][2] })) };
