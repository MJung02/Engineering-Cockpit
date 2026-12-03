
    // Mobile Ansicht Instandhaltung
    const MO_WHO = 'K. Weber';
    const moOrdersK = KB.filter(k => this.ownerOf(TASK['ik' + k.id]) === MO_WHO && s.kb[k.id] !== 'erledigt' && s.kb[k.id] !== 'neu');
    const MO_CHECK = { 'Störung': ['Anlage freigeschaltet und gegen Wiedereinschalten gesichert', 'Ursache gefunden und dokumentiert', 'Instandgesetzt und Funktion geprüft', 'Anlage an die Schichtleitung übergeben'],
      'Wartung': ['Anlage freigeschaltet', 'Wartungspunkte laut Plan erledigt', 'Verbrauchsmaterial dokumentiert', 'Probelauf ohne Befund'], 'Auftrag': ['Material vollständig', 'Arbeit ausgeführt', 'Funktion geprüft', 'Bereich aufgeräumt'] };
    const MO_HINT = { k7: 'Tor 5: Endschalter oben bei Frost schwergängig, mit Silikonspray behandeln.', k3: 'Lichtschranke Typ WL12, Ersatz im Lager Regal C4.', k10: 'Verschmutzte Frontscheibe, mit Antistatik-Tuch reinigen.' };
    const moSel = KB.find(k => k.id === s.moSel) || moOrdersK[0] || KB[0];
    const moC = MO_CHECK[moSel.type] || MO_CHECK['Auftrag'], moChk = s.moChecks[moSel.id] || [];
    const moAll = moC.every((_, i) => moChk[i]);
    const MOT = { list: 'Aufträge', detail: 'Auftrag', scan: 'QR-Code scannen', report: 'Störung melden', sent: 'Gemeldet' };
    const moGo = scr => () => this.setState({ moScreen: scr, moMsg: '' });
    const mo = {
      is: { list: s.moScreen === 'list', detail: s.moScreen === 'detail', scan: s.moScreen === 'scan', report: s.moScreen === 'report', sent: s.moScreen === 'sent' },
      title: MOT[s.moScreen], canBack: s.moScreen !== 'list', back: moGo(s.moScreen === 'report' ? 'scan' : 'list'),
      back2: () => this.openProject('ih'), hasMsg: !!s.moMsg, msg: s.moMsg, msgBg: s.moMsgOk ? '#DFF6DD' : '#FDE7E9', msgFg: s.moMsgOk ? '#0E4F0E' : '#A4262C',
      kpis: [{ label: 'offen', value: moOrdersK.length, color: t.text }, { label: 'Störungen', value: moOrdersK.filter(k => k.type === 'Störung').length, color: RED }, { label: 'heute gebucht', value: (s.moBooked || 0).toLocaleString('de-DE') + ' h', color: GREEN }],
      orders: moOrdersK.map(k => { const col = s.kb[k.id], age = col === k.col ? k.age : 0;
        return { title: k.title, type: k.type, anlage: k.anlage, color: KB_TYPE[k.type], state: (this.kbColsOf().find(c => c[0] === col) || ['', ''])[1], stateColor: col === 'arbeit' ? accentText : t.muted,
          age: age ? age + ' Tage in dieser Spalte' : 'heute übernommen', ageColor: age >= 5 ? '#A33F06' : t.muted, open: () => this.setState({ moSel: k.id, moScreen: 'detail', moMsg: '' }) }; }),
      noOrders: moOrdersK.length === 0,
      o: { title: moSel.title, type: moSel.type, anlage: moSel.anlage, color: KB_TYPE[moSel.type], desc: moSel.type + ' · Serviceklasse ' + moSel.cls + ' · gemeldet von der Schichtleitung', hint: MO_HINT[moSel.id] || 'kein Eintrag zu dieser Anlage' },
      checks: moC.map((text, i) => ({ text, pressed: moChk[i] ? 'true' : 'false', mark: moChk[i] ? '✓' : '', bg: moChk[i] ? GREEN : t.surface, bd: moChk[i] ? GREEN : t.strong,
        toggle: () => { const o = Object.assign({}, s.moChecks), a = (o[moSel.id] || []).slice(); a[i] = !a[i]; o[moSel.id] = a; this.setState({ moChecks: o }); } })),
      timerBtn: s.moTimer ? { label: '■ Stopp (läuft)', bg: RED } : { label: '▶ Zeit starten', bg: GREEN },
      timer: () => (s.moTimer ? this.setState({ moTimer: false, moBooked: (s.moBooked || 0) + 0.75, moMsg: '0,75 h auf „' + moSel.title + '“ gebucht. Erscheint im Wochenzettel.', moMsgOk: true }) : this.setState({ moTimer: true, moMsg: '' })),
      booked: (s.moBooked ? s.moBooked.toLocaleString('de-DE') + ' h heute gebucht' : 'Noch keine Zeit gebucht') + (s.moTimer ? ' · Zeit läuft' : ''),
      photo: () => this.setState({ moPhoto: (s.moPhoto || 0) + 1 }), photoLabel: s.moPhoto ? '📷 ' + s.moPhoto + (s.moPhoto > 1 ? ' Fotos ✓' : ' Foto ✓') : '📷 Foto aufnehmen',
      finishBg: moAll ? GREEN : t.strong,
      finish: () => { if (!moAll) return this.setState({ moMsg: 'Erst alle Punkte der Checkliste abhaken.', moMsgOk: false }); const kb = Object.assign({}, s.kb); kb[moSel.id] = 'erledigt'; this.setState({ kb, moScreen: 'list', moTimer: false, moMsg: '„' + moSel.title + '“ abgeschlossen. R. Fischer sieht es sofort im Kanban.', moMsgOk: true }); },
      goScan: moGo('scan'), scanned: moGo('report'),
      arts: ['Störung', 'Mangel', 'Sicherheit'].map((l, i) => ({ label: l, pressed: s.moArt === i ? 'true' : 'false', ring: s.moArt === i ? accent : t.border, bg: s.moArt === i ? t.soft : t.surface, go: () => this.setState({ moArt: i }) })),
      drings: ['Anlage steht', 'Läuft eingeschränkt', 'Kann bis zur nächsten Wartung warten'].map((l, i) => ({ label: l, pressed: s.moDring === i ? 'true' : 'false', ring: s.moDring === i ? (i === 0 ? RED : accent) : t.border, bg: s.moDring === i ? t.soft : t.surface, go: () => this.setState({ moDring: i }) })),
      send: () => { const kb = Object.assign({}, s.kb); kb.k12 = 'eingang'; this.setState({ kb, moScreen: 'sent', moMsg: '', moPhoto: 0 }); },
      toKanban: () => this.setState({ screen: 'projekt', proj: 'ih', ptab: 'aufgaben', mview: Object.assign({}, s.mview, { ih: 'kanban' }), panel: null }),
      home: moGo('list'),
      tabs: [['☰', 'Aufträge', 'list'], ['⚠', 'Melden', 'scan'], ['◔', 'Auftrag', 'detail']].map(([icon, label, k]) => ({ icon, label, fg: s.moScreen === k ? accentText : t.muted, go: moGo(k) })),
      jumps: [['1', 'Aufträge des Tages', 'list'], ['2', 'Auftrag mit Checkliste und Zeit', 'detail'], ['3', 'Störung per QR-Code melden', 'scan'], ['4', 'Meldung abgeschickt', 'sent']].map(([num, label, k]) => ({ num, label, pressed: s.moScreen === k ? 'true' : 'false', ring: s.moScreen === k ? accent : t.border, bg: s.moScreen === k ? t.soft : t.surface, go: moGo(k) }))
    };
