
    // Teamplanung: KI-Verteilung, Grobplanung 6 Monate, wiederkehrende Aufgaben
    const MONTHS = ['Dez 26', 'Jan 27', 'Feb 27', 'Mär 27', 'Apr 27', 'Mai 27'], MON_H = 28 * 4.3;
    const DEMAND = {
      automatisierung: [{ id: 'bd1', title: 'MES-Anbindung Halle 1: SPS-Schnittstellen', short: 'MES', proj: 'MES-Anbindung Halle 1', need: 'Profinet ≥ 3', pct: 40, from: 1, months: 5 },
        { id: 'bd2', title: 'Teileerkennung Linie 3: Roboterintegration', short: 'TL3', proj: 'Teileerkennung Linie 3', need: 'KUKA ≥ 3', pct: 50, from: 2, months: 4 },
        { id: 'bd3', title: 'Retrofit Linie 2: IBN-Unterstützung', short: 'RL2', proj: 'Retrofit Linie 2', need: 'TIA Portal ≥ 3', pct: 30, from: 0, months: 2 }],
      instandhaltung: [{ id: 'bi1', title: 'Großinspektion Presse 2 (Betriebsruhe)', short: 'Presse 2', proj: 'Instandhaltung Halle 2', need: 'Hydraulik ≥ 3', pct: 60, from: 0, months: 1 },
        { id: 'bi2', title: 'Ersatzteillager digital: Stammdaten und Lagerplätze', short: 'ETL', proj: 'Ersatzteillager digital', need: 'Mechanik ≥ 2', pct: 30, from: 0, months: 5 }],
      konstruktion: [{ id: 'bk1', title: 'Teileerkennung Linie 3: Greiferkonstruktion', short: 'TL3', proj: 'Teileerkennung Linie 3', need: 'SolidWorks ≥ 3', pct: 50, from: 2, months: 3 }],
      software: [{ id: 'bs1', title: 'MES-Anbindung Halle 1: Datenmodell und Schnittstelle', short: 'MES', proj: 'MES-Anbindung Halle 1', need: '', pct: 50, from: 1, months: 4 }] };
    const RECUR = {
      instandhaltung: [['Wochenwartung Lichtvorhänge', 'jeden Montag', 'K. Weber', 0.5, 'wöchentlich'], ['Filter Kompressoren prüfen', 'monatlich, 1. Werktag', 'A. Schulz', 1, 'monatlich'], ['Ölwechsel Pressen 1–3', 'alle 2.000 Betriebsstunden, etwa quartalsweise', 'D. Petrov', 3, 'quartalsweise'], ['UVV-Prüfung Hallenkran', 'jährlich im Januar', 'R. Fischer', 4, 'jährlich']],
      automatisierung: [['Datensicherung SPS-Projekte', 'monatlich', 'J. Novak', 1, 'monatlich'], ['Safety-Validierung Stichprobe', 'quartalsweise', 'S. Keller', 4, 'quartalsweise']],
      konstruktion: [['Normteil-Katalog aktualisieren', 'quartalsweise', 'P. Hoffmann', 2, 'quartalsweise']],
      software: [['Sicherheitsupdates Server', 'monatlich, 2. Dienstag', 'E. Lang', 2, 'monatlich']] };
    const RFREQ = { 'täglich': 21, 'wöchentlich': 4.3, 'monatlich': 1, 'quartalsweise': 1 / 3, 'jährlich': 1 / 12 };
    const recur = (RECUR[s.team] || []).concat((s.recurAdd || {})[s.team] || []);
    const recH = name => recur.filter(r => r[2] === name).reduce((acc, r) => acc + r[3] * (RFREQ[r[4]] || 1), 0);
    const baseM = (loads, m) => Math.max(20, Math.round(loads.reduce((x, y) => x + y, 0) / loads.length - m * 9));
    const demList = DEMAND[s.team] || [], tdP = s.tdPlan || {};
    const demOn = (name, m, extra) => demList.filter(dm => tdP[dm.id] && tdP[dm.id].who === name && m >= tdP[dm.id].from && m < tdP[dm.id].from + dm.months).reduce((acc, dm) => acc + dm.pct, 0) + ((extra || {})[name + '|' + m] || 0);
    const loadM = (name, loads, m, extra) => baseM(loads, m) + Math.round(recH(name) / MON_H * 100) + demOn(name, m, extra);