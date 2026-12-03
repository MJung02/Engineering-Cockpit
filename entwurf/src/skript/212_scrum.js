
    // ── Scrum ──
    const SV = [['zyklus', 'Überblick'], ['backlog', 'Backlog'], ['planning', 'Sprint-Planung'], ['board', 'Sprint-Board'], ['review', 'Review & Retro'], ['metrics', 'Kennzahlen']];
    const scrumViews = SV.map(([k, l], i) => { const on = s.sview === k; return { label: l, n: String(i + 1), sel: on ? 'true' : 'false', bg: on ? t.surface : 'transparent', fg: on ? t.text : t.muted, shadow: on ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', numBg: on ? accent : t.track, numFg: on ? '#FFFFFF' : t.text, go: () => this.setState({ sview: k, boardMsg: '' }) }; });
    const sv = {}; SV.forEach(([k]) => { sv[k] = s.sview === k; });
    const openStory = id => this.setState({ panel: { kind: 'story', id, from: 'scrum' } });
    const moveOrder = (id, dir) => { const o = s.order.slice(); const i = o.indexOf(id), j = i + dir; if (j < 0 || j >= o.length) return; o[i] = o[j]; o[j] = id; this.setState({ order: o }); };
    const backlog = s.order.map((id, i) => {
      const st2 = STORIES[id], status = s.sst[id], ready = st2.ac.length > 0;
      return { rank: String(i + 1), key: st2.key, title: st2.title, story: 'Als ' + st2.role + ' möchte ich ' + st2.goal, epic: st2.epic, epicBg: EPIC_BG[st2.epic], mo: st2.mo, moBg: MO_BG[st2.mo], sp: String(st2.sp),
        dor: ready ? '✓ erfüllt' : '! keine Akzeptanzkriterien', dorColor: ready ? GREEN : RED,
        sprint: st2.sprint ? 'Sprint ' + st2.sprint + ' · ' + status : (s.plan5.includes(id) ? 'Sprint 5 geplant' : '–'),
        rowBg: s.panel && s.panel.id === id ? t.hl : 'transparent', open: () => openStory(id),
        up: () => moveOrder(id, -1), down: () => moveOrder(id, 1), upLabel: st2.key + ' nach oben', downLabel: st2.key + ' nach unten' };
    });
    const leftIds = s.order.filter(id => !s.plan5.includes(id) && (STORIES[id].sprint === 0 || (STORIES[id].sprint === 4 && s.sst[id] !== 'Done' && s.sst[id] !== 'Review')));
    const planLeft = leftIds.map(id => {
      const st2 = STORIES[id], ready = st2.ac.length > 0, carry = st2.sprint === 4;
      return { key: st2.key, title: st2.title, sp: String(st2.sp), ready, blocked: !ready,
        note: !ready ? 'DoR offen: keine Akzeptanzkriterien' : (carry ? 'Übertrag aus Sprint 4 · ' + s.sst[id] : 'DoR erfüllt · ' + st2.epic + ' · ' + st2.mo),
        noteColor: !ready ? RED : (carry ? '#8A3707' : t.muted),
        addLabel: st2.key + ' in Sprint 5 einplanen', add: () => this.setState({ plan5: s.plan5.concat([id]) }) };
    });
    const planRight = s.plan5.map(id => ({ key: STORIES[id].key, title: STORIES[id].title, sp: String(STORIES[id].sp), removeLabel: STORIES[id].key + ' aus Sprint 5 entfernen', remove: () => this.setState({ plan5: s.plan5.filter(x => x !== id) }) }));
    const planSum = s.plan5.reduce((a, id) => a + STORIES[id].sp, 0);
    const plan = { sum: String(planSum), empty: planSum === 0, w: pct(Math.min(planSum / 18, 1) * 100),
      color: planSum > 18 ? RED : (planSum >= 14 ? GREEN : accentText),
      msg: planSum === 0 ? 'Stories aus dem Backlog einplanen' : (planSum > 18 ? 'Über der Kapazität: ' + (planSum - 18) + ' SP zu viel' : (planSum >= 14 ? 'Passt zur Kapazität' : 'Noch ' + (18 - planSum) + ' SP frei')) };