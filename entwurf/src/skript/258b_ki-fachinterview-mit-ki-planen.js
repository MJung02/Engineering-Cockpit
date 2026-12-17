
    // Mit KI planen: Fachinterview → Vorgehensmodell mit Begründung → Planentwurf (Phasen, Meilensteine, Aufgaben, Risiken, Dokumente) → in den Assistenten übernehmen.
    // Die Empfehlung folgt festen Regeln (nachvollziehbar); den Plan schreibt im Echtbetrieb die KI auf dem Server, sonst (oder wenn sie fehlt) feste Regeln.
    {
      const IV0 = { step: 1, a: { name: nw.name || '', auf: '', ziel: '', nutzen: '', art: '', ende: 'einmal', anf: 1, tech: 1, sich: 'nein', termin: '', team: 'klein', rand: '' }, fam: null, plan: null, aus: null, busy: false, msg: '' };
      const iv = nw.iv ? Object.assign({}, IV0, nw.iv, { a: Object.assign({}, IV0.a, nw.iv.a) }) : null, a = iv ? iv.a : IV0.a;
      const cur = () => { const n0 = this.state.newP || nw; return n0.iv ? Object.assign({}, IV0, n0.iv, { a: Object.assign({}, IV0.a, n0.iv.a) }) : Object.assign({}, IV0); };
      const setIv = patch => { const n0 = this.state.newP || nw; this.setState({ newP: Object.assign({}, n0, { iv: Object.assign({}, cur(), patch), err: '' }) }); };
      const setA = (k, v) => { const c0 = cur(); setIv({ a: Object.assign({}, c0.a, { [k]: v }), plan: null }); };
      const val = e => (e && e.target ? e.target.value : '');
      const ART = [['anlage', 'Maschine oder Anlage'], ['auto', 'Elektro / Automatisierung'], ['sw', 'Software'], ['bau', 'Umbau / Retrofit'], ['org', 'Organisation / Prozess'], ['sonst', 'Etwas anderes']];
      const ANF = ['klar', 'eher klar', 'teils offen', 'unklar', 'völlig offen'], TECH = ['bekannt', 'eher bekannt', 'teils neu', 'neu', 'völlig neu'];
      const TEAM = [['allein', 'Nur ich'], ['klein', '2 bis 3'], ['mittel', '4 bis 9'], ['gross', '10 und mehr']];
      const FAMN = k => (P_FAM.find(f => f[0] === k) || ['', '', k])[2];
      // Empfehlung nach festen Regeln: Stacey-Matrix plus Sicherheit, laufende Arbeit und Größe
      const empf = (() => { const why = [], y = +a.anf || 0, x = +a.tech || 0, hw = /anlage|auto|bau/.test(a.art), klein = a.team === 'allein' || (a.team === 'klein' && x + y <= 1);
        let fam = 'wf', hyR = null;
        if (a.ende === 'laufend') { fam = 'kanban'; why.push('Die Arbeit hat kein festes Ende (Wartung, Support): Kanban hält den Fluss im Blick und begrenzt, was gleichzeitig läuft.'); }
        else if (a.sich === 'ja' && y >= 2) { fam = 'hybrid'; hyR = 'v'; why.push('Sicherheit oder Normen verlangen Nachweise: Das V-Modell prüft jede Ebene gegen ihre Testebene.', 'Die Anforderungen sind noch offen: In den Ebenen wird in kurzen Sprints gearbeitet.'); }
        else if (a.sich === 'ja') { fam = 'v'; why.push('Sicherheit oder Normen verlangen Nachweise: Das V-Modell prüft jede Ebene gegen ihre Testebene und hält die Verfolgbarkeit.'); }
        else if (y >= 3 && hw) { fam = 'hybrid'; hyR = 'wf'; why.push('Hardware braucht feste Phasen mit Freigaben (Bestellung, Fertigung).', 'Die Anforderungen sind noch unklar: Die Umsetzung läuft in Sprints und steuert nach.'); }
        else if (y >= 3 || (y >= 2 && a.art === 'sw')) { fam = 'scrum'; why.push('Was genau gebaut wird, ist noch offen: In Sprints von zwei Wochen liefern, zeigen und nachsteuern.'); }
        else if (x >= 3) { fam = 'spirale'; why.push('Das Ziel ist klar, die Technik aber neu: In Runden mit Prototyp und Versuch wird das Risiko früh kleiner.'); }
        else if (klein && !a.termin) { fam = 'liste'; why.push('Kleines, klares Vorhaben: Eine Liste mit Board reicht, ohne Ballast.'); }
        else { fam = 'wf'; why.push('Ziel und Weg sind klar: Phasen mit Meilensteinen und Quality Gates, gut für feste Termine.'); }
        if (a.sich === 'unklar' && fam !== 'kanban') why.push('Ob Nachweise nötig sind, ist offen: Kläre das früh, sonst passt das V-Modell besser.');
        if (a.termin && fam !== 'kanban') why.push('Endtermin ' + fmt(D(a.termin)) + ': Der Plan wird auf diesen Termin ausgerichtet.');
        if (a.team === 'gross' && fam !== 'kanban') why.push('Großes Team: Rollen und Zuständigkeiten (RACI) früh festlegen.');
        return { fam, hyR, why }; })();
      const famSel = (iv && iv.fam) || empf.fam, hyR = famSel === 'hybrid' ? (empf.fam === 'hybrid' ? empf.hyR : (a.sich === 'ja' ? 'v' : 'wf')) : null, hyA = famSel === 'hybrid' ? 'scrum' : null;
      const modelName = famSel === 'hybrid' ? 'Hybrid: ' + (hyR === 'v' ? 'V-Modell' : 'Gantt (Wasserfall)') + ' mit Scrum' : FAMN(famSel);
      // Feste Phasen je Modell (V-Modell, Spirale); bei Gantt, Liste und Hybrid-Gantt schlägt die KI die Phasen vor
      const BASE = { wf: 'wf0', v: 'v0', scrum: 'sc0', kanban: 'kan0', liste: 'leer', spirale: 'sp0', hybrid: hyR === 'v' ? 'hyv' : 'hyg' }[famSel];
      const SP_RUNDEN = [['Runde 1', 0, 27, null], ['Runde 2', 28, 55, null], ['Runde 3', 56, 83, null]];
      const festPh = famSel === 'v' || (famSel === 'hybrid' && hyR === 'v') ? ((P_TPL[BASE] || {}).phases || []).map(p => p[0]) : (famSel === 'spirale' ? SP_RUNDEN.map(p => p[0]) : []);
      const ohnePh = famSel === 'scrum' || famSel === 'kanban';
      const interviewText = () => { const c0 = cur().a; return ['Projekt: ' + (c0.name || 'ohne Namen'), 'Art: ' + ((ART.find(x => x[0] === c0.art) || ['', 'nicht angegeben'])[1]), 'Ergebnis / Auftrag: ' + c0.auf, 'Erfolg gemessen an: ' + (c0.ziel || 'nicht angegeben'), 'Nutzen: ' + (c0.nutzen || 'nicht angegeben'),
        'Anforderungen: ' + ANF[+c0.anf || 0], 'Technik: ' + TECH[+c0.tech || 0], 'Sicherheit / Normen / Nachweise: ' + c0.sich, 'Endtermin: ' + (c0.termin ? fmt(D(c0.termin)) : 'keiner'), 'Team: ' + ((TEAM.find(x => x[0] === c0.team) || ['', ''])[1]) + ' Personen',
        'Randbedingungen, Risiken, Termine: ' + (c0.rand || 'keine genannt')].join('\n'); };
      // Plan nach festen Regeln (Vorschau, Demo, oder wenn die KI nicht erreichbar ist)
      const regelPlan = () => { const c0 = cur().a, hw = /anlage|auto|bau/.test(c0.art), sw = c0.art === 'sw';
        const PH = { wf: hw ? [['Konzept und Anforderungen', 3, 'G1 Konzeptfreigabe'], ['Planung und Konstruktion', 6, 'G2 Konstruktionsfreigabe'], ['Beschaffung und Fertigung', 6, 'G3 Montage abgeschlossen'], ['Inbetriebnahme und Abnahme', 3, 'G4 Abnahme']]
          : [['Klären und planen', 2, 'Plan freigegeben'], ['Umsetzen', 6, 'Umsetzung abgeschlossen'], ['Prüfen und übergeben', 2, 'Abnahme']], liste: [['Umsetzen', 4, 'Fertig']] };
        PH.hybrid = PH.wf;
        const phasen = festPh.length || ohnePh ? [] : (PH[famSel] || PH.wf).map(([name, wochen, ms]) => ({ name, wochen, ms })), np = Math.max(1, festPh.length || phasen.length);
        const T = hw ? ['Lastenheft mit dem Auftraggeber abstimmen', 'Konzept und Varianten bewerten', 'Konstruktion und Elektroplanung erstellen', 'Stückliste freigeben', 'Langläufer bestellen', 'Fertigung und Montage steuern', 'SPS und HMI programmieren', 'Inbetriebnahme durchführen', 'Abnahme mit dem Kunden durchführen', 'Einweisung und Übergabe']
          : (sw ? ['Ziele und Nutzer klären', 'Backlog mit User Stories füllen', 'Definition of Done festlegen', 'Architektur skizzieren', 'Erste Version bauen', 'Tests automatisieren', 'Review mit Nutzern durchführen', 'Release vorbereiten']
            : ['Ziel und Umfang klären', 'Beteiligte und Rollen festlegen', 'Ist-Zustand aufnehmen', 'Lösung ausarbeiten', 'Umsetzung planen', 'Umsetzen', 'Ergebnis prüfen', 'Übergabe und Abschluss']);
        const aufgaben = T.map((t0, i) => ({ t: t0, ph: Math.min(np - 1, Math.floor(i * np / T.length)) }));
        const risiken = [];
        if (+c0.anf >= 2) risiken.push({ t: 'Anforderungen ändern sich während des Projekts', m: 'Änderungen über Change Requests bewerten und freigeben', w: 4, a: 3 });
        if (+c0.tech >= 2) risiken.push({ t: 'Neue Technik erfüllt die Erwartung nicht', m: 'Früh einen Prototyp oder Versuch einplanen', w: 3, a: 4 });
        if (c0.termin) risiken.push({ t: 'Endtermin ist nicht zu halten', m: 'Puffer einplanen, Meilensteine wöchentlich prüfen', w: 3, a: 4 });
        if (hw) risiken.push({ t: 'Lange Lieferzeiten für Kaufteile', m: 'Langläufer früh bestellen, Alternativen klären', w: 3, a: 3 });
        if (c0.team === 'allein' || c0.team === 'klein') risiken.push({ t: 'Ausfall einer Schlüsselperson', m: 'Wissen dokumentieren, Vertretung benennen', w: 2, a: 4 });
        const D0 = { wf: ['Lastenheft', 'Pflichtenheft', 'Abnahmeprotokoll'], liste: ['Kurze Übergabedoku'], kanban: ['Regeln für das Board (WIP-Limits, Definition of Done)'], scrum: ['Product Backlog', 'Definition of Done', 'Release Notes'],
          v: ['Lastenheft', 'Systemspezifikation', 'Testspezifikation', 'Verifikationsbericht', 'Validierungsbericht'], spirale: ['Versuchsprotokolle', 'Entscheidungsvorlage je Runde'] };
        D0.hybrid = hyR === 'v' ? D0.v : D0.wf;
        const doku = (D0[famSel] || []).map((t0, i, L) => ({ t: t0, ph: Math.min(np - 1, Math.floor(i * np / L.length)) }));
        if (c0.sich === 'ja') { doku.push({ t: 'Risikobeurteilung', ph: 0 }); if (hw) doku.push({ t: 'Technische Dokumentation und Konformitätserklärung', ph: np - 1 }); }
        return { phasen, aufgaben, risiken: risiken.slice(0, 5), doku, regel: true }; };
      const allesAn = p => ({ a: p.aufgaben.map(() => true), r: p.risiken.map(() => true), d: p.doku.map(() => true) });
      const entwerfen = () => { const c0 = cur(); if (c0.busy) return;
        const echt = typeof EC_REAL !== 'undefined' && EC_REAL && typeof ecKiPlan === 'function';
        if (!echt) { const p = regelPlan(); return setIv({ step: 6, plan: p, aus: allesAn(p), msg: 'Entwurf nach festen Regeln (in der Vorschau ohne KI). Entferne die Haken bei allem, was nicht passt.' }); }
        setIv({ step: 6, busy: true, plan: null, msg: '✨ Die KI entwirft den Plan … das dauert etwa eine halbe Minute.' });
        ecKiPlan(interviewText(), modelName, festPh, (fehler, p) => {
          if (fehler || !p) { const r = regelPlan(); return setIv({ busy: false, plan: r, aus: allesAn(r), msg: 'Die KI war nicht erreichbar (' + (fehler || 'Fehler') + '). Entwurf nach festen Regeln, bitte prüfen.' }); }
          p.phasen = ohnePh || festPh.length ? [] : (p.phasen || []); p.aufgaben = p.aufgaben || []; p.risiken = p.risiken || []; p.doku = p.doku || [];
          setIv({ busy: false, plan: p, aus: allesAn(p), msg: '✨ Entwurf von der KI (' + String(p.dauer || '').replace('.', ',') + ' s). Entferne die Haken bei allem, was nicht passt; alles bleibt später änderbar.' }); }); };
      // Plan in eine Vorlage „ki“ für den Assistenten umrechnen (Tage ab Start); ein Endtermin streckt oder staucht die Phasen
      const zuVorlage = () => { const c0 = cur(), p = c0.plan, aus = c0.aus || allesAn(p), base = P_TPL[BASE] || P_TPL.leer, start = nw.start;
        let phases = [];
        if (festPh.length) { const src = famSel === 'spirale' ? SP_RUNDEN : base.phases, end0 = src.length ? src[src.length - 1][2] : 0, f = c0.a.termin && end0 ? Math.max(0.3, dd(D(start), D(c0.a.termin)) / end0) : 1;
          phases = src.map(x => [x[0], Math.round(x[1] * f), Math.max(Math.round(x[1] * f), Math.round(x[2] * f)), x[3] || null, famSel === 'hybrid' ? (x[4] === 'kanban' ? 'kanban' : hyA) : undefined]); }
        else if (!ohnePh && p.phasen.length) { const tage = p.phasen.map(x => x.wochen * 7), sum = tage.reduce((x, y) => x + y, 0), f = c0.a.termin && sum ? Math.max(0.3, (dd(D(start), D(c0.a.termin)) + 1) / sum) : 1; let o = 0;
          phases = p.phasen.map((x, i) => { const len = Math.max(1, Math.round(tage[i] * f)), r = [x.name, o, o + len - 1, x.ms || null, famSel === 'hybrid' ? (i === Math.floor(p.phasen.length / 2) ? hyA : 'liste') : undefined]; o += len; return r; }); }
        const tasks = [], taskPh = [];
        p.aufgaben.forEach((x, i) => { if (aus.a[i]) { tasks.push(x.t); taskPh.push(x.ph); } });
        p.doku.forEach((x, i) => { if (aus.d[i]) { tasks.push(/erstellen|schreiben|anlegen/i.test(x.t) ? x.t : x.t + ' erstellen'); taskPh.push(x.ph); } });
        const tpl = Object.assign({}, base, { fam: famSel, icon: '✨', name: 'Plan aus dem Fachinterview', desc: 'Von dir im Interview beschrieben' + (p.regel ? ', nach festen Regeln entworfen' : ', von der KI entworfen'), phases, tasks, taskPh });
        if (famSel === 'hybrid') tpl.rahmen = hyR;
        const risks = p.risiken.filter((x, i) => aus.r[i]).map(x => ({ t: x.t, w: x.w, a: x.a, m: x.m }));
        const brief = { auf: c0.a.auf.trim(), ziel: [c0.a.ziel.trim(), c0.a.termin ? 'Endtermin ' + fmt(D(c0.a.termin)) : ''].filter(Boolean).join('. '), nutzen: c0.a.nutzen.trim() };
        return { tpl, risks, brief }; };
      const uebernehmen = () => { const c0 = cur(); if (!c0.plan) return; const z = zuVorlage(), n0 = this.state.newP || nw;
        this.setState({ newP: Object.assign({}, n0, { name: c0.a.name.trim() || n0.name, tpl: 'ki', kiTpl: z.tpl, kiRisks: z.risks, kiBrief: z.brief, stufe: null, mods: {}, hyR: famSel === 'hybrid' ? hyR : null, hyA: famSel === 'hybrid' ? hyA : null, iv: Object.assign({}, c0, { done: true }), err: '' }) }); };
      const chips = (list, k, cur0) => list.map(([v, l]) => { const on = String(cur0) === String(v); return { label: l, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => setA(k, v) }; });
      const st = iv ? iv.step : 0, pl = iv && iv.plan, aus = (iv && iv.aus) || { a: [], r: [], d: [] };
      const phName = i => (festPh.length ? festPh[i] : (pl && pl.phasen[i] ? pl.phasen[i].name : '')) || '';
      const toggle = (g, i) => { const c0 = cur(), A0 = Object.assign({ a: [], r: [], d: [] }, c0.aus); setIv({ aus: Object.assign({}, A0, { [g]: A0[g].map((v, k) => (k === i ? !v : v)) }) }); };
      const fehltAuf = !String(a.auf || '').trim(), item = (g, i, text, sub) => ({ text, sub, on: aus[g][i] ? 'true' : 'false', mark: aus[g][i] ? '☑' : '☐', go: () => toggle(g, i) });
      pnw.ki = {
        zu: !iv || !!iv.done, offen: !!iv && !iv.done, done: !!iv && !!iv.done && !!nw.kiTpl, notDone: !(iv && iv.done && nw.kiTpl),
        open: () => setIv({ step: 1, done: false }), close: () => { const n0 = this.state.newP || nw; this.setState({ newP: Object.assign({}, n0, { iv: null }) }); },
        again: () => setIv({ done: false, step: 6 }),
        doneText: (() => { if (!iv || !iv.done || !nw.kiTpl) return ''; const T0 = nw.kiTpl, nr = (nw.kiRisks || []).length; return 'Plan aus dem Fachinterview übernommen: ' + modelName + (T0.phases.length ? ', ' + T0.phases.length + (famSel === 'spirale' ? ' Runden' : (T0.phases.length === 1 ? ' Phase' : ' Phasen')) + (T0.phases.some(x => x[3]) ? ' mit ' + T0.phases.filter(x => x[3]).length + ' Meilensteinen' : '') : '') + ', ' + T0.tasks.length + (T0.tasks.length === 1 ? ' Aufgabe, ' : ' Aufgaben, ') + nr + (nr === 1 ? ' Risiko' : ' Risiken') + ', Steckbrief ausgefüllt. Prüfe die Mitglieder und lege das Projekt an.'; })(),
        prog: 'Schritt ' + Math.min(st, 6) + ' von 6', pct: Math.round(Math.min(st, 6) / 6 * 100) + '%',
        s1: st === 1, s2: st === 2, s3: st === 3, s4: st === 4, s5: st === 5, s6: st === 6, inFragen: st >= 1 && st <= 4,
        name: a.name, setName: e => setA('name', val(e)), auf: a.auf, setAuf: e => setA('auf', val(e)), ziel: a.ziel, setZiel: e => setA('ziel', val(e)), nutzen: a.nutzen, setNutzen: e => setA('nutzen', val(e)),
        termin: a.termin, setTermin: e => { const v = val(e); if (!v || /^\d{4}-\d\d-\d\d$/.test(v)) setA('termin', v); }, rand: a.rand, setRand: e => setA('rand', val(e)),
        art: chips(ART, 'art', a.art), ende: chips([['einmal', 'Einmaliges Vorhaben mit Ende'], ['laufend', 'Laufende Arbeit (Wartung, Support)']], 'ende', a.ende),
        anf: chips(ANF.map((l, i) => [i, l]), 'anf', a.anf), tech: chips(TECH.map((l, i) => [i, l]), 'tech', a.tech),
        sich: chips([['ja', 'Ja'], ['nein', 'Nein'], ['unklar', 'Weiß ich nicht']], 'sich', a.sich), team: chips(TEAM, 'team', a.team),
        hasSichHint: a.sich === 'unklar', sichHint: 'Tipp: Maschinen (CE), Sicherheitsfunktionen (PL/SIL), Medizin- und Fahrzeugtechnik verlangen fast immer Nachweise. Im Zweifel „Ja“.',
        errAuf: st === 1 && !!(iv && iv.tried) && fehltAuf, errAufText: 'Bitte kurz beschreiben, was am Ende herauskommen soll. Das ist die wichtigste Angabe für den Plan.',
        next: () => { const c0 = cur(); if (c0.step === 1 && !String(c0.a.auf || '').trim()) return setIv({ tried: true }); setIv({ step: Math.min(5, c0.step + 1), tried: false }); },
        nextLabel: st === 4 ? 'Empfehlung ansehen ›' : 'Weiter ›',
        prev: () => { const c0 = cur(); setIv({ step: Math.max(1, c0.step - 1), busy: false }); }, canPrev: st > 1,
        // Schritt 5: Empfehlung
        recName: modelName, why: empf.why.map(w => ({ text: w })),
        recNote: famSel === empf.fam ? 'Empfohlen nach deinen Antworten.' : 'Du weichst von der Empfehlung (' + (empf.fam === 'hybrid' ? 'Hybrid' : FAMN(empf.fam)) + ') ab. Das ist in Ordnung, du kennst dein Projekt.',
        alts: P_FAM.map(([k, ic, nm]) => { const on = famSel === k; return { label: ic + ' ' + nm + (k === empf.fam ? ' (empfohlen)' : ''), pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go: () => setIv({ fam: k, plan: null }) }; }),
        planGo: entwerfen, planLabel: typeof EC_REAL !== 'undefined' && EC_REAL ? '✨ Plan von der KI entwerfen lassen' : '✨ Plan entwerfen',
        // Schritt 6: Planentwurf
        busy: !!(iv && iv.busy), hasMsg: !!(iv && iv.msg), msg: (iv && iv.msg) || '', hasPlan: !!pl && !(iv && iv.busy),
        phs: pl ? (festPh.length ? festPh.map((n, i) => ({ name: (i + 1) + '. ' + n, ms: '', hasMs: false })) : pl.phasen.map((x, i) => ({ name: (i + 1) + '. ' + x.name + ' · ' + x.wochen + (x.wochen === 1 ? ' Woche' : ' Wochen'), ms: '◆ ' + x.ms, hasMs: !!x.ms }))) : [],
        hasPhs: !!pl && !ohnePh && (festPh.length > 0 || pl.phasen.length > 0), phHead: famSel === 'spirale' ? 'Runden' : (festPh.length ? 'Phasen (Ebenen des V-Modells)' : 'Phasen und Meilensteine'),
        hasNoPh: !!pl && ohnePh, noPhText: famSel === 'scrum' ? 'Scrum hat keine Phasen. Die Aufgaben landen als User Stories im Product Backlog, die Sprints planst du im Projekt.' : 'Kanban hat keine Phasen. Die Aufgaben landen im Backlog des Boards.',
        tasks: pl ? pl.aufgaben.map((x, i) => item('a', i, x.t, ohnePh ? '' : phName(x.ph))) : [],
        risks: pl ? pl.risiken.map((x, i) => item('r', i, x.t, 'W ' + x.w + ' × A ' + x.a + (x.m ? ' · ' + x.m : ''))) : [],
        docs: pl ? pl.doku.map((x, i) => item('d', i, x.t, ohnePh ? 'wird als Aufgabe angelegt' : 'als Aufgabe in ' + phName(x.ph))) : [],
        hasRisks: !!pl && pl.risiken.length > 0, hasDocs: !!pl && pl.doku.length > 0,
        countText: pl ? aus.a.filter(Boolean).length + ' Aufgaben, ' + aus.d.filter(Boolean).length + ' Dokumente, ' + aus.r.filter(Boolean).length + ' Risiken ausgewählt' : '',
        retry: entwerfen, take: uebernehmen
      };
    }
