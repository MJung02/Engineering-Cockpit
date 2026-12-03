
    // KI-Entwürfe und Antwortvorschläge: die KI bereitet vor, du machst in Outlook oder hier fertig
    const DRAFTS = (typeof EC_REAL !== 'undefined' && EC_REAL) ? (typeof ecMailDrafts === 'function' ? ecMailDrafts(this) : []) : [
      { id: 'm1', kind: 'Antwort auf Mail', icon: '↩', ch: 'mail', pref: 'replies', to: 'Bosch Rexroth, Vertrieb', subject: 'Re: AB 2026-118 Servoantriebe',
        orig: { from: 'Bosch Rexroth, Vertrieb', when: 'heute 08:47', subject: 'AB 2026-118 Servoantriebe', text: 'Sehr geehrte Damen und Herren, hiermit bestätigen wir den Auftrag 2026-118 mit Liefertermin 02.12.2026. Ein früherer Termin ist aufgrund der Fertigungsauslastung leider nicht möglich.' },
        why: 'Neue Mail zu „Servoantriebe bestellen“ (SM42). Der Liefertermin liegt 5 Tage hinter dem Meilenstein.',
        vars: [['Annehmen', 'Guten Tag,\n\nvielen Dank für die Auftragsbestätigung. Wir planen mit Anlieferung am 02.12.2026 und bitten um Avis zwei Tage vorher.\n\nViele Grüße'],
          ['Nachhaken', 'Guten Tag,\n\nvielen Dank für die Bestätigung. Der 02.12. liegt nach unserem Montagebeginn. Ist eine Teillieferung von 4 der 6 Antriebe bis 27.11. möglich, gegebenenfalls mit Expresszuschlag?\n\nViele Grüße'],
          ['Eskalieren', 'Guten Tag,\n\nder Termin 27.11. ist für uns verbindlich vereinbart (Angebot vom 04.11.). Bitte rufen Sie mich bis morgen 12 Uhr zurück, damit wir eine Lösung finden.\n\nViele Grüße']],
        act: ['Meilenstein öffnen und Termin prüfen', () => this.openNode('m32', 'eingang')] },
      { id: 'm2', kind: 'Antwort auf Mail', icon: '↩', ch: 'mail', pref: 'replies', to: 'Hr. Albers (Kunde)', subject: 'Re: FAT früher möglich?',
        orig: { from: 'Hr. Albers (Kunde)', when: 'gestern 16:12', subject: 'FAT früher möglich?', text: 'Hallo, unser Werk möchte die Anlage zwei Wochen früher in Betrieb nehmen. Können wir die FAT auf den 21.01. vorziehen?' },
        why: 'Mail zum Projekt SM42, betrifft Gate G3 (26.01.). Laut Plan liegt die Inbetriebnahme bis 22.01.',
        vars: [['Prüfen', 'Hallo Herr Albers,\n\ndanke für die Anfrage. Ich prüfe mit dem Team, ob wir die FAT auf den 21.01. vorziehen können, und melde mich bis Mittwoch.\n\nViele Grüße'],
          ['Zusagen', 'Hallo Herr Albers,\n\nder 21.01. ist möglich, wenn die Servoantriebe bis 27.11. kommen. Ich bestätige den Termin verbindlich am 30.11.\n\nViele Grüße'],
          ['Absagen', 'Hallo Herr Albers,\n\nden 21.01. schaffen wir leider nicht, die Inbetriebnahme vor Ort läuft bis 22.01. Wir bleiben beim 26.01.\n\nViele Grüße']],
        act: ['Gate G3 im Plan öffnen', () => this.openNode('g3', 'eingang')] },
      { id: 'm3', kind: 'Antwort auf Mail', icon: '↩', ch: 'mail', pref: 'replies', to: 'K. Weber', subject: 'Re: Presse 3 Ölwechsel erledigt',
        orig: { from: 'K. Weber', when: 'heute 07:58', subject: 'Presse 3 Ölwechsel erledigt', text: 'Ölwechsel ist durch, 32 Liter, Filter mitgetauscht. Foto vom Ölstand hängt an.' },
        why: 'Bezieht sich auf deine Aufgabe „Wartung Presse 3: Hydrauliköl wechseln“ (Foto im Anhang).',
        vars: [['Danke', 'Danke, Karl! Ich setze die Aufgabe auf erledigt.'], ['Rückfrage', 'Danke! Welches Öl hast du genommen, HLP 46 wie im Wartungsplan?']],
        act: ['Aufgabe erledigt setzen und Foto in die Akte', () => { if (!this.isDone(TASK.t4)) this.toggleDone('t4'); const k = 't:t4', cur = Object.assign({ doku: [], files: [], times: [], inv: [] }, (this.state.akte || {})[k] || {}); cur.files = cur.files.concat([['IMG', 'Presse3_Oelstand_nachher.jpg', '2,0 MB', 'K. Weber', 'heute']]); this.setState({ akte: Object.assign({}, this.state.akte, { [k]: cur }), drMsg: 'Aufgabe „Wartung Presse 3“ ist erledigt, das Foto liegt in der Akte der Aufgabe.' }); }] },
      { id: 'd1', kind: 'Mail', icon: '✉', ch: 'mail', pref: 'mails', to: 'Spedition Kraus', subject: 'Abholung Schaltschrank =S1, KW 48',
        why: 'Der Schaltschrank ist für 27.11. fertig gemeldet, eine Abholung ist noch nicht beauftragt.',
        vars: [['Entwurf', 'Guten Tag,\n\nbitte holen Sie am Freitag, 27.11., ab 10 Uhr einen Schaltschrank (2,0 × 0,8 × 0,6 m, ca. 320 kg) bei Elektro Müller ab und liefern Sie ihn am Montag, 30.11., an unser Werk 1, Halle 4.\n\nViele Grüße']] },
      { id: 'd2', kind: 'Termin', icon: '📅', ch: 'termin', pref: 'termine', to: 'Geschäftsführung, T. Brandt, L. Wagner', subject: 'Gate-Review G2: Konstruktionsfreigabe SM42',
        why: 'Gate G2 steht am 17.11., es gibt noch keinen Termin mit den Entscheidern.', slots: ['Di 17.11., 10:30–11:30', 'Di 17.11., 14:00–15:00', 'Mi 18.11., 08:30–09:30'],
        vars: [['Agenda', 'Agenda\n1. Stand der Checkliste (4 von 5 erfüllt)\n2. Auflage Stromlaufplan\n3. Entscheidung: bestanden, mit Auflage oder nicht bestanden']] },
      { id: 'd3', kind: 'Statusbericht', icon: '📝', ch: 'mail', pref: 'status', to: (window.EC_CHEF || 'Geschäftsleitung'), subject: 'Status SM42 Schraubstation, ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '',
        why: 'Freitag: Wochenstatus SM42 für ' + (window.EC_CHEF || 'Geschäftsleitung') + ' ist fällig.',
        vars: [['Kurz', 'Gesamt: gelb.\nTermine: Gate G2 am 17.11., Stromlaufplan als Auflage offen.\nBeschaffung: Servoantriebe kommen erst am 02.12., Teillieferung angefragt.\nBudget: Prognose im Budget.\nNächste Woche: Gate G2, Start Montage.'],
          ['Ausführlich', 'Gesamtstatus: gelb\n\nTermine\n- Gate G2 Konstruktionsfreigabe am 17.11.; 4 von 5 Punkten erfüllt, Stromlaufplan als Auflage.\n- Servoantriebe: Auftragsbestätigung für 02.12. statt 27.11.; Teillieferung angefragt.\n\nKosten\n- Prognose 455 T€ bei 480 T€ Budget.\n\nRisiken\n- Montagebeginn verschiebt sich um bis zu 1 Woche, wenn keine Teillieferung kommt.\n\nNächste Schritte\n- Gate G2, Abholung Schaltschrank, Start Montage.']] },
      { id: 'd4', kind: 'Antwort auf Kommentar', icon: '💬', ch: 'kommentar', pref: 'drafts', to: 'S. Keller (an „FB_Schrauber parametrieren“)', subject: 'Drehwinkelprogramm 3',
        why: 'S. Keller fragt an „FB_Schrauber parametrieren“ nach dem Drehwinkelprogramm 3.',
        vars: [['Entwurf', 'Programm 3 ist im Pflichtenheft noch nicht beschrieben. Ich kläre das bis Dienstag mit dem Kunden und trage es in Kapitel 5.3 nach. Bis dahin bitte mit Programm 1 und 2 weitermachen.']] } ];
    const CH = { mail: (typeof EC_REAL !== 'undefined' && EC_REAL) ? ['In Outlook öffnen', null] : ['In Outlook als Entwurf', 'Direkt senden'], termin: ['In Outlook öffnen', 'Einladung direkt senden'], kommentar: ['An der Aufgabe posten', null] };
    const drOpen = DRAFTS.filter(d => s.kiPref.drafts && s.kiPref[d.pref] !== false && !s.drState[d.id] && (s.kiPref.outlook || d.ch === 'kommentar'));
    const drafts = drOpen.map(d => { const slot = (s.drSlot || {})[d.id] || 0, vi = (s.drVar || {})[d.id] || 0, key = 'dr:' + d.id + ':' + vi, init = d.vars[vi][1];
      const textNow = () => { const tx = this.state.txt || {}; return (Object.prototype.hasOwnProperty.call(tx, key) ? tx[key] : init).trim(); };
      const done = (state, msg) => this.setState({ drState: Object.assign({}, this.state.drState, { [d.id]: state }), drMsg: msg });
      const where = d.slots ? ' für ' + d.slots[slot] : '';
      const primary = () => { if (!textNow()) return this.setState({ cmpErr: key });
        if (d.ch === 'mail' && d.olId && window.ecDesktop) return ecMailOpen(this, d, textNow(), done);
        if (d.ch === 'mail') return done('outlook', '„' + d.subject + '“ würde jetzt in Outlook › Entwürfe liegen, mit Empfänger, Betreff und deinem Text. Dort fertig machen und senden. (Vorschau: simuliert, hier ist kein Outlook angebunden.)');
        if (d.ch === 'termin') return done('outlook', 'Outlook würde den Termin „' + d.subject + '“ vorausgefüllt öffnen' + where + ', mit Teilnehmern, Raum 2 und Agenda. Die Einladung sendest du in Outlook. (Vorschau: simuliert, hier ist kein Outlook angebunden.)');
        return done('sent', 'Antwort an der Aufgabe gepostet. S. Keller wird benachrichtigt.'); };
      const direct = () => { if (!textNow()) return this.setState({ cmpErr: key }); done('sent', d.ch === 'termin' ? 'Einladung' + where + ' würde direkt gesendet und Raum 2 gebucht. (Vorschau: simuliert, hier ist kein Outlook angebunden.)' : '„' + d.subject + '“ würde direkt über Outlook gesendet. (Vorschau: simuliert, hier ist kein Outlook angebunden.)'); };
      return { icon: d.icon, kind: d.kind, why: d.why, to: d.to, subject: d.subject, isTermin: !!d.slots,
        hasOrig: !!d.orig, origFrom: d.orig ? d.orig.from : '', origWhen: d.orig ? d.orig.when : '', origSubject: d.orig ? d.orig.subject : '', origText: d.orig ? d.orig.text : '',
        hasVars: d.vars.length > 1, vars: d.vars.map(([l], i) => ({ label: l, pressed: vi === i ? 'true' : 'false', ring: vi === i ? accent : t.border, bg: vi === i ? t.soft : t.surface, go: () => this.setState({ drVar: Object.assign({}, s.drVar, { [d.id]: i }) }) })),
        slots: (d.slots || []).map((sl, i) => ({ label: sl, pressed: slot === i ? 'true' : 'false', ring: slot === i ? accent : t.border, bg: slot === i ? t.soft : t.surface, go: () => this.setState({ drSlot: Object.assign({}, s.drSlot, { [d.id]: i }) }) })),
        slotNote: d.slots ? 'Alle Teilnehmer sind laut Outlook frei. Raum 2 wird mit dem Termin gebucht.' : '',
        cmp: cmp(key, { always: true, init, title: 'Text bearbeiten', send: CH[d.ch][0], err: 'Der Text ist leer.', ki: d.ch === 'kommentar' ? null : { to: d.to, subject: d.subject }, onSend: () => primary() }),
        hasDirect: !!CH[d.ch][1], directLabel: CH[d.ch][1] || '', direct,
        hasAct: !!d.act, actLabel: d.act ? d.act[0] : '', act: d.act ? d.act[1] : () => {},
        discard: () => done('discarded', 'Verworfen. Die KI schlägt diesen Entwurf nicht noch einmal vor.'),
        later: () => done('later', 'Zurückgelegt bis Montag.') }; });
    const nIn = drafts.filter(d => d.hasOrig).length;
    const drI = Math.min(s.drIdx || 0, Math.max(0, drafts.length - 1));
    const dr = { cur: drafts.length ? [drafts[drI]] : [], pos: drafts.length ? (drI + 1) + ' von ' + drafts.length : '', multi: drafts.length > 1,
      prev: () => this.setState({ drIdx: (drI - 1 + drafts.length) % Math.max(1, drafts.length) }), next: () => this.setState({ drIdx: (drI + 1) % Math.max(1, drafts.length) }),
      others: drafts.map((d, i) => ({ label: d.icon + ' ' + (d.subject.length > 26 ? d.subject.slice(0, 25) + '…' : d.subject), pressed: i === drI ? 'true' : 'false', ring: i === drI ? accent : t.border, bg: i === drI ? t.soft : t.surface, go: () => this.setState({ drIdx: i }) })),
      outlookOff: !s.kiPref.outlook, toSettings: () => this.setState({ screen: 'profil', panel: null, profMsg: 'Unter „Kalender und KI-Assistent“ schaltest du die KI-Hilfe mit Outlook für dich aus.' }),
      list: drafts, has: drafts.length > 0, none: drafts.length === 0, count: String(drafts.length), hasMsg: !!s.drMsg, msg: s.drMsg || '', off: !s.kiPref.drafts,
      head: drafts.length ? drafts.length + (drafts.length === 1 ? ' Entwurf' : ' Entwürfe') + (nIn ? ', davon ' + nIn + (nIn === 1 ? ' Antwort auf eine eingegangene Mail' : ' Antworten auf eingegangene Mails') : '') : 'Keine offenen Entwürfe',
      note: ((typeof EC_REAL !== 'undefined' && EC_REAL) && typeof ecMailNote === 'function') ? ecMailNote() : 'Die KI auf dem Cockpit-Server liest neue Mails zu deinen Projekten (über Microsoft Graph) und bereitet Antworten, Nachfass-Mails, Termine und Berichte vor. Mails landen als Entwurf in Outlook, Termine öffnen sich vorausgefüllt. Nichts geht ohne deinen Klick raus.' };
