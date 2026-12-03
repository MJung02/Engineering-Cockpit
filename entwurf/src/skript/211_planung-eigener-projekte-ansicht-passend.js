
    // Planung eigener Projekte: Ansicht passend zum Vorgehensmodell (V-Modell, Sprints) oder Gantt
    const upv = (() => { const u = (s.uprojs || []).find(x => x.key === s.proj), m = (u && u.model) || '';
      const V = [].concat(/V-Modell/.test(m) ? [['vmodel', '◇ V-Modell']] : [], /Scrum/.test(m) ? [['scrum', '↻ Scrum-Zyklus']] : [], [['gantt', '▬ Gantt']]);
      const cur = V.some(v => v[0] === ((s.upPlanV || {})[s.proj])) ? (s.upPlanV || {})[s.proj] : V[0][0];
      return { show: V.length > 1, isV: cur === 'vmodel', isScrum: cur === 'scrum', isGantt: cur === 'gantt',
        tabs: V.map(([k, l]) => ({ label: l, sel: cur === k ? 'true' : 'false', bg: cur === k ? t.surface : 'transparent', sh: cur === k ? '0 1px 3px rgba(0,0,0,0.12)' : 'none', fg: cur === k ? t.text : t.muted, fw: cur === k ? '700' : '500', go: () => this.setState({ upPlanV: Object.assign({}, this.state.upPlanV, { [s.proj]: k }) }) })),
        desc: cur === 'vmodel' ? 'Spezifikation links, Tests rechts. Termine und Aufgaben stehen im Gantt bzw. unter Aufgaben.' : (cur === 'scrum' ? 'Scrum-Ablauf, Sprints und Sprint-Board aus den Phasen des Projekts.' : 'Phasen, Meilensteine und Quality Gates mit Terminen.'),
        addLevel: () => this.setState({ upPlanV: Object.assign({}, this.state.upPlanV, { [s.proj]: 'gantt' }), upAddK: 'phase' }) }; })();
    const scr = upv.isScrum && typeof ecScrum === 'function' ? ecScrum(this, s.proj, t, accent) : { none: true, sprints: [], cols: [], hasCur: false, curName: '', backlog: '' };
    pt.placeholder = false;
    const pjPlaceholder = { title: tr.tabs[TABK.indexOf(s.ptab)] || '', main: tr.tabs[TABK.indexOf(mainTab)] };
    const red = { bg: RED, fg: '#FFFFFF', bd: RED }, grn = { bg: GREEN, fg: '#FFFFFF', bd: GREEN }, neu = { bg: t.surface, fg: t.text, bd: t.strong }, accC = { bg: accent, fg: '#FFFFFF', bd: accent };
    const PJ = {
      sm42: { code: 'SM', color: '#0F6CBD', name: 'SM42 Schraubstation', meta: 'Wasserfall · Stufe 3 · Projektleitung: du · 01.09.2026 – 26.01.2027', chips: [Object.assign({ label: '! Termin: 2 überfällig' }, red), Object.assign({ label: '✓ Kosten im Budget' }, grn), Object.assign({ label: 'Qualität: Gate G2 offen' }, neu)] },
      rl2: { code: 'RL', color: '#0E7A6E', name: 'Retrofit Linie 2', meta: 'Scrum · Stufe 2 · Product Owner: du · Sprint 4 von 8 · Release 1 nach Sprint 8', chips: [Object.assign({ label: 'Sprint 4 endet heute' }, accC), Object.assign({ label: 'Velocity Ø 18 SP' }, neu)] },
      pd: { code: 'PD', color: '#5B2D90', name: 'Prüfstand Drehmoment', meta: 'V-Modell · Stufe 4 · Projektleitung: N. Becker · 01.06.2026 – 31.03.2027', chips: [Object.assign({ label: '! Modulentwurf überfällig' }, red), Object.assign({ label: 'Testabdeckung 27 %' }, neu), Object.assign({ label: 'Audit-Log aktiv' }, neu)] }
    };
    const kbInArbeit = Object.values(s.kb).filter(c => c === 'arbeit').length;
    PJ.ih = { code: 'IH', color: '#A33F06', name: 'Instandhaltung Halle 2', meta: 'Kanban · Stufe 1 · Team Instandhaltung · Leitung: R. Fischer · laufend',
      chips: [Object.assign({ label: '! 1 Expedite offen' }, red), Object.assign({ label: 'WIP In Arbeit ' + kbInArbeit + '/3' }, kbInArbeit >= 3 ? accC : neu), Object.assign({ label: 'Ø Durchlaufzeit 3,4 Tage' }, neu)] };
    const pj = PJ[s.proj];
