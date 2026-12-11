
    // Projekte
    const msAll = Object.values(NODE).filter(n => n.type !== 'phase' && !n.pd);
    const msDone = msAll.filter(n => this.nodeStatus(n) === 'erledigt').length;
    const projects = [
      { code: 'SM', name: 'SM42 Schraubstation', color: '#0F6CBD', model: 'Gantt (Wasserfall)', stufe: 'Stufe 3', chip: this.chip('ueberfaellig', t, accent), progress: Math.round(msDone / msAll.length * 100) + '%', next: 'Servoantriebe 20.11.', clickable: true, static: false, open: () => this.openProject('sm42') },
      { code: 'RL', name: 'Retrofit Linie 2', color: '#0E7A6E', model: 'Scrum', stufe: 'Stufe 2', chip: this.chip('plan', t, accent), progress: '50%', next: 'Sprint-4-Review heute', clickable: true, static: false, open: () => this.openProject('rl2') },
      { code: 'PD', name: 'Prüfstand Drehmoment', color: '#5B2D90', model: 'V-Modell', stufe: 'Stufe 4', chip: this.chip(VN.some(v => this.vStatus(v) === 'ueberfaellig') ? 'ueberfaellig' : 'plan', t, accent), progress: '45%', next: 'Messverstärker-Modul', clickable: true, static: false, open: () => this.openProject('pd') },
      { code: 'IH', name: 'Instandhaltung Halle 2', color: '#A33F06', model: 'Kanban', stufe: 'Stufe 1', chip: this.chip('plan', t, accent), progress: '60%', next: 'Wartung Presse 3 ' + TODAY_DM + '', clickable: true, static: false, open: () => this.openProject('ih') }
    ];
