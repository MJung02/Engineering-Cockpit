
    // Projektantrag: Einreichen (Mitarbeiter) und Zuteilen (Chef)
    const AS = ['Idee', 'Einordnung', 'Aufwand und Termin', 'Prüfen und einreichen'];
    const aSteps = AS.map((label, i) => { const n = i + 1, on = s.aStep === n, dn = s.aStep > n; return { label, num: dn ? '✓' : String(n), bg: dn ? GREEN : (on ? accent : t.surface2), fg: dn || on ? '#FFFFFF' : t.muted, fw: on ? 700 : 500, current: on ? 'step' : 'false', go: () => this.setState({ aStep: n }) }; });
    const aIs = { s1: s.aStep === 1, s2: s.aStep === 2, s3: s.aStep === 3, s4: s.aStep === 4 };
    const opt = (cur, i, label, key) => ({ label, pressed: cur === i ? 'true' : 'false', ring: cur === i ? accent : t.border, bg: cur === i ? t.soft : t.surface, go: () => this.setState({ [key]: i }) });
    const CLAR = ['klar und abgestimmt', 'teilweise klar', 'noch unklar'], TECH = ['bekannt', 'teilweise neu', 'völlig neu'];
    const EFF = ['bis 80 h', '80 bis 300 h', '300 bis 1000 h', 'über 1000 h'], STARTS = ['Januar 2027', 'Februar 2027', 'März 2027'];
    const aClar = CLAR.map((l, i) => opt(s.aClar, i, l, 'aClar'));
    const aTech = TECH.map((l, i) => opt(s.aTech, i, l, 'aTech'));
    const zoneA = s.aClar === 2 && s.aTech === 2 ? 'chaotisch' : (s.aClar === 2 || s.aTech === 2 ? 'komplex' : (s.aClar + s.aTech === 0 ? 'einfach' : 'kompliziert'));
    const ZA = { einfach: ['Einfach', 'Gantt (Wasserfall)', 'Stufe 1 bis 2: Aufgabenliste mit Meilensteinen reicht.'], kompliziert: ['Kompliziert', 'Gantt (Wasserfall) mit Quality Gates oder V-Modell', 'Stufe 3: Gantt, Gates und Risiken.'], komplex: ['Komplex', 'Scrum', 'Stufe 3: Backlog, Sprints und Reviews.'], chaotisch: ['Chaotisch', 'erst Machbarkeitsstudie, dann Scrum', 'Stufe 2: kurze Studie mit festem Zeitrahmen.'] }[zoneA];
    const aZone = { name: ZA[0], model: ZA[1], text: ZA[2] };
    const aTeams = CAP_TEAMS.map(([tk, tn]) => { const on = !!s.aTeams[tk]; return { label: tn, mark: on ? '✓ ' : '', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => { const o = Object.assign({}, s.aTeams); o[tk] = !o[tk]; this.setState({ aTeams: o }); } }; });
    const aEff = EFF.map((l, i) => opt(s.aEff, i, l, 'aEff'));
    const aStart = STARTS.map((l, i) => opt(s.aStartI, i, l, 'aStartI'));
    const capNow = capFill(((typeof EC_REAL !== 'undefined' && EC_REAL) ? ecPorder(this) : s.porder).map(k => PORTK[k]).filter(Boolean));
    const aCap = CAP_TEAMS.filter(([tk]) => s.aTeams[tk]).map(([tk, tn, n]) => { const f = capNow.free[tk]; return { name: tn, text: f >= 0 ? f + ' h/Woche frei' : 'schon ' + (-f) + ' h/Woche überplant', color: f > 0 ? GREEN : RED, w: pct(Math.max(0, f) / (n * PLAN_H) * 100) }; });
    const aSum = [['Titel', (s.aForm || {}).titel || '(noch ohne Titel)'], ['Einordnung', aZone.name + ': ' + aZone.model], ['Themen', s.aThemeSel.map((k, j) => TH[k].name + (j === 0 ? ' (Hauptthema)' : '')).join(', ') || 'noch keine gewählt'], ['Bereiche', CAP_TEAMS.filter(([tk]) => s.aTeams[tk]).map(c => c[1]).join(', ') || 'noch keine gewählt'], ['Aufwand', EFF[s.aEff]], ['Wunschstart', STARTS[s.aStartI]], ['Geht an', '' + (window.EC_CHEF || 'Geschäftsleitung') + ', dein Chef']].map(([k, v]) => ({ k, v }));
    const aF = (() => { const F = s.aForm || {}, o = {}; ['titel', 'anlass', 'ziel', 'nutzen'].forEach(k => { o[k] = F[k] || ''; o['set_' + k] = e => this.setState({ aForm: Object.assign({}, this.state.aForm, { [k]: e && e.target ? e.target.value : '' }) }); }); return o; })();
    const aLast = s.aStep === 4;
    const aNext = { label: aLast ? 'Einreichen' : 'Weiter', go: () => (aLast ? ((typeof EC_REAL !== 'undefined' && EC_REAL) ? this.antragSubmit({ zone: aZone.name + ': ' + aZone.model, themen: s.aThemeSel.map(k => TH[k].name), bereiche: CAP_TEAMS.filter(([tk]) => s.aTeams[tk]).map(c => c[1]), aufwand: EFF[s.aEff], start: STARTS[s.aStartI] }) : this.setState({ aSent: true, screen: 'projekte', aStep: 1, aMsg: '' })) : (s.aStep === 1 && (typeof EC_REAL !== 'undefined' && EC_REAL) && !((s.aForm || {}).titel || '').trim() ? this.setState({ aMsg: 'Bitte einen Titel eingeben.' }) : this.setState({ aStep: s.aStep + 1, aMsg: '' }))) };
    const aBack = { op: s.aStep === 1 ? '0.4' : '1', go: () => { if (s.aStep > 1) this.setState({ aStep: s.aStep - 1 }); } };
    const stepRow = (cur, labels) => labels.map((l, i) => ({ label: l, bg: i < cur ? GREEN : (i === cur ? accent : t.surface2), fg: i <= cur ? '#FFFFFF' : t.muted, arrow: i === labels.length - 1 ? 'none' : 'inline' }));
    const myAntraege = [];
    if ((typeof EC_REAL !== 'undefined' && EC_REAL)) Object.values(s.antraege || {}).filter(a => a && a.von === 'Du').sort((x, y) => String(y.am).localeCompare(String(x.am))).forEach(a => {
      const st = a.status, idx = { eingereicht: 1, rueckfrage: 1, bewertung: 1, genehmigt: 3, abgelehnt: 2 }[st] || 1, key = 'ma:' + a.id;
      myAntraege.push({ name: a.titel, sub: 'Eingereicht ' + (a.am ? a.am.slice(8, 10) + '.' + a.am.slice(5, 7) + '.' + a.am.slice(0, 4) : '') + ' · ' + ({ eingereicht: 'bei ' + a.an, bewertung: 'bei ' + a.an, rueckfrage: 'Rückfrage von ' + a.an, genehmigt: 'genehmigt', abgelehnt: 'abgelehnt' }[st] || st),
        steps: stepRow(idx, ['Eingereicht', st === 'rueckfrage' ? 'Rückfrage' : 'In Bewertung', st === 'abgelehnt' ? 'Abgelehnt' : (st === 'genehmigt' ? 'Genehmigt' : 'Entscheidung'), 'Projekt angelegt']),
        note: st === 'rueckfrage' ? 'Rückfrage von ' + a.an + ': „' + (a.frage || '') + '“' : (st === 'genehmigt' ? 'Genehmigt von ' + a.an + '. Das Projekt „' + a.titel + '“ steht unter Projekte, du bist Projektleitung.' : (st === 'abgelehnt' ? 'Abgelehnt von ' + a.an + (a.grund ? ': „' + a.grund + '“' : '.') : (a.antwort ? 'Deine Antwort: „' + a.antwort + '“. Der Antrag ist wieder in Bewertung.' : a.an + ' ist benachrichtigt. Bei jeder Änderung bekommst du eine Nachricht.'))),
        noteColor: st === 'rueckfrage' ? accentText : (st === 'abgelehnt' ? RED : t.muted), hasNote: true, canAnswer: st === 'rueckfrage' && s.cmpOpen !== key, answer: openCmp(key),
        cmp: cmp(key, { title: 'Deine Antwort an ' + a.an, ph: 'Antwort auf die Rückfrage', send: 'Antwort senden', chips: [], onSend: v => this.setState({ antraege: Object.assign({}, this.state.antraege, { [a.id]: Object.assign({}, a, { status: 'bewertung', antwort: v }) }) }) }) }); });
    if (s.aSent && !(typeof EC_REAL !== 'undefined' && EC_REAL)) myAntraege.push({ name: 'Schnellwechsel-Greifer Roboterzelle L3', sub: 'Eingereicht heute · bei ' + (window.EC_CHEF || 'Geschäftsleitung') + '', steps: stepRow(1, ['Eingereicht', 'In Bewertung', 'Entscheidung', 'Projekt angelegt']), note: '' + (window.EC_CHEF || 'Geschäftsleitung') + ' ist benachrichtigt. Bei jeder Änderung bekommst du eine Nachricht.', noteColor: t.muted, hasNote: true, canAnswer: false, answer: () => {}, cmp: noCmp });
    if (!(typeof EC_REAL !== 'undefined' && EC_REAL)) myAntraege.push({ name: 'Energiemonitoring Druckluft Halle 1', sub: 'Eingereicht 21.10.2026 · bei ' + (window.EC_CHEF || 'Geschäftsleitung') + '', steps: stepRow(1, ['Eingereicht', s.aAnswered ? 'In Bewertung' : 'Rückfrage', 'Entscheidung', 'Projekt angelegt']),
      note: s.aAnswered ? 'Deine Antwort: „' + s.aAnswered + '“. Der Antrag ist wieder in Bewertung.' : 'Rückfrage von ' + (window.EC_CHEF || 'Geschäftsleitung') + ': „Welche Einsparung erwartest du pro Jahr?“', noteColor: s.aAnswered ? t.muted : accentText, hasNote: true, canAnswer: !s.aAnswered && s.cmpOpen !== 'ma:etd', answer: openCmp('ma:etd'), cmp: cmp('ma:etd', { title: 'Deine Antwort an ' + (window.EC_CHEF || 'Geschäftsleitung') + '', ph: 'Eigene Antwort schreiben, z. B. Einsparung, Annahmen, Quelle', chips: ['ca. 10.000 € pro Jahr', 'ca. 18.000 € pro Jahr', 'noch nicht bezifferbar, Messung läuft bis 30.11.', 'Rechnung hänge ich an'], send: 'Antwort senden', err: 'Bitte eine Antwort schreiben oder einen Vorschlag anklicken.', onSend: v => this.setState({ aAnswered: v }) }) });
    if (!(typeof EC_REAL !== 'undefined' && EC_REAL)) myAntraege.push({ name: 'Ersatzteillager digital', sub: 'Eingereicht 02.10.2026 · genehmigt 02.11.2026', steps: stepRow(4, ['Eingereicht', 'In Bewertung', 'Genehmigt', 'Projekt angelegt']), note: 'Projektleitung D. Petrov, Start 01.12.2026.', noteColor: t.muted, hasNote: true, canAnswer: false, answer: () => {}, cmp: noCmp });

    const ztS = s.zt, baseOrder = s.porder.filter(k => k !== 'tl3');
    const insAt = (arr, r) => { const o = arr.slice(); o.splice(r - 1, 0, 'tl3'); return o; };
    const capBase = capFill(baseOrder.map(k => PORTK[k])), capIns = capFill(insAt(baseOrder, ztS.rank).map(k => PORTK[k]));
    const losers = baseOrder.filter(k => (capIns.gap[k] || 0) > (capBase.gap[k] || 0)).map(k => PORTK[k].name + ' ' + ((capIns.gap[k] || 0) - (capBase.gap[k] || 0)) + ' h');
    const g3 = capIns.gap.tl3 || 0;
    const zchip = (on, label, sub, patch) => ({ label, sub, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => this.setState({ zt: Object.assign({}, ztS, patch) }) });
    const zt = {
      show: sel.id === 'i3' && s.ztOpen && !s.result.i3, done: sel.id === 'i3' && s.tl3,
      pls: [['M. Yilmaz', 'Antragsteller · KW 47: 68 %'], ['J. Novak', 'KW 47: 74 %'], ['S. Keller', 'KW 47: 92 %']].map(([n, sub]) => zchip(ztS.pl === n, n, sub, { pl: n })),
      koDues: [['2026-12-18', 'in 5 Wochen · 18.12.'], ['2027-01-15', '15.01.2027 (empfohlen, 2 Wochen vor Start)'], ['2027-01-29', '29.01.2027 (letzte Woche vor Start)']].map(([d, l]) => zchip((ztS.koDue || '2027-01-15') === d, l, '', { koDue: d })),
      handover: 'Wie das Projekt umgesetzt wird, entscheidet ' + ztS.pl + ' als Projektleitung im Kick-off: Vorgehensmodell (Vorschlag aus dem Antrag: Scrum, komplex), Vorlage, User Stories, Erfolgsfaktoren und Abnahmekriterien. Bis dahin hat das Projekt den Status „Kick-off ausstehend“.',
      createLabel: 'Genehmigen und ' + ztS.pl + ' beauftragen',
      goKickoff: () => this.setState({ screen: 'kickoff', panel: null }),
      ranks: baseOrder.concat([null]).map((k, i) => zchip(ztS.rank === i + 1, String(i + 1), k ? 'vor ' + PORTK[k].code : 'zuletzt', { rank: i + 1 })),
      capTitle: g3 ? '! Auf Priorität ' + ztS.rank + ' fehlen der Teileerkennung ' + g3 + ' h/Woche' : '✓ Auf Priorität ' + ztS.rank + ' ist der Bedarf gedeckt', capColor: g3 ? RED : GREEN,
      capText: 'Bedarf: Automatisierung 20 h und Softwareentwicklung 15 h pro Woche. ' + (losers.length ? 'Dafür verlieren Kapazität: ' + losers.join(', ') + ' pro Woche.' : 'Kein anderes Projekt verliert Kapazität.'),
      create: () => { const due = ztS.koDue || '2027-01-15'; const tid = this.quickTask({ title: 'Kick-off Teileerkennung Linie 3 planen und durchführen (Pflicht)', proj: 'Ohne Projekt', owner: ztS.pl, due });
        this.setState({ tl3: true, ztOpen: false, porder: insAt(baseOrder, ztS.rank), ko: Object.assign({}, KO0, { pl: ztS.pl, due, task: tid }),
          result: Object.assign({}, s.result, { i3: 'Genehmigt: Teileerkennung Linie 3 · Projektleitung ' + ztS.pl + ' · Priorität ' + ztS.rank + ' · Start 01.02.2027. ' + ztS.pl + ' plant den Kick-off bis ' + fmt(D(due)) + D(due).getFullYear() + ' und legt dort das Vorgehen fest.' }) }); },
      cancel: () => this.setState({ ztOpen: false }),
      goPortfolio: () => this.setState({ screen: 'berichte', rview: 'portfolio', rFilter: 'alle', panel: null })
    };
