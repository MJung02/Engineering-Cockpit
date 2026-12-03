
    // ── Scrum-Zyklus grafisch ──
    const goView = k => () => this.setState({ sview: k, boardMsg: '' });
    const notDone = Object.keys(STORIES).filter(id => s.sst[id] !== 'Done');
    const decidedN = sprintIds.filter(id => s.accept[id]).length;
    const zNode = (sub, go, hot) => ({ sub, go, bd: hot ? accent : t.border, bg: hot ? t.soft : t.surface });
    const zy = {
      backlog: zNode(notDone.length + ' Stories · ' + notDone.reduce((a, id) => a + STORIES[id].sp, 0) + ' SP', goView('backlog')),
      planning: zNode('Sprint 5 ab 16.11.' + (planSum ? ' · ' + planSum + ' SP geplant' : ''), goView('planning')),
      sprintBacklog: zNode('4 Stories · 26 SP zugesagt', goView('board')),
      sprint: { go: goView('board'), day: 'Tag 10 / 10', sp: doneSp + ' von 26 SP', aria: 'Sprint 4, Tag 10 von 10, ' + doneSp + ' von 26 Story Points erledigt. Öffnet das Sprint-Board.' },
      increment: zNode(doneSp + ' SP fertig' + (accSp ? ' · ' + accSp + ' SP abgenommen' : ' · Abnahme im Review'), goView('review')),
      review: zNode(decidedN + ' von 4 Stories bewertet', goView('review'), true),
      retro: zNode('2 Maßnahmen · Stimmung ' + moodAvg.split(' ')[0], goView('review'))
    };
    const ring = { time: '597 597', sp: Math.round(490 * doneSp / 26) + ' 490' };
    const sprintStrip = [1, 2, 3, 4, 5, 6, 7, 8].map(n => {
      const doneS = n < 4, cur = n === 4, nxt = n === 5;
      const vel = { 1: 15, 2: 19, 3: 21 }[n];
      return { label: 'Sprint ' + n, sub: doneS ? '✓ ' + vel + ' SP' : (cur ? 'läuft · endet heute' : (nxt ? (s.s5 ? 'läuft seit 16.11.' : 'Planung · ab 16.11.') : 'geplant')),
        bg: doneS ? GREEN : (cur ? accent : t.surface), fg: doneS || cur ? '#FFFFFF' : t.text, bd: doneS ? GREEN : (cur ? accent : (nxt ? accent : t.border)),
        go: cur ? goView('board') : (nxt ? goView('planning') : goView('metrics')) };
    });
