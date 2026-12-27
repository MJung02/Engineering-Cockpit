
    // Akte am Objekt: Überblick, Doku, Dateien, Zeiten, Kosten
    const akKind = pan && (pan.kind === 'task' || pan.kind === 'node') ? pan.kind : (pan && pan.kind === 'story' ? 'task' : null);   // die Story der Beispieldaten hängt an ihrer Aufgabe rt<Story>
    const akId = pan ? (pan.kind === 'story' ? 'rt' + pan.id : pan.id) : '';
    const akObj = akKind === 'task' ? TASK[akId] : (akKind === 'node' ? NODE[pan.id] : null);
    const akKey = akObj ? akKind[0] + ':' + akId : '__';
    const akPk = akKind === 'task' ? this.pkOf(akObj) : (akKind === 'node' ? this.pkOfNode(pan.id) : 'sm42');
    const AK0 = AKTE_SEED[akKey] || {};
    const akCur = () => Object.assign({ doku: [], files: [], times: [], inv: [] }, (this.state.akte || {})[akKey] || {});
    const akAll = k => (AK0[k] || []).concat(akCur()[k]);
    const akFiles = akAll('files').slice().reverse(), akVi = s.akView && s.akView.key === akKey && akFiles[s.akView.i] ? s.akView.i : -1;
    const akViewV = (() => { if (akVi < 0) return { on: false };
      const [ext, name, size, who, when] = akFiles[akVi], url = FILE_URL[name] || '', isImg = ext === 'IMG', isPdf = ext === 'PDF', go = d => () => this.setState({ akView: { key: akKey, i: (akVi + d + akFiles.length) % akFiles.length } });
      const docTitle = name.replace(/\.[a-z]+$/i, '').replace(/_/g, ' ');
      return { on: true, name, pos: (akVi + 1) + ' von ' + akFiles.length, prev: go(-1), next: go(1), close: () => this.setState({ akView: null }), url, hasUrl: !!url, noUrl: !url,
        realImg: !!url && isImg, realPdf: !!url && isPdf, mockImg: !url && isImg, mockPdf: !url && isPdf, noPrev: !isImg && !isPdf,
        caption: size + ' · hochgeladen von ' + who + ', ' + when, docTitle, lines: ['92%', '100%', '85%', '96%', '60%', '100%', '88%', '74%', '95%', '40%'],
        note: (/Anmerkung|Review|Stromlauf/i.test(name) ? 'Anmerkung ' + who + ': Schutztürkreis K3 und K7 prüfen.' : 'Seite 1 von ' + (2 + (name.length % 5))),
        download: () => this.setState({ akMsg: '„' + name + '“ würde jetzt heruntergeladen. (Vorschau: Beispieldatei, im fertigen Cockpit kommt sie aus der Dokumentenablage.)' }),
        hint: url ? 'Echte Datei aus deinem Upload, nur in diesem Browser.' : 'Beispieldatei: Die Vorschau ist im Entwurf nachgebildet. Dateien, die du über „Datei wählen …“ hochlädst, zeigt die Vorschau echt an. Im fertigen Cockpit öffnen PDFs und Bilder direkt hier, Office-Dateien in Word oder Excel Online.' }; })();
    const setAk = (k, item, msg, extra) => { const cur = akCur(); cur[k] = cur[k].concat([item]); this.setState(Object.assign({ akte: Object.assign({}, this.state.akte, { [akKey]: cur }), akMsg: msg }, extra || {})); };
    const rtTyp = ecPanelTyp(pan), rtKeys = rtTyp ? ecPanelKeys(rtTyp, pan) : [], rtAct = rtTyp ? ecPanelAktiv(s, rtTyp, rtKeys) : 'details';
    const akSub = akObj ? rtAct : 'details';
    const pk3 = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
    const akTitle = akObj ? (akObj.title || akObj.name) : '';
    const DOKC = { Notiz: '#5C5C5C', Protokoll: '#0F6CBD', Entscheidung: '#5B2D90', Messwert: '#0E7A6E', Abnahme: GREEN };
    const DOKCH = { Notiz: ['Mit Lieferant telefoniert', 'Nächster Schritt:'], Protokoll: ['Teilnehmer:', 'Ergebnis:', 'Offene Punkte:'], Entscheidung: ['Entschieden:', 'Begründung:', 'Alternativen:'], Messwert: ['Drehmoment Nm:', 'Temperatur °C:', 'Toleranz eingehalten'], Abnahme: ['Ohne Mängel abgenommen', 'Mit Restpunkten:', 'Unterschrift Kunde liegt vor'] };
    const EXTC = { PDF: '#A4262C', IMG: '#33691E', DOC: '#2B5797', XLS: '#107C10' };
    const tList = akAll('times'), tSum = tList.reduce((a, x) => a + x[2], 0);
    const akEst = akKind === 'task' ? estOf0(akObj) : (akObj ? ((akObj.tasks || []).reduce((a, id) => a + estOf0(TASK[id]), 0) || akObj.est || 8) : 0);
    const memA = (PMEMBERS[akPk] || []).map(m => m[0]).filter(n2 => n2 !== 'Kunde');
    const nCo = akKind === 'node' ? ((s.nodeCo || {})[pan.id] || []) : [];
    const invAll = akAll('inv'), invSum = invAll.reduce((a, x) => a + x[1], 0);
    const amtNum = parseFloat(String(s.akAmt || '').replace(/\./g, '').replace(',', '.')) || 0;
    const fmtE = v => v.toLocaleString('de-DE', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
    const akEstSet = v => { if (akKind !== 'task') return; v = Math.max(0.5, Math.min(999, Math.round((+v || 0) * 2) / 2)); delete EST[akObj.id]; akObj.est = v; this.setState({ rev: (s.rev || 0) + 1, akMsg: 'Schätzung jetzt ' + v.toLocaleString('de-DE') + ' h. Kapazität und Mein Tag rechnen neu.' }); };
    const ak = {
      descShown: akObj && akObj.desc ? akObj.desc : 'Noch keine Beschreibung. Mit ✎ schreiben.', descText: akObj ? (akObj.desc || '') : '', descEditing: !!akObj && s.descEdit === akKey, descView: !(akObj && s.descEdit === akKey),
      descStart: () => this.setState({ descEdit: akKey }), descDone: () => this.setState({ descEdit: null, akMsg: 'Beschreibung gespeichert.' }),
      descSet: e => { if (!akObj) return; akObj.desc = e && e.target ? e.target.value : akObj.desc; this.setState({ rev: (this.state.rev || 0) + 1 }); },
      has: !!akObj, details: akSub === 'details', doku: akSub === 'doku', dateien: akSub === 'dateien', zeit: akSub === 'zeit', kosten: akSub === 'kosten', verlauf: akSub === 'verlauf',
      hist: ((s.hist || {})[akKey] || HIST_SEED[akKey] || []).slice().reverse().map(([when, who, field, old, nw]) => ({ when, who, field, old: old || '–', nw: nw || '–', ini: ecIni(who), av: ecAv(who, '#5C5C5C') })), noHist: !((s.hist || {})[akKey] || HIST_SEED[akKey] || []).length,
      hasMsg: !!s.akMsg, msg: s.akMsg || '',
      // Doku
      dokuTypes: Object.keys(DOKC).map(k => pk3(s.akTyp === k, k, () => this.setState({ akTyp: k }))),
      dokuList: akAll('doku').slice().reverse().map(([typ, who, when, text]) => ({ typ, who, when, text, ini: ecIni(who), av: ecAv(who, '#5C5C5C'), typBg: DOKC[typ] || t.strong })), noDoku: akAll('doku').length === 0,
      dokuCmp: akObj ? cmp('dk:' + akKey, { always: true, title: 'Neuer Eintrag: ' + s.akTyp, ph: 'Was ist passiert, was wurde festgelegt, welche Werte …', chips: DOKCH[s.akTyp] || [], send: 'Speichern', err: 'Bitte etwas eintragen.',
        onSend: v => setAk('doku', [s.akTyp, 'Du', 'heute 09:15', v], s.akTyp + ' gespeichert. Steht auch im Projekt-Logbuch, verknüpft mit „' + akTitle + '“.') }) : noCmp,
      // Dateien und Fotos
      files: akFiles.map(([ext, name, size, who, when], fi) => ({ ext: ext === 'IMG' ? '📷' : ext, name, sub: size + ' · ' + who + ' · ' + when, bg: EXTC[ext] || '#5C5C5C', big: ext === 'IMG' ? '64px' : '40px', open: () => this.setState({ akView: { key: akKey, i: fi } }) })), noFiles: akAll('files').length === 0,
      view: akViewV,
      addPhoto: () => setAk('files', ['IMG', 'Foto_13-11_09' + String(10 + akAll('files').length) + '.jpg', '2,1 MB', 'Du', 'heute'], 'Foto hochgeladen. Am Handy öffnet der Knopf direkt die Kamera.'),
      addDoc: () => setAk('files', ['PDF', 'Dokument_' + (akAll('files').length + 1) + '.pdf', '340 KB', 'Du', 'heute'], 'Abgelegt. Die Datei steht auch unter Projekt › Dokumente, verknüpft mit „' + akTitle + '“.'),
      pickFile: e => { const f = e && e.target && e.target.files && e.target.files[0]; if (!f) return; const ext = /\.(jpe?g|png|heic|gif)$/i.test(f.name) ? 'IMG' : (/\.pdf$/i.test(f.name) ? 'PDF' : (/\.xlsx?$/i.test(f.name) ? 'XLS' : 'DOC'));
        try { if (typeof URL !== 'undefined' && URL.createObjectURL) FILE_URL[f.name] = URL.createObjectURL(f); } catch (er) {}
        setAk('files', [ext, f.name, Math.max(1, Math.round((f.size || 1024) / 1024)).toLocaleString('de-DE') + ' KB', 'Du', 'heute'], '„' + f.name + '“ hochgeladen. Mit „Ansehen“ öffnest du die Vorschau.', { akView: { key: akKey, i: 0 } }); },
      // Zeiten
      estLabel: (Math.round(akEst * 10) / 10).toLocaleString('de-DE') + ' h', bookedLabel: (Math.round(tSum * 100) / 100).toLocaleString('de-DE') + ' h',
      bookedW: pct(Math.min(100, akEst ? tSum / akEst * 100 : 0)), bookedBg: tSum > akEst ? RED : accent,
      estNote: tSum > akEst ? 'Mehr gebucht als geschätzt. Schätzung anpassen oder Grund dokumentieren.' : 'Noch ' + (Math.round((akEst - tSum) * 10) / 10).toLocaleString('de-DE') + ' h bis zur Schätzung.',
      estEditable: akKind === 'task', estFixed: akKind === 'node', estFixedNote: 'Summe der Aufgaben dieses Meilensteins. Schätzung an den Aufgaben ändern.',
      estVal: akEst, estInput: e => { const v = parseFloat(String(e && e.target ? e.target.value : '').replace(',', '.')); if (v > 0) akEstSet(v); },
      estMinus: () => akEstSet(akEst - 0.5),
      estPlus: () => akEstSet(akEst + 0.5),
      times: tList.slice().reverse().map(([day, who, h, note]) => ({ day, who, h: h.toLocaleString('de-DE') + ' h', note: note || '–', ini: ecIni(who), av: ecAv(who, '#5C5C5C') })), noTimes: tList.length === 0,
      tHours: [0.5, 1, 1.5, 2, 3, 4].map(h => pk3(s.akH === h, h.toLocaleString('de-DE') + ' h', () => this.setState({ akH: h }))),
      tDays: [['heute', 'heute ' + TODAY_DM + ''], ['gestern', 'Do 12.11.'], ['mi', 'Mi 11.11.']].map(([k, l]) => pk3(s.akD === k, l, () => this.setState({ akD: k }))),
      tWho: (akPk === 'sm42' ? ['Du'].concat(memA.filter(n2 => n2 !== 'Du')) : ['Du']).map(n2 => pk3(s.akWho === n2, n2, () => this.setState({ akWho: n2 }))), tWhoNote: akPk === 'sm42' ? 'Als Projektleitung kannst du auch für andere buchen (z. B. nachgetragen).' : '',
      timeCmp: akObj ? cmp('tm:' + akKey, { always: true, optional: true, title: 'Notiz zur Buchung (freiwillig)', ph: 'Was hast du gemacht?', chips: ['Recherche', 'Abstimmung', 'Umsetzung', 'Test', 'Doku'], send: 'Zeit buchen',
        onSend: v => setAk('times', [({ heute: TODAY_DM, gestern: '12.11.', mi: '11.11.' })[s.akD], s.akWho, s.akH, v], s.akH.toLocaleString('de-DE') + ' h für ' + (s.akWho === 'Du' ? 'dich' : s.akWho) + ' gebucht. Erscheint im Wochenzettel ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '.') }) : noCmp,
      // Kosten und Rechnungen
      invList: invAll.slice().reverse().map(([sup, amount, kind, status, note]) => ({ sup, amount: fmtE(amount), kind, status, note, stBg: /freigegeben|bezahlt/.test(status) ? GREEN : (/bei /.test(status) ? '#8764B8' : t.strong) })), noInv: invAll.length === 0,
      invSum: invAll.length ? 'Summe an diesem Objekt: ' + fmtE(invSum) : '',
      ...(() => { const q = (s.akSupQ || '').trim().toLowerCase(), all = SUPPLIERS.concat((s.supAdd || []).map(n2 => [n2, 'neu', 'vom Einkauf noch zu prüfen']));
        const used = ['Würth', 'Bosch Rexroth', 'Festo'], hits = q ? all.filter(x => x[0].toLowerCase().indexOf(q) >= 0 || x[1].indexOf(q) >= 0 || x[2].toLowerCase().indexOf(q) >= 0).slice(0, 12) : all.filter(x => used.includes(x[0]) || x[0] === s.akSup);
        const sel = all.find(x => x[0] === s.akSup) || [s.akSup, 'neu', ''];
        return { sups: hits.map(([n2, nr, what]) => Object.assign(pk3(s.akSup === n2, n2, () => this.setState({ akSup: n2, akSupQ: '' })), { title: 'Kreditor ' + nr + ' · ' + what })),
          supQ: s.akSupQ || '', setSupQ: e => this.setState({ akSupQ: e && e.target ? e.target.value : '' }), supSel: s.akSup, supInfo: sel[1] === 'neu' ? 'neuer Lieferant, Einkauf legt die Stammdaten an' : 'Kreditor ' + sel[1] + ' · ' + sel[2],
          supHead: q ? (hits.length ? hits.length + ' Treffer in ' + all.length + ' Lieferanten aus SAP' : 'Kein Treffer in den ' + all.length + ' Lieferanten aus SAP.') : 'Zuletzt verwendet · Suche durchsucht alle ' + all.length + ' Lieferanten aus SAP',
          supNew: !!q && !all.some(x => x[0].toLowerCase() === q), supAdd: () => { const n2 = (this.state.akSupQ || '').trim(); if (!n2) return; this.setState({ supAdd: (this.state.supAdd || []).concat([n2]), akSup: n2, akSupQ: '', akMsg: '„' + n2 + '“ als neuer Lieferant übernommen. Der Einkauf prüft die Stammdaten, bevor die Rechnung bezahlt wird.' }); } }; })(),
      kinds: ['Material', 'Dienstleistung', 'Reisekosten', 'Werkzeug'].map(n2 => pk3(s.akKind === n2, n2, () => this.setState({ akKind: n2 }))),
      amt: s.akAmt || '', setAmt: e => this.setState({ akAmt: e && e.target ? e.target.value : '' }),
      amtChips: ['240', '1.480', '6.900'].map(v2 => pk3(s.akAmt === v2, v2 + ' €', () => this.setState({ akAmt: v2 }))),
      rule: 'Bis 5.000 € gibt die Projektleitung (' + (PL_OF[akPk] === 'Du' ? 'du' : PL_OF[akPk]) + ') frei, darüber ' + (window.EC_CHEF || 'Geschäftsleitung') + '. Danach geht die Rechnung an die Buchhaltung.' + (amtNum ? ' Dieser Betrag: ' + (amtNum > 5000 ? 'Freigabe durch ' + (window.EC_CHEF || 'Geschäftsleitung') + '.' : (PL_OF[akPk] === 'Du' ? 'gibst du selbst frei.' : 'Freigabe durch ' + PL_OF[akPk] + '.')) : ''),
      belegText: s.akBeleg ? '✓ Beleg angehängt: Rechnung_' + s.akSup.replace(/\s/g, '') + '.pdf' : 'Noch kein Beleg', belegColor: s.akBeleg ? GREEN : t.muted,
      addBeleg: () => this.setState({ akBeleg: true }),
      submitInv: () => { if (!amtNum) return this.setState({ akMsg: 'Bitte den Betrag eintragen.' }); if (!s.akBeleg) return this.setState({ akMsg: 'Bitte den Beleg anhängen: Foto oder PDF der Rechnung.' });
        const pl = PL_OF[akPk], status = amtNum > 5000 ? 'bei ' + (window.EC_CHEF || 'Geschäftsleitung') + '' : (pl === 'Du' ? 'freigegeben' : 'bei ' + pl), note = amtNum > 5000 ? 'über 5.000 €: Freigabe Bereichsleitung' : (pl === 'Du' ? 'von dir freigegeben, geht an die Buchhaltung' : 'Freigabe Projektleitung');
        const add = Object.assign({}, this.state.invAdd); add[akPk] = (add[akPk] || []).concat([[s.akSup + ' · ' + s.akKind, fmtE(amtNum) + ' · ' + akTitle, status === 'freigegeben' ? 'plan' : 'pruefung']]);
        if ((s.uprojs || []).some(u0 => u0.key === akPk)) { const pi = Object.assign({}, this.state.pInv); pi[akPk] = (pi[akPk] || []).concat([{ id: 'iv' + Date.now().toString(36), sup: s.akSup, amt: amtNum, kind: s.akKind, where: akTitle, beleg: 'Rechnung_' + s.akSup.replace(/\s/g, '') + '.pdf', status: status === 'freigegeben' ? 'freigegeben' : status, appr: amtNum > 5000 ? (window.EC_CHEF || 'Geschäftsleitung') : (pl === 'Du' ? 'Du' : pl), date: fmt(TODAY) }]); this.setState({ pInv: pi }); }
        setAk('inv', [s.akSup, amtNum, s.akKind, status, note], 'Rechnung über ' + fmtE(amtNum) + ' eingereicht: ' + note + '. Steht auch unter Projekt › Finanzen.', { akAmt: '', akBeleg: false, invAdd: add }); },
      // Beteiligte am Meilenstein
      nOwn: akKind === 'node' ? memA.concat(['Geschäftsführung', 'Kunde']).map(n2 => pk3(akObj.owner === n2, n2, () => { akObj.owner = n2; this.setState({ rev: (s.rev || 0) + 1, akMsg: n2 + ' ist jetzt verantwortlich für „' + akTitle + '“.' }); })) : [],
      nCo: akKind === 'node' ? memA.filter(n2 => n2 !== akObj.owner).map(n2 => { const on = nCo.includes(n2); return pk3(on, (on ? '✓ ' : '+ ') + n2, () => this.setState({ nodeCo: Object.assign({}, s.nodeCo, { [pan.id]: on ? nCo.filter(c2 => c2 !== n2) : nCo.concat([n2]) }), akMsg: on ? n2 + ' ist nicht mehr beteiligt.' : n2 + ' ist beteiligt und sieht den Meilenstein in Meine Arbeit.' })); }) : [],
      nCoText: akKind === 'node' ? (nCo.length ? 'Beteiligt: ' + nCo.join(', ') + '. Außerdem alle Bearbeiter der Aufgaben darunter.' : 'Nur die Bearbeiter der Aufgaben darunter.') : ''
    };
    if (pan && pan.kind === 'task') {
      const x = TASK[pan.id], ts = this.taskStatus(x), ms = x.ms ? NODE[x.ms] : null;
      p = Object.assign(p, {
        isTask: true, kindLabel: VTYP[ecArt(x)][0], title: x.title, chip: this.chip(ts, t, accent), dates: 'Fällig ' + fmt(D(x.due)) + '2026',
        crumbs: ms ? nodeCrumbs(ms.id).concat([{ label: ms.name, open: () => this.openNode(ms.id, pan.from) }]) : [{ label: x.proj, open: () => {} }],
        proj: x.proj, bucket: this.bucketName(x, this.bucketOf(x)), bucketBg: this.bucketColor(x, this.bucketOf(x)), prio: x.prio, prioBg: PRIO[x.prio], owner: this.ownerOf(x), desc: x.desc,
        hasMs: !!ms, msName: ms ? ms.name : '', msChip: ms ? this.chip(this.nodeStatus(ms), t, accent) : blankChip,
        openMs: () => ms && this.openNode(ms.id, pan.from), canJump: !!ms && !inPlanung, jump: () => ms && this.jumpTo(ms.id),
        doneLabel: this.isDone(x) ? 'Wieder öffnen' : 'Als erledigt markieren', toggleDone: () => this.toggleDone(x.id),
        ...(() => { const editable = !x.story && !x.kb, dn = this.isDone(x), propOpen = s.propOpen, bks = this.bucketsOf(this.pkOf(x)), curB = this.bucketOf(x);
          const lbs = (s.lbl || {})[x.id] || LBL_SEED[x.id] || [], setL = list => this.setState({ lbl: Object.assign({}, s.lbl, { [x.id]: list }) });
          const ck = (s.chk || {})[x.id] || (CHK_SEED[x.id] || []).map(([tt, d]) => ({ t: tt, d })), setC = list => this.setState({ chk: Object.assign({}, this.state.chk, { [x.id]: list }) }), nDone = ck.filter(c => c.d).length;
          const prop = (k, icon, label, value, dot, opts) => { const op = propOpen === k && !!opts; return { icon, label, value, dot: dot || 'transparent', dotDisp: dot ? 'inline-block' : 'none', open: op, openA: op ? 'true' : 'false', caret: opts ? (op ? '▴' : '▾') : '', cursor: opts ? 'pointer' : 'default',
            toggle: () => (opts ? this.setState({ propOpen: op ? null : k }) : null), opts: opts || [] }; };
          const L = s.lnk || LNK_SEED, LT = [['blockiert durch', 'blockiert'], ['blockiert', 'blockiert durch'], ['ist Vorgänger von', 'ist Nachfolger von'], ['ist Nachfolger von', 'ist Vorgänger von'], ['verwandt mit', 'verwandt mit'], ['Duplikat von', 'hat Duplikat']];
          const inv = ty => (LT.find(z => z[0] === ty) || [ty, ty])[1], lnkType = s.lnkType || 'blockiert durch', setL2 = obj => this.setState({ lnk: obj });
          const mine = (Array.isArray(L[x.id]) ? L[x.id] : []).map(([ty, o], i) => ({ ty, o, del: () => setL2(Object.assign({}, L, { [x.id]: (L[x.id] || []).filter((z, k) => k !== i) })) }));
          const theirs = []; Object.keys(L).forEach(k => (Array.isArray(L[k]) ? L[k] : []).forEach(([ty, o], i) => { if (o === x.id) theirs.push({ ty: inv(ty), o: k, del: () => setL2(Object.assign({}, L, { [k]: L[k].filter((z, j) => j !== i) })) }); }));
          const allL = mine.concat(theirs).filter(l => TASK[l.o]), blk = this.blockersOf(x.id), lq = (s.lnkQ || '').toLowerCase();
          const hits = lq.length >= 2 ? TASKS.filter(z => z.id !== x.id && !allL.some(l => l.o === z.id) && ((z.title || '').toLowerCase().indexOf(lq) >= 0 || this.kenn(z).toLowerCase().indexOf(lq) >= 0)).slice(0, 6) : [];
          const delAsk = s.delAsk === x.id;
          const gitL = ((s.git || {})[x.id] || []).slice(0, 8).map(g => ({ icon: g.art === 'pr' ? '⇄' : (g.art === 'branch' ? '⎇' : '●'), titel: g.titel || '', ref: g.ref || '', url: g.url || '', hatUrl: !!g.url, ohneUrl: !g.url, meta: [g.repo, g.autor, g.status].filter(Boolean).join(' · ') }));
          const lnkPart = { hasGit: gitL.length > 0, gitListe: gitL, hasKid: true, kid: this.kenn(x), copyLink: () => { const url = (typeof location !== 'undefined' ? location.origin + location.pathname : '') + '#' + this.kenn(x); let ok = false; try { if (typeof navigator !== 'undefined' && navigator.clipboard) { navigator.clipboard.writeText(url); ok = true; } } catch (er) { ok = false; } this.setState({ pMsg: ok ? 'Link kopiert: ' + url : 'Direkter Link: ' + url }); },
            lnks: allL.map(l => { const z = TASK[l.o], dn = this.isDone(z); return { type: l.ty, kid: this.kenn(z), title: z.title, strike: dn ? 'line-through' : 'none', color: /blockiert/.test(l.ty) ? (dn ? GREEN : RED) : accentText, open: () => this.openTask(z.id, pan.from), del: l.del }; }),
            lnkNone: allL.length === 0 && !s.lnkOpen, lnkOpen: !!s.lnkOpen, lnkBtn: s.lnkOpen ? 'Fertig' : '+ Verknüpfen', lnkToggle: () => this.setState({ lnkOpen: !s.lnkOpen, lnkQ: '' }),
            lnkBlocked: blk.length > 0, lnkBlockText: 'Blockiert durch ' + blk.map(o => this.kenn(TASK[o]) + ' „' + TASK[o].title + '“').join(', ') + '. Erst wenn das erledigt ist, kann es hier weitergehen.',
            lnkTypes: LT.filter(z => ['blockiert durch', 'blockiert', 'ist Vorgänger von', 'verwandt mit', 'Duplikat von'].includes(z[0])).map(([ty]) => ({ label: ty, pressed: lnkType === ty ? 'true' : 'false', ring: lnkType === ty ? accent : t.border, bg: lnkType === ty ? t.soft : t.surface, go: () => this.setState({ lnkType: ty }) })),
            lnkQ: s.lnkQ || '', setLnkQ: e => this.setState({ lnkQ: e && e.target ? e.target.value : '' }),
            lnkHits: hits.map(z => ({ kid: this.kenn(z), title: z.title, proj: z.proj, go: () => { setL2(Object.assign({}, L, { [x.id]: (L[x.id] || []).concat([[lnkType, z.id]]) })); this.logH('t:' + x.id, 'Verknüpfung', '', lnkType + ' ' + this.kenn(z)); this.setState({ lnkQ: '', pMsg: '„' + x.title + '“ ' + lnkType + ' „' + z.title + '“.' }); } })),
            delAsk, delIdle: !delAsk, delAskGo: () => this.setState({ delAsk: x.id }), delNo: () => this.setState({ delAsk: null }), delYes: () => this.trashTask(x.id) };
          const zsA = x.zs;
          return { ...lnkPart, hasTaskBtns: !x.story && !x.kb, hasChkImp: !x.story && !x.kb, dupTask: () => window.ecTask.dup(x.id), zsLabel: zsA ? '▶ Fortsetzen' : '⏸ Zurückstellen', zsTitle: zsA ? 'Aufgabe wieder aktiv machen' : 'Vorübergehend zurückstellen: wartet auf … oder später', zsRun: () => (zsA ? window.ecZs.resume(x.id) : window.ecZs.dialog(x.id)), hasZs: !!zsA, zsBadge: zsA ? window.ecZsText(zsA) + ' · Status und Fälligkeit bleiben erhalten.' : '', chkImp: () => window.ecTask.chkImport(x.id), hasDoneBtn: true, titleEdit: editable, titleStatic: !editable, setTitle: e => { const v = (e && e.target ? e.target.value : x.title).replace(/\s*\n+\s*/g, ' '); if (!v.trim()) return; x.title = v; this.setState({ rev: (s.rev || 0) + 1 }); },
            doneA: dn ? 'true' : 'false', doneMark: dn ? '✓' : '', doneFill: dn ? GREEN : 'transparent', doneRing: dn ? GREEN : t.strong, doneStrike: dn ? 'line-through' : 'none',
            props: [prop('proj', '▣', 'Projekt', x.proj, PROJCOL[x.proj] || null, null),
              prop('bucket', '▤', 'Bucket', this.bucketName(x, curB), this.bucketColor(x, curB), editable ? bks.map(b => ({ label: b.name, dot: b.color, pressed: curB === b.key ? 'true' : 'false', ring: curB === b.key ? accent : t.border, go: () => { this.bucketTo(x.id, b.key); this.setState({ propOpen: null }); } })) : null),
              prop('priv', '🔒', 'Sichtbarkeit', x.priv ? 'Privat (nur ich)' : 'Normal', x.priv ? '#5C5C5C' : null, this.ownerOf(x) === 'Du' ? [[false, 'Normal'], [true, 'Privat (nur ich)']].map(([v0, l]) => ({ label: l, dot: v0 ? '#5C5C5C' : 'transparent', pressed: !!x.priv === v0 ? 'true' : 'false', ring: !!x.priv === v0 ? accent : t.border, go: () => { this.logH('t:' + x.id, 'Sichtbarkeit', x.priv ? 'privat' : 'normal', v0 ? 'privat' : 'normal'); x.priv = v0; this.setState({ rev: (s.rev || 0) + 1, propOpen: null, panelMsg: v0 ? 'Privat: Kollegen und Vorgesetzte sehen nur „🔒 privat“ und die Dauer.' : '' }); } })) : null),
              prop('prio', '⚑', 'Priorität', x.prio, PRIO[x.prio], Object.keys(PRIO).map(pr => ({ label: pr, dot: PRIO[pr], pressed: x.prio === pr ? 'true' : 'false', ring: x.prio === pr ? accent : t.border, go: () => { this.logH('t:' + x.id, 'Priorität', x.prio, pr); x.prio = pr; this.setState({ rev: (s.rev || 0) + 1, propOpen: null }); } }))),
              ...(() => { const ei = ecEstInfo(x), fH = v => v.toLocaleString('de-DE') + ' h', setE = (v, txt) => { this.logH('t:' + x.id, 'Aufwand', ei.src === 'eigen' ? fH(ei.h) : '', txt); delete EST[x.id]; if (v) x.est = v; else delete x.est; this.setState({ rev: (s.rev || 0) + 1, propOpen: null, panelMsg: v ? 'Aufwand ' + fH(v) + '. Auslastung, Mein Tag und Kapazität rechnen damit.' : 'Eigene Schätzung entfernt.' }); };
                const val = ei.src === 'tasks' ? fH(ei.h) + ' · Summe der ' + ei.n + ' Tasks (zählt dort)' : ei.src === 'eigen' ? fH(ei.h) : (ei.src === 'checkliste' ? fH(ei.h) + ' · aus der Checkliste (' + ei.n + (ei.n === 1 ? ' offener Punkt)' : ' offene Punkte)') : 'noch keine Zeit · zählt als 1 h');
                const opts = editable && ei.src !== 'tasks' ? [0.5, 1, 2, 3, 4, 6, 8, 16, 24, 40].map(v => ({ label: fH(v), dot: 'transparent', pressed: ei.src === 'eigen' && ei.h === v ? 'true' : 'false', ring: ei.src === 'eigen' && ei.h === v ? accent : t.border, go: () => setE(v, fH(v)) }))
                  .concat(ei.src === 'eigen' ? [{ label: 'Keine eigene Schätzung', dot: 'transparent', pressed: 'false', ring: t.border, go: () => setE(null, 'keine') }] : []) : null;
                return [prop('est', '⏱', 'Aufwand', val, ei.src === 'keine' ? '#B07B00' : null, opts)]; })(),
              ...(() => { const art = ecArt(x), setX = (feld, label, alt, neu, wert) => { this.logH('t:' + x.id, label, alt, neu); if (wert === undefined || wert === null) delete x[feld]; else x[feld] = wert; this.setState({ rev: (s.rev || 0) + 1, propOpen: null }); };
                const out = [prop('art', VTYP[art][1], 'Typ', VTYP[art][0], VTYP[art][2], editable ? VTYP_WAHL.map(k => ({ label: VTYP[k][1] + ' ' + VTYP[k][0], dot: VTYP[k][2], pressed: art === k ? 'true' : 'false', ring: art === k ? accent : t.border,
                  go: () => { setX('art', 'Typ', VTYP[art][0], VTYP[k][0], k === 'aufgabe' ? null : k); if (k === 'bug' && !x.sev) x.sev = 'Normal'; if (k !== 'bug') delete x.sev; if (k === 'epic') delete x.epic; } })) : null)];
                if (art === 'bug') { const sv = x.sev || 'Normal'; out.push(prop('sev', '⚠', 'Schweregrad', sv, SEV[sv], editable ? Object.keys(SEV).map(k => ({ label: k, dot: SEV[k], pressed: sv === k ? 'true' : 'false', ring: sv === k ? accent : t.border, go: () => setX('sev', 'Schweregrad', sv, k, k) })) : null)); }
                if (art === 'epic') { const kids = TASKS.filter(z => z.epic === x.id && TASK[z.id]), nD = kids.filter(z => this.isDone(z)).length;
                  out.push(prop('epicKids', '▦', 'Umfang', kids.length ? nD + ' von ' + kids.length + ' erledigt' + (kids.length - nD ? ' · offen: ' + kids.filter(z => !this.isDone(z)).slice(0, 3).map(z => this.kenn(z)).join(', ') + (kids.length - nD > 3 ? ' …' : '') : '') : 'noch keine Vorgänge zugeordnet', kids.length && nD === kids.length ? GREEN : null, null)); }
                else { const eps = TASKS.filter(z => z.id !== x.id && ecArt(z) === 'epic' && z.proj === x.proj && TASK[z.id]), cur = x.epic && TASK[x.epic] ? TASK[x.epic] : null;
                  if (eps.length || cur) out.push(prop('epic', '⚡', 'Epic', cur ? this.kenn(cur) + ' ' + cur.title : 'keines', cur ? VTYP.epic[2] : null, editable ? [{ label: 'keines', dot: 'transparent', pressed: !cur ? 'true' : 'false', ring: !cur ? accent : t.border, go: () => setX('epic', 'Epic', cur ? this.kenn(cur) : '', '', null) }].concat(eps.map(e => ({ label: this.kenn(e) + ' ' + e.title, dot: VTYP.epic[2], pressed: cur === e ? 'true' : 'false', ring: cur === e ? accent : t.border, go: () => setX('epic', 'Epic', cur ? this.kenn(cur) : '', this.kenn(e), e.id) }))) : null)); }
                { const pkx = this.pkOf(x), rels = Object.values(s.rel || {}).filter(r => r && r.pk === pkx), curR = x.rel && (s.rel || {})[x.rel] ? s.rel[x.rel] : null, wahl = rels.filter(r => r.status !== 'frei' || r === curR);
                  if (rels.length) out.push(prop('rel', '🏷', 'Version', curR ? curR.name + (curR.status === 'frei' ? ' · freigegeben' : '') : 'keine', curR ? (curR.status === 'frei' ? GREEN : accent) : null, editable ? [{ label: 'keine', dot: 'transparent', pressed: !curR ? 'true' : 'false', ring: !curR ? accent : t.border, go: () => setX('rel', 'Version', curR ? curR.name : '', '', null) }].concat(wahl.map(r => ({ label: r.name + (r.datum ? ' · ' + ecDatDE(r.datum) : ''), dot: r.status === 'frei' ? GREEN : accent, pressed: curR === r ? 'true' : 'false', ring: curR === r ? accent : t.border, go: () => setX('rel', 'Version', curR ? curR.name : '', r.name, r.id) }))) : null)); }
                return out; })()],
            ...this.cfPanel(x, editable, t, accent),
            lbls: this.labelsOf(this.pkOf(x)).map(([k, l0, c]) => { const l = this.lblName(this.pkOf(x), k), on = lbs.includes(k), ed = !!s.lblEdit; return { label: (ed ? (on ? '✓ ' : '+ ') : '') + l, disp: on || ed ? 'inline-block' : 'none', pressed: on ? 'true' : 'false', ring: c, bg: on ? c : 'transparent', fg: on ? '#FFFFFF' : t.text, go: () => (ed ? setL(on ? lbs.filter(z => z !== k) : lbs.concat([k])) : this.setState({ lblEdit: true })) }; }),
            lblNone: !lbs.length && !s.lblEdit, lblBtn: s.lblEdit ? 'Fertig' : (lbs.length ? 'Ändern' : '+ Etikett'), lblToggle: () => this.setState({ lblEdit: !s.lblEdit }),
            chk: ck.map((c, i) => ({ text: c.t, checked: c.d ? 'true' : 'false', mark: c.d ? '✓' : '', fill: c.d ? GREEN : 'transparent', ring: c.d ? GREEN : t.strong, strike: c.d ? 'line-through' : 'none',
              toggle: () => setC(ck.map((z, k) => (k === i ? { t: z.t, d: !z.d } : z))), setText: e => setC(ck.map((z, k) => (k === i ? { t: e && e.target ? e.target.value : z.t, d: z.d } : z))),
              up: () => { if (!i) return; const o = ck.slice(); [o[i - 1], o[i]] = [o[i], o[i - 1]]; setC(o); }, del: () => setC(ck.filter((z, k) => k !== i)),
              ...(() => { const HS = [0.5, 1, 1.5, 2, 3, 4], h0 = c.h || 1, tid = c.task && TASK[c.task] ? c.task : null, inF = !!tid && this.bucketOf(TASK[tid]) === 'Fokus', fmtHh = v => v.toLocaleString('de-DE') + ' h';
                const patchC = p => setC(((this.state.chk || {})[x.id] || ck).map((z, k) => (k === i ? Object.assign({}, z, p) : z)));
                const ensure = () => { if (tid) return tid; const nid = this.quickTask({ title: c.t + ' (' + x.title + ')', proj: x.proj, due: x.due < TODAY_ISO ? TODAY_ISO : x.due, owner: 'Du', h: h0, bucket: 'Fokus' }); patchC({ task: nid }); return nid; };
                const SL = [['Früh 7:00', TODAY_ISO, 7], ['Mittag 11:30', TODAY_ISO, 11.5], ['Nachmittag 13:30', TODAY_ISO, 13.5], ['Morgen 7:00', '2026-11-16', 7]];
                const planKey = 'ckp:' + x.id + ':' + i, pl = (this.state.ckPlan || {})[planKey];
                return { hLabel: fmtHh(h0), hCycle: () => { const nh = HS[(HS.indexOf(h0) + 1) % HS.length]; patchC({ h: nh }); if (tid) { delete EST[tid]; TASK[tid].est = nh; this.setState({ rev: (this.state.rev || 0) + 1 }); } },
                  fokusIc: inF ? '★' : '☆', fokusFg: inF ? accent : t.muted, fokusBd: inF ? accent : t.border, fokusAria: inF ? 'Im Fokus (eigene Aufgabe). Klick nimmt ihn heraus.' : 'Diesen Punkt als eigene Aufgabe in den Fokus legen',
                  fokus: () => { if (inF) return this.toggleFocus(tid); const nid = ensure(); if (tid) this.toggleFocus(nid); this.setState({ pMsg: '„' + c.t + '“ liegt jetzt als eigene Aufgabe (' + fmtHh(h0) + ') in deinem Fokus.' }); },
                  planOpen: this.state.ckPlanOpen === planKey, planToggle: () => this.setState({ ckPlanOpen: this.state.ckPlanOpen === planKey ? null : planKey }), hasPlan: !!pl, planText: pl ? '🕘 eingeplant: ' + pl : '',
                  slots: SL.map(([lab, iso, st]) => ({ label: lab, go: () => { const nid = ensure(); const cur = ((this.state.dayPlan || {})[iso] || []).filter(p => p.id !== nid); let a0 = st; const clash = b => cur.some(p => b < p.start + p.h && b + h0 > p.start); while (clash(a0) && a0 + h0 <= 17) a0 += 0.5;
                    const hh = v => String(Math.floor(v)).padStart(2, '0') + ':' + (v % 1 ? '30' : '00'), when = (iso === TODAY_ISO ? 'heute ' : 'Mo 16.11. ') + hh(a0) + '–' + hh(a0 + h0);
                    this.setState({ dayPlan: Object.assign({}, this.state.dayPlan, { [iso]: cur.concat([{ id: nid, start: a0, h: h0 }]) }), ckPlan: Object.assign({}, this.state.ckPlan, { [planKey]: when }), ckPlanOpen: null, pMsg: '„' + c.t + '“ eingeplant: ' + when + (a0 !== st ? ' (nächste freie Zeit)' : '') + '. Steht in Mein Tag planen.' }); } })) }; })() })),
            chkHas: ck.length > 0, chkSum: ck.length ? nDone + ' von ' + ck.length + ' erledigt' : '', chkW: pct(ck.length ? nDone / ck.length * 100 : 0),
            chkNew: s.chkNew || '', setChkNew: e => this.setState({ chkNew: e && e.target ? e.target.value : '' }),
            chkAdd: () => { const tt = (this.state.chkNew || '').trim(); if (!tt) return; setC(ck.concat([{ t: tt, d: false }])); this.setState({ chkNew: '' }); } }; })()
      });
      // Warten auf: auf wen, warum, bis wann nachfassen
      const wcat = !x.story && !x.kb && this.catOf(x, this.bucketOf(x)) === 'wartet', w = s.wait[x.id];
      const WHO = Array.from(new Set((PMEMBERS[this.pkOf(x)] || []).map(m => m[0]).filter(n2 => n2 !== 'Du' && n2 !== 'Kunde').concat(['Kunde', 'Lieferant', 'Einkauf', 'Qualität'])));
      const wd = Object.assign({ who: w ? w.who : (/Lieferant|Angebot/.test(x.desc) ? 'Lieferant' : WHO[0]), until: w ? w.until : '18.11.' }, s.waitDraft[x.id] || {});
      const setWd = patch => () => this.setState({ waitDraft: Object.assign({}, s.waitDraft, { [x.id]: Object.assign({}, wd, patch) }) });
      const pk2 = (on, label, patch) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: setWd(patch) });
      const editing = !w || s.waitEdit === x.id;
      const cm = (COMMENTS[x.id] || []).concat(s.comments[x.id] || []);
      const mentionable = Array.from(new Set([this.ownerOf(x)].concat((PMEMBERS[this.pkOf(x)] || []).map(m => m[0])).filter(n2 => n2 !== 'Du' && n2 !== 'Kunde'))).slice(0, 3);
      const pkT = this.pkOf(x), inProjT = !!this.pnm(pkT) && x.proj === this.pnm(pkT), co = this.coOf(x), own = this.ownerOf(x);
      const memT = inProjT ? (PMEMBERS[pkT] || []).map(m => m[0]).filter(n2 => n2 !== 'Kunde') : [];
      const shareH = estOf0(x) / (1 + co.length);
      p = Object.assign(p, {
        dueIso: x.due, setDue: e => this.setDue(x.id, e && e.target ? e.target.value : ''),
        dueTime: x.dueTime || '', setDueTime: e => { const v = e && e.target ? e.target.value : ''; if (/^\d\d:\d\d$/.test(v)) x.dueTime = v; else delete x.dueTime; this.setState({ rev: (this.state.rev || 0) + 1, pMsg: '„' + x.title + '“ fällig ' + fmt(D(x.due)) + (x.dueTime ? ' um ' + x.dueTime + ' Uhr' : ' (ganztägig)') + '.' }); },
        ...(() => { const dr = (s.dueReq || {})[x.id], rl = this.dueRule(x, null), F2 = d0 => fmt(D(d0));
          return { dueHint: rl.hint, showPlan: rl.proj, planIso: this.planOf(x), setPlan: e => this.setPlan(x.id, e && e.target ? e.target.value : ''),
            planNote: this.planOf(x) !== x.due ? 'Dein Arbeitstag. Die Fälligkeit bleibt die Zusage im Projekt.' : 'Wann du daran arbeitest: nur dein Plan, ohne Freigabe.',
            dueWhy: (s.dueWhy || {})[x.id] || '', setDueWhy: e => this.setState({ dueWhy: Object.assign({}, this.state.dueWhy, { [x.id]: e && e.target ? e.target.value : '' }) }),
            hasReq: !!dr && dr.st === 'offen', reqTxt: dr ? (dr.by === 'Du' ? 'Du hast' : dr.by + ' hat') + ' eine Verschiebung beantragt: ' + F2(dr.from) + ' → ' + F2(dr.to) + (dr.why ? ' · Grund: ' + dr.why : '') + (dr.rule ? ' · ' + dr.rule : '') + '. Bis zur Entscheidung gilt ' + F2(x.due) : '',
            reqPl: !!dr && dr.pl === 'Du', reqOther: !!dr && dr.pl !== 'Du', reqPlName: dr ? dr.pl : '', reqOk: () => this.decideDue(x.id, true), reqNo: () => this.decideDue(x.id, false), reqDel: () => this.dueReqDrop(x.id),
            hasReqDone: !!dr && dr.st !== 'offen', reqDoneTxt: dr && dr.st !== 'offen' ? (dr.st === 'genehmigt' ? '✓ Verschiebung auf ' + F2(dr.to) + ' freigegeben (' + dr.pl + ')' : '✕ Verschiebung auf ' + F2(dr.to) + ' abgelehnt (' + dr.pl + ')') : '' }; })(),
        multiOk: inProjT, multiNo: !inProjT,
        ownPick: memT.map(n2 => ({ label: n2, pressed: own === n2 ? 'true' : 'false', ring: own === n2 ? accent : t.border, bg: own === n2 ? t.soft : t.surface, go: () => { if (own !== n2) { this.reassign(x.id, n2); this.setState({ coOv: Object.assign({}, this.state.coOv, { [x.id]: co.filter(c2 => c2 !== n2) }) }); } } })),
        coPick: memT.filter(n2 => n2 !== own).map(n2 => { const on = co.includes(n2); return { label: (on ? '✓ ' : '+ ') + n2, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface,
          go: () => this.setState({ coOv: Object.assign({}, this.state.coOv, { [x.id]: on ? co.filter(c2 => c2 !== n2) : co.concat([n2]) }), pMsg: on ? n2 + ' ist nicht mehr beteiligt.' : n2 + ' arbeitet mit und wird benachrichtigt. Im Projekt ohne Annahme.' }) }; }),
        coText: co.length ? 'Aufwand ' + estOf0(x).toLocaleString('de-DE') + ' h, gleich verteilt: je ' + (Math.round(shareH * 10) / 10).toLocaleString('de-DE') + ' h für ' + [own].concat(co).join(', ') + '. Verantwortlich bleibt ' + own + '.' : 'Nur ' + own + ' arbeitet daran. Weitere Personen mit + hinzufügen.',
        coOutside: 'Außerhalb eines Projekts hat eine Aufgabe eine Person; wer mithelfen soll, bekommt eine eigene Aufgabe (mit Annahme oder Freigabe).',
        waitShow: wcat || s.waitAsk === x.id, waitAskNow: s.waitAsk === x.id && !w, waitEditing: editing, waitHas: !!w && !editing,
        waitText: w ? 'Wartet auf ' + w.who + ' seit ' + w.since + (w.why ? ': „' + w.why + '“' : '') : '',
        waitSub: w ? (w.until && w.until !== 'ohne' ? 'Nachfassen am ' + w.until + '. Das Cockpit erinnert dich an dem Tag und kann ' + w.who + ' direkt anschreiben.' : 'Ohne Nachfass-Termin.') : '',
        waitWho: WHO.map(n2 => pk2(wd.who === n2, n2, { who: n2 })), waitUntil: ['16.11.', '18.11.', '20.11.', '27.11.', 'ohne'].map(d => pk2(wd.until === d, d === 'ohne' ? 'ohne Termin' : d, { until: d })),
        waitCmp: editing ? cmp('wt:' + x.id, { always: true, optional: true, title: 'Warum wartest du? (freiwillig, hilft beim Nachfassen)', ph: 'z. B. Angebot angefragt am 04.11., Rückmeldung zugesagt bis 11.11.', chips: ['Angebot', 'Freigabe', 'Zeichnung / Plan', 'Teile / Lieferung', 'Rückmeldung Kunde'], send: 'Speichern',
          onSend: v => this.setState({ wait: Object.assign({}, this.state.wait, { [x.id]: { who: wd.who, why: v || (w ? w.why : ''), until: wd.until, since: w ? w.since : TODAY_DM } }), waitAsk: null, waitEdit: null, pMsg: wd.who + ' sieht in der Aufgabe, dass du wartest.' }) }) : noCmp,
        waitChange: () => this.setState({ waitEdit: x.id }), waitNudge: () => this.setState({ pMsg: 'Nachricht an ' + (w ? w.who : '') + ' gesendet: „Kurze Erinnerung: ' + x.title + '. Wie ist der Stand?“ Steht auch unten im Verlauf.', comments: Object.assign({}, s.comments, { [x.id]: (s.comments[x.id] || []).concat([['Du', 'gerade eben', 'Erinnerung an ' + (w ? w.who : '') + ': Wie ist der Stand?']]) }) }),
        comments: cm.map(([who, when, text]) => ({ who, when, text, ini: ecIni(who), av: ecAv(who, '#5C5C5C') })), hasComments: cm.length > 0, cmCount: cm.length ? '(' + cm.length + ')' : '',
        cmCmp: cmp('cm:' + x.id, { always: true, title: 'Kommentar oder Nachricht', ph: 'Schreiben … mit @Name erwähnen (Vorschläge erscheinen beim Tippen)', chips: mentionable.map(n2 => '@' + (typeof ecMentionName === 'function' ? ecMentionName(n2) : n2)), send: 'Senden', err: 'Bitte etwas schreiben.',
          onSend: v => this.setState({ comments: Object.assign({}, this.state.comments, { [x.id]: (this.state.comments[x.id] || []).concat([['Du', 'gerade eben', v]]) }), pMsg: /@/.test(v) ? 'Gesendet. Erwähnte Personen bekommen eine Nachricht im Posteingang.' : 'Kommentar gespeichert. Alle Beteiligten sehen ihn an der Aufgabe.' }) }),
        hasPMsg: !!s.pMsg, pMsgText: s.pMsg || ''
      });
    } else if (pan && pan.kind === 'node') {
      const n = NODE[pan.id], ns = this.nodeStatus(n), gr0 = s.gateRes[n.id];
      const GATE_CHIP = { ok: { label: '✓ Bestanden', bg: GREEN, fg: '#FFFFFF', bd: GREEN }, auflage: { label: '✓ Bestanden mit Auflage', bg: '#FFF4CE', fg: '#5C4300', bd: '#C19C00' }, nein: { label: '✗ Nicht bestanden', bg: RED, fg: '#FFFFFF', bd: RED } };
      const GATE_DEF = {
        ok: { label: 'Bestanden', title: 'Kommentar fürs Gate-Protokoll (freiwillig)', optional: true, chips: ['Alle Punkte erfüllt', 'Protokoll liegt in Dokumente'], send: 'Bestanden speichern' },
        auflage: { label: 'Mit Auflage bestanden', title: 'Auflage: was, bis wann, wer?', chips: ['bis 20.11.', 'bis 27.11.', 'Verantwortlich: ' + n.owner, 'Nachweis im Gate-Protokoll'], send: 'Mit Auflage bestehen', err: 'Bitte die Auflage beschreiben.' },
        nein: { label: 'Nicht bestanden', title: 'Begründung und was bis zum Nachtermin passieren muss', chips: ['Nachtermin in 2 Wochen', 'Punkte aus der Checkliste offen', 'Kunde nicht einverstanden'], send: 'Nicht bestanden speichern', err: 'Bitte begründen, damit das Team weiß, was fehlt.' } };
      const gOpen = Object.keys(GATE_DEF).find(k => s.cmpOpen === 'gt:' + n.id + ':' + k);
      const hasKidsN = !!(n.children && n.children.length);
      const isMsN = n.kindLabel === 'Meilenstein' || (n.type === 'gate' && n.msPoint), isPt = n.type === 'gate';
      const msTo = rangeOn => { const P0 = NODE[PARENT[n.id]]; if (rangeOn) { let st = this.isoAdd(n.end, -7); if (P0 && st < P0.start) st = P0.start; Object.assign(n, { type: 'ms', msPoint: false, start: st, children: n.children || [], kindLabel: 'Meilenstein' }); }
        else { Object.assign(n, { type: 'gate', msPoint: true, start: n.end, kindLabel: 'Meilenstein' }); delete n.children; }
        this.setState({ rev: (this.state.rev || 0) + 1, akMsg: rangeOn ? '„' + n.name + '“ hat jetzt einen Zeitraum: ' + fmt(D(n.start)) + ' bis ' + fmt(D(n.end)) + '. Beginn und Ende darunter ändern.' : '„' + n.name + '“ ist jetzt ein Termin am ' + fmt(D(n.end)) + '.' }); };
      const depsN = this.depsOf(), predsN = (depsN[n.id] || []).filter(id => NODE[id]), succN = Object.keys(depsN).filter(k => (depsN[k] || []).includes(n.id) && NODE[k]);
      const ancOf = (a, b) => { let x = PARENT[b]; while (x) { if (x === a) return true; x = PARENT[x]; } return false; };
      const poolN = this.projNodes(n.id).filter(x => x.id !== n.id && !predsN.includes(x.id) && !ancOf(x.id, n.id) && !ancOf(n.id, x.id) && !this.dependsOn(x.id, n.id, depsN)).sort((a, b) => (a.end < b.end ? -1 : 1));
      const setDeps = (nd, msg) => { const pm = (nd[n.id] || []).map(pid => this.pushNote(pid, nd)).join(''); this.setState({ deps: nd, rev: (this.state.rev || 0) + 1, akMsg: msg + pm }); };
      const DTY = [['EA', 'Ende → Anfang', 'beginnt, wenn der Vorgänger fertig ist (Standard)'], ['AA', 'Anfang → Anfang', 'beginnt frühestens mit dem Vorgänger'], ['EE', 'Ende → Ende', 'endet frühestens mit dem Vorgänger'], ['AE', 'Anfang → Ende', 'endet frühestens, wenn der Vorgänger beginnt']];
      const setTy = (pid, patch, msg) => { this.planSnap(n.id); const cur = this.depTy(n.id, pid), nt = Object.assign({}, cur, patch), all = Object.assign({}, this.state.depT || {});
        all[n.id] = Object.assign({}, all[n.id] || {}, { [pid]: nt }); this.setState({ depT: all }); const pm = this.pushNote(pid, depsN); this.setState({ rev: (this.state.rev || 0) + 1, akMsg: msg(nt) + (pm || ' Termine passen, nichts verschoben.') }); };
      const dropTy = pid => { const all = Object.assign({}, this.state.depT || {}); if (all[n.id] && all[n.id][pid]) { all[n.id] = Object.assign({}, all[n.id]); delete all[n.id][pid]; this.setState({ depT: all }); } };
      Object.assign(p, { depPreds: predsN.map(id => { const ty = this.depTy(n.id, id), pn = NODE[id].name;
        return { label: pn + ' (' + (NODE[id].type === 'gate' ? fmt(D(NODE[id].end)) : fmt(D(NODE[id].start)) + ' – ' + fmt(D(NODE[id].end))) + ')', rm: 'Abhängigkeit von ' + pn + ' entfernen', go: () => { dropTy(id); setDeps(Object.assign({}, depsN, { [n.id]: predsN.filter(x => x !== id) }), 'Abhängigkeit entfernt.'); },
          types: DTY.map(([k, l, tip]) => ({ label: l, tip: k + ': „' + n.name + '“ ' + tip + '.', pressed: ty.t === k ? 'true' : 'false', ring: ty.t === k ? accent : t.border, bg: ty.t === k ? t.soft : t.surface, fw: ty.t === k ? '700' : '500',
            go: () => { if (ty.t !== k) setTy(id, { t: k }, nt => '„' + pn + '“ → „' + n.name + '“: ' + l + (nt.lag ? ', ' + this.depTyTxt({ t: 'EA', lag: nt.lag }) + ' Puffer' : '') + '.'); } })),
          lag: String(ty.lag), lagAria: 'Puffer in Tagen zwischen ' + pn + ' und ' + n.name + ' (negativ = Überlappung)',
          setLag: e => { const v = Math.max(-365, Math.min(365, Math.round(+(e && e.target ? e.target.value : 0) || 0))); if (v !== ty.lag) setTy(id, { lag: v }, () => (v ? 'Puffer ' + (v > 0 ? '+' : '−') + Math.abs(v) + (Math.abs(v) === 1 ? ' Tag' : ' Tage') + (v < 0 ? ' (Überlappung)' : ' (Wartezeit)') : 'Kein Puffer mehr') + ' nach „' + pn + '“.'); } }; }),
        noPreds: !predsN.length, depSuccs: succN.map(id => ({ label: NODE[id].name, go: () => this.openNode(id, 'planung') })), hasSuccs: succN.length > 0,
        depOpen: s.depOpen === n.id, depToggle: () => this.setState({ depOpen: s.depOpen === n.id ? null : n.id }), depBtn: s.depOpen === n.id ? 'Fertig' : '+ Vorgänger',
        depPool: poolN.slice(0, 14).map(x => ({ label: (x.type === 'phase' ? '▭ ' : (x.type === 'gate' ? (x.msPoint ? '◆ ' : '▣ ') : '▬ ')) + x.name, go: () => setDeps(Object.assign({}, depsN, { [n.id]: predsN.concat([x.id]) }), '„' + n.name + '“ beginnt jetzt nach „' + x.name + '“.') })) });
      // Hybrid: Arbeitsweise je Element (Liste, Kanban, Scrum, Spirale) – nur eigene Projekte, nicht für Stichtage.
      // Festlegen darf nur die Projektleitung; läuft das Element schon, ist sie gesperrt (nur Korrektur einer Fehlauswahl mit Begründung).
      { const ownA = typeof ecArbOf === 'function' && this.nodeOwner(n.id), okA = ownA && !(n.type === 'gate' && (n.msPoint || !(n.children || []).length) && n.start === n.end);
        if (okA) { const a = ecArbOf(n), pkA = ownA.key, leit = ecArbLeitung(pkA), started = ecArbStarted(this, n), pr = ecArbProg(this, n.id), K = Object.keys(EC_ARB), fix = !!(n.spz || n.spq), korr = leit && started && s.arbKorr === n.id, reason = (s.arbKorrTxt || '').trim();
          const LOCK = '🔒 Läuft schon – Wechsel nur durch die Projektleitung zur Korrektur einer Fehlauswahl', last = (n.arbeitKorr || []).slice(-1)[0];
          const nm = k => (EC_ARB[k] ? EC_ARB[k][1] : k), openSp = () => { let h = n; while (h && !(h.arbeit === 'spirale')) h = NODE[PARENT[h.id]]; this.openProject(pkA); this.setState({ ptab: 'planung', upArb: h ? { pk: pkA, nid: h.id } : null, upPlanV: Object.assign({}, this.state.upPlanV, { [pkA]: 'spirale' }) }); };
          const pill = (k, kc) => ({ label: EC_ARB[k][0] + ' ' + EC_ARB[k][1], pressed: a.k === k ? 'true' : 'false', ring: a.k === k ? accent : t.border, bg: a.k === k ? t.soft : t.surface, fw: a.k === k ? '700' : '500',
            confirm: kc ? 'Arbeitsweise von „' + n.name + '“ von ' + nm(a.k) + ' auf ' + nm(k) + ' ändern? Die Aufgaben bleiben erhalten. Begründung: ' + reason : '',
            go: () => { if (kc) return ecArbSet(this, n, k, reason); if (!leit) return this.setState({ akMsg: 'Die Arbeitsweise legt die Projektleitung fest.' }); if (started) return this.setState({ akMsg: LOCK + '.' }); ecArbSet(this, n, k, ''); } });
          Object.assign(p, { arbShow: true, arbFix: fix, arbNotFix: !fix, arbCan: leit && !started, arbInfo: fix ? 'Teil der Spirale: ' + (n.spz ? 'eine Runde mit vier Schritten.' : 'Schritt ' + n.spq + ' von 4 einer Runde.') + (typeof ecSpPanel === 'function' ? ' ' + ecSpPanel(this, n, t, accent).sum + '. Pflegen im Reiter „Ziele und Risiken“.' : '') : (a.own ? '' : (a.from ? 'geerbt von „' + a.from.name + '“ · ' : 'Standard · ')) + EC_ARB[a.k][2],
            arbOpts: K.map(k => pill(k, false)), arbKorrOpts: K.map(k => pill(k, true)),
            arbNoLeit: !fix && !leit, arbNoLeitText: 'Die Arbeitsweise legt die Projektleitung fest (' + ((PL_OF[pkA] || 'Du') === 'Du' ? 'du' : PL_OF[pkA]) + ').',
            arbLocked: !fix && started, arbLockText: LOCK, arbKorrBtnShow: !fix && leit && started, arbKorrBtn: korr ? 'Abbrechen' : 'Fehlauswahl korrigieren', arbKorrToggle: () => this.setState({ arbKorr: korr ? null : n.id, arbKorrTxt: '' }),
            arbKorrOpen: !fix && korr, arbPlain: !fix && !korr, arbKorrReady: reason.length > 0, arbKorrNotReady: reason.length === 0, arbKorrVal: s.arbKorrTxt || '', arbKorrSetTxt: e => this.setState({ arbKorrTxt: e && e.target ? e.target.value : '' }),
            arbLastShow: !fix && !!last, arbLast: last ? 'Zuletzt korrigiert am ' + fmt(D(last.am)) + ': ' + nm(last.von) + ' → ' + nm(last.nach) + '. Grund: ' + last.grund : '',
            arbProg: pr.txt + (pr.sub ? ' · ' + pr.sub : ''), arbPct: pr.pct + '%', arbPctTxt: pr.pct + ' %',
            arbOpenLabel: fix ? '◎ Spirale öffnen' : ({ liste: '☰ Liste öffnen', kanban: '▥ Board öffnen', scrum: '⟳ Scrum öffnen', spirale: '◎ Spirale öffnen' })[a.k], arbOpen: fix ? openSp : () => ecArbOpen(this, pkA, n.id) }); }
        else Object.assign(p, { arbShow: false }); }
      Object.assign(p, { msModeShow: isMsN && !hasKidsN, msModes: [[true, '◆ Termin (Stichtag)'], [false, '▬ Zeitraum (von–bis)']].map(([pt, l]) => ({ label: l, pressed: isPt === pt ? 'true' : 'false', ring: isPt === pt ? accent : t.border, bg: isPt === pt ? t.soft : t.surface, go: () => { if (isPt !== pt) msTo(!pt); } })),
        nodeDateEdit: !hasKidsN, nodeDateFixed: hasKidsN, nodeIsPoint: n.type === 'gate', nodeStartIso: n.start, nodeEndIso: n.end, notPoint: n.type !== 'gate',
        setNodeStart: e => this.setNodeDate(n.id, 'start', e && e.target ? e.target.value : ''), setNodeEnd: e => this.setNodeDate(n.id, 'end', e && e.target ? e.target.value : '') });
      { const own = !!this.nodeOwner(n.id), pkN = (this.nodeOwner(n.id) || {}).key, canN = own && this.canPlan(pkN), kN = n.type === 'phase' ? 'Phase' : (n.type === 'gate' ? (n.msPoint ? 'Meilenstein' : 'Quality Gate') : (n.kindLabel || 'Arbeitspaket'));
        const kidsN = (n.children || []).length, tkN = TASKS.filter(x => x.ms === n.id || (n.tasks || []).includes(x.id)).length;
        Object.assign(p, { nDelShow: canN, nDelAsk: canN && s.nDelAsk === n.id, nDelIdle: canN && s.nDelAsk !== n.id, nDelLabel: '🗑 ' + kN + ' löschen', nDelAskGo: () => this.setState({ nDelAsk: n.id }), nDelNo: () => this.setState({ nDelAsk: null }), nDelYes: () => this.trashNode(n.id),
          nDelText: kN + ' „' + n.name + '“ in den Papierkorb legen?' + (kidsN ? ' Die ' + kidsN + ' Unterpunkte bleiben erhalten.' : '') + (tkN ? ' ' + tkN + (tkN === 1 ? ' verknüpfte Aufgabe bleibt' : ' verknüpfte Aufgaben bleiben') + ' bestehen.' : '') }); }
      const isGate = n.type === 'gate' && !n.msPoint;
      if (isGate) Object.assign(p, {
        gatePack: () => { this.setState({ akMsg: 'Gate-Unterlagen werden erzeugt …' }); this.pptGate(n.id, t, accent).then(() => this.setState({ akMsg: 'Gate-Unterlagen heruntergeladen: Checkliste, Stand bis zum Gate, offene Punkte, Risiken, Entscheidungsvorlage mit Empfehlung und Protokollvorlage. Die Entscheidung trägst du danach hier unter „Gate-Entscheidung“ ein.' })).catch(e => this.setState({ akMsg: 'Fehler: ' + (e && e.message ? e.message : e) })); },
        isGate: true, gateHas: !!gr0, gateLabel: gr0 ? GATE_CHIP[gr0.r].label : '', gateWho: gr0 ? gr0.by + ', ' + gr0.when : '', gateText: gr0 && gr0.text ? '„' + gr0.text + '“' : '',
        gateShowBtns: !gr0 && !gOpen, gateBtns: Object.keys(GATE_DEF).map(k => ({ label: GATE_DEF[k].label, bg: k === 'ok' ? GREEN : (k === 'nein' ? t.surface : t.surface), fg: k === 'ok' ? '#FFFFFF' : t.text, bd: k === 'ok' ? GREEN : (k === 'nein' ? RED : '#C19C00'), go: openCmp('gt:' + n.id + ':' + k) })),
        gateCmp: gOpen ? cmp('gt:' + n.id + ':' + gOpen, Object.assign({}, GATE_DEF[gOpen], { onSend: v => {
          if (gOpen !== 'nein') n.done = true;
          let extra = '';
          if (gOpen === 'auflage') { const pk = this.pkOfNode(n.id), tid = 'tauf' + Object.keys(this.state.gateRes).length + n.id; const own = ['Geschäftsführung', 'Kunde'].includes(n.owner) ? 'Du' : n.owner;
            const tk = { id: tid, title: 'Auflage ' + n.name.split(':')[0] + ': ' + v.slice(0, 60), proj: this.pnm(pk), due: ecDatumOder('2026-11-27', 7), bucket: 'Fokus', prio: 'Hoch', owner: own, mine: own === 'Du', ms: n.id, desc: 'Auflage aus der Gate-Entscheidung vom ' + TODAY_DM + ': ' + v };
            TASKS.push(tk); TASK[tid] = tk; n.tasks = (n.tasks || []).concat([tid]); extra = ' Die Auflage steht als Aufgabe bei ' + (own === 'Du' ? 'dir' : own) + '.'; }
          this.setState({ rev: (this.state.rev || 0) + 1, gateRes: Object.assign({}, this.state.gateRes, { [n.id]: { r: gOpen, text: v, by: 'Du', when: TODAY_DM } }), mvMsg: n.name + ': ' + GATE_CHIP[gOpen].label.replace(/^[✓✗] /, '') + '.' + extra });
        } })) : noCmp,
        gateNote: 'Bestanden: Gate grün. Mit Auflage: bestanden, die Auflage wird eine Aufgabe mit Termin. Nicht bestanden: Gate bleibt offen, das Team sieht die Begründung.',
        gateReset: () => { const o = Object.assign({}, s.gateRes); delete o[n.id]; n.done = false; this.setState({ gateRes: o, rev: (s.rev || 0) + 1 }); } });
      const kids = (n.children || []).map(k => ({ icon: k.msPoint ? '◆' : (k.type === 'gate' ? '◈' : '▭'), code: this.codeOf(k.id), name: k.name, date: fmt(D(k.end)), chip: this.chip(this.nodeStatus(k), t, accent), open: () => this.openNode(k.id, pan.from) }));
      // Aufgaben am Element: verknüpfte (n.tasks) und alle mit ms am Element; bei einer Spiralrunde auch die ihrer vier Schritte
      const spN = !!(n.spz || n.spq), tIds = uniqA((n.tasks || []).filter(id => TASK[id]).concat(TASKS.filter(x => x && (x.ms === n.id || (n.spz && typeof ecInNode === 'function' && ecInNode(x, n.id)))).map(x => x.id)));
      const tks = tIds.map(id => { const x = TASK[id], ts = this.taskStatus(x); return { title: x.title, code: this.codeOf('t:' + id), chip: this.chip(ts, t, accent), dueLabel: this.dueLabel(x), strike: ts === 'erledigt' ? 'line-through' : 'none', open: () => this.openTask(id, pan.from) }; });
      const items = (spN ? [] : (n.children || []).map(k => this.nodeStatus(k) === 'erledigt')).concat(tIds.map(id => this.isDone(TASK[id])));
      const nPk = this.pkOfNode(n.id), nProj = this.pnm(nPk), nMem = uniqA(['Du'].concat((PMEMBERS[nPk] || []).map(m => m[0]).filter(m => m !== 'Kunde'))), ntW = nMem.includes(s.ntWho) ? s.ntWho : (nMem.includes(n.owner) ? n.owner : 'Du');
      const loose = TASKS.filter(x => x.proj === nProj && !x.ms && !x.story && !x.kb && !x.us && !x.usOf && !this.isDone(x) && !(n.tasks || []).includes(x.id)).slice(0, 6);
      const linkTask = (id, msg) => { const x = TASK[id]; Object.values(NODE).forEach(o => { if (o.tasks && o.id !== n.id) o.tasks = o.tasks.filter(z => z !== id); }); x.ms = n.id; n.tasks = (n.tasks || []).concat([id]); this.setState({ rev: (this.state.rev || 0) + 1, akMsg: msg }); };
      const ntAddF = () => { const tt = (this.state.ntText || '').trim(); if (!tt) return this.setState({ akMsg: 'Erst einen Titel eingeben.' }); const due = (this.state.ntDueBy || {})[n.id] || n.end;
        // Spiralrunde: neue Aufgabe in den aktuellen Schritt der Runde (sonst stünde sie in keinem Schritt)
        const tgt = n.spz && typeof ecSpSteps === 'function' ? (ecSpSteps(n)[(typeof ecSpPos === 'function' ? ecSpPos(n) : 3) - 1] || n) : n;
        const id = this.quickTask({ title: tt, proj: nProj, owner: ntW, due, ms: tgt.id }); tgt.tasks = (tgt.tasks || []).concat([id]);
        this.setState({ ntText: '', akMsg: '„' + tt + '“ angelegt' + (ntW !== 'Du' ? ' für ' + ntW + ', ohne Annahme (im Projekt)' : '') + ', fällig ' + fmt(D(due)) + ' Zählt jetzt in den Fortschritt von „' + n.name + '“.' + (due > n.end ? ' Achtung: liegt nach dem Ende des ' + (n.kindLabel || 'Meilensteins') + '.' : '') }); };
      const nDone = items.filter(Boolean).length;
      p = Object.assign(p, {
        isNode: true, titleEdit: !n.pd, titleStatic: !!n.pd, hasDoneBtn: false, doneStrike: 'none', setTitle: e => { const v = (e && e.target ? e.target.value : n.name).replace(/\s*\n+\s*/g, ' '); if (!v.trim()) return; n.name = v; this.setState({ rev: (s.rev || 0) + 1 }); }, kindLabel: n.spz ? 'Spiralmodell · Runde' : (n.spq ? 'Spiralmodell · Schritt ' + n.spq + ' von 4' : (n.kindLabel || KIND[n.type])), title: n.spz && typeof ecSpName === 'function' ? ecSpName(n) : n.name, chip: gr0 ? GATE_CHIP[gr0.r] : this.chip(ns, t, accent),
        dates: n.type === 'gate' ? 'Termin ' + fmt(D(n.end)) : fmt(D(n.start)) + ' – ' + fmt(D(n.end)),
        crumbs: nodeCrumbs(n.id), owner: n.owner,
        progress: items.length ? Math.round(nDone / items.length * 100) + ' % (' + nDone + ' von ' + items.length + ')' : (ns === 'erledigt' ? '100 %' : 'noch nicht begonnen'),
        noTasks: tks.length === 0, tkSum: tks.length ? tks.filter(z => z.strike !== 'none').length + ' von ' + tks.length + ' erledigt' : '',
        ntText: s.ntText || '', setNtText: e => this.setState({ ntText: e && e.target ? e.target.value : '' }), ntDue: (s.ntDueBy || {})[n.id] || n.end, setNtDue: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) this.setState({ ntDueBy: Object.assign({}, this.state.ntDueBy, { [n.id]: v }) }); },
        ntWho: nMem.slice(0, 7).map(m => ({ name: m, short: m === 'Du' ? 'ich' : m.split(' ').pop(), ini: ecIni(m), av: ecAv(m, accent), pressed: ntW === m ? 'true' : 'false', ring: ntW === m ? accent : t.border, go: () => this.setState({ ntWho: m }) })),
        kidsShow: n.type === 'phase' || n.type === 'ms' || kids.length > 0, noKids: kids.length === 0, kidsTitle: n.spz ? 'Die vier Schritte dieser Runde' : (n.type === 'phase' ? 'Arbeitspakete, Meilensteine und Gates' : 'Untermeilensteine und Gates'), kidsSum: kids.length ? kids.filter(k => k.chip.label === '✓ Erledigt' || /erledigt/i.test(k.chip.label)).length + ' von ' + kids.length + ' erledigt' : '',
        ...(() => { const nk = s.nkKind || 'ms', nkS = (s.nkStartBy || {})[n.id] || n.start, nkE = (s.nkEndBy || {})[n.id] || n.end, nkW = nMem.includes(s.nkWho) ? s.nkWho : (nMem.includes(n.owner) ? n.owner : 'Du');
          const KINDS = [['ms', '◆', 'Meilenstein (Termin)'], ['msr', '▬', 'Meilenstein (von–bis)'], ['gate', '▣', 'Quality Gate'], ['ap', '▭', 'Arbeitspaket']], rng = nk === 'ap' || nk === 'msr';
          const setBy = (key, v) => this.setState({ [key]: Object.assign({}, this.state[key], { [n.id]: v }) });
          return { nkKinds: KINDS.map(([k, ic, l]) => ({ icon: ic, label: l, pressed: nk === k ? 'true' : 'false', ring: nk === k ? accent : t.border, bg: nk === k ? t.soft : t.surface, go: () => this.setState({ nkKind: k }) })),
            nkName: s.nkName || '', setNkName: e => this.setState({ nkName: e && e.target ? e.target.value : '' }), nkPh: ({ ms: 'z. B. Grundgestell ausgerichtet', msr: 'z. B. Mechanik montiert', gate: 'z. B. Abnahme Montage', ap: 'z. B. Pneumatik verschlauchen' })[nk],
            nkIsAp: rng, nkIsGate: nk === 'gate', nkStart: nkS, nkEnd: nkE, nkDateLabel: rng ? 'Ende' : 'Termin', setNkStart: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) setBy('nkStartBy', v); }, setNkEnd: e => { const v = e && e.target ? e.target.value : ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) setBy('nkEndBy', v); },
            nkWhoLabel: nk === 'gate' ? 'Entscheidet' : 'Verantwortlich', nkWho: nMem.concat(nk === 'gate' ? ['Geschäftsführung'] : []).slice(0, 8).map(m => ({ name: m, short: m === 'Du' ? 'ich' : m.split(' ').pop(), ini: ecIni(m), av: ecAv(m, '#5C5C5C'), pressed: nkW === m ? 'true' : 'false', ring: nkW === m ? accent : t.border, go: () => this.setState({ nkWho: m }) })),
            nkBtn: ({ ms: 'Meilenstein anlegen', msr: 'Meilenstein anlegen', gate: 'Gate anlegen', ap: 'Arbeitspaket anlegen' })[nk],
            nkAdd: () => { const name = (this.state.nkName || '').trim(); if (!name) return this.setState({ akMsg: 'Erst einen Namen eingeben.' }); if (rng && nkE < nkS) return this.setState({ akMsg: 'Das Ende liegt vor dem Beginn.' });
              const id = 'nk' + (s.rev || 0) + '_' + Object.keys(NODE).length, kl = ({ ms: 'Meilenstein', msr: 'Meilenstein', gate: 'Quality Gate', ap: 'Arbeitspaket' })[nk];
              const c = { id, name, type: rng ? 'ms' : 'gate', start: rng ? nkS : nkE, end: nkE, owner: nkW, tasks: [], done: false, kindLabel: kl, msPoint: nk === 'ms', checks: nk === 'gate' ? ['Checkliste vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet'] : [] };
              if (rng) c.children = [];
              n.children = (n.children || []).concat([c]); NODE[id] = c; PARENT[id] = n.id;
              const fitM = this.fitInto(c, n) + this.autoDep(id);
              this.setState({ rev: (s.rev || 0) + 1, nkName: '', akMsg: kl + ' „' + name + '“ unter „' + n.name + '“ angelegt, ' + (rng ? fmt(D(c.start)) + ' bis ' + fmt(D(c.end)) : 'Termin ' + fmt(D(c.end))) + '. Steht sofort im Gantt' + (nkW !== 'Du' ? ', ' + nkW + ' ist benachrichtigt' : '') + '.' + fitM }); } }; })(),
        ntAdd: ntAddF, ntHasLoose: loose.length > 0, ntLoose: loose.map(x => ({ label: x.title, title: x.title + ' · fällig ' + fmt(D(x.due)) + ' · ' + this.ownerOf(x), go: () => linkTask(x.id, '„' + x.title + '“ gehört jetzt zu „' + n.name + '“.') })),
        kids, hasKids: kids.length > 0, shiftBtns: [['◀ 1 Woche früher', 'move', -7], ['1 Woche später ▶', 'move', 7]].concat(n.type !== 'gate' ? [['Start +1 Woche (kürzer)', 'start', 7], ['Ende −1 Woche (kürzer)', 'end', -7], ['Ende +1 Woche (länger)', 'end', 7]] : []).map(([label, md, d]) => ({ label, go: () => this.shiftNode(n.id, md, d) })), tasks: tks, hasTasks: tks.length > 0, canJump: !inPlanung, jump: () => this.jumpTo(n.id),
        sp: spN && typeof ecSpPanel === 'function' ? ecSpPanel(this, n, t, accent) : { has: false, ziele: [], risiken: [], noZiele: true, noRisiken: true }
      });
    } else if (pan && pan.kind === 'crs') {
      p = Object.assign(p, { isCrList: true, kindLabel: 'SM42 Schraubstation', title: 'Change Requests', crumbs: [{ label: 'SM42 Schraubstation', open: () => this.openProject('sm42') }] });
    } else if (pan && pan.kind === 'cr' && crCur) {
      p = Object.assign(p, { isCr: true, kindLabel: 'Change Request ' + crCur.id, title: crCur.title, crumbs: [{ label: 'Change Requests', open: () => this.setState({ panel: { kind: 'crs', id: 'crs', from: 'planung' } }) }] });
    } else if (pan && pan.kind === 'story') {
      const st2 = STORIES[pan.id], a = s.acs[pan.id], status = st2.sprint === 4 ? s.sst[pan.id] : (s.plan5.includes(pan.id) ? 'Sprint 5 geplant' : 'Product Backlog');
      p = Object.assign(p, {
        isStory: true, kindLabel: 'User Story · ' + st2.key, title: st2.title,
        chip: status === 'Done' ? { label: '✓ Done', bg: GREEN, fg: '#FFFFFF', bd: GREEN } : { label: status, bg: t.surface, fg: t.text, bd: t.strong },
        dates: st2.sprint === 4 ? 'Sprint 4 · 02.11.–' + TODAY_DM + '' : '',
        crumbs: [{ label: 'Retrofit Linie 2', open: () => this.openProject('rl2') }, { label: 'Epic ' + st2.epic, open: () => this.setState({ sview: 'backlog' }) }],
        role: st2.role, goal: st2.goal, benefit: st2.benefit, epic: st2.epic, mo: st2.mo, sp: st2.sp + ' SP', owner: st2.owner,
        acCount: a.filter(Boolean).length + '/' + a.length, noAc: st2.ac.length === 0,
        acs: st2.ac.map((text, i) => ({ text, pressed: a[i] ? 'true' : 'false', mark: a[i] ? '✓' : '', bg: a[i] ? GREEN : 'transparent', bd: a[i] ? GREEN : t.strong, strike: a[i] ? 'line-through' : 'none',
          toggle: () => { const acs = Object.assign({}, s.acs); acs[pan.id] = a.slice(); acs[pan.id][i] = !a[i]; this.setState({ acs, boardMsg: '' }); } }))
      });
    } else if (pan && pan.kind === 'vnode') {
      const v = VNODE[pan.id], stv = this.vStatus(v), pr = VNODE[v.pair], done = v.kids.filter(k => k[2]).length;
      p = Object.assign(p, {
        isVnode: true, kindLabel: 'V-Ebene', title: v.name, chip: this.chip(stv, t, accent), dates: fmt(D(v.start)) + D(v.start).getFullYear() + ' – ' + fmt(D(v.end)) + D(v.end).getFullYear(),
        crumbs: [{ label: 'Prüfstand Drehmoment', open: () => this.openProject('pd') }], owner: v.owner,
        progress: Math.round(done / v.kids.length * 100) + ' % (' + done + ' von ' + v.kids.length + ')',
        kidsTitle: v.side === 'R' ? 'Testfälle' : 'Untermeilensteine und Arbeitspakete',
        kids: v.kids.map(([name, date, ok], i) => { const tid = v.id + 'k' + i, tx = TASK[tid]; return { name, code: this.codeOf('t:' + tid), date: fmt(D(tx ? tx.due : date)), chip: this.chip(tx ? this.taskStatus(tx) : (ok ? 'erledigt' : (D(date) < TODAY ? 'ueberfaellig' : 'plan')), t, accent), open: () => (tx ? this.openTask(tid, 'vmodel') : null) }; }),
        pairLabel: v.side === 'R' ? 'Verifiziert die Ebene' : (v.side === 'B' ? 'Wird geprüft durch' : 'Wird verifiziert durch'),
        pairName: pr.name, coverage: 'Abdeckung ' + (v.side === 'R' ? v.cov : pr.cov) + ' %',
        openPair: () => this.setState({ panel: { kind: 'vnode', id: pr.id, from: 'vmodel' } })
      });
    } else if (pan && pan.kind === 'wissen') {
      const w = WK[pan.id] || WISSEN.find(x => x.id === pan.id), hp = !!s.wHelp[w.id];
      p = Object.assign(p, {
        isWissen: true, kindLabel: w.cat + (w.kind ? (w.kind === 'gut' ? ' · lief gut' : ' · verbessern') : ''), title: w.title,
        chip: { label: w.cat, bg: W_CAT[w.cat], fg: '#FFFFFF', bd: W_CAT[w.cat] }, dates: w.date,
        crumbs: [{ label: 'Wissen', open: () => this.setState({ screen: 'wissen', panel: null }) }],
        origin: w.origin, owner: w.author,
        wtags: w.tags.map(tg => ({ label: tg, go: () => this.setState({ screen: 'wissen', wtag: tg }) })),
        wfields: w.f.map(([label, text]) => ({ label, text })),
        helpPressed: hp ? 'true' : 'false', helpLabel: (hp ? '✓ Hilfreich ' : 'Hilfreich ') + (w.help + (hp ? 1 : 0)),
        helpBtn: hp ? { bg: GREEN, fg: '#FFFFFF', bd: GREEN } : { bg: t.surface, fg: t.text, bd: t.strong },
        toggleHelp: () => { const h = Object.assign({}, s.wHelp); h[w.id] = !h[w.id]; this.setState({ wHelp: h }); },
        adoptLabel: w.cat === 'Vorlage' ? 'In Projekt übernehmen' : 'Als Aufgabe übernehmen',
        adopt: () => { if (w.cat === 'Vorlage') { if ((s.userTpl || []).some(u2 => u2.name === w.title)) return this.setState({ wMsg: '„' + w.title + '“ steht schon unter „+ Neues Projekt“.' });
            this.setState({ userTpl: (s.userTpl || []).concat([{ key: 'utw' + (s.userTpl || []).length, name: w.title, stufe: 2, model: 'Wasserfall', from: null, nodes: [], base: /Sondermaschine/.test(w.title) ? 'sm' : (/Inbetriebnahme/.test(w.title) ? 'ibn' : null) }]), wMsg: '„' + w.title + '“ steht ab jetzt als Vorlage unter Projekte › „+ Neues Projekt“.' }); return; }
          const id = this.quickTask({ title: 'Lesson anwenden: ' + w.title, proj: 'SM42 Schraubstation', due: '2026-11-27' });
          this.setState({ wMsg: 'Als Aufgabe in SM42 angelegt (Backlog, fällig 27.11.): „Lesson anwenden: ' + w.title + '“.', wLastTask: id }); },
        canJump: !!w.okey, jump: () => w.okey && this.openProject(w.okey)
      });
    } else if (pan && pan.kind === 'new') {
      p = Object.assign(p, { isNew: true, kindLabel: 'Neu', title: s.nt.ctx && PNAME_OF[s.nt.ctx] ? 'Neu in ' + PNAME_OF[s.nt.ctx] : 'Neu anlegen', dates: s.nt.ctx && PNAME_OF[s.nt.ctx] ? 'Aufgabe, Meilenstein, Quality Gate oder Phase' : 'Aufgabe, Projekt oder Projektantrag' });
    } else if (pan && pan.kind === 'settings') {
      p = Object.assign(p, { isSettings: true, kindLabel: 'Projekteinstellungen', title: set.title, crumbs: [{ label: PJS.name, open: () => (SKU ? this.setState({ panel: null }) : this.openProject(SK)) }] });
    }
    if (pan && pan.kind === 'story' && akObj) { const x = akObj, cm = (COMMENTS[x.id] || []).concat(s.comments[x.id] || []), mention = Array.from(new Set([STORIES[pan.id].owner].concat((PMEMBERS[akPk] || []).map(m => m[0])).filter(n2 => n2 !== 'Du' && n2 !== 'Kunde'))).slice(0, 3);
      Object.assign(p, { comments: cm.map(([who, when, text]) => ({ who, when, text, ini: ecIni(who), av: ecAv(who, '#5C5C5C') })), hasComments: cm.length > 0, cmCount: cm.length ? '(' + cm.length + ')' : '',
        cmCmp: cmp('cm:' + x.id, { always: true, title: 'Kommentar oder Nachricht', ph: 'Schreiben … mit @Name erwähnen (Vorschläge erscheinen beim Tippen)', chips: mention.map(n2 => '@' + (typeof ecMentionName === 'function' ? ecMentionName(n2) : n2)), send: 'Senden', err: 'Bitte etwas schreiben.',
          onSend: v => this.setState({ comments: Object.assign({}, this.state.comments, { [x.id]: (this.state.comments[x.id] || []).concat([['Du', 'gerade eben', v]]) }), pMsg: 'Kommentar gespeichert. Alle Beteiligten sehen ihn an der Story.' }) }) }); }
    { const pc0 = !pan ? '' : (pan.kind === 'task' ? this.codeOf('t:' + pan.id) : ((pan.kind === 'node' || pan.kind === 'vnode') ? this.codeOf(pan.id) : '')); p.code = pc0; p.hasCode = !!pc0; }

    const rt = rtTyp ? ecPanelBuild(this, { s, t, accent, accentText, pan, p, ak, akObj, akKey, typ: rtTyp, keys: rtKeys, act: rtAct }) : { has: false };

    return {
      t, accent, accentText, rowH, tr, nav, is, other: { title: o[0], text: o[1] },
      langs: LANGS.map(([k, label, title]) => ({ label, title, pressed: s.lang === k ? 'true' : 'false', bg: s.lang === k ? t.surface : 'transparent', fg: s.lang === k ? t.text : t.muted, go: () => this.setState({ lang: k }) })),
      langBtn, langDe: s.lang === 'de' ? 'true' : 'false', langEn: s.lang === 'en' ? 'true' : 'false',
      setDe: () => this.setState({ lang: 'de' }), setEn: () => this.setState({ lang: 'en' }),
      hasOverdue: !s.erst && overdueCount > 0, overdueCount, hasUnread: !s.erst && unreadCount > 0, unreadCount,
      counters, groups, filterHint, waitMe,
      ibl: Object.assign(ibl, { kiCount: String(DRAFTS.length) }), dashX, dashLayouts, dashReset, editDash: s.editDash, toggleEdit: () => this.setState({ editDash: !s.editDash }), editBtn, wBorder, palette, focus, inboxPreview, inTab, inTabs, inOpenCls: s.inOpen ? 'open' : '', inClose: () => this.setState({ inOpen: false }), myLoad, loadLine, loadNoEst, week,
      inboxFilters, inboxList, ib, gateChecks, timesheet, criteria,
      teamTabs, tmed, tm, kws: KWS,
      mx: (() => { const TM = { analyse: 'risk', risiken: 'risk', zeiten: 'zeit', kapazitaet: 'res', status: 'status', opl: 'opl', abschluss: 'close', aenderungen: 'cr', verlauf: 'audit' };
        if (s.screen === 'pn' && s.upSel) { const U0 = (s.uprojs || []).find(u => u.key === s.upSel); if (U0) { const ps0 = Object.assign({ stufe: U0.stufe, mods: U0.mods || {} }, (s.psetBy || {})[U0.key] || {}); return this.modX(U0.key, TM[s.upTab] || '', t, accent, k => { const m = P_MODS.find(x => x[0] === k); return ps0.mods && ps0.mods[k] !== undefined ? ps0.mods[k] : (m ? ecModStd(k, ps0.stufe, /V-Modell/.test(U0.model || ''), m[2]) : true); }); } }
        return this.modX(s.screen === 'projekt' ? s.proj : null, TM[s.ptab] || '', t, accent, modC); })(),
      mbr: this.memberUI(OVK, t, accent, modC('raci')), projArch, ecChef: (window.EC_CHEF || 'Geschäftsleitung'), ecFirma: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? !!window.EC_FIRMA : true), ecReal: (typeof EC_REAL !== 'undefined' && EC_REAL), ecDemo: !(typeof EC_REAL !== 'undefined' && EC_REAL), ecTut: (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecTutorial(this) : { show: false, steps: [] }, ecDueTxt: (typeof EC_REAL !== 'undefined' && EC_REAL) ? ecDueText(this) : '2 Dinge sind überfällig, 2 heute fällig · Kacheln lassen sich per Ziehen umordnen', ecPriv: ((typeof EC_REAL !== 'undefined' && EC_REAL) && !window.EC_FIRMA), ecLogoutGo: () => { if (typeof window !== 'undefined' && window.ecLogout) window.ecLogout(); }, ecHeute: TODAY_DE, ecPortSub: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? (this.repOrg() ? 'Portfolio ' + this.repOrg() + ' · ' : 'Portfolio · ') + 'Stand ' + TODAY_DE : 'Portfolio Bereich Technik · Sicht Bereichsleitung · Stand ' + TODAY_DE), ecKwNow: ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46'), projects: projectsAll, ...(() => { const sp = this.tabSplit(ptabs.filter(x => x.show !== false)); return { ptabs: sp.main, ptMore: sp }; })(), pnw, pn, pt, msCounters, nextMs, projOverdue, team, board,
      members, raciCols: PRACI[OVK].cols, raciRows, akv, akvBtn, akvIsTable: s.akv === 'tabelle' ? 'true' : 'false', akvIsDiagram: s.akv === 'diagramm' ? 'true' : 'false',
      akvShowTable: s.akv === 'tabelle', akvShowDiagram: s.akv === 'diagramm',
      akvTable: () => this.setState({ akv: 'tabelle' }), akvDiagram: () => this.setState({ akv: 'diagramm' }),
      anfHint: (n0 => ({ has: n0 > 0, label: n0 + (n0 === 1 ? ' Aufgaben-Anfrage wartet' : ' Aufgaben-Anfragen warten') + ' im Posteingang', go: () => this.setState({ screen: 'eingang', anfOpen: true, panel: null }) }))(reqMe.filter(q2 => q2.acts.length).length),
      anfBox: (n0 => ({ open: s.anfOpen !== false, openA: s.anfOpen !== false ? 'true' : 'false', icon: s.anfOpen !== false ? '▾' : '▸', bg: s.anfOpen !== false ? t.soft : t.surface, count: n0 ? n0 + ' offen' : 'nichts offen', toggle: () => this.setState({ anfOpen: s.anfOpen === false }) }))(reqMe.filter(q2 => q2.acts.length).length),
      arb: (() => { const hid = s.arbHide || {}, vis = ARB_T.filter(x => !hid[x[0]] && !(x[0] === 'abwesenheit' && ((typeof window !== 'undefined' && window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false) || !!s.absOff))).map(x => x[0]), cur = vis.includes(s.arbTab) ? s.arbTab : 'aufgaben';
        return { tag: cur === 'tag', aufgaben: cur === 'aufgaben', fokus: cur === 'fokus', anfragen: false, besprechung: cur === 'besprechung', abwesenheit: cur === 'abwesenheit', fokusInline: cur === 'aufgaben' && !!hid.fokus,
          cfgOpen: !!s.arbCfg, cfgToggle: () => this.setState({ arbCfg: !s.arbCfg }),
          opts: ARB_T.filter(x => x[3] && !(x[0] === 'abwesenheit' && ((typeof window !== 'undefined' && window.EC_FIRMA_CFG && window.EC_FIRMA_CFG.urlaub === false) || !!s.absOff))).map(([k, ic, l]) => { const on = !hid[k]; return { label: (on ? '✓ ' : '+ ') + l, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => this.setState({ arbHide: Object.assign({}, this.state.arbHide, { [k]: on }) }) }; }) }; })(), mt, ntf,
      arbTabs: ARB_T.filter(x => !(s.arbHide || {})[x[0]]).map(([k, icon, label]) => { const vis2 = ARB_T.filter(x => !(s.arbHide || {})[x[0]]).map(x => x[0]), cur2 = vis2.includes(s.arbTab) ? s.arbTab : 'aufgaben', on = cur2 === k, n2 = k === 'fokus' ? TASKS.filter(x => x.mine && this.bucketOf(x) === 'Fokus' && !this.isDone(x)).length : 0;
        return { icon, label, sel: on ? 'true' : 'false', bg: on ? t.surface : 'transparent', fg: on ? t.text : t.muted, sh: on ? '0 1px 2px rgba(0,0,0,0.12)' : 'none', hasBadge: n2 > 0, badge: String(n2), go: () => this.setState({ arbTab: k }) }; }),
      imp, crx, crd1, chat, trs: (tl => ({ n: String(tl.length + (s.pTrash || []).length), has: tl.length + (s.pTrash || []).length > 0, go: () => this.setState({ screen: 'papierkorb', panel: null, trMsg: '' }), hdBg: s.screen === 'papierkorb' ? t.soft : t.surface,
        count: tl.length + (s.pTrash || []).length ? '(' + (tl.length + (s.pTrash || []).length) + ')' : '', open: !!s.trashOpen, openA: s.trashOpen ? 'true' : 'false', bg: s.trashOpen ? t.soft : t.surface, toggle: () => this.setState({ trashOpen: !s.trashOpen, trMsg: '' }),
        hasMsg: !!s.trMsg, msg: s.trMsg || '', empty: tl.length === 0 && !(s.pTrash || []).length,
        items: (s.pTrash || []).map(pe => ({ kid: 'Projekt', title: pe.u.name, sub: pe.tasks.length + ' Aufgaben · gelöscht ' + pe.when + ' von ' + (pe.by === 'Du' ? 'dir' : pe.by) + ' · noch 30 Tage',
          restore: () => { pe.tasks.forEach(x => { if (!TASK[x.id]) { TASKS.push(x); TASK[x.id] = x; } }); this.setState({ uprojs: (this.state.uprojs || []).concat([pe.u]), pTrash: (this.state.pTrash || []).filter(z => z !== pe), trMsg: '„' + pe.u.name + '“ ist wiederhergestellt.', rev: (this.state.rev || 0) + 1 }); },
          purge: () => this.setState({ pTrash: (this.state.pTrash || []).filter(z => z !== pe), trMsg: '„' + pe.u.name + '“ endgültig gelöscht.' }) })).concat(tl.filter(e => e.node).map(e => ({ kid: e.kind, title: e.node.name, sub: e.pname + ' · gelöscht ' + e.when + ' von ' + (e.by === 'Du' ? 'dir' : e.by) + ' · noch 30 Tage', restore: () => this.restoreNode(e.id), purge: () => this.setState({ trash: this.state.trash.filter(z => z !== e), trMsg: '„' + e.node.name + '“ endgültig gelöscht.' }) }))).concat(tl.filter(e => !e.node).map(e => { const x = TASK[e.id] || e.t || { title: e.id, proj: '' }; return { kid: x.kid || '', title: x.title, sub: x.proj + ' · gelöscht ' + e.when + ' von ' + (e.by === 'Du' ? 'dir' : e.by) + ' · noch 30 Tage', restore: () => this.restoreTask(e.id), purge: () => this.setState({ trash: this.state.trash.filter(z => z.id !== e.id), trMsg: '„' + x.title + '“ endgültig gelöscht.' }) }; })) }))(s.trash || []),
      ko, km, sr, pw, dr, ak: Object.assign(ak, { ppl: mkPpl(ak.nOwn || [], ak.nCo || [], ak.nCoText || '', 'n') }), docs, log, budget, hours, invoices, finSum, dy, ovw, ovx, tp, kiAd, weekHasMsg: !!s.weekMsg, weekMsg: s.weekMsg || '',
      bl: (() => { const all = Object.values(NODE).filter(n => blMap[n.id]), moved = all.filter(n => dd(D(blMap[n.id][1]), D(n.end)) !== 0), late = moved.filter(n => dd(D(blMap[n.id][1]), D(n.end)) > 0), mx = moved.reduce((m0, n) => Math.max(m0, dd(D(blMap[n.id][1]), D(n.end))), 0);
        return { onA: blOn ? 'true' : 'false', ring: blOn ? accent : t.border, btn: blOn ? '▬ Baseline an' : '▬ Baseline aus', toggle: () => this.setState({ blOn: !blOn }),
          text: blCur ? 'Baseline vom ' + blCur.date + ': ' + (moved.length ? moved.length + ' Termine verschoben, ' + late.length + ' später' + (mx > 0 ? ', größte Verschiebung +' + mx + ' Tage' : '') + '. Grauer Balken = Plan laut Baseline.' : 'alle Termine wie geplant.') : 'Noch keine Baseline gespeichert.',
          save: () => { const map = {}; Object.values(NODE).forEach(n => { if (!n.pd) map[n.id] = [n.start, n.end]; }); this.setState({ blBy: Object.assign({}, s.blBy, { sm42: { date: '' + TODAY_DE + '', map } }), blMsg: 'Neue Baseline gespeichert (' + TODAY_DE + '). Die alte bleibt im Verlauf; Abweichungen zählen ab jetzt gegen diesen Stand.' }); },
          hasMsg: !!s.blMsg, msg: s.blMsg || '' }; })(),
      mta: this.mtaUI({ key: 'sm42', tree: TREE, blMap, blDate: blCur ? blCur.date : '', reports: MTA_REPORTS, hist: MTA_HIST, t, accent, accentText }),

      critC: this.theme().critC, months, monthLines, todayLeft, rows, legend, toggleAll, toggleAllLabel: allOpen ? 'Alle zuklappen' : 'Alle aufklappen',
      stacey, staceyZone, staceyRec,
      pj, pjPlaceholder, goPlanung: () => this.setState({ ptab: mainTab }),
      zy, ring, sprintStrip, rCfg, ptl, pTabMeOpts, pTabMeOpen, pTabMeToggle, kbHead, kbLanes, laneBtns, kbKpis, kbMsg, cfd, kbGrid, kbMinW, kbAddCol, kbAdd, kbReport,
      scrumViews, sv, backlog, planLeft, planRight, plan, capacity, sboard, burn, boardMsg, goalBtns, reviewRows, review, retro, retroInfo, sp5, moodBtns, moodAvg, velocity, scrumKpis,
      _abs: (typeof ecAbsCls === 'function' ? ecAbsCls(this) : ''), _ol: (typeof ecOlInit === 'function' ? ecOlInit(this) : ''), vtr: (typeof ecVertr === 'function' ? ecVertr(this, t, accent) : { show: false, opts: [] }), sc2, vx, wfx, kbm: (typeof ecKb === 'function' && s.screen === 'projekt' ? ecKb(this, s.proj, t, accent) : { show: false, F: {}, m: {}, cfd: {} }), lst: (typeof ecLst === 'function' && s.screen === 'projekt' ? ecLst(this, s.proj, t, accent) : { show: false, Q: [], cls: '' }), absSw: (typeof ecAbsSw === 'function' ? ecAbsSw(this, t, accent) : {}), pcat, kto, apiK: (typeof ecApiVals === 'function' ? ecApiVals(this, t, accent) : {}), dsg: (typeof ecDsgVals === 'function' ? ecDsgVals(this) : {}), fgr: (typeof ecFirmaVals === 'function' ? ecFirmaVals(this) : {}), abv: (typeof ecAboVals === 'function' && pcat && pcat.is && pcat.is.abo ? ecAboVals(this) : {}), fi: (typeof ecFremdVals === 'function' ? ecFremdVals(this) : {}), vnodes, vlinks, vmx, spiral, vpoly: (typeof VNx !== 'undefined' ? VNx : VN).map(v => v.x + ',' + v.y).join(' '), upv, scr,
      mv, fo, dash, paletteItems, mo, msh, dashHasMsg: !!s.dashMsg, dashMsg: s.dashMsg,
      openMobil: () => this.setState({ screen: 'mobil', panel: null, moScreen: 'list', moMsg: '' }),
      focusRows, themeBars, prioSug, applySug, aThemes, aFocusHint,
      adViews, ad, ig, fb, wn, brief, er, sf, sfu, ecKbd, isF, inv, orgTop, orgTeams, orgDetail, orgTargets, orgHist, orgPeople, rules, pfBtns, pf, groupsAd, vertrList, vtPick,
      adHasMsg: !!s.adMsg, adMsg: s.adMsg, adRing: s.screen === 'admin' || s.screen === 'profil' ? accent : '#FFFFFF', wKiOpen: !!s.wKi, wKiOpenA: s.wKi ? 'true' : 'false', wKiBtn: s.wKi ? '🧠 KI-Vorschläge ausblenden' : '🧠 KI-Vorschläge zum Pflegen', wKiToggle: () => this.setState({ wKi: !s.wKi }),
      wSideOpen: !!s.wSide, wSideOpenA: s.wSide ? 'true' : 'false', wSideBtn: s.wSide ? 'Häufige Themen und Lessons Learned ausblenden' : 'Häufige Themen und Lessons Learned', wSideToggle: () => this.setState({ wSide: !s.wSide }),
      navShow: (s.erst || sfNavLimit) ? { projekte: true, teams: false, wissen: false, berichte: false, eingang: false } : (h => ({ projekte: !h.projekte, teams: !h.teams && !((typeof EC_REAL !== 'undefined' && EC_REAL) && !window.EC_FIRMA), wissen: !h.wissen, berichte: !h.berichte, eingang: !h.eingang }))(s.navHide || {}), navCls: s.navOpen ? 'open' : '', navOpen: !!s.navOpen, navOpenA: s.navOpen ? 'true' : 'false',
      burger: () => this.setState({ navOpen: !s.navOpen }), navClose: () => this.setState({ navOpen: false }), navCfg: () => this.setState({ screen: 'profil', prfCat: 'ui', navOpen: false, panel: null, profMsg: 'Unter „Meine Oberfläche“ legst du fest, welche Bereiche im Menü stehen. Die Reiter in Meine Arbeit stellst du unter „Darstellung und Sprache“ ein.' }),
      openProfil: () => this.setState({ screen: 'profil', panel: null, profMsg: '' }), prf,
      openAdmin: () => ((typeof EC_REAL !== 'undefined' && EC_REAL) ? this.setState({ screen: 'ecadmin', panel: null }) : this.setState({ screen: 'admin', panel: null, adMsg: '' })),
      vtSave: () => this.setState({ vtSet: true, adMsg: 'Vertretung festgelegt: ' + s.vtBy + ' gibt vom 21.12.2026 bis 06.01.2027 an deiner Stelle frei. ' + s.vtBy + ' ist benachrichtigt.' }),
      aSteps, aIs, aClar, aTech, aZone, aTeams, aEff, aStart, aCap, aNoCap: aCap.length === 0, aSum, aF, aNext, aBack, myAntraege, zt,
      aHasMsg: !!s.aMsg, aMsg: s.aMsg, aDraft: () => this.setState({ aMsg: 'Entwurf gespeichert. Du findest ihn unter Projekte › Meine Anträge.' }),
      openAntrag: () => this.setState({ screen: 'antrag', aStep: 1, panel: null, aMsg: '' }), goProjekte: () => this.setState({ screen: 'projekte' }),
      nt, reqMe, reqMeCount: REQ_ME.length, sent, hasSent: s.sent.length > 0, reqLoad,
      openNew: () => this.neu(),
      rBoard: () => { this.setState({ rMsg: 'Lenkungskreis-Deck wird erzeugt …' }); this.pptBoard(t, accent).then(n0 => this.setState({ rMsg: 'Lenkungskreis-Deck mit ' + n0 + ' Folien heruntergeladen: Titel, Agenda, Portfolio, eine Folie je Projekt, Ressourcenkonflikte, Entscheidungsbedarf.' })).catch(e => this.setState({ rMsg: 'Fehler: ' + (e && e.message ? e.message : e) })); },
      tdl: this.layUI('teamsdash', ['plan', 'kap', 'eingang', 'quali', 'zert'], { plan: 'Tagesplanung', kap: 'Kapazität 6 Wochen', eingang: 'Team-Eingang', quali: 'Qualifikationsmatrix', zert: 'Zertifikate' }, [], t, accent, { kap: 'half', eingang: 'half', quali: 'half', zert: 'half' }),
      cfmOn: !!s.cfm, cfmText: s.cfm || '', cfmTitle: this._cfmOkLabel ? 'Bitte bestätigen' : 'Wirklich löschen?', cfmIcon: this._cfmOkLabel ? '❓' : '🗑', cfmOkLabel: this._cfmOkLabel || 'Ja, löschen', cfmOkBg: this._cfmOkLabel ? '#0F6CBD' : '#C50F1F', cfmOk: () => { const b = this._cfmBtn, f = this._cfmFn; this._cfmBtn = null; this._cfmFn = null; this.setState({ cfm: null }); if (typeof f === 'function') { try { f({ target: b, currentTarget: b, preventDefault() {}, stopPropagation() {} }); } catch (er) { if (typeof console !== 'undefined') console.error(er); } } else if (b && b.isConnected) { b.__ecOk = true; b.click(); } }, cfmNo: () => { this._cfmBtn = null; this._cfmFn = null; this.setState({ cfm: null }); },
      rViews, rv1, rConf, rKpis, rHasMsg: !!s.rMsg, rMsg: s.rMsg, rFilterOn: s.rFilter !== 'alle', rFilterLabel: RF[s.rFilter] || '',
      rClearFilter: () => this.setState({ rFilter: 'alle' }), portRows, portEmpty: portRows.length === 0, portAll, pf: pfo,
      rMonths, rToday: rp(TODAY_ISO), roadRows, capRows, reportRows, rAutoBtn, rAutoPressed: s.rAuto ? 'true' : 'false',
      rToggleAuto: () => this.setState({ rAuto: !s.rAuto, rMsg: s.rAuto ? 'Automatischer Versand aus.' : 'Der Statusbericht geht ab jetzt jeden Freitag um 12:00 an die Geschäftsführung.' }),
      rExport: () => { const kwTxt = 'KW ' + ecIsoKw(TODAY), esc = v => String(v == null ? '' : v).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
        const rowsH = reportRows.map(r => '<tr><td>' + esc(r.rank) + '</td><td><b>' + esc(r.name) + '</b><br><small>' + esc(r.sub) + '</small></td><td>' + esc(r.model) + '</td></tr>').join('');
        const html = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Statusbericht ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '</title><style>body{font-family:Segoe UI,Arial,sans-serif;margin:32px;color:#1b1b1b}h1{font-size:22px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}small{color:#616161}@media print{button{display:none}}</style></head><body><h1>Statusbericht ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + ' · Engineering Cockpit</h1><p>Stand ' + TODAY_DE + ' · ' + reportRows.length + ' Projekte nach Priorität</p><table><tr><th>#</th><th>Projekt</th><th>Modell</th></tr>' + rowsH + '</table><p><button onclick="window.print()">Als PDF drucken</button></p></body></html>';
        let ok = false; try { if (typeof Blob !== 'undefined' && typeof document !== 'undefined') { const url = URL.createObjectURL(new Blob([html], { type: 'text/html' })), a = document.createElement('a'); a.href = url; a.download = 'Statusbericht_' + kwTxt.replace(' ', '') + '.html'; document.body.appendChild(a); a.click(); a.remove(); ok = true; } } catch (er) { ok = false; }
        this.setState({ rMsg: ok ? 'Statusbericht_' + kwTxt.replace(' ', '') + '.html heruntergeladen. Öffnen und „Als PDF drucken“ wählen. Im fertigen Cockpit erzeugt der Server das PDF direkt.' : 'Der Browser hat den Download blockiert. Im fertigen Cockpit erzeugt der Server das PDF.' }); },
      rMail: () => { const body = 'Hallo,\n\nanbei der Statusbericht ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + ':\n\n' + reportRows.map(r => r.rank + '. ' + r.name + ' – ' + r.sub).join('\n') + '\n\nViele Grüße';
        let ok = false; try { if (typeof window !== 'undefined' && window.open) { ok = !!window.open('mailto:?subject=' + encodeURIComponent('Statusbericht ' + ((typeof EC_REAL !== 'undefined' && EC_REAL) ? 'KW ' + ecKw(TODAY) : 'KW 46') + '') + '&body=' + encodeURIComponent(body), '_blank'); } } catch (er) { ok = false; }
        this.setState({ rMsg: ok ? 'Dein Mailprogramm öffnet einen Entwurf mit dem Statusbericht. Empfänger eintragen und senden.' : 'Der Browser lässt hier kein Mailprogramm öffnen. Im fertigen Cockpit legt der Server den Entwurf über Microsoft Graph in Outlook ab.' }); },
      wNew: () => this.setState({ wEd: s.wEd ? null : { cat: s.wcat && s.wcat !== 'alle' ? s.wcat : 'Lessons Learned', kind: 'verbessern', title: '', a: '', b: '', c: '', tags: '', okey: '' }, wMsg: '' }),
      wF: (() => { const E = s.wEd; if (!E) return { open: false };
        const FL = { 'Lessons Learned': ['Beobachtung', 'Ursache', 'Empfehlung'], 'Technik-Gedächtnis': ['Symptom', 'Ursache', 'Lösung'], 'Vorlage': ['Zweck', 'Inhalt', 'Hinweise'] }[E.cat] || ['Beobachtung', 'Ursache', 'Empfehlung'];
        const setE = patch => this.setState({ wEd: Object.assign({}, this.state.wEd, patch), wMsg: '' }), inp = k => e => setE({ [k]: e && e.target ? e.target.value : '' });
        const chip = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
        const projs = [['', 'ohne Projekt']].concat((s.uprojs || []).map(u => [u.key, u.name])).concat(typeof EC_REAL !== 'undefined' && EC_REAL ? [] : Object.keys(PNAME_OF).map(k => [k, PNAME_OF[k]]));
        return { open: true, cats: Object.keys(W_CAT).map(k => chip(E.cat === k, k, () => setE({ cat: k }))), isLL: E.cat === 'Lessons Learned', kinds: [['gut', 'Lief gut'], ['verbessern', 'Verbessern']].map(([k, l]) => chip(E.kind === k, l, () => setE({ kind: k }))),
          title: E.title, setTitle: inp('title'), la: FL[0], lb: FL[1], lc: FL[2], a: E.a, b: E.b, c: E.c, setA: inp('a'), setB: inp('b'), setC: inp('c'), tags: E.tags, setTags: inp('tags'),
          projs: projs.slice(0, 30).map(([k, l]) => chip(E.okey === k, l, () => setE({ okey: k }))),
          save: () => { const E2 = this.state.wEd || {}; if (!(E2.title || '').trim()) return this.setState({ wMsg: 'Bitte einen Titel eingeben.' }); if (!(E2.a || '').trim() && !(E2.b || '').trim() && !(E2.c || '').trim()) return this.setState({ wMsg: 'Bitte mindestens ein Feld ausfüllen.' });
            const id = 'w' + Date.now().toString(36), f = [[FL[0], (E2.a || '').trim()], [FL[1], (E2.b || '').trim()], [FL[2], (E2.c || '').trim()]].filter(x => x[1]);
            WISSEN.unshift({ id, cat: E2.cat, kind: E2.cat === 'Lessons Learned' ? E2.kind : undefined, title: E2.title.trim(), origin: E2.okey ? (this.pnm(E2.okey) || PNAME_OF[E2.okey] || '') : '', okey: E2.okey || '', date: fmt(TODAY) + TODAY.getFullYear(), author: 'Du', help: 0,
              tags: String(E2.tags || '').split(/[,;]/).map(x => x.trim()).filter(Boolean), f });
            this.setState({ wEd: null, wcat: 'alle', wtag: null, rev: (this.state.rev || 0) + 1, wMsg: '„' + E2.title.trim() + '“ ist im Wissen gespeichert und für alle auffindbar.' }); },
          cancel: () => this.setState({ wEd: null, wMsg: '' }) }; })(),
      wCats, wTagOn: !!s.wtag, wTag: s.wtag || '', wClearTag: () => this.setState({ wtag: null }), wHasMsg: !!s.wMsg, wMsg: s.wMsg,
      wSuggest, wList, wEmpty: wList.length === 0, wTopics, wProj,
      panelOpen: !!pan, rt, p: Object.assign(p, { ppl: mkPpl(p.ownPick || [], p.coPick || [], p.coText || '', 'p') }), settings,
      closePanel: () => this.setState({ panel: null, highlight: null }),
      openSettings: () => this.setState({ panel: { kind: 'settings', id: 'settings', from: s.screen === 'pn' ? 'pn' : 'projekt' }, setSub: null, setMsg: '' }), set
    };
  }
}
