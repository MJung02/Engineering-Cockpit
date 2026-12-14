
    // Benachrichtigungen
    const ntRead = s.ntfRead || {};
    const NTF0 = (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecNtf(this) : [
      ['n1', 'mention', '@', 'T. Brandt hat dich erwähnt: „Bitte bis Montag freigeben.“', 'Review Stromlaufplan =S1', 'vor 20 Min.', () => this.openTask('t1', 'start')],
      ['n2', 'freigabe', '✔', 'Freigabe nötig: Rechnung Bosch Rexroth 18.400 €', 'SM42 · wartet seit 2 Tagen', 'vor 1 Std.', () => this.setState({ screen: 'eingang', panel: null })],
      ['n3', 'frist', '⏰', 'Morgen fällig: SPS-Update Presse 3 einspielen', 'Team Automatisierung', 'vor 2 Std.', () => this.setState({ screen: 'teams', team: 'automatisierung', panel: null })],
      ['n4', 'frist', '◈', 'Gate G3 in 14 Tagen: Checkliste 2 von 5 erfüllt', 'SM42 Schraubstation', 'heute 07:00', () => this.setState({ screen: 'projekt', proj: 'sm42', ptab: 'planung', panel: null })],
      ['n5', 'info', '🎓', 'K. Weber: Schaltberechtigung läuft in 15 Tagen ab', 'Team Instandhaltung', 'heute 07:00', () => this.setState({ screen: 'teams', team: 'instandhaltung', panel: null })],
      ['n6', 'info', '✨', 'Die KI hat 3 neue Entwürfe vorbereitet', 'Posteingang', 'gestern', () => this.setState({ screen: 'eingang', panel: null })]]
      .concat(s.ko && s.ko.status !== 'durchgefuehrt' ? [['nko', 'frist', '🚀', 'Kick-off Teileerkennung Linie 3: ' + (s.ko.invited ? 'Termin ' + fmt(D(s.ko.date)) + ' ' + s.ko.time : 'noch kein Termin, Pflicht bis ' + fmt(D(s.ko.due))), 'Projektleitung ' + s.ko.pl, 'gerade eben', () => this.setState({ screen: 'kickoff', panel: null })]] : [])
      .concat(Object.keys(s.dueReq || {}).filter(k => s.dueReq[k].st === 'offen' && s.dueReq[k].pl === 'Du' && TASK[k]).map(k => ['dr' + k, 'freigabe', '📅', s.dueReq[k].by + ' bittet um Terminverschiebung: „' + TASK[k].title + '“ auf ' + fmt(D(s.dueReq[k].to)), TASK[k].proj + ' · ' + (s.dueReq[k].why || 'ohne Grund'), 'heute', () => { this.setState({ ntfOpen: false }); this.openTask(k, 'eingang'); }]))
      .concat(s.sent.filter(x => x.status === 'team' && x.tq && s.tplan[x.tq]).map((x, k) => ['nt' + x.tq, 'info', '👥', x.boss + ' hat „' + x.title + '“ an ' + s.tplan[x.tq].who + ' gegeben', 'für ' + s.tplan[x.tq].iso.slice(8, 10) + '.' + s.tplan[x.tq].iso.slice(5, 7) + '.', 'gerade eben', () => this.setState({ screen: 'teams', team: Object.keys(TEAMS).find(k2 => 'Team ' + TEAMS[k2].name === x.who) || 'automatisierung', panel: null })]));
    const NTF = NTF0.concat(TASKS.filter(x => x.zsWieder && TASK[x.id] && this.ownerOf(x) === 'Du').map(x => ['zw' + x.id + x.zsWieder, 'frist', '▶', 'Wieder aktiv: ' + x.title, x.proj + ' · Wiedervorlage erreicht', x.zsWieder === TODAY_ISO ? 'heute' : fmt(D(x.zsWieder)), () => { this.setState({ ntfOpen: false }); this.openTask(x.id, 'start'); }]))
      .concat(TASKS.filter(x => x.zs && x.zs.wer === 'Du' && this.ownerOf(x) !== 'Du' && TASK[x.id]).map(x => ['zk' + x.id + (x.zs.seit || ''), 'info', '⏳', this.ownerOf(x) + ' wartet auf dich: ' + x.title, x.zs.text || x.proj, 'seit ' + fmt(D(x.zs.seit || TODAY_ISO)), () => { this.setState({ ntfOpen: false }); this.openTask(x.id, 'start'); }]));
    const nf = s.ntfF || 'alle', NTFF = [['alle', 'Alle'], ['mention', '@ Erwähnungen'], ['freigabe', 'Freigaben'], ['frist', 'Fristen']];
    const ntfUnread = NTF.filter(x => !ntRead[x[0]]).length;
    const ntfItems = NTF.filter(x => nf === 'alle' || x[1] === nf);
    const ntf = { open: !!s.ntfOpen, openA: s.ntfOpen ? 'true' : 'false', toggle: () => this.setState({ ntfOpen: !s.ntfOpen }), has: !s.erst && ntfUnread > 0, count: s.erst ? '0' : String(ntfUnread), btnBg: s.ntfOpen ? t.soft : t.surface,
      allRead: () => { const r = {}; NTF.forEach(x => { r[x[0]] = true; }); this.setState({ ntfRead: r }); }, settings: () => this.setState({ screen: 'profil', panel: null, ntfOpen: false }),
      filters: NTFF.map(([k, l]) => ({ label: l, pressed: nf === k ? 'true' : 'false', ring: nf === k ? accent : t.border, bg: nf === k ? t.soft : t.surface, go: () => this.setState({ ntfF: k }) })),
      items: ntfItems.map(([id, kind, icon, text, sub, time, go]) => ({ icon, text, sub, time, unread: !ntRead[id], fw: ntRead[id] ? '400' : '700', bg: ntRead[id] ? 'transparent' : t.soft,
        go: () => { this.setState({ ntfRead: Object.assign({}, this.state.ntfRead, { [id]: true }), ntfOpen: false }); go(); } })), none: ntfItems.length === 0 };
