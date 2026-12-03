
    // Posteingang
    const unreadCount = INBOX.filter(m => this.isUnread(m)).length;
    const inTabK = s.inTab || 'msg', nUnread = INBOX.filter(m => this.isUnread(m)).length;
    const inTab = { msg: inTabK === 'msg', anf: inTabK === 'anf', ent: inTabK === 'ent' };
    const inTabs = [['msg', 'Nachrichten', nUnread], ['anf', 'Neue Aufgaben für dich', 0], ['ent', 'Entwürfe', 0]].map(([k, l, n]) => { const on = inTabK === k; return { label: l, sel: on ? 'true' : 'false', bg: on ? t.surface : 'transparent', fg: on ? t.text : t.muted, sh: on ? '0 1px 2px rgba(0,0,0,0.12)' : 'none', hasN: n > 0, n: String(n), go: () => this.setState({ inTab: k }) }; });
    const inboxPreview = INBOX.slice(0, 4).map(m => ({ title: m.title, typeLabel: m.typeLabel, time: m.time, ini: ini(m.from), avColor: AV[m.from] || accent, unread: this.isUnread(m), open: () => this.openInbox(m.id) }));
    const IF = [['alle', 'Alle'], ['erwaehnung', 'Erwähnungen'], ['freigabe', 'Freigaben'], ['antrag', 'Anträge'], ['system', 'System']];
    const inboxFilters = IF.map(([k, l]) => ({ label: l, count: k === 'alle' ? INBOX.length : INBOX.filter(m => m.type === k).length, sel: s.inFilter === k ? 'true' : 'false', ring: s.inFilter === k ? accent : t.border, pick: () => this.setState({ inFilter: k }) }));
    const inboxList = INBOX.filter(m => s.inFilter === 'alle' || m.type === s.inFilter).map(m => ({
      title: m.title, sub: m.sub, time: m.time, typeLabel: m.typeLabel, typeBg: ITYPE_BG[m.type], ini: ini(m.from), avColor: AV[m.from] || accent,
      unread: this.isUnread(m), fw: this.isUnread(m) ? 700 : 500, hasResult: !!s.result[m.id],
      bg: s.inSel === m.id ? t.hl : 'transparent', open: () => this.openInbox(m.id)
    }));
    const sel = INB[s.inSel] || INBOX[0] || EC_LEER_MAIL;
    const res = s.result[sel.id];
    let actions = [];
    if (sel.id === 'i1') actions = [['Bestanden', 'Gate G2 bestanden', primaryBtn], ['Mit Auflagen', 'Bestanden mit Auflage: Stromlaufplan bis 18.11. freigeben', secondaryBtn], ['Nicht bestanden', 'Gate G2 nicht bestanden', secondaryBtn]];
    if (sel.id === 'i8') actions = [['Freigeben', 'Freigegeben. S. Keller und L. Wagner sind informiert.', primaryBtn], ['Freigeben mit Termin 27.11.', 'Freigegeben mit Termin 27.11. Auslastung S. Keller KW 47: 103 %, KW 48: 91 %.', secondaryBtn], ['An M. Yilmaz geben', 'An M. Yilmaz gegeben (Freigabe durch S. Keller). Auslastung M. Yilmaz KW 47: 68 % → 89 %.', secondaryBtn], ['Ablehnen', 'Abgelehnt, Begründung an L. Wagner gesendet.', secondaryBtn]];
    if (sel.id === 'i2') actions = [['Freigeben', 'Wochenzettel freigegeben', primaryBtn], ['Mit Kommentar zurückgeben', 'Zurückgegeben an S. Keller', secondaryBtn]];
    if (sel.id === 'i3') actions = [['Genehmigen und Projekt anlegen', 'Genehmigt, Projekt „Teileerkennung L3“ angelegt', primaryBtn], ['Rückfrage stellen', 'Rückfrage an M. Yilmaz gesendet', secondaryBtn], ['Zurückstellen', 'Zurückgestellt bis 01.02.2027', secondaryBtn], ['Ablehnen', 'Abgelehnt', secondaryBtn]];
    if (sel.id === 'i4') actions = [['Antworten', 'Antwort gesendet', primaryBtn], ['Zum Task', null, secondaryBtn]];
    if (sel.id === 'i5') actions = [['Ins Team-Board', null, primaryBtn]];
    if (sel.id === 'i6') actions = [['Task öffnen', null, primaryBtn], ['Regel bearbeiten', null, secondaryBtn]];
    if (sel.id === 'i7') actions = [['Schulung planen', 'Aufgabe „Safety-Auffrischung buchen“ angelegt', primaryBtn]];
    if (sel.ec) actions = (sel.acts || []).map(([l, tx, k]) => [l, tx, k === 'p' ? primaryBtn : secondaryBtn]);
    const IBNEED = {
      'i1|Mit Auflagen': { title: 'Welche Auflage, bis wann, wer?', chips: ['Stromlaufplan bis 18.11. freigeben', 'Verantwortlich: T. Brandt', 'Nachweis im Gate-Protokoll'], send: 'Mit Auflage bestehen', gate: 'auflage', res: v => 'Bestanden mit Auflage: „' + v + '“. Die Auflage ist als Aufgabe angelegt, das Gate bleibt gelb, bis sie erledigt ist.' },
      'i1|Nicht bestanden': { title: 'Warum nicht bestanden, und was muss bis zum Nachtermin passieren?', chips: ['Stromlaufplan fehlt', 'Nachtermin 24.11.', 'Bestellung Schaltschrankteile bleibt gestoppt'], send: 'Nicht bestanden senden', gate: 'nein', res: v => 'Nicht bestanden: „' + v + '“. T. Brandt ist informiert, der Nachtermin wird geplant.' },
      'i8|Ablehnen': { title: 'Begründung an L. Wagner', chips: ['S. Keller ist in KW 47 voll', 'Bitte über das Projekt SM42 einplanen', 'Erst nach Gate G2'], send: 'Ablehnen und senden', res: v => 'Abgelehnt. Begründung an L. Wagner: „' + v + '“' },
      'i2|Mit Kommentar zurückgeben': { title: 'Kommentar an S. Keller', chips: ['Mittwoch fehlen 2 h', 'Bitte auf das Projekt statt auf Gemeinkosten buchen'], send: 'Zurückgeben', res: v => 'Zurückgegeben an S. Keller: „' + v + '“' },
      'i3|Rückfrage stellen': { title: 'Deine Rückfrage an M. Yilmaz', chips: ['Welche Einsparung erwartest du pro Jahr?', 'Gibt es schon ein Angebot?', 'Wer aus der Instandhaltung macht mit?'], send: 'Rückfrage senden', res: v => 'Rückfrage an M. Yilmaz gesendet: „' + v + '“' },
      'i3|Zurückstellen': { title: 'Bis wann und warum?', chips: ['bis 01.02.2027', 'nach der Budgetrunde', 'zusammen mit Retrofit Linie 3 prüfen'], send: 'Zurückstellen', res: v => 'Zurückgestellt: „' + v + '“' },
      'i3|Ablehnen': { title: 'Begründung an M. Yilmaz', chips: ['Kein Budget 2027', 'Passt nicht zum Fokus Kosteneinsparung', 'Bitte mit einem ähnlichen Antrag zusammenlegen'], send: 'Ablehnen und senden', res: v => 'Abgelehnt: „' + v + '“. M. Yilmaz ist informiert.' },
      'i4|Antworten': { title: 'Antwort an ' + sel.from, ph: 'Antwort schreiben, @ für Personen und Teams', chips: ['Erledige ich bis Montag', '@T. Brandt bitte übernehmen'], send: 'Antwort senden', res: v => 'Antwort gesendet: „' + v + '“' } }; if ((typeof EC_REAL !== 'undefined' && EC_REAL) && sel.ec && sel.needs) Object.assign(IBNEED, sel.needs);
    const ibOpenL = typeof s.cmpOpen === 'string' && s.cmpOpen.indexOf('ib:' + sel.id + ':') === 0 ? s.cmpOpen.slice(('ib:' + sel.id + ':').length) : null;
    const IBL0 = { ki: 'oben', split: 'neben', listW: 1, side: 'links', dense: 'normal', listH: 'frei' }, ibs = Object.assign({}, IBL0, s.ibl || {});
    const setIbl = patch => () => this.setState({ ibl: Object.assign({}, ibs, patch) });
    const LW = [['1 1 240px', 'schmal'], ['1 1 340px', 'mittel'], ['1 1 480px', 'breit'], ['2 1 560px', 'sehr breit']];
    const ibOpt = (key, label, opts) => ({ label, opts: opts.map(([v, l]) => ({ label: l, pressed: ibs[key] === v ? 'true' : 'false', ring: ibs[key] === v ? accent : t.border, bg: ibs[key] === v ? t.surface : 'transparent', go: setIbl({ [key]: v }) })) });
    const neben = ibs.split === 'neben';
    const ibl = { open: !!s.iblOpen, openA: s.iblOpen ? 'true' : 'false', toggle: () => this.setState({ iblOpen: !s.iblOpen }), btnBd: s.iblOpen ? accent : t.border, btnBg: s.iblOpen ? t.soft : t.surface,
      groups: [ibOpt('ki', 'KI-Entwürfe', [['oben', 'oben'], ['unten', 'unten'], ['aus', 'eingeklappt']]), ibOpt('split', 'Liste und Inhalt', [['neben', 'nebeneinander'], ['unter', 'untereinander']]),
        ibOpt('side', 'Liste steht', [['links', 'links'], ['rechts', 'rechts']]), ibOpt('listW', 'Breite der Liste', LW.map((x, i) => [i, x[1]])), ibOpt('dense', 'Zeilen in der Liste', [['normal', 'normal'], ['kompakt', 'kompakt, ohne Untertitel']]),
        ibOpt('listH', 'Höhe der Liste', [['frei', 'wie Inhalt'], ['400', 'max. 400 px'], ['650', 'max. 650 px']])],
      reset: () => this.setState({ ibl: Object.assign({}, IBL0) }),
      kiOrder: ibs.ki === 'unten' ? 3 : 0, kiDisp: ibs.ki === 'aus' ? 'none' : 'flex', kiHidden: ibs.ki === 'aus', kiShow: setIbl({ ki: 'oben' }), kiCount: '',
      dir: neben ? 'row' : 'column', align: neben ? 'flex-start' : 'stretch', listOrder: ibs.side === 'rechts' ? 2 : 0, bodyOrder: ibs.side === 'rechts' ? 0 : 2,
      listFlex: neben ? LW[ibs.listW][0] : '1 1 auto', bodyFlex: neben ? '2 1 440px' : '1 1 auto', listMaxH: ibs.listH === 'frei' ? (neben ? 'none' : '320px') : ibs.listH + 'px',
      rowPad: ibs.dense === 'kompakt' ? '6px 12px' : '12px 14px', subDisp: ibs.dense === 'kompakt' ? 'none' : 'block', sepDisp: neben ? 'block' : 'none',
      sepStart: e => { this._ibx = e && e.clientX; if (e && e.dataTransfer) { try { e.dataTransfer.setData('text/plain', 'ibsep'); } catch (er) {} } },
      sepEnd: e => { const x0 = this._ibx, x1 = e && e.clientX; if (x0 == null || x1 == null || !x1) return; let d = Math.round((x1 - x0) / 120) * (ibs.side === 'rechts' ? -1 : 1); if (!d) return; this.setState({ ibl: Object.assign({}, ibs, { listW: Math.max(0, Math.min(LW.length - 1, ibs.listW + d)) }) }); } };
    const ib = {
      from: sel.from === 'System' ? 'Engineering Cockpit' : sel.from, ini: ini(sel.from), avColor: AV[sel.from] || accent, time: sel.time, context: sel.context,
      typeLabel: sel.typeLabel, typeBg: ITYPE_BG[sel.type], title: sel.title, body: sel.body, quote: sel.quote || '',
      isGate: sel.id === 'i1', isTaskReq: sel.id === 'i8', isTime: sel.id === 'i2', isAntrag: sel.id === 'i3', isMention: sel.type === 'erwaehnung',
      hasResult: !!res, result: res || '', showActions: !res && !(sel.id === 'i3' && s.ztOpen) && !ibOpenL,
      cmp: ibOpenL ? cmp('ib:' + sel.id + ':' + ibOpenL, Object.assign({}, IBNEED[sel.id + '|' + ibOpenL], { onSend: v => { const nd = IBNEED[sel.id + '|' + ibOpenL]; this.decide(sel.id, nd.res(v)); if (nd.gate) this.setState({ gateRes: Object.assign({}, this.state.gateRes, { m23: { r: nd.gate, text: v, by: 'Du', when: TODAY_DM } }) }); } })) : noCmp,
      actions: actions.map(([label, text, b]) => ({ label: IBNEED[sel.id + '|' + label] ? label + ' …' : label, bg: b.bg, fg: b.fg, bd: b.bd, go: () => {
        if (IBNEED[sel.id + '|' + label]) return this.setState({ cmpOpen: 'ib:' + sel.id + ':' + label, cmpErr: null });
        if (sel.ec && sel.act && sel.act(this, label)) return;
        if (sel.ec && /öffnen$/.test(label)) return sel.go(this);
        if (label === 'Genehmigen und Projekt anlegen') return this.setState({ ztOpen: true });
        if (label === 'Zum Task') return this.openTask('t11', 'eingang');
        if (label === 'Ins Team-Board') return this.setState({ screen: 'teams', team: 'automatisierung' });
        if (label === 'Task öffnen') return this.openTask('t12', 'eingang');
        if (text) this.decide(sel.id, text);
      } }))
    };
    const gateChecks = [['Mechanik-Konstruktion freigegeben', true, 'L. Wagner, 23.10.'], ['Stückliste vollständig', true, '28.10.'], ['Risikobeurteilung aktualisiert', true, '02.11.'], ['Stromlaufplan freigegeben', false, 'offen, Task überfällig'], ['Normteile bestellt', true, '30.10.']]
      .map(([text, ok, note]) => ({ text, mark: ok ? '✓' : '', bg: ok ? GREEN : 'transparent', bd: ok ? GREEN : RED, note, noteColor: ok ? t.muted : RED }));
    const timesheet = [['SM42 Schraubstation', [6, 7, 5, 8, 6]], ['Retrofit Linie 2', [2, 1, 3, 0, 2]]].map(([name, h]) => ({ name, h: h.map(String), sum: h.reduce((a, b) => a + b, 0) + ' h', fw: 500 }));
    timesheet.push({ name: 'Summe', h: ['8', '8', '8', '8', '8'], sum: '40 h', fw: 700 });
    const criteria = [['Nutzen', '30 %', 4], ['Strategische Passung', '20 %', 4], ['Dringlichkeit', '20 %', 3], ['Risiko (5 = gering)', '15 %', 4], ['Aufwand (5 = gering)', '15 %', 3]].map(([name, w, sc]) => ({ name, w, score: sc + ' / 5', pct: (sc / 5 * 100) + '%' }));
