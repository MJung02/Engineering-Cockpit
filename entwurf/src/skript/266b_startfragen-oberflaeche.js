
    // Startfragen („So passt sich das Cockpit an dich an“) und Einstellungen › Meine Oberfläche (REQ-ONB-001 bis 004). Regeln: 04_startfragen.js
    const sfReal = typeof EC_REAL !== 'undefined' && EC_REAL, sfFirma = sfReal ? !!(typeof window !== 'undefined' && window.EC_FIRMA) : true;
    const sfS = s.sf || {}, sfProf = s.ecProfil || null, sfAns = sfProf && sfProf.fertig ? sfProf : null;
    // Neues, leeres Konto, noch nie gefragt: Fragebogen statt aller Funktionen. Bestandsnutzer (haben Projekte oder Aufgaben) bekommen nur eine Karte.
    const sfLeer = (s.uprojs || []).length === 0 && TASKS.length === 0;
    const sfPend = sfReal && !s.erst && !!s.ecLoaded && !sfProf && sfLeer;
    const sfFragen = !s.erst && (sfPend || !!sfS.open) && s.screen === 'start';
    const sfNavLimit = sfPend;
    const sfPick = o => { const r = {}; ['zweck', 'erfahrung', 'arbeitsweise', 'zeit'].forEach(k => { if (o && o[k]) r[k] = o[k]; }); return r; };
    // Optionale Standard-Oberfläche der Firma (Firmen-Admin, nur Startwert): vier Antworten, laden sync.js. Privatkonten und Firmen ohne Vorgabe: null
    const sfFv = sfReal && sfFirma && s.firmaVorgabe && s.firmaVorgabe.daten ? s.firmaVorgabe : null, sfFvA = sfFv ? sfPick(sfFv.daten) : {}, sfFName = (typeof window !== 'undefined' && window.EC_FIRMA) || 'deiner Firma';
    const sfSeen = sfFv ? { ecFirma: { gesehen: true, stand: sfFv.geaendert_am || '' } } : {};  // Hinweis auf die Vorgabe erscheint nie wieder, sobald jemand darauf reagiert hat
    // Ohne eigene Antworten ist der Fragebogen mit der Vorgabe der Firma vorbelegt
    const sfA = Object.assign({}, sfReal && sfFirma && !sfProf ? { zweck: 'team' } : {}, sfAns ? {} : sfFvA, sfPick(sfAns), sfPick(sfS.a));
    const sfSet = patch => this.setState({ sf: Object.assign({}, this.state.sf, patch) });
    const sfClone = o => JSON.parse(JSON.stringify(o));
    const sfFlt = v => { try { localStorage.setItem('ecFltOpen', v ? '1' : '0'); } catch (e) { /* ohne Speicher */ } };
    const sfPill = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
    const sfLayoutPatch = k => Object.assign({ dPortSeen: true }, sfClone(EC_DLAY[k][2]));
    // Alle Vorgaben aus den Antworten setzen (überschreibt Menü, Startseite, Vorgaben für neue Projekte und Profi-Hinweise; bestehende Projekte bleiben unberührt)
    const sfPatch = (abl, ans) => Object.assign({ ecProfil: { zweck: abl.zweck, erfahrung: ans.erfahrung, arbeitsweise: ans.arbeitsweise, zeit: ans.zeit, fertig: true, datum: TODAY_ISO },
      navHide: sfClone(abl.navHide), ecNeu: sfClone(abl.neu), ecUi: { filter: abl.ui.filter, kbd: abl.ui.kbd, layout: abl.layout }, fltOpen: abl.ui.filter, sf: null }, sfSeen, sfLayoutPatch(abl.layout));
    const sfAnswered = () => { const a = sfA; return !!(a.erfahrung && a.arbeitsweise && a.zeit); };
    const sfSkip = () => { const st = this.state; if (!st.ecProfil) this.setState(Object.assign({ ecProfil: { uebersprungen: true, datum: TODAY_ISO }, sf: null }, sfSeen)); else this.setState(Object.assign({ sf: null }, sfSeen)); };
    const sfFromFirm = sfPend && !!sfFv && sfS.step === undefined;  // erster Start mit Vorgabe der Firma: gleich die Zusammenfassung „Deine Firma hat das für dich eingestellt“
    const sfStep = sfFromFirm ? 4 : Math.max(0, Math.min(4, sfS.step || 0)), sfQ = EC_SF_Q[Math.min(sfStep, 3)];
    const sfAbl = sfFragen && sfStep === 4 ? ecSfAbleiten(sfA, sfFirma) : null;
    const sfTitleOf = (l, k) => ((l.find(x => x[0] === k) || [])[2]) || '';
    const sfFvOn = !!sfFv && !!(sfPend || sfS.open), sfSame = sfFvOn && JSON.stringify(sfPick(sfA)) === JSON.stringify(sfFvA) && Object.keys(sfFvA).length === 4;
    const sf = { fragen: sfFragen, isQ: sfStep < 4, isSum: sfStep === 4,
      prog: sfStep < 4 ? (sfStep + 1) + ' von 4' : 'Fertig', pct: (sfStep < 4 ? (sfStep + 1) * 25 : 100) + '%', progA: sfStep < 4 ? 'Frage ' + (sfStep + 1) + ' von 4' : 'Zusammenfassung',
      q: { title: sfQ[1], sub: sfQ[2], opts: sfQ[3].map(([k, ic, ti, su]) => { const on = sfA[sfQ[0]] === k; return { icon: ic, title: ti, sub: su, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
        go: () => sfSet({ step: sfStep + 1, a: Object.assign({}, sfA, { [sfQ[0]]: k }) }) }; }) },
      hasFoot: sfStep > 0 || sfStep === 4 || !!sfA[sfQ[0]], canBack: sfStep > 0, back: () => sfSet({ step: Math.max(0, sfStep - 1), a: sfA }), canNext: sfStep < 4 && !!sfA[sfQ[0]], next: () => sfSet({ step: sfStep + 1, a: sfA }),
      skipLabel: sfAns || sfProf ? 'Abbrechen' : 'Überspringen', skip: sfSkip,
      sumRows: sfAbl ? ecSfListe(sfAbl, sfFirma).map(r => Object.assign({ fg: r.on ? '#107C10' : t.muted, hasNote: !!r.note }, r)) : [],
      sumHead: sfAbl ? 'Passend zu „' + sfAbl.zweckName + '“, ' + ({ neu: 'neu in der Projektplanung', etwas: 'mit etwas Erfahrung', viel: 'mit viel Erfahrung' })[sfA.erfahrung || 'etwas'] + '.' : '',
      rerun: !!sfAns, fresh: !sfAns,
      // Vorschlag der Firma: Überschrift, Hinweiszeile und Beschriftung des Knopfs
      sumTitle: sfSame ? 'Deine Firma hat das für dich eingestellt' : 'Das haben wir für dich eingestellt', okLabel: sfSame ? 'Passt' : 'Passt, los geht\'s',
      firmNote: sfFvOn ? (sfStep === 4 && sfSame ? 'Vorgeschlagen von deiner Firma „' + sfFName + '“. Das ist nur ein Startwert: Du kannst jeden Punkt später unter Einstellungen › Meine Oberfläche ändern.' : (sfStep < 4 && !sfAns ? 'Vorbelegt von deiner Firma „' + sfFName + '“. Ändere, was nicht zu dir passt.' : '')) : '',
      hasFirmNote: sfFvOn && (sfStep === 4 ? sfSame : !sfAns),
      apply: () => { if (sfAbl) this.setState(Object.assign(sfPatch(sfAbl, sfA), { screen: 'start', profMsg: '' })); sfFlt(sfAbl && sfAbl.ui.filter); },
      adjust: () => { if (sfAbl) { this.setState(Object.assign(sfPatch(sfAbl, sfA), { screen: 'profil', prfCat: 'ui', navOpen: false, panel: null, profMsg: 'Das haben wir für dich eingestellt. Hier änderst du jeden Punkt einzeln.' })); sfFlt(sfAbl.ui.filter); } },
      // Karte für Bestandsnutzer; hat die Firma eine Vorgabe, kommt stattdessen die Karte „Deine Firma empfiehlt eine Oberfläche“ (einmalig, schließbar)
      firmKarte: !!sfFv && sfReal && !s.erst && !!s.ecLoaded && s.screen === 'start' && !sfFragen && !sfPend && !(s.ecFirma || {}).gesehen,
      firmKarteText: 'Vorschlag von „' + sfFName + '“. Deine eigenen Einstellungen bleiben unverändert, bis du übernimmst.',
      firmKarteGo: () => this.setState({ sf: { open: true, step: 4, a: Object.assign({}, sfFvA) } }),
      firmKarteLater: () => this.setState(Object.assign({}, sfSeen, this.state.ecProfil ? {} : { ecProfil: { uebersprungen: true, datum: TODAY_ISO } })),
      karte: sfReal && !s.erst && !!s.ecLoaded && !sfProf && !sfLeer && s.screen === 'start' && !sfFragen && !(!!sfFv && !(s.ecFirma || {}).gesehen),
      karteGo: () => this.setState({ sf: { open: true, step: 0, a: {} } }), karteLater: () => this.setState({ ecProfil: { uebersprungen: true, datum: TODAY_ISO } }),
      // Hinweis, wenn ein im Menü ausgeblendeter Bereich über Suche oder Befehlspalette geöffnet wurde
      hint: (() => { const k = s.screen, L = { projekte: 'Projekte', teams: 'Teams', wissen: 'Wissen', berichte: 'Berichte', eingang: 'Posteingang' }[k], hid = !!(L && (s.navHide || {})[k]) && !(k === 'teams' && !sfFirma) && !sfPend;
        return { show: hid, text: hid ? '„' + L + '“ ist im Menü ausgeblendet. Du hast es über die Suche oder die Befehlspalette (' + EC_KK + ') geöffnet.' : '', unhide: () => this.setState({ navHide: Object.assign({}, this.state.navHide, { [k]: false }) }), cfg: () => this.setState({ screen: 'profil', prfCat: 'ui', navOpen: false, panel: null, profMsg: '' }) }; })() };
    // Startseite des Fragebogens statt der Kacheln
    is.sf = sfFragen; if (sfFragen) is.start = false;

    // Einstellungen › Meine Oberfläche: Antworten und jeder Schalter einzeln, Änderungen wirken sofort
    const sfU = s.ecUi || {}, sfN = s.ecNeu || {}, sfHid = s.navHide || {};
    const sfSetUi = patch => this.setState({ ecUi: Object.assign({}, this.state.ecUi, patch) });
    const sfSetNeu = patch => this.setState({ ecNeu: Object.assign({}, this.state.ecNeu, patch) });
    const sfStufeEff = sfN.stufe || 1, sfMods = sfN.mods || {};
    const sfModOn = m => (sfMods[m[0]] !== undefined ? sfMods[m[0]] : m[2] <= sfStufeEff);
    const sfLayouts = ['std', 'ein', 'pl'].concat(sfFirma ? ['bl'] : []);
    const sfQShort = [['zweck', 'Wofür', EC_SF_ZWECK], ['erfahrung', 'Erfahrung', EC_SF_ERF], ['arbeitsweise', 'Arbeitsweise', EC_SF_ARB], ['zeit', 'Zeit pro Woche', EC_SF_ZEIT]];
    const sfu = {
      has: !!sfAns, none: !sfAns, skipped: !!(sfProf && sfProf.uebersprungen),
      answers: sfQShort.map(([k, l, list]) => ({ label: l, value: (sfAns && sfAns[k]) ? sfTitleOf(list, sfAns[k]) : '–' })),
      again: () => this.setState({ screen: 'start', panel: null, navOpen: false, sf: { open: true, step: 0, a: sfPick(sfAns) } }), againLabel: sfAns ? 'Fragen erneut beantworten' : 'Fragen beantworten',
      nav: EC_SF_NAV.filter(([k]) => k !== 'teams' || sfFirma).map(([k, l]) => { const on = !sfHid[k]; return sfPill(on, (on ? '✓ ' : '+ ') + l, () => this.setState({ navHide: Object.assign({}, this.state.navHide, { [k]: on }), profMsg: l + (on ? ' ist im Menü ausgeblendet, über die Suche (' + EC_KK + ') bleibt es erreichbar.' : ' ist wieder im Menü.') })); }),
      layouts: sfLayouts.map(k => sfPill(sfU.layout === k, EC_DLAY[k][0], () => this.setState(Object.assign({ ecUi: Object.assign({}, this.state.ecUi, { layout: k }), profMsg: 'Startseite: ' + EC_DLAY[k][0] + '. ' + EC_DLAY[k][1] + '. Auf dem Start stellst du Kacheln weiter einzeln ein.' }, sfLayoutPatch(k))))),
      layoutNote: sfU.layout ? 'Aktuell gewählt: ' + EC_DLAY[sfU.layout][0] + '.' : 'Noch kein Layout über die Antworten gewählt. Auf dem Start stellst du Kacheln einzeln ein.',
      methods: Object.keys(EC_SF_TPL).map(k => sfPill((sfN.tpl || 'leer') === EC_SF_TPL[k], EC_SF_ARBNAME[k], () => sfSetNeu({ tpl: EC_SF_TPL[k] }))),
      stufen: STUFEN.map(([n, name]) => sfPill(sfStufeEff === n, 'Stufe ' + n + ' · ' + name, () => sfSetNeu({ stufe: n }))),
      tiefen: EC_SF_TIEFE.map(([v, name]) => sfPill((sfN.tiefe || 50) === v, name, () => sfSetNeu({ tiefe: v }))),
      mods: P_MODS.map(m => { const on = sfModOn(m); return sfPill(on, (on ? '✓ ' : '+ ') + m[1], () => { const nm = Object.assign({}, sfMods); if (!on === (m[2] <= sfStufeEff)) delete nm[m[0]]; else nm[m[0]] = !on; sfSetNeu({ mods: nm }); }); }),
      filter: sfPill(!!sfU.filter, sfU.filter ? '✓ Filterleiste standardmäßig offen' : '+ Filterleiste standardmäßig offen', () => { const v = !sfU.filter; sfFlt(v); this.setState({ fltOpen: v, ecUi: Object.assign({}, this.state.ecUi, { filter: v }) }); }),
      kbd: sfPill(sfU.kbd !== false, sfU.kbd !== false ? '✓ Tastenkürzel-Hinweise zeigen' : '+ Tastenkürzel-Hinweise zeigen', () => sfSetUi({ kbd: sfU.kbd === false })),
      showAll: () => { sfFlt(true); this.setState(Object.assign({ navHide: {}, ecUi: { filter: true, kbd: true, layout: 'std' }, ecNeu: Object.assign({}, sfN, { stufe: 3, tiefe: 75, mods: {} }), fltOpen: true, profMsg: 'Profi-Ansicht: alle Bereiche im Menü, alle Kacheln, Filterleiste offen, Tastenkürzel-Hinweise an. Bestehende Projekte blieben unverändert.' }, sfLayoutPatch('std'))); },
      // Vorgabe der Firma (nur wenn es eine gibt): zeigen und auf Knopfdruck wieder übernehmen; nie eine Sperre
      firma: { has: !!sfFv, text: 'Deine Firma „' + sfFName + '“ hat eine Standard-Oberfläche für neue Mitarbeiter festgelegt. Sie ist nur ein Startwert: Du änderst hier weiter alles selbst.',
        answers: sfQShort.map(([k, l, list]) => ({ label: l, value: sfFvA[k] ? sfTitleOf(list, sfFvA[k]) : '–' })),
        reset: () => { if (!sfFv) return; const abl = ecSfAbleiten(sfFvA, sfFirma); this.setState(Object.assign(sfPatch(abl, sfFvA), { sf: s.sf || null, profMsg: 'Auf die Vorgabe deiner Firma zurückgesetzt.' })); sfFlt(abl.ui.filter); } },
      reset: () => { if (!sfAns) return; const abl = ecSfAbleiten(sfAns, sfFirma); this.setState(Object.assign(sfPatch(abl, sfAns), { sf: s.sf || null, profMsg: 'Zurückgesetzt auf deine Antworten.' })); sfFlt(abl.ui.filter); }
    };
    const ecKbd = sfU.kbd !== false;
