// ───────── Seitenfeld (Detail-Panel): Reiter je Objekttyp ─────────
// Typen: aufgabe (normale Aufgabe, Bug, Epic), plan (Meilenstein, Phase, Arbeitspaket, Gate), story (User Story), task (Task einer User Story).
// Reiter, die zum Typ nicht passen, gibt es gar nicht. Der zuletzt gewählte Reiter je Typ steht in pTabBy (wird mit den Einstellungen gespeichert);
// fehlt er beim nächsten Objekt, gilt „Übersicht“. pSub ist die ausdrückliche Wahl für das gerade offene Objekt (Suche, Verknüpfungen, Tests); die Schlüssel der alten Reiter bleiben gleich.

// Erweiterungspunkt „Verbindungen“ bei Planungselementen (Meilenstein, Phase, Arbeitspaket): Weitere Quellen (z. B. V-Modell: Verifikation) tragen hier eine Funktion ein.
// Aufruf: quelle(app, node, t, accent) → null oder { titel, hinweis, leer, items: [{ label, sub, go }] }. Die Verbindungen erscheinen unter den Vorgängern und Nachfolgern.
const EC_VERB_QUELLEN = [];

const ecPanelTyp = pan => {
  if (!pan) return null;
  if (pan.kind === 'story') return 'story';
  if (pan.kind === 'req' || pan.kind === 'tf') return pan.kind;   // Anforderung und Testfall (05_anforderungen.js)
  if (pan.kind === 'node') return VNODE[pan.id] ? null : 'plan';
  if (pan.kind !== 'task') return null;
  const x = TASK[pan.id]; if (!x) return null;
  return x.us ? 'story' : (x.usOf ? 'task' : 'aufgabe');
};
// Reihenfolge und Beschriftung der Reiter je Typ
const ecPanelKeys = (typ, pan) => {
  const U = [['details', 'Übersicht']];
  if (typ === 'req') return U.concat([['tfs', 'Testfälle'], ['aufg', 'Aufgaben'], ['hist2', 'Verlauf']]);
  if (typ === 'tf') return U.concat([['anfs', 'Anforderungen'], ['hist2', 'Verlauf']]);
  if (typ === 'aufgabe') return U.concat([['checkliste', 'Checkliste'], ['kommentare', 'Kommentare'], ['dateien', 'Dateien'], ['mehr', 'Mehr'], ['verlauf', 'Verlauf']]);
  if (typ === 'task') return U.concat([['checkliste', 'Checkliste'], ['kommentare', 'Kommentare']]);
  if (typ === 'story') return U.concat([['ak', 'Akzeptanzkriterien'], ['tasks', 'Tasks'], ['kommentare', 'Kommentare'], ['dateien', 'Dateien'], ['verlauf', 'Verlauf']]);
  if (typ === 'plan') { const n = NODE[pan.id], kids = !!n && (n.type === 'phase' || n.type === 'ms' || (n.children || []).length > 0);
    // Spiralmodell: Runde und Schritt sind keine Meilensteine. Eigener Reiter „Ziele und Risiken“, die Runde zeigt ihre vier Schritte, ein Schritt hat keine Unterelemente
    if (n && (n.spz || n.spq)) return U.concat([['spirale', 'Ziele und Risiken'], ['aufgaben', 'Aufgaben']], n.spz ? [['kids', 'Schritte']] : [], [['verbindungen', 'Verbindungen'], ['dateien', 'Dateien'], ['mehr', 'Mehr'], ['verlauf', 'Verlauf']]);
    return U.concat([['aufgaben', 'Aufgaben']], kids ? [['kids', 'Untermeilensteine']] : [], [['verbindungen', 'Verbindungen'], ['dateien', 'Dateien'], ['mehr', 'Mehr'], ['verlauf', 'Verlauf']]); }
  return [];
};
// „Mehr“ fasst Doku, Zeit und Kosten zusammen. Die alten Schlüssel (pSub, pTabBy; Links aus Suche und KI) springen auf „Mehr“ und öffnen den passenden Abschnitt.
const EC_MEHR = ['doku', 'zeit', 'kosten'];
const ecPanelAlias = (k, keys) => (EC_MEHR.includes(k) && keys.some(z => z[0] === 'mehr') ? 'mehr' : k);
const ecPanelAktiv = (s, typ, keys) => {
  const has = k => !!k && keys.some(z => z[0] === k);
  if (s.pSub) { const a = ecPanelAlias(s.pSub, keys); if (has(a)) return a; }
  const m = ecPanelAlias((s.pTabBy || {})[typ], keys); return has(m) ? m : 'details';
};
// Welcher Abschnitt von „Mehr“ soll wegen eines gemerkten alten Schlüssels offen sein (oder '')
const ecPanelMehrFokus = (s, typ, keys) => {
  if (!keys.some(z => z[0] === 'mehr')) return '';
  const k = s.pSub || (s.pTabBy || {})[typ]; return EC_MEHR.includes(k) ? k : '';
};
const ecPanelGo = (app, typ, k) => {
  app.setState({ pSub: k, pTabBy: Object.assign({}, app.state.pTabBy, { [typ]: k }), akMsg: '', pMsg: '' });
  setTimeout(() => { try { const el = document.getElementById('ecpt-' + k); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (er) { /* ohne Browser */ } }, 30);
};

// Titel des Elements in einer Liste: Task zeigt seine Story
const ecTaskBezug = (app, x) => { const st = x && x.usOf ? TASK[x.usOf] : null; if (!st) return ''; const k = app.kenn(st); return 'Task · ' + (k ? k + ' ' : '') + st.title; };

// Story-Text „Als … möchte ich … damit …“ zerlegen
const ecStoryText = d => { const m = /^\s*Als\s+(.+?)\s+möchte ich\s+(.+?)(?:,\s*damit\s+(.+?))?\.?\s*$/is.exec(String(d || '')); return m ? { role: m[1], goal: m[2], benefit: m[3] || '' } : null; };
const ecDm = iso => (/^\d{4}-\d\d-\d\d/.test(String(iso || '')) ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' : '');

// Eine Story ist erst abnehmbar, wenn alle Tasks erledigt sind; danach hakt der Product Owner die Akzeptanzkriterien ab. Gibt den Grund zurück, sonst ''.
const ecStoryOffen = (app, x) => {
  if (!x || !x.us) return '';
  const o = TASKS.filter(y => y && y.usOf === x.id && TASK[y.id] && !app.isDone(y)).length, a = (Array.isArray(x.ak) ? x.ak : []).filter(z => !z.ok).length;
  return o || a ? '„' + x.title + '“ ist noch nicht Done: ' + [o ? o + (o === 1 ? ' Task offen' : ' Tasks offen') : '', a ? a + (a === 1 ? ' Akzeptanzkriterium' : ' Akzeptanzkriterien') + ' nicht erfüllt' : ''].filter(Boolean).join(', ') + '.' : '';
};

// Alles, was die Vorlage für Reiter, Story und Task braucht. c: s, t, accent, accentText, pan, p, ak, akObj, typ, keys, act, noCmp
function ecPanelBuild(app, c) {
  const { s, t, accent, pan, p, ak, akObj, typ, keys, act } = c, G = '#107C10';
  const nChk = (p.chk || []).length, nChkDone = (p.chk || []).filter(z => z.checked === 'true').length;
  const cnt = { checkliste: nChk ? nChkDone + '/' + nChk : '0', kommentare: (p.comments || []).length, dateien: (ak.files || []).length, doku: (ak.dokuList || []).length, zeit: (ak.times || []).length, kosten: (ak.invList || []).length, mehr: (ak.dokuList || []).length + (ak.times || []).length + (ak.invList || []).length, verlauf: (ak.hist || []).length,
    aufgaben: (p.tasks || []).length, kids: (p.kids || []).length, spirale: ((p.sp || {}).ziele || []).length + ((p.sp || {}).risiken || []).length, verbindungen: (p.depPreds || []).length + (p.depSuccs || []).length };
  p.noComments = !(p.comments || []).length;
  const rt = { rqOn: false, rq: {}, has: keys.length > 0, typ, key: act, aria: { aufgabe: 'Aufgabe', plan: 'Planungselement', story: 'User Story', task: 'Task', req: 'Anforderung', tf: 'Testfall' }[typ] || 'Details' };
  rt.tabs = keys.map(([k, l]) => { const on = k === act, v = cnt[k]; return { id: 'ecpt-' + k, label: l, count: v === undefined ? '' : String(v), hasCount: v !== undefined, sel: on ? 'true' : 'false', ti: on ? '0' : '-1', line: on ? accent : 'transparent', fg: on ? t.text : t.muted, fw: on ? '700' : '500', go: () => ecPanelGo(app, typ, k) }; });
  rt.onKey = e => { const k = e && e.key; if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) return; const i = Math.max(0, keys.findIndex(z => z[0] === act)); const j = k === 'Home' ? 0 : (k === 'End' ? keys.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length);
    if (e.preventDefault) e.preventDefault(); ecPanelGo(app, typ, keys[j][0]); setTimeout(() => { try { const el = document.getElementById('ecpt-' + keys[j][0]); if (el) el.focus(); } catch (er) { /* ohne Browser */ } }, 40); };
  rt.panelLabel = 'ecpt-' + act;
  // Welcher Inhalt steht gerade da (Typ und Reiter)
  const on = k => act === k;
  Object.assign(rt, { uebAufgabe: typ === 'aufgabe' && on('details'), uebPlan: typ === 'plan' && on('details'), uebStory: typ === 'story' && on('details'), uebTask: typ === 'task' && on('details'),
    chk: on('checkliste'), kom: on('kommentare'), dat: on('dateien'), mehr: on('mehr'), verlauf: on('verlauf'),
    aufg: typ === 'plan' && on('aufgaben'), kids: typ === 'plan' && on('kids'), spir: typ === 'plan' && on('spirale') && !!(p.sp && p.sp.has), verb: typ === 'plan' && on('verbindungen'), ak: typ === 'story' && on('ak'), tasks: typ === 'story' && on('tasks') });
  // Reiter „Mehr“: drei Abschnitte untereinander. Leer = eingeklappt, gefüllt = aufgeklappt; ein gemerkter alter Schlüssel (doku, zeit, kosten) öffnet seinen Abschnitt; die eigene Wahl gilt zuerst.
  const fokus = ecPanelMehrFokus(s, typ, keys), ov = s.pMehr || {};
  [['doku', 'Doku'], ['zeit', 'Zeit'], ['kosten', 'Kosten']].forEach(([k, l]) => {
    const n = cnt[k], mk = c.akKey + '|' + k, open = on('mehr') && (mk in ov ? !!ov[mk] : (fokus === k || n > 0));
    rt[k] = open;
    rt['m' + k.charAt(0).toUpperCase() + k.slice(1)] = { label: l, count: String(n), title: l + ' (' + n + ')', open: String(open), icon: open ? '▾' : '▸', toggle: () => app.setState({ pMehr: Object.assign({}, app.state.pMehr, { [mk]: !open }) }) };
  });
  Object.assign(ak, { doku: rt.doku, dateien: rt.dat, zeit: rt.zeit, kosten: rt.kosten, verlauf: rt.verlauf });
  // Verbindungen: Erweiterungspunkt
  rt.verbExtras = [];
  if (typ === 'plan') EC_VERB_QUELLEN.forEach(f => { try { const r = f(app, NODE[pan.id], t, accent); if (r) rt.verbExtras.push(Object.assign({ hinweis: '', leer: '', items: [] }, r, { hasItems: (r.items || []).length > 0, noItems: !(r.items || []).length })); } catch (er) { /* Quelle fehlerhaft: Reiter bleibt benutzbar */ } });
  rt.hasVerbExtras = rt.verbExtras.length > 0;
  if (typ === 'aufgabe') { p.props = (p.props || []).filter(z => z.label !== 'Projekt'); p.dates = ''; }
  if (typ === 'plan' && p.nodeDateEdit) p.dates = '';
  // Zeigen/Verstecken kleiner Teile in der Übersicht
  p.pplTitle = typ === 'task' ? 'Zuständige' : 'Beteiligte';
  p.lnkShow = typ === 'aufgabe';
  if (typ === 'story' || typ === 'task') ecPanelStory(app, c, rt, G);
  if (typ === 'req' || typ === 'tf') {   // Anforderung / Testfall: Inhalt und Kopf kommen aus 05b_anforderungen-ansicht.js
    ecAnfPanel(app, c, rt, p);
    const nTf = (rt.rq.tfs || []).length, nAufg = (rt.rq.tasks || []).length, nAnf = (rt.rq.reqs || []).length, nH = (rt.rq.histRows || []).length;
    rt.tabs.forEach(tb => { const v = { 'ecpt-tfs': nTf, 'ecpt-aufg': nAufg, 'ecpt-anfs': nAnf, 'ecpt-hist2': nH }[tb.id]; if (v !== undefined) { tb.count = String(v); tb.hasCount = true; } });
    p.hasActions = false;
  }
  rt.addAufgabe = s.pAdd === 'aufgabe'; rt.addKid = s.pAdd === 'kid';
  rt.addAufgabeBtn = s.pAdd === 'aufgabe' ? '− Aufgabe' : '+ Aufgabe'; rt.addKidBtn = s.pAdd === 'kid' ? '− Untermeilenstein' : '+ Untermeilenstein';
  rt.toggleAufgabe = () => app.setState({ pAdd: s.pAdd === 'aufgabe' ? null : 'aufgabe' }); rt.toggleKid = () => app.setState({ pAdd: s.pAdd === 'kid' ? null : 'kid' });
  // In einer Spiralrunde legt man keine Meilensteine an: Die vier Schritte sind fest
  { const nn = typ === 'plan' && pan ? NODE[pan.id] : null; rt.kidAdd = !(nn && (nn.spz || nn.spq)); if (!rt.kidAdd) rt.addKid = false; }
  rt.showMsg = !!(s.akMsg || s.pMsg); rt.msg = s.akMsg || s.pMsg || '';
  return rt;
}

// User Story (eigene Projekte: Aufgabe mit us; Beispieldaten: STORIES) und Task (usOf): Übersicht, Akzeptanzkriterien, Tasks
function ecPanelStory(app, c, rt, G) {
  const { s, t, accent, pan, p, ak, akObj, typ } = c, demo = pan.kind === 'story', sid = demo ? pan.id : null, st2 = demo ? STORIES[sid] : null;
  const x = akObj, RED_ = '#C50F1F';
  const story = typ === 'task' ? TASK[x.usOf] : x;
  const info = !demo && typeof ecScPanelInfo === 'function' ? ecScPanelInfo(app, x) : null;
  const can = k => demo || !info || !!info.rr[k];
  const deny = k => { app.setState({ pMsg: info ? info.grund(k) : '' }); return false; };
  const need = k => can(k) || deny(k);
  const bump = (extra) => app.setState(Object.assign({ rev: (app.state.rev || 0) + 1 }, extra || {}));
  const subs = TASKS.filter(y => y && story && y.usOf === story.id && TASK[y.id]), nOpen = subs.filter(y => !app.isDone(y)).length, nDone = subs.length - nOpen;
  const dsid = demo ? sid : (story && story.story) || null, dst = dsid ? STORIES[dsid] : null;
  const sprintTxt = (() => { if (dsid) return dst.sprint === 4 ? 'Sprint 4 · 02.11.–' + TODAY_DM : (s.plan5 && s.plan5.includes(dsid) ? 'Sprint 5 (geplant)' : 'Product Backlog');
    if (info && info.sprint) return 'Sprint ' + info.sprint.nr + ' · ' + ecDm(info.sprint.start) + '–' + ecDm(info.sprint.end); return story && story.sprint ? 'im Sprint' : 'Product Backlog (noch kein Sprint)'; })();
  const own = u => (u === 'Team' || !u ? 'noch niemand' : (u === 'Du' ? 'du' : u));
  // ---- Akzeptanzkriterien der Story ----
  const acs = demo ? (s.acs[sid] || []).map((ok, i) => ({ t: st2.ac[i], ok })) : (Array.isArray(story.ak) ? story.ak : []).map(a => ({ t: a.t, ok: !!a.ok }));
  const acOk = acs.filter(a => a.ok).length;
  const acGate = nOpen > 0 ? 'Erst alle Tasks erledigen (' + nOpen + (nOpen === 1 ? ' ist' : ' sind') + ' noch offen), danach hakt der Product Owner die Kriterien ab.' : '';
  const acToggle = i => () => {
    if (!acs[i].ok && acGate) return app.setState({ pMsg: acGate });
    if (demo) { const o = Object.assign({}, s.acs), a = (o[sid] || []).slice(); a[i] = !a[i]; o[sid] = a; return app.setState({ acs: o, pMsg: '' }); }
    if (!need('ak')) return; story.ak = acs.map((a, k) => ({ t: a.t, ok: k === i ? !a.ok : a.ok })); bump({ pMsg: '' }); };
  const edAk = !demo && can('ak');
  // ---- Abnahme ----
  const done = app.isDone(story), dQ = !demo && s.scDod && s.scDod.id === story.id ? s.scDod : null;
  const ready = !done && nOpen === 0 && acs.length > 0 && acOk === acs.length;
  const state = done ? '✓ Abgenommen (Done)' : (nOpen > 0 ? 'Noch nicht abnehmbar: ' + nOpen + (nOpen === 1 ? ' Task ist' : ' Tasks sind') + ' offen.' : (!acs.length ? 'Noch keine Akzeptanzkriterien: Ohne sie lässt sich die Story nicht prüfen.' : (acOk < acs.length ? 'Alle Tasks erledigt. Der Product Owner prüft jetzt die Akzeptanzkriterien (' + acOk + ' von ' + acs.length + ' erfüllt).' : 'Alle Tasks erledigt, alle Kriterien erfüllt: Die Story kann abgenommen werden.')));
  const abnehmen = () => {
    if (done) { if (demo) return app.storyTo(sid, 'Review'); if (!need('abnehmen')) return; app.bucketTo(story.id, 'Fokus'); return bump({ pMsg: '' }); }
    if (!demo && !need('abnehmen')) return;
    if (nOpen > 0) return app.setState({ pMsg: acGate.replace('Erst alle Tasks erledigen', 'Abnehmen geht erst, wenn alle Tasks erledigt sind').replace(', danach hakt der Product Owner die Kriterien ab', '') });
    if (acs.length && acOk < acs.length) return app.setState({ pMsg: (acs.length - acOk) + ' von ' + acs.length + ' Akzeptanzkriterien sind noch nicht erfüllt. Der Product Owner hakt sie unter „Akzeptanzkriterien“ ab.' });
    if (demo) { app.storyTo(sid, 'Done'); return bump({ pMsg: '' }); }
    if (info && info.F.dodCheck) return app.setState({ scDod: { id: story.id, ok: {} }, pMsg: '' });
    app.bucketTo(story.id, 'Erledigt'); bump({ pMsg: '„' + story.title + '“ ist abgenommen.' }); };
  const dod = dQ && info ? { open: true, items: info.dod.map((d0, i) => ({ text: d0, checked: dQ.ok[i] ? 'true' : 'false', mark: dQ.ok[i] ? '✓' : '', bg: dQ.ok[i] ? G : 'transparent', bd: dQ.ok[i] ? G : t.strong, toggle: () => app.setState({ scDod: Object.assign({}, app.state.scDod, { ok: Object.assign({}, app.state.scDod.ok, { [i]: !dQ.ok[i] }) }) }) })),
    confirm: () => { if (!info.dod.every((d0, i) => dQ.ok[i])) return app.setState({ pMsg: 'Erst alle Punkte der Definition of Done abhaken.' }); app.bucketTo(story.id, 'Erledigt'); app.setState({ scDod: null, pMsg: '„' + story.title + '“ ist Done.' }); },
    cancel: () => app.setState({ scDod: null }) } : { open: false, items: [], confirm: () => {}, cancel: () => {} };
  // ---- Tasks der Story ----
  const taskRows = subs.map(y => { const d = app.isDone(y), wo = y.owner === 'Team' || !y.owner;
    return { title: y.title, who: own(y.owner), checked: d ? 'true' : 'false', mark: d ? '✓' : '', bg: d ? G : 'transparent', bd: d ? G : t.strong, strike: d ? 'line-through' : 'none', est: (y.est ? y.est.toLocaleString('de-DE') + ' h' : ''), hasEst: !!y.est,
      toggle: () => { if (!need('tasks')) return; app.toggleDone(y.id); bump({ pMsg: '' }); }, canTake: wo && !d, take: () => { if (!need('tasks')) return; y.owner = 'Du'; y.mine = true; bump({ pMsg: 'Du übernimmst „' + y.title + '“. Er steht jetzt auch in Meine Arbeit.' }); },
      open: () => app.openTask(y.id, pan.from), del: () => { if (!need('tasks')) return; app.trashTask(y.id); app.setState({ panel: pan, pMsg: 'Task „' + y.title + '“ liegt im Papierkorb.' }); } }; });
  const addTask = () => { if (!need('tasks')) return; const v = (app.state.pNewTk || '').trim(); if (!v) return app.setState({ pMsg: 'Task kurz beschreiben, z. B. „Schnittstelle zur SPS anlegen“.' });
    const id = app.quickTask({ title: v, proj: story.proj, owner: 'Du' }), y = TASK[id];
    Object.assign(y, { ms: story.ms || y.ms, owner: 'Team', mine: false, usOf: story.id, sprint: null, rank: null, due: info && info.sprint ? info.sprint.end : (demo ? story.due : ''), desc: 'Task zur Story „' + story.title + '“' });
    bump({ pNewTk: '', pMsg: 'Task „' + v + '“ zu „' + story.title + '“ angelegt.' }); };
  const parsed = ecStoryText(story.desc) || (demo ? { role: st2.role, goal: st2.goal, benefit: st2.benefit } : null);
  const SPV = [1, 2, 3, 5, 8, 13];
  const sp = demo ? st2.sp : story.sp;
  p.sty = { acCount: acs.length ? acOk + ' von ' + acs.length + ' erfüllt' : 'noch keine', acs: acs.map((a, i) => ({ text: a.t, pressed: a.ok ? 'true' : 'false', mark: a.ok ? '✓' : '', bg: a.ok ? G : 'transparent', bd: a.ok ? G : t.strong, strike: a.ok ? 'line-through' : 'none', toggle: acToggle(i),
      canDel: edAk, del: () => { if (!need('ak')) return; story.ak = acs.filter((z, k) => k !== i).map(z => ({ t: z.t, ok: z.ok })); bump(); } })),
    noAc: acs.length === 0, hasGate: !!acGate && acs.length > 0, gate: acGate, canAdd: edAk, newAk: s.pNewAk || '', setNewAk: e => app.setState({ pNewAk: e && e.target ? e.target.value : '' }),
    addAk: () => { if (!need('ak')) return; const v = (app.state.pNewAk || '').trim(); if (!v) return app.setState({ pMsg: 'Akzeptanzkriterium formulieren, z. B. „Drehmoment wird in Nm mit einer Nachkommastelle angezeigt“.' }); story.ak = acs.map(z => ({ t: z.t, ok: z.ok })).concat([{ t: v, ok: false }]); bump({ pNewAk: '', pMsg: '' }); },
    tkCount: subs.length ? nDone + ' von ' + subs.length + ' erledigt' : 'noch keine', tasks: taskRows, noTasks: taskRows.length === 0, newTk: s.pNewTk || '', setNewTk: e => app.setState({ pNewTk: e && e.target ? e.target.value : '' }), addTask, canAddTask: can('tasks'),
    hasText: !!parsed, role: parsed ? parsed.role : '', goal: parsed ? parsed.goal : '', benefit: parsed ? parsed.benefit : '', hasBenefit: !!(parsed && parsed.benefit), plainText: !parsed, descEdit: () => { if (!need('story')) return; app.setState({ descEdit: c.akKey }); },
    sprint: sprintTxt, status: done ? 'Done' : (demo ? (st2.sprint === 4 ? s.sst[sid] : (s.plan5.includes(sid) ? 'Sprint 5 geplant' : 'Product Backlog')) : (story.sprint ? ({ Backlog: 'Offen', Fokus: 'In Arbeit', 'Warten auf': 'Review', Erledigt: 'Done' })[app.bucketOf(story)] || 'Offen' : 'Product Backlog')),
    spText: typeof sp === 'number' ? sp + ' SP' : 'noch nicht geschätzt', spEdit: !demo, spChips: SPV.map(v => ({ label: String(v), pressed: sp === v ? 'true' : 'false', ring: sp === v ? accent : t.border, bg: sp === v ? t.soft : t.surface, go: () => { if (!need('schaetzen')) return; story.sp = v; bump(); } })).concat([{ label: '?', pressed: typeof sp !== 'number' ? 'true' : 'false', ring: typeof sp !== 'number' ? accent : t.border, bg: typeof sp !== 'number' ? t.soft : t.surface, go: () => { if (!need('schaetzen')) return; story.sp = null; bump(); } }]),
    demoFacts: demo, epic: demo ? st2.epic : '', mo: demo ? st2.mo : '', owner: demo ? st2.owner : '',
    abState: state, abReady: ready ? 'true' : 'false', abBtn: done ? 'Wieder öffnen' : 'Story abnehmen (Done)', abGo: abnehmen, abBg: done ? t.surface : (ready ? G : t.surface), abFg: done ? t.text : (ready ? '#FFFFFF' : t.text), abBd: done ? t.strong : (ready ? G : t.strong), abIcon: done ? '✓' : (ready ? '✓' : '⏳'), abCan: can('abnehmen'), dod, hasDod: dod.open,
    dodNote: 'Done ist erst möglich, wenn alle Tasks erledigt und alle Akzeptanzkriterien abgehakt sind' + (info && info.F.dodCheck ? ' und die Definition of Done geprüft ist.' : '.') };
  rt.tabs.forEach(tb => { if (tb.id === 'ecpt-ak') { tb.count = acs.length ? acOk + '/' + acs.length : '0'; tb.hasCount = true; } if (tb.id === 'ecpt-tasks') { tb.count = subs.length ? nDone + '/' + subs.length : '0'; tb.hasCount = true; } });
  p.hasActions = !demo;
  if (typ === 'story') {
    p.pplTitle = 'Beteiligte';
    if (!demo) { p.hasDoneBtn = false; p.titleEdit = can('story'); p.titleStatic = !can('story'); p.hasTaskBtns = false; p.dates = ''; }
    else { p.hasDoneBtn = false; p.titleEdit = false; p.titleStatic = true; p.dates = ''; }
    ak.descStart = () => { if (!need('story')) return; app.setState({ descEdit: c.akKey }); };
  }
  if (typ === 'task') {
    const st = story, stK = app.kenn(st);
    const STAT = [['Backlog', 'To Do'], ['Fokus', 'In Arbeit'], ['Erledigt', 'Erledigt']], cur = app.isDone(x) ? 'Erledigt' : (app.bucketOf(x) === 'Backlog' ? 'Backlog' : 'Fokus');
    const mem = Array.from(new Set((PMEMBERS[app.pkOf(x)] || []).map(m => m[0]).filter(n => n !== 'Kunde')));
    p.tk = { storyKid: dsid ? '' : stK, storyTitle: st.title, openStory: () => app.openTask(st.id, pan.from), sprint: sprintTxt,
      stats: STAT.map(([b, l]) => ({ label: l, pressed: cur === b ? 'true' : 'false', ring: cur === b ? accent : t.border, bg: cur === b ? t.soft : t.surface, fw: cur === b ? '700' : '500', go: () => { if (cur === b || !need('tasks')) return; app.bucketTo(x.id, b); bump({ pMsg: '' }); } })),
      owners: mem.map(m => ({ label: m === 'Du' ? 'ich' : m, pressed: x.owner === m ? 'true' : 'false', ring: x.owner === m ? accent : t.border, bg: x.owner === m ? t.soft : t.surface, go: () => { if (x.owner === m || !need('tasks')) return; app.logH('t:' + x.id, 'Verantwortlich', own(x.owner), own(m)); x.owner = m; x.mine = m === 'Du'; if ((app.state.ownerOv || {})[x.id]) { const o = Object.assign({}, app.state.ownerOv); delete o[x.id]; app.setState({ ownerOv: o }); } bump({ pMsg: '' }); } })),
      ownerNow: own(x.owner), nobody: x.owner === 'Team' || !x.owner, delGo: () => { if (!need('tasks')) return; app.setState({ delAsk: x.id }); } };
    p.hasDoneBtn = true; p.hasTaskBtns = false; p.dates = '';
    p.toggleDone = () => { if (!need('tasks')) return; app.toggleDone(x.id); bump({ pMsg: '' }); };
    p.delAskGo = p.tk.delGo;
    p.pplTitle = 'Zuständige';
    rt.estShow = true;
  }
}

// V-Modell: Verifikations-Verbindungen eines Meilensteins im Reiter „Verbindungen“ (Klick: Status setzen, Notiz, entfernen)
EC_VERB_QUELLEN.push((app, node) => {
  if (!node || typeof app.verOf !== 'function') return null;
  const L = app.verOf(node.id);
  if (!L.length) return null;
  return { titel: 'Verifikation (V-Modell)', hinweis: 'Welche Prüfung welche Spezifikation prüft. Antippen: Status setzen, Notiz oder entfernen.', leer: '',
    items: L.map(v => ({ label: v.symbol + ' ' + v.text, sub: v.statusLabel + (v.datum ? ' · ' + v.datum : '') + (v.notiz ? ' · ' + v.notiz : ''),
      go: ev => (v.canEdit ? v.menu(ev) : v.open()) })) };
});
