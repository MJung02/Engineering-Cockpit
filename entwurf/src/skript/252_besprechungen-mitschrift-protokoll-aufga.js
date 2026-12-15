
    // Besprechungen: Mitschrift → Protokoll → Aufgaben
    const MTG = (typeof EC_REAL !== 'undefined' && EC_REAL) ? [] : [
      { id: 'mt1', day: TODAY_ISO, time: '09:30', title: 'Daily SM42', proj: 'SM42 Schraubstation', who: ['Du', 'T. Brandt', 'L. Wagner', 'S. Keller'], agenda: [], notes: '' },
      { id: 'mt2', day: TODAY_ISO, time: '13:00', title: 'Abstimmung Lieferant Servoantriebe', proj: 'SM42 Schraubstation', who: ['Du', 'T. Brandt', (window.EC_CHEF || 'Geschäftsleitung'), 'Rexroth (extern)'], agenda: ['Liefertermin AB 2026-118', 'Mehrpreis 6 %', 'Inbetriebnahme und Doku'],
        notes: 'Liefertermin laut AB 2026-118 bestätigt: KW 50\nBeschluss: Servo-Inbetriebnahme erst nach dem FAT\nT. Brandt passt Stromlaufplan =S1 an bis 20.11.\nDu klärst den Mehrpreis 6 % mit dem Einkauf bis 18.11.\nRexroth schickt die Inbetriebnahme-Doku bis 27.11.\n' + (window.EC_CHEF || 'Geschäftsleitung') + ' gibt die Nachtragsbestellung frei' },
      { id: 'mt3', day: TODAY_ISO, time: '15:30', title: '1:1 mit ' + (window.EC_CHEF || 'Geschäftsleitung') + '', proj: 'Ohne Projekt', who: ['Du', (window.EC_CHEF || 'Geschäftsleitung')], agenda: ['Auslastung KW 47–49', 'Schulung Safety'], notes: '' },
      { id: 'mt4', day: '2026-11-16', time: '09:00', title: 'Gate-Review G2', proj: 'SM42 Schraubstation', who: ['Du', 'Geschäftsführung', 'T. Brandt', 'L. Wagner'], agenda: ['Checkliste G2 (4 von 5)', 'Stromlaufplan offen', 'Entscheidung'], notes: '' }];
    Object.values(s.mtgBy || {}).filter(m => m && (m.who || []).includes('Du')).forEach(m => MTG.push(m)); MTG.sort((a, b) => (a.day + a.time < b.day + b.time ? -1 : 1));
    const mtP = s.mtProt || {}, mtN = s.mtNotes || {}, mtCur = MTG.find(m => m.id === s.mtSel) || MTG[1] || MTG[0] || EC_LEER_MTG;
    const notesOf = m => (mtN[m.id] !== undefined ? mtN[m.id] : m.notes);
    const parseDue = (line) => { const mm = line.match(/bis\s+(\d{1,2})\.(\d{1,2})\./); if (!mm) return null; const mo = +mm[2]; return (mo >= 11 ? '2026' : '2027') + '-' + String(mo).padStart(2, '0') + '-' + String(+mm[1]).padStart(2, '0'); };
    const parseProt = m => { const dec = [], info = [], acts = [];
      notesOf(m).split('\n').map(l => l.trim().replace(/^[-•*]\s*/, '')).filter(Boolean).forEach(l => {
        if (/^(beschluss|entschieden|vereinbart)\s*:?/i.test(l)) return dec.push(l.replace(/^(beschluss|entschieden|vereinbart)\s*:?\s*/i, ''));
        const who = m.who.concat(Object.keys(AV).filter(n => !m.who.includes(n))).find(p => l.indexOf(p) === 0 || l.indexOf(p.split(' ')[0]) === 0 || (p.indexOf(' ') > 0 && l.indexOf(p.split(' ').pop()) >= 0 && l.indexOf(p.split(' ').pop()) < 12));
        const due = parseDue(l);
        if (due || (who && /\b(macht|klärt|schickt|passt|gibt|prüft|erstellt|bestellt|liefert|übernimmt|frei)\b/i.test(l))) {
          const txt = l.replace(/\s*bis\s+\d{1,2}\.\d{1,2}\.?/, '');
          acts.push({ text: txt.charAt(0).toUpperCase() + txt.slice(1), who: who || 'Du', due: due || addDaysIso(m.day, 7), task: null });
        } else info.push(l); });
      return { dec, info, acts, sent: false }; };
    const addDaysIso = (iso, n) => { const x = D(iso); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const setProt = (id, pr, msg) => this.setState({ mtProt: Object.assign({}, this.state.mtProt, { [id]: pr }), mtMsg: msg === undefined ? this.state.mtMsg : msg });
    const prot = mtP[mtCur.id] || null;
    const mkTask = (m, a) => { const ext = /extern|Geschäftsführung/.test(a.who), owner = ext ? 'Du' : a.who, id = 'mtk' + (s.rev || 0) + '_' + TASKS.length;
      const x = { id, title: (ext ? a.who.replace(' (extern)', '') + ': ' : '') + (a.text || 'Maßnahme'), proj: m.proj, due: a.due, bucket: 'Backlog', prio: 'Mittel', owner, mine: owner === 'Du', ms: null, desc: 'Aus Besprechung „' + m.title + '“ am ' + fmt(D(m.day)) + (ext ? ' · extern, Erinnerung bei dir' : ''), est: 2, co: [] };
      TASKS.push(x); TASK[id] = x; return id; };
    const mtNew = (() => { const F = s.mtF; if (!F) return { open: false, toggle: () => this.setState({ mtF: { title: '', day: TODAY_ISO_EC(), time: '09:00', proj: 'Ohne Projekt', who: ['Du'], agenda: '' }, mtMsg: '' }) };
      const setF = patch => this.setState({ mtF: Object.assign({}, this.state.mtF, patch), mtMsg: '' }), inp = k => e => setF({ [k]: e && e.target ? e.target.value : '' });
      const chip = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
      const real = typeof EC_REAL !== 'undefined' && EC_REAL, people = real ? ['Du'].concat((window.EC_USERS || []).filter(x => !x.ich).map(x => x.kuerzel)) : ['Du', 'T. Brandt', 'L. Wagner', 'S. Keller', 'M. Yilmaz'];
      const projs = ['Ohne Projekt'].concat((s.uprojs || []).filter(u => !Object.assign({}, (s.psetBy || {})[u.key]).archived).map(u => u.name)).concat(real ? [] : Object.values(PNAME_OF));
      return { open: true, toggle: () => this.setState({ mtF: null, mtMsg: '' }), title: F.title, setTitle: inp('title'), day: F.day, setDay: inp('day'), time: F.time, setTime: inp('time'), agenda: F.agenda, setAgenda: inp('agenda'), extern: F.extern || '', setExtern: inp('extern'),
        projs: projs.slice(0, 20).map(p => chip(F.proj === p, p, () => setF({ proj: p }))), people: people.slice(0, 40).map(n => chip(F.who.includes(n), (F.who.includes(n) ? '✓ ' : '+ ') + n, () => (n === 'Du' ? null : setF({ who: F.who.includes(n) ? F.who.filter(x => x !== n) : F.who.concat([n]) })))),
        save: () => { const G = this.state.mtF || {}; if (!(G.title || '').trim()) return this.setState({ mtMsg: 'Bitte einen Titel eingeben.' }); if (!/^\d{4}-\d\d-\d\d$/.test(G.day || '')) return this.setState({ mtMsg: 'Bitte einen Tag wählen.' });
          const id = 'mt' + Date.now().toString(36), ext = String(G.extern || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).map(x => x + ' (extern)');
          const m = { id, day: G.day, time: G.time || '09:00', title: G.title.trim(), proj: G.proj || 'Ohne Projekt', who: (G.who || ['Du']).concat(ext), agenda: String(G.agenda || '').split('\n').map(x => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean), notes: '' };
          this.setState({ mtgBy: Object.assign({}, this.state.mtgBy, { [id]: m }), mtF: null, mtSel: id, mtMsg: 'Besprechung „' + m.title + '“ am ' + fmt(D(m.day)) + ' ' + m.time + ' angelegt' + (m.who.length > 1 ? '; ' + (m.who.length - 1) + ' Teilnehmer sehen sie in „Besprechungen“.' : '.') + ' ' + (window.ecDesktop ? 'Der Outlook-Termin öffnet sich zum Prüfen und Einladen.' : (((typeof EC_REAL !== 'undefined' && EC_REAL)) ? 'Den Outlook-Termin legt die Desktop-App an.' : 'Den Outlook-Termin legt das Cockpit an, sobald Outlook angebunden ist.')) }); if (window.ecDesktop && typeof ecMeetToOutlook === 'function') ecMeetToOutlook(m); } }; })();
    const mt = {
      new: mtNew, none: !MTG.length,
      list: MTG.map(m => { const on = m.id === mtCur.id, p2 = mtP[m.id], open = p2 ? p2.acts.filter(a => !a.task).length : 0;
        return { title: m.title, when: (m.day === TODAY_ISO ? 'heute ' : fmt(D(m.day)) + ' ') + m.time + (m.proj !== 'Ohne Projekt' ? ' · ' + m.proj : ''), pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
          status: !p2 ? (notesOf(m) ? 'Mitschrift vorhanden, noch kein Protokoll' : (m.day > TODAY_ISO ? 'Steht noch an · Tagesordnung bereit' : 'Noch keine Mitschrift')) : (p2.sent ? '✓ Protokoll versendet' : 'Protokoll im Entwurf') + (open ? ' · ' + open + ' Maßnahmen offen' : ''),
          stColor: p2 && p2.sent ? GREEN : (p2 ? '#A33F06' : t.muted), go: () => this.setState({ mtSel: m.id, mtMsg: '' }) }; }),
      hasMsg: !!s.mtMsg, msg: s.mtMsg || '',
      cur: { title: mtCur.title, when: fmt(D(mtCur.day)) + ' ' + mtCur.time, proj: mtCur.proj, people: mtCur.who.map(n => ({ name: n, ini: ecIni(n.replace(' (extern)', '')), av: ecAv(n, '#5C5C5C') })),
        hasAgenda: mtCur.agenda.length > 0, agenda: mtCur.agenda, notes: notesOf(mtCur), ph: 'z. B. „Beschluss: …“, „Max prüft den Greifer bis Freitag“',
        setNotes: e => this.setState({ mtNotes: Object.assign({}, this.state.mtNotes, { [mtCur.id]: e && e.target ? e.target.value : '' }) }),
        ki: () => { if (!notesOf(mtCur).trim()) return this.setState({ mtMsg: 'Erst etwas mitschreiben, dann macht die KI daraus ein Protokoll.' }); if ((typeof EC_REAL !== 'undefined' && EC_REAL)) return ecKiProt(this, mtCur, notesOf(mtCur), parseProt(mtCur), prot, (pr, msg) => setProt(mtCur.id, pr, msg), addDaysIso(mtCur.day, 7)); const pr = parseProt(mtCur); const keep = prot ? prot.acts.filter(a => a.task) : [];
          setProt(mtCur.id, Object.assign(pr, { acts: keep.concat(pr.acts.filter(a => !keep.some(k => k.text === a.text))) }), '✨ Protokoll erstellt: ' + pr.dec.length + ' Beschlüsse, ' + pr.acts.length + ' Maßnahmen, ' + pr.info.length + ' Informationen. Prüfe Wer und Bis, dann als Aufgaben anlegen.'); },
        addAct: () => { const p0 = prot || { dec: [], info: [], acts: [], sent: false }; setProt(mtCur.id, Object.assign({}, p0, { acts: p0.acts.concat([{ text: '', who: 'Du', due: addDaysIso(mtCur.day, 7), task: null }]) }), ''); },
        hasProt: !!prot, hasDec: !!prot && prot.dec.length > 0, dec: prot ? prot.dec : [], hasInfo: !!prot && prot.info.length > 0, info: prot ? prot.info : [],
        acts: (prot ? prot.acts : []).map((a, ai) => { const upd = patch => { const p0 = this.state.mtProt[mtCur.id]; const acts = p0.acts.map((z, k) => (k === ai ? Object.assign({}, z, patch) : z)); setProt(mtCur.id, Object.assign({}, p0, { acts })); };
          return { text: a.text, who: a.who, due: a.due, open: !a.task, done: !!a.task, setText: e => upd({ text: e && e.target ? e.target.value : '' }), setDue: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) upd({ due: v }); },
            whos: mtCur.who.concat(mtCur.who.includes(a.who) ? [] : [a.who]).map(n => ({ label: n === 'Du' ? 'ich' : n, pressed: a.who === n ? 'true' : 'false', ring: a.who === n ? accent : t.border, bg: a.who === n ? t.soft : t.surface, go: () => upd({ who: n }) })),
            create: () => { const id = mkTask(mtCur, a); upd({ task: id }); this.setState({ rev: (this.state.rev || 0) + 1, mtMsg: '„' + (a.text || 'Maßnahme') + '“ ist jetzt eine Aufgabe für ' + (/extern|Geschäftsführung/.test(a.who) ? 'dich (Erinnerung an ' + a.who + ')' : a.who) + ', fällig ' + fmt(D(a.due)) }); },
            del: () => { const p0 = this.state.mtProt[mtCur.id]; setProt(mtCur.id, Object.assign({}, p0, { acts: p0.acts.filter((z, k) => k !== ai) })); }, openTask: () => this.openTask(a.task, 'arbeit') }; }),
        allTasks: () => { const p0 = this.state.mtProt[mtCur.id]; if (!p0) return; let n = 0; const acts = p0.acts.map(a => { if (a.task) return a; n++; return Object.assign({}, a, { task: mkTask(mtCur, a) }); });
          this.setState({ rev: (this.state.rev || 0) + 1, mtProt: Object.assign({}, this.state.mtProt, { [mtCur.id]: Object.assign({}, p0, { acts }) }), mtMsg: n ? n + ' Aufgaben angelegt. Alle Beteiligten haben sie sofort in Meine Arbeit, im Projekt ohne Annahme.' : 'Alle Maßnahmen sind schon Aufgaben.' }); },
        canProj: !!PK_OF[mtCur.proj], toProj: () => { const p0 = this.state.mtProt[mtCur.id], pk = PK_OF[mtCur.proj]; if (!p0 || !pk) return; const day = fmt(D(mtCur.day)), src = mtCur.title + ' ' + day;
          const OP = ((this.state.oplBy || {})[pk]) || OPL_SEED[pk] || [], DC = ((this.state.decBy || {})[pk]) || DEC_SEED[pk] || [];
          const nOP = p0.acts.filter(a => !a.task && a.text && !OP.some(o => o.t === a.text)).map((a, i) => ({ id: 'OP-' + String(OP.length + i + 1).padStart(2, '0'), t: a.text, who: a.who, due: a.due, st: 'offen', src }));
          const nDC = p0.dec.filter(d => !DC.some(x => x.t === d)).map((d, i) => ({ id: 'E-' + String(DC.length + i + 1).padStart(2, '0'), t: d, why: '', by: mtCur.who.slice(0, 3).join(', '), d: day, src }));
          this.setState({ oplBy: Object.assign({}, this.state.oplBy, { [pk]: OP.concat(nOP) }), decBy: Object.assign({}, this.state.decBy, { [pk]: DC.concat(nDC) }), mtMsg: nOP.length + ' offene Punkte und ' + nDC.length + ' Entscheidungen in „' + mtCur.proj + '“ übernommen (Reiter Offene Punkte).' + (!nOP.length && !nDC.length ? ' Alles war schon drin.' : '') }); },
        word: () => { this.setState({ mtMsg: 'Word-Datei wird erzeugt …' }); this.wordGo('mtg', this.mtgDoc(mtCur, this.state.mtProt[mtCur.id]), 'mtMsg'); },
        send: () => { const p0 = this.state.mtProt[mtCur.id]; setProt(mtCur.id, Object.assign({}, p0, { sent: true }), 'Protokoll würde an ' + (mtCur.who.length - 1) + ' Teilnehmer gemailt und unter ' + (mtCur.proj === 'Ohne Projekt' ? 'Meine Dokumente' : 'Projekt › Dokumente') + ' abgelegt. (Vorschau: simuliert, hier ist kein Outlook angebunden.)'); } } };
