
    // Projekt-Tabs
    const TABK0 = ['uebersicht', 'aufgaben', 'planung', 'team', 'analyse', 'dokumente', 'finanzen'], TABK = ['uebersicht', 'aufgaben', 'planung', 'team', 'analyse', 'zeiten', 'kapazitaet', 'status', 'opl', 'dokumente', 'finanzen', 'aenderungen', 'abschluss', 'verlauf'];
    const TLBL = { analyse: 'Risiken', zeiten: 'Zeiten', kapazitaet: 'Kapazität', status: 'Statusbericht', opl: 'Offene Punkte', abschluss: 'Abschluss', aenderungen: 'Change Requests', verlauf: 'Verlauf' }, TLBL_X = { en: { analyse: 'Risks', zeiten: 'Time', kapazitaet: 'Capacity', status: 'Status report', opl: 'Open items', abschluss: 'Closure', aenderungen: 'Change requests', verlauf: 'History' }, es: { analyse: 'Riesgos', zeiten: 'Tiempos', kapazitaet: 'Capacidad', status: 'Informe de estado', opl: 'Puntos abiertos', abschluss: 'Cierre', aenderungen: 'Solicitudes de cambio', verlauf: 'Historial' }, pl: { analyse: 'Ryzyka', zeiten: 'Czas pracy', kapazitaet: 'Obciążenie', status: 'Raport statusu', opl: 'Otwarte punkty', abschluss: 'Zamknięcie', aenderungen: 'Wnioski o zmianę', verlauf: 'Historia' }, tr: { analyse: 'Riskler', zeiten: 'Süreler', kapazitaet: 'Kapasite', status: 'Durum raporu', opl: 'Açık maddeler', abschluss: 'Kapanış', aenderungen: 'Değişiklik talepleri', verlauf: 'Geçmiş' } }, tlbl = k => ((TLBL_X[s.lang] || {})[k]) || (s.lang === 'de' || !TLBL_X[s.lang] ? TLBL[k] : null) || tr.tabs[TABK0.indexOf(k)];
    const PSc = Object.assign({}, PSET0[s.proj] || { stufe: 2, mods: {} }, (s.psetBy || {})[s.proj] || {});
    const modC = k => { const m = P_MODS.find(x => x[0] === k); return PSc.mods && PSc.mods[k] !== undefined ? PSc.mods[k] : (m ? m[2] <= PSc.stufe : true); };
    const TABMOD = { planung: ['plan'], analyse: ['risk'], zeiten: ['zeit'], kapazitaet: ['res'], status: ['status'], opl: ['opl'], abschluss: ['close'], aenderungen: ['cr'], verlauf: ['audit'], dokumente: ['docs'], finanzen: ['budget'] };
    const ptabs = TABK.map((k, i) => ({ k, label: tlbl(k), sel: s.ptab === k ? 'true' : 'false', line: s.ptab === k ? accent : 'transparent', fg: s.ptab === k ? t.text : t.muted, fw: s.ptab === k ? 700 : 500, go: () => this.setState(this.clearMsgs({ ptab: k, mxMsg: '' })), show: (!TABMOD[k] || TABMOD[k].some(modC)) && !((s.pTabMe || {})[s.proj] || {})[k] }));
    const pTabMeOpts = TABK.map(k => [k, tlbl(k)]).filter(([k]) => !['uebersicht', 'aufgaben', 'team'].includes(k)).map(([k, l]) => { const h = (s.pTabMe || {})[s.proj] || {}, mOn = !TABMOD[k] || TABMOD[k].some(modC), on = mOn && !h[k];
      return { label: (on ? '✓ ' : '+ ') + l + (mOn ? '' : ' (Modul aus)'), pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => { if (mOn) return this.setState(Object.assign({ pTabMe: Object.assign({}, s.pTabMe, { [s.proj]: Object.assign({}, h, { [k]: on }) }) }, on ? { pTabPin: Object.assign({}, s.pTabPin, { [s.proj]: Object.assign({}, (s.pTabPin || {})[s.proj], { [k]: false }) }) } : {}));
          if ((PL_OF[s.proj] || 'Du') !== 'Du') return this.setState({ mxMsg: 'Den Reiter „' + l + '“ schaltet die Projektleitung (' + PL_OF[s.proj] + ') über ⚙ › Stufe und Module ein.' });
          const mk = TABMOD[k][0], cur = Object.assign({ stufe: PSc.stufe, mods: {} }, (s.psetBy || {})[s.proj] || {});
          this.setState({ psetBy: Object.assign({}, s.psetBy, { [s.proj]: Object.assign({}, cur, { mods: Object.assign({}, cur.mods || {}, { [mk]: true }) }) }), pTabMe: Object.assign({}, s.pTabMe, { [s.proj]: Object.assign({}, h, { [k]: false }) }), ptab: k, mxMsg: '„' + l + '“ ist eingeschaltet – für alle im Projekt. Ausschalten: ⚙ › Stufe und Module.' }); } }; });
    const isSm = s.proj === 'sm42';
    const ptl = this.layUI('team:' + s.proj, ['mitglieder', 'auslastung', 'raci', 'akv', 'abwesend', 'kontakte'], { mitglieder: 'Mitglieder', auslastung: 'Auslastung', raci: 'RACI-Matrix', akv: 'AKV', abwesend: 'Abwesenheiten', kontakte: 'Kontakte' }, ['mitglieder'], t, accent);
    const pTabMeOpen = !!s.pTabMeOpen, pTabMeToggle = () => this.setState({ pTabMeOpen: !s.pTabMeOpen });
    const pt = {}; TABK.forEach(k => { pt[k] = s.ptab === k; });
    pt.gantt = isSm && s.ptab === 'planung';
    pt.scrum = s.proj === 'rl2' && s.ptab === 'planung';
    pt.vmodel = s.proj === 'pd' && s.ptab === 'planung';
    pt.kanban = s.proj === 'ih' && s.ptab === 'aufgaben';
    const mainTab = s.proj === 'ih' ? 'aufgaben' : 'planung';
    pt.ihPlan = s.proj === 'ih' && s.ptab === 'planung';
    pt.uPlan = s.ptab === 'planung' && (s.uprojs || []).some(u => u.key === s.proj);
    { const own = (s.uprojs || []).some(u => u.key === s.proj); pt.uDocs = own && pt.dokumente; pt.uFin = own && pt.finanzen; pt.uAkv = own && pt.team; pt.stdAkv = !own; if (own) { pt.dokumente = false; pt.finanzen = false; } }