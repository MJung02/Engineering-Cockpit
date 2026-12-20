
    // Gantt
    let gantt;
    if (mvProj) {
      const gp = d => pct(Math.max(0, Math.min(100, dd(PR0, D(d)) / PRS * 100)));
      const rows = [];
      const pushNode = (n, indent, fw, rowBg) => { const st = this.nodeStatus(n), dnd = { drag: this.ganttStart(n.id, 'move'), over: this.ganttOver(), drop: this.ganttDrop(PRS), draggable: 'true' };
        if (n.type === 'gate') rows.push({ label: (n.msPoint ? '◆ ' : '▣ ') + n.name, rot: n.msPoint ? 'rotate(45deg)' : 'none', rad: n.msPoint ? '2px' : '4px', indent, fw, isBar: false, isMs: true, left: gp(n.end), bg: stBg(st), bd: stc(st) === t.strong ? t.text : stc(st), title: n.name + ' · ' + fmt(D(n.end)), rowBg, open: () => this.openNode(n.id, mvFrom), width: '0', top: '0', h: '0', nid: n.id, ctx: 'n:' + n.id, ...dnd });
        else rows.push({ label: n.name, indent, fw, isBar: true, isMs: false, left: gp(n.start), width: pct(Math.max(0.8, (dd(D(n.start), D(n.end)) + 1) / PRS * 100)), top: n.type === 'phase' ? '13px' : '10px', h: n.type === 'phase' ? '10px' : '16px',
          bg: n.type === 'phase' ? t.strong : (st === 'erledigt' ? GREEN : (st === 'ueberfaellig' ? RED : t.soft)), bd: n.type === 'phase' ? t.strong : (st === 'plan' ? accent : stc(st)), title: n.name + ' · ' + fmt(D(n.start)) + ' – ' + fmt(D(n.end)) + ' · ' + this.chip(st, t, accent).label, rowBg, open: () => this.openNode(n.id, mvFrom), nid: n.id, ctx: 'n:' + n.id, ...dnd, canResize: n.type === 'ms' || (n.type === 'phase' && !(n.children && n.children.length)), dragS: this.ganttStart(n.id, 'start'), dragE: this.ganttStart(n.id, 'end') }); };
      PTREE.forEach(ph => { pushNode(ph, '8px', 700, ph.type === 'phase' ? t.surface2 : 'transparent'); (ph.children || []).forEach(c => pushNode(c, '24px', 500, 'transparent')); });
      const ticks = []; for (let d = new Date(PR0.getFullYear(), PR0.getMonth(), 1); d < PR1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) if (d >= PR0) ticks.push({ label: MON[d.getMonth()] + (d.getMonth() === 0 || ticks.length === 0 ? ' ' + d.getFullYear() : ''), left: gp(isoD(d)) });
      const GH = { pd: 'Ebenen des V-Modells als Zeitplan. Das V zeigt, was zusammengehört, der Gantt zeigt, wann es passiert und wo sich Ebenen überlappen.', rl2: 'Sprints und Release als Zeitplan. Der Sprint-Inhalt wird im Scrum-Zyklus geplant, nicht hier.', ih: 'Wartungsfenster und Prüftermine als Zeitplan. Störungen kommen ungeplant und laufen über das Kanban.' };
      gantt = { rows, ticks, today: gp(TODAY_ISO), todayOn: parseFloat(gp(TODAY_ISO)) >= 0 && parseFloat(gp(TODAY_ISO)) <= 100, hasFull: false, full: () => {}, hint: GH[mvPk] || '' };
    } else {
      // Fenster ab dem Montag der Vorwoche, so lang wie die späteste Fälligkeit (mind. 6, höchstens 26 Wochen)
      const G0 = (() => { const d = new Date(TODAY); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7); return d; })();
      const GW = Math.max(6, Math.min((typeof EC_REAL !== 'undefined' && EC_REAL) ? 52 : 26, Math.ceil((ctxTasks.reduce((m, x) => Math.max(m, x.due ? dd(G0, D(x.due)) : 0), 0) + 7) / 7))), GSPAN = GW * 7;
      const kwN = d => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), w = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - w); return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
      const gq = d => pct(Math.max(0, Math.min(100, dd(G0, d) / GSPAN * 100)));
      const rows = [], projs = uniq(ctxTasks.map(x => x.proj));
      projs.forEach(pn => {
        rows.push({ label: pn, indent: '8px', fw: 700, isBar: false, isMs: false, left: '0', width: '0', top: '0', h: '0', bg: 'transparent', bd: 'transparent', title: pn, rowBg: t.surface2, open: () => {} });
        ctxTasks.filter(x => x.proj === pn).sort(byDue).forEach(x => {
          const days = Math.max(1, Math.ceil(estOf(x) / PLAN_DAY)), due = D(x.due), st0 = new Date(due.getFullYear(), due.getMonth(), due.getDate() - days + 1), ts = this.taskStatus(x);
          rows.push({ label: (this.bucketOf(x) === 'Fokus' ? '★ ' : '') + x.title, indent: '24px', fw: 500, isBar: true, isMs: false, left: gq(st0), width: pct(Math.max(1.4, days / GSPAN * 100)), top: '10px', h: '16px',
            bg: ts === 'erledigt' ? GREEN : (ts === 'ueberfaellig' ? RED : t.soft), bd: ts === 'plan' || ts === 'heute' ? accent : stc(ts), title: x.title + ' · ' + estOf(x) + ' h · fällig ' + fmt(due), rowBg: 'transparent', open: () => this.openTask(x.id, mvFrom), ctx: 't:' + x.id });
        });
        ctxMs.filter(n => ctxTasks.some(x => x.proj === pn && x.ms === n.id)).forEach(n => { const ns = this.nodeStatus(n);
          rows.push({ label: (n.msPoint ? '◆ ' : '▣ ') + n.name, rot: n.msPoint ? 'rotate(45deg)' : 'none', rad: n.msPoint ? '2px' : '4px', indent: '24px', fw: 500, isBar: false, isMs: true, left: gq(D(n.end)), width: '0', top: '0', h: '0', bg: stBg(ns), bd: stc(ns) === t.strong ? t.text : stc(ns), title: n.name + ' · ' + fmt(D(n.end)), rowBg: 'transparent', open: () => this.openNode(n.id, mvFrom), nid: n.id, ctx: 'n:' + n.id }); });
      });
      const ticks = Array.from({ length: GW }, (_, i) => ({ label: 'KW ' + kwN(new Date(G0.getTime() + i * 7 * 864e5)), left: pct(i * 7 / GSPAN * 100) })).filter((k, i) => GW <= 8 || i % Math.ceil(GW / 8) === 0);
      gantt = { rows, ticks, today: gq(TODAY), todayOn: parseFloat(gq(TODAY)) >= 0 && parseFloat(gq(TODAY)) <= 100, hasFull: false, full: () => {}, hint: 'Deine Aufgaben als Balken: Dauer aus dem Aufwand und 5,6 h planbarer Zeit pro Tag, Ende am Fälligkeitstag. ★ = im Fokus.' };
    }

    gantt.rows.forEach(r => { if (r.nid === undefined) r.nid = ''; if (r.ctx === undefined) r.ctx = ''; if (r.canResize === undefined) { r.canResize = false; r.dragS = () => {}; r.dragE = () => {}; } if (!r.drag) { r.drag = () => {}; r.over = () => {}; r.drop = () => {}; r.draggable = 'false'; } });
    if (mvProj) gantt.hint = (gantt.hint ? gantt.hint + ' ' : '') + 'Balken ziehen verschiebt.';
