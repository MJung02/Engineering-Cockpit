
    // Rechtes Feld: Breite ziehen, groß machen
    const PW = s.panelW || 420;
    const popup = (s.detMode || 'popup') === 'popup';
    const PWM = popup ? { pos: 'fixed', top: '4vh', left: '50%', tf: 'translateX(-50%)', w: 'min(980px, 94vw)', h: 'auto', maxH: '92vh', z: '90', rad: '14px', sh: '0 24px 64px rgba(0,0,0,0.35)', pad: '24px', role: 'dialog', modal: 'true' }
      : { pos: 'relative', top: 'auto', left: 'auto', tf: 'none', w: 'auto', h: '100%', maxH: 'none', z: 'auto', rad: '0', sh: 'none', pad: '20px', role: 'complementary', modal: 'false' };
    const pw = Object.assign({}, PWM, { popup, side: !popup, modeIcon: popup ? '⇥' : '⧉', modeLabel: popup ? 'Als Feld am rechten Rand zeigen' : 'Als Pop-up in der Mitte zeigen',
      modeToggle: () => this.setState({ detMode: popup ? 'seite' : 'popup', panelMax: false }) });
    Object.assign(pw, { flex: popup ? '0 0 auto' : (s.panelMax ? '1 1 100%' : '0 0 ' + PW + 'px'), mainDisp: !popup && s.panelMax && s.panel ? 'none' : 'block', maxLabel: s.panelMax ? '⤡' : '⤢', maxAria: s.panelMax ? 'Wieder als Seitenfeld' : 'Groß machen', gripBg: 'transparent',
      toggleMax: () => this.setState({ panelMax: !s.panelMax }), wider: () => this.setState({ panelW: Math.min(1100, PW + 160), panelMax: false }), narrower: () => this.setState({ panelW: Math.max(320, PW - 160), panelMax: false }),
      grab: e => { this._pw = { x0: e && e.clientX, w: PW }; try { e.dataTransfer.setData('text/plain', 'pw'); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ältere Browser */ } },
      drop: e => { const g = this._pw; this._pw = null; if (!g || !e || !e.clientX || !g.x0) return; this.setState({ panelW: Math.max(320, Math.min(1100, g.w + (g.x0 - e.clientX))), panelMax: false }); } });
