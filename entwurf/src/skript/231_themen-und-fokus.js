
    // Themen und Fokus
    const fW = k => FOCUS_W[s.focus[k] || 0];
    const thOrd = (s.thOrder || THEMES.map(x => x[0])), THS = THEMES.slice().sort((a, b) => thOrd.indexOf(a[0]) - thOrd.indexOf(b[0]));
    const focusRows = THS.map(([k, name, color], ti) => ({ name, color, aria: 'Fokus ' + name, rank: String(ti + 1), drag: this.dragStart('th:' + k), dragEnd: this.dragEnd(), over: this.dragOver('th|' + k),
      rowBg: s.dragOver === 'th|' + k ? t.soft : 'transparent', rowBd: s.dragOver === 'th|' + k ? accent : 'transparent',
      drop: this.dropOn('th|' + k, id => { if (typeof id !== 'string' || id.indexOf('th:') !== 0) return; const from = id.slice(3); if (from === k) return; const o = thOrd.filter(x => x !== from); o.splice(o.indexOf(k), 0, from); this.setState({ thOrder: o }); }),
      lv: FOCUS_L.map((label, i) => ({ label, pressed: s.focus[k] === i ? 'true' : 'false', bg: s.focus[k] === i ? (i === 3 ? accent : t.surface) : 'transparent', fg: s.focus[k] === i ? (i === 3 ? '#FFFFFF' : t.text) : t.muted,
        go: () => { const f = Object.assign({}, s.focus); f[k] = i; this.setState({ focus: f }); } })) }));
    const thHours = {}; let thTotal = 0;
    ordered.forEach(x => {
      const h = Object.values(x.demand).reduce((a, b) => a + b, 0), th = this.themesOf(x.key) || [];
      th.forEach((k, j) => { const part = th.length === 1 ? h : (j === 0 ? h * 2 / 3 : h / 3 / (th.length - 1)); thHours[k] = (thHours[k] || 0) + part; });
      thTotal += h;
    });
    const wSum = THEMES.reduce((a, [k]) => a + fW(k), 0) || 1;
    const themeBars = THEMES.map(([k, name, color]) => {
      const ist = thTotal ? (thHours[k] || 0) / thTotal * 100 : 0, soll = fW(k) / wSum * 100, diff = ist - soll;
      return { name, color, ist: pct(ist), soll: pct(soll), label: 'ist ' + Math.round(ist) + ' % · soll ' + Math.round(soll) + ' %', textColor: Math.abs(diff) >= 8 ? (diff > 0 ? '#A33F06' : RED) : t.text };
    });
    const scoreOf = key => (this.themesOf(key) || []).reduce((a, k, j) => a + fW(k) * (j === 0 ? 1 : 0.5), 0);
    const sugOrder = s.porder.slice().sort((a, b) => scoreOf(b) - scoreOf(a) || s.porder.indexOf(a) - s.porder.indexOf(b));
    const prioSug = sugOrder.map((k, i) => { const x = PORTK[k], d = s.porder.indexOf(k) - i;
      return { rank: i + 1, code: x.code, name: x.name, color: x.color, score: scoreOf(k).toLocaleString('de-DE') + ' Pkt.',
        themes: (this.themesOf(k) || []).map((tk, j) => ({ label: TH[tk].name, color: TH[tk].color, fw: j === 0 ? 700 : 500 })),
        move: d > 0 ? '↑ ' + d + ' Platz' + (d > 1 ? 'e' : '') : (d < 0 ? '↓ ' + (-d) + ' Platz' + (d < -1 ? 'e' : '') : 'bleibt'), moveColor: d > 0 ? GREEN : (d < 0 ? '#A33F06' : t.muted) }; });
    const applySug = () => this.setState({ porder: sugOrder, rMsg: 'Prioritätsvorschlag übernommen. Betroffene Projektleitungen werden informiert, die Begründung „Fokus Themen“ steht in der Historie.' });
    const aThemes = THEMES.map(([k, name]) => { const idx = s.aThemeSel.indexOf(k), on = idx >= 0;
      return { label: name, mark: on ? (idx === 0 ? '★ ' : '✓ ') : '', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => this.setState({ aThemeSel: on ? s.aThemeSel.filter(x => x !== k) : s.aThemeSel.concat([k]).slice(0, 3) }) }; });
    const aFocusHint = THEMES.filter(([k]) => s.focus[k] === 3).map(c => c[1]).join(', ') || 'keine Schwerpunkte gesetzt';
