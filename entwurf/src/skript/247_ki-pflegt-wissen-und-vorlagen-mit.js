
    // KI pflegt Wissen und Vorlagen mit
    const KM = (typeof EC_REAL !== 'undefined' && EC_REAL) ? [] : [
      { id: 'k1', kind: 'Neue Lessons Learned', icon: '💡', why: 'Aus Kommentaren und Doku in SM42 erkannt: Der Pneumatikplan kam zweimal zurück, weil die Ventilinsel zu klein war.', title: 'Pneumatik früh mit der Steuerung abstimmen',
        text: 'Beobachtung: Der Pneumatikplan SM42 musste zweimal überarbeitet werden, die Ventilinsel war zu klein.\nUrsache: Anzahl der Ventile und Reserven wurde erst nach dem Konstruktionsstand mit der Automatisierung abgestimmt.\nEmpfehlung: Ventilinsel und Reserveplätze im Konzept gemeinsam mit der Automatisierung festlegen.', act: 'Als Lessons Learned speichern', cat: 'Lessons Learned', tags: ['Pneumatik', 'Schnittstelle'], origin: 'SM42 Schraubstation', okey: 'sm42' },
      { id: 'k2', kind: 'Zusammenführen', icon: '🔗', why: '„Langläufer-Teile früher bestellen“ und „Lieferantentermine wöchentlich prüfen“ haben dieselbe Ursache: Beschaffung zu spät angestoßen.', title: 'Langläufer früh bestellen und Liefertermine wöchentlich prüfen',
        text: 'Beide Einträge werden zu einem zusammengeführt. Bewertungen, Verweise und Kommentare bleiben erhalten, der alte Link leitet weiter.', act: 'Zusammenführen' },
      { id: 'k3', kind: 'Technik-Gedächtnis ergänzen', icon: '🔧', why: 'K. Weber hat an „Wartung Presse 3“ Ölmenge, Ölsorte und Filter dokumentiert. Das gehört in den Steckbrief der Anlage.', title: 'Presse 3: Ölwechsel',
        text: 'Hydrauliköl HLP 46, 32 Liter, Rücklauffilter mittauschen. Ölstand danach an der Min-Marke prüfen und nach 1 h Betrieb nachfüllen.', act: 'Ins Technik-Gedächtnis', cat: 'Technik-Gedächtnis', tags: ['Presse 3', 'Hydraulik'], origin: 'Instandhaltung Halle 2', okey: 'ih' },
      { id: 'k4', kind: 'Vorlage verbessern', icon: '📋', why: 'In drei Projekten wurde die „Checkliste Inbetriebnahme Schaltschrank“ um denselben Punkt ergänzt.', title: 'Checkliste Inbetriebnahme Schaltschrank',
        text: 'Neuer Prüfpunkt nach Punkt 7: „Not-Halt-Kreis mit Protokoll getestet, Unterschrift Elektrofachkraft“.', act: 'In die Vorlage übernehmen' },
      { id: 'k5', kind: 'Prüfen lassen', icon: '⏳', why: '„Profinet: Gerätename nach Tausch neu vergeben“ ist 18 Monate alt; seitdem gilt TIA Portal V19 mit geändertem Ablauf.', title: 'Profinet: Gerätename nach Tausch neu vergeben',
        text: 'Hallo Jan, kannst du bitte prüfen, ob der Ablauf mit TIA Portal V19 noch stimmt? Danke!', act: 'J. Novak um Prüfung bitten' } ];
    const kmOpen = KM.filter(k => s.kiPref.wissen !== false && !(s.kmState || {})[k.id]);
    const kmI = Math.min(s.kmIdx || 0, Math.max(0, kmOpen.length - 1));
    const kmDone = (k, msg) => this.setState({ kmState: Object.assign({}, this.state.kmState, { [k.id]: 'done' }), kmMsg: msg });
    const km = { has: kmOpen.length > 0, none: kmOpen.length === 0, multi: kmOpen.length > 1, pos: kmOpen.length ? (kmI + 1) + ' von ' + kmOpen.length : '', hasMsg: !!s.kmMsg, msg: s.kmMsg || '', off: s.kiPref.wissen === false,
      prev: () => this.setState({ kmIdx: (kmI - 1 + kmOpen.length) % Math.max(1, kmOpen.length) }), next: () => this.setState({ kmIdx: (kmI + 1) % Math.max(1, kmOpen.length) }),
      cur: kmOpen.length ? [kmOpen[kmI]].map(k => ({ kind: k.kind, icon: k.icon, why: k.why, title: k.title,
        cmp: cmp('km:' + k.id, { always: true, init: k.text, title: 'Inhalt prüfen und anpassen', send: k.act, err: 'Der Inhalt ist leer.',
          onSend: v => { if (k.cat) { WISSEN.push({ id: 'w' + k.id, cat: k.cat, kind: k.cat === 'Lessons Learned' ? 'verbessern' : undefined, title: k.title, origin: k.origin, okey: k.okey, date: '' + TODAY_DE + '', author: 'Du (Vorschlag der KI)', help: 0, tags: k.tags, f: [['Inhalt', v]] }); this.setState({ rev: (this.state.rev || 0) + 1 }); }
            kmDone(k, { k1: 'Gespeichert unter Lessons Learned. Beim nächsten Projekt mit Pneumatik schlägt das Cockpit ihn vor.', k2: 'Zusammengeführt. Der neue Eintrag hat 9 Hilfreich-Stimmen aus beiden.', k3: 'Im Technik-Gedächtnis von Presse 3 gespeichert. Beim nächsten Ölwechsel steht er in der Aufgabe.', k4: 'Vorlage aktualisiert (Version 1.4). Laufende Projekte bekommen einen Hinweis, neue übernehmen den Punkt.', k5: 'J. Novak hat die Bitte mit Link zum Eintrag bekommen.' }[k.id]); } }),
        later: () => this.setState({ kmIdx: kmI + 1, kmMsg: 'Zurückgestellt.' }), discard: () => kmDone(k, 'Verworfen. Die KI schlägt das nicht noch einmal vor.') })) : [],
      note: 'Die KI liest Kommentare, Doku, Gate-Protokolle und Abschlussberichte und schlägt vor, was ins Wissen gehört, was doppelt ist, was veraltet ist und welche Vorlage sich verbessern lässt. Gespeichert wird erst, wenn du zustimmst.' };
